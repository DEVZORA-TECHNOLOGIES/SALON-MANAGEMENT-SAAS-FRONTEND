import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

export function useTomorrowAppointmentsCount() {
  const [count, setCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const midnightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchTomorrowCount = async () => {
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1); // Add one day
      const year = tomorrow.getFullYear();
      const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
      const day = String(tomorrow.getDate()).padStart(2, '0');
      const tomorrowDate = `${year}-${month}-${day}`;

      console.log('📅 Fetching tomorrow appointments count for:', tomorrowDate);

      const { data, error, count } = await supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('appointment_date', tomorrowDate)
        .in('status', ['scheduled', 'confirmed']);

      if (error) {
        console.error('❌ Error fetching tomorrow appointments count:', error);
        setCount(0);
      } else {
        console.log('✅ Tomorrow appointments count:', count, 'for date:', tomorrowDate);
        setCount(count || 0);
      }
    } catch (error) {
      console.error('❌ Error fetching tomorrow appointments count:', error);
      setCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  const scheduleMidnightRefresh = () => {
    // Clear any existing timeout
    if (midnightTimeoutRef.current) {
      clearTimeout(midnightTimeoutRef.current);
    }

    // Calculate milliseconds until next midnight
    const now = new Date();
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0); // Next midnight
    const msUntilMidnight = midnight.getTime() - now.getTime();

    console.log('⏰ Scheduling tomorrow count refresh at midnight in', Math.round(msUntilMidnight / 1000 / 60), 'minutes');

    // Set timeout to refresh at midnight
    midnightTimeoutRef.current = setTimeout(() => {
      console.log('🔄 Midnight reached - refreshing tomorrow appointments count');
      fetchTomorrowCount();
      // Schedule next midnight refresh
      scheduleMidnightRefresh();
    }, msUntilMidnight);
  };

  useEffect(() => {
    // Initial fetch
    fetchTomorrowCount();

    // Set up real-time subscription
    const subscription = supabase
      .channel('tomorrow_appointments_count')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
        },
        (payload) => {
          console.log('🔄 Real-time update received for appointments:', payload.eventType);
          // Re-fetch tomorrow's count when any appointment changes
          fetchTomorrowCount();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ Tomorrow appointments count subscription active');
        } else if (status === 'CHANNEL_ERROR') {
          console.error('❌ Tomorrow appointments count subscription error');
        } else if (status === 'TIMED_OUT') {
          console.warn('⚠️ Tomorrow appointments count subscription timed out');
        } else {
          console.log('📡 Tomorrow appointments count subscription status:', status);
        }
      });

    // Schedule midnight refresh
    scheduleMidnightRefresh();

    // Cleanup
    return () => {
      console.log('🧹 Cleaning up tomorrow appointments count subscription');
      supabase.removeChannel(subscription);
      if (midnightTimeoutRef.current) {
        clearTimeout(midnightTimeoutRef.current);
      }
    };
  }, []);

  return { count, isLoading };
}

