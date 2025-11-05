import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

export function useTodayAppointmentsCount() {
  const [count, setCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const midnightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchTodayCount = async () => {
    try {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      const todayDate = `${year}-${month}-${day}`;

      console.log('📅 Fetching today appointments count for:', todayDate);

      // Try both with and without status filter to debug
      const { data, error, count } = await supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('appointment_date', todayDate)
        .in('status', ['scheduled', 'confirmed']);

      // If no results, try without status filter to see if there are any appointments for today
      if (count === 0) {
        const { count: allCount } = await supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .eq('appointment_date', todayDate);
        
        if (allCount && allCount > 0) {
          console.log('⚠️ Found', allCount, 'appointments for today but with different status');
        }
      }

      if (error) {
        console.error('❌ Error fetching today appointments count:', error);
        setCount(0);
      } else {
        console.log('✅ Today appointments count:', count, 'for date:', todayDate);
        setCount(count || 0);
      }
    } catch (error) {
      console.error('❌ Error fetching today appointments count:', error);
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

    console.log('⏰ Scheduling refresh at midnight in', Math.round(msUntilMidnight / 1000 / 60), 'minutes');

    // Set timeout to refresh at midnight
    midnightTimeoutRef.current = setTimeout(() => {
      console.log('🔄 Midnight reached - refreshing today appointments count');
      fetchTodayCount();
      // Schedule next midnight refresh
      scheduleMidnightRefresh();
    }, msUntilMidnight);
  };

  useEffect(() => {
    // Initial fetch
    fetchTodayCount();

    // Set up real-time subscription
    const subscription = supabase
      .channel('today_appointments_count')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
        },
        () => {
          fetchTodayCount();
        }
      )
      .subscribe();

    // Schedule midnight refresh
    scheduleMidnightRefresh();

    // Cleanup
    return () => {
      supabase.removeChannel(subscription);
      if (midnightTimeoutRef.current) {
        clearTimeout(midnightTimeoutRef.current);
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return { count, isLoading };
}

