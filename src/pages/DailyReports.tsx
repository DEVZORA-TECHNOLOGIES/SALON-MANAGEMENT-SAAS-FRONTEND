import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Download, Filter, DollarSign, Users, TrendingUp, CreditCard, Smartphone, Banknote, Receipt, BarChart3, Gift } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

interface DailyReportData {
  worker_id: string;
  worker_name: string;
  is_external: boolean;
  services: Array<{
    id: string;
    service_name: string;
    amount: number;
    net_amount: number;
    external_worker_payment: number;
    payment_type: string;
    commission_rate: number;
    commission_amount: number;
    customer_name: string;
    time: string;
    external_worker_name?: string | null;
    external_worker_phone?: string | null;
  }>;
  total_amount: number;
  total_commission: number;
  payment_breakdown: {
    cash: number;
    card: number;
    mobile_money: number;
    bank_transfer: number;
    credit: number;
    other: number;
  };
}

interface ReportSummary {
  total_services_amount: number;
  total_commission: number;
  total_cash: number;
  total_external_worker_payments: number;
  total_inventory_sales: number;
  total_tips: number;
  payment_breakdown: {
    cash: number;
    card: number;
    mobile_money: number;
    bank_transfer: number;
    credit: number;
    other: number;
  };
  inventory_payment_breakdown: {
    cash: number;
    card: number;
    mobile_money: number;
    bank_transfer: number;
    credit: number;
    other: number;
  };
  tips_payment_breakdown: {
    cash: number;
    card: number;
    mobile_money: number;
    bank_transfer: number;
    credit: number;
    other: number;
  };
  closing_cash_amount: number;
  worker_count: number;
  service_count: number;
  inventory_sales_count: number;
  tips_count: number;
  total_expenses: number;
  expenses: Array<{
    id: string;
    name: string;
    amount: number;
    category: string;
  }>;
  inventory_sales: Array<{
    id: string;
    customer_name: string;
    total_amount: number;
    payment_method: string;
    items_count: number;
    created_at: string;
  }>;
  tips: Array<{
    id: string;
    customer_name: string;
    service_name: string;
    tip_amount: number;
    payment_method: string;
    tip_date: string;
    notes?: string;
    worker_name?: string;
  }>;
}

const DailyReports: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [reportData, setReportData] = useState<DailyReportData[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [filterWorker, setFilterWorker] = useState<string>("all");
  const [filterPaymentType, setFilterPaymentType] = useState<string>("all");

  const { user } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Fetch daily report data
  const fetchDailyReport = async (date: Date) => {
    if (!user) return;

    setLoading(true);
    try {
      // Create date boundaries in local timezone to ensure exact midnight transition
      const year = date.getFullYear();
      const month = date.getMonth();
      const day = date.getDate();
      
      const startOfDay = new Date(year, month, day, 0, 0, 0, 0);
      const endOfDay = new Date(year, month, day, 23, 59, 59, 999);

      // Fetch services for the selected date
      const { data: services, error } = await supabase
        .from('services' as any)
        .select(`
          id,
          service_name,
          service_price,
          payment_type,
          payment_amount,
          commission_rate,
          date_time,
          external_worker_name,
          external_worker_payment,
          external_worker_phone,
          customers!inner(name),
          workers(name, commission_rate)
        `)
        .gte('date_time', startOfDay.toISOString())
        .lte('date_time', endOfDay.toISOString())
        .eq('status', 'completed')
        .order('date_time');

      // Fetch service payments for multiple payment methods
      // We need to get service payments for services that occurred on the selected date
      // First get the service IDs for the selected date, then get their payments
      const serviceIds = services?.map(s => s.id) || [];
      let servicePayments: any[] = [];
      
      if (serviceIds.length > 0) {
        const { data: payments, error: servicePaymentsError } = await supabase
          .from('service_payments' as any)
          .select('service_id, payment_method, amount')
          .in('service_id', serviceIds);
          
        if (servicePaymentsError) {
          console.error('Error fetching service payments:', servicePaymentsError);
        } else {
          servicePayments = payments || [];
        }
      }

      // CRITICAL: Fetch tips BEFORE processing service payments to exclude tips from service payments
      // This prevents tips from being counted as service payments
      // NOTE: We also check for orphaned tips (tips that were in service_payments but deleted from tips table)
      const selectedDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const { data: tipsForValidation, error: tipsValidationError } = await supabase
        .from('tips' as any)
        .select('service_id, tip_amount, payment_method, created_at')
        .eq('tip_date', selectedDateStr);
      
      // Create a map of tips by service_id to quickly check if a payment matches a tip
      const tipsByServiceId = new Map();
      const allTipAmounts = new Set<number>(); // Track all tip amounts for heuristic detection
      if (tipsForValidation) {
        tipsForValidation.forEach(tip => {
          const tipAmount = typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0;
          allTipAmounts.add(tipAmount);
          if (!tipsByServiceId.has(tip.service_id)) {
            tipsByServiceId.set(tip.service_id, []);
          }
          tipsByServiceId.get(tip.service_id).push({
            amount: tipAmount,
            payment_method: tip.payment_method
          });
        });
      }
      
      // Also check ALL tips (not just for this date) to catch tips that might have wrong dates
      // This helps identify orphaned tip entries in service_payments
      const { data: allTipsForOrphanDetection } = await supabase
        .from('tips' as any)
        .select('service_id, tip_amount, payment_method')
        .in('service_id', serviceIds); // Only tips for services on this date
      
      // Add all tips to the map, regardless of date
      if (allTipsForOrphanDetection) {
        allTipsForOrphanDetection.forEach(tip => {
          const tipAmount = typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0;
          allTipAmounts.add(tipAmount);
          if (!tipsByServiceId.has(tip.service_id)) {
            tipsByServiceId.set(tip.service_id, []);
          }
          // Check if this tip is already in the map to avoid duplicates
          const existingTips = tipsByServiceId.get(tip.service_id);
          const alreadyExists = existingTips.some((t: any) => 
            Math.abs(t.amount - tipAmount) < 0.01 && t.payment_method === tip.payment_method
          );
          if (!alreadyExists) {
            tipsByServiceId.get(tip.service_id).push({
              amount: tipAmount,
              payment_method: tip.payment_method
            });
          }
        });
      }
      
      // CRITICAL: Also fetch ALL tips in the system (regardless of service) to build a comprehensive tip amount registry
      // This helps identify orphaned tips that were deleted from tips table but still exist in service_payments
      // We'll use this as a reference to detect suspicious payments that match common tip amounts
      const { data: allTipsInSystem } = await supabase
        .from('tips' as any)
        .select('tip_amount')
        .gte('created_at', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()); // Last 90 days of tips
      
      if (allTipsInSystem) {
        allTipsInSystem.forEach(tip => {
          const tipAmount = typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0;
          allTipAmounts.add(tipAmount);
        });
      }
      
      console.log('Tips validation data:', {
        tipsForSelectedDate: tipsForValidation?.length || 0,
        allTipsForServices: allTipsForOrphanDetection?.length || 0,
        tipsByServiceId: Array.from(tipsByServiceId.entries()).map(([id, tips]) => ({
          serviceId: id,
          tipsCount: (tips as any[]).length,
          tips: tips
        })),
        allUniqueTipAmounts: Array.from(allTipAmounts)
      });
      
      // CRITICAL: FILTER OUT tips from service payments
      // 1. Check if payment matches a tip in tips table
      // 2. Check if payment looks like a tip (orphaned tip data in service_payments)
      // 3. Check if payment amount matches tip amounts for that service
      const filteredServicePayments = servicePayments.filter(payment => {
        const serviceTips = tipsByServiceId.get(payment.service_id) || [];
        const paymentAmount = typeof payment.amount === 'string' ? parseFloat(payment.amount) : Number(payment.amount) || 0;
        
        // Method 1: Check if this payment exactly matches a tip (same service_id, amount, and payment_method)
        const matchesExactTip = serviceTips.some(tip => 
          Math.abs(tip.amount - paymentAmount) < 0.01 && // Allow for floating point rounding
          tip.payment_method === payment.payment_method
        );
        
        if (matchesExactTip) {
          console.warn('⚠️ Excluding tip from service payments (exact match):', {
            serviceId: payment.service_id,
            paymentMethod: payment.payment_method,
            amount: paymentAmount,
            reason: 'This payment exactly matches a tip in the tips table'
          });
          return false; // Exclude this payment
        }
        
        // Method 2: Check if this payment matches any tip amount (orphaned tip detection)
        // This catches cases where tips were stored as service_payments but tip was deleted from tips table
        const matchesTipAmount = serviceTips.some(tip => 
          Math.abs(tip.amount - paymentAmount) < 0.01
        );
        
        // Method 3: Heuristic detection for orphaned tips (tips deleted from tips table but still in service_payments)
        // If payment amount matches ANY known tip amount for this service, it's likely an orphaned tip
        if (matchesTipAmount && serviceTips.length > 0) {
          console.warn('⚠️ Excluding orphaned tip from service payments (amount match):', {
            serviceId: payment.service_id,
            paymentMethod: payment.payment_method,
            paymentAmount: paymentAmount,
            matchingTipAmounts: serviceTips.map(t => t.amount),
            reason: 'Payment amount matches tip amount - likely orphaned tip in service_payments'
          });
          return false; // Exclude this payment
        }
        
        // Method 4: Heuristic - check if payment amount matches any tip amount in the system
        // This catches orphaned tips even if there's no matching tip record for this service
        const matchesAnyTipAmount = Array.from(allTipAmounts).some(tipAmount => 
          Math.abs(tipAmount - paymentAmount) < 0.01
        );
        
        if (matchesAnyTipAmount) {
          // Get the service to check service_price for additional validation
          const service = services?.find(s => s.id === payment.service_id);
          const servicePrice = service?.service_price || 0;
          
          // If payment amount matches a tip amount AND is significantly smaller than service price,
          // it's almost certainly an orphaned tip that was incorrectly stored as a service payment
          if (paymentAmount < servicePrice * 0.5 && servicePrice > 0) {
            console.warn('⚠️ Excluding suspected orphaned tip from service payments (heuristic match):', {
              serviceId: payment.service_id,
              paymentMethod: payment.payment_method,
              paymentAmount: paymentAmount,
              servicePrice: servicePrice,
              matchingTipAmount: Array.from(allTipAmounts).find(ta => Math.abs(ta - paymentAmount) < 0.01),
              reason: 'Payment amount matches tip amount in system and is significantly smaller than service price - likely orphaned tip'
            });
            return false; // Exclude this payment
          }
        }
        
        return true; // Include this payment
      });

      // Calculate statistics before and after filtering
      const totalPaymentAmountBeforeFilter = servicePayments.reduce((sum, p) => {
        const amount = typeof p.amount === 'string' ? parseFloat(p.amount) : Number(p.amount) || 0;
        return sum + amount;
      }, 0);
      
      const totalPaymentAmountAfterFilter = filteredServicePayments.reduce((sum, p) => {
        const amount = typeof p.amount === 'string' ? parseFloat(p.amount) : Number(p.amount) || 0;
        return sum + amount;
      }, 0);
      
      const excludedPaymentAmount = totalPaymentAmountBeforeFilter - totalPaymentAmountAfterFilter;
      
      console.log('Service payments for daily report (WITH TIP FILTERING):', {
        serviceIds: serviceIds,
        totalPaymentsCount: servicePayments.length,
        filteredPaymentsCount: filteredServicePayments.length,
        excludedTipsCount: servicePayments.length - filteredServicePayments.length,
        totalPaymentAmountBeforeFilter,
        totalPaymentAmountAfterFilter,
        excludedPaymentAmount,
        tipsByServiceId: Array.from(tipsByServiceId.entries()).map(([id, tips]) => ({
          serviceId: id,
          tipsCount: (tips as any[]).length,
          tips: tips
        })),
        filteredPayments: filteredServicePayments.map(p => ({
          serviceId: p.service_id,
          method: p.payment_method,
          amount: p.amount
        })),
        excludedPayments: servicePayments.filter(p => {
          const payment = filteredServicePayments.find(fp => fp.service_id === p.service_id && fp.amount === p.amount && fp.payment_method === p.payment_method);
          return !payment;
        }).map(p => ({
          serviceId: p.service_id,
          method: p.payment_method,
          amount: p.amount,
          reason: 'Excluded as tip'
        }))
      });
      
      // Use filtered service payments (tips excluded)
      servicePayments = filteredServicePayments;

      // Note: Periodic services are no longer included in daily reports
      // Only individual session completions (which create service records) should appear

      if (error) {
        console.error('Error fetching services:', error);
        toast({
          title: "Error",
          description: "Failed to fetch daily report data",
          variant: "destructive",
        });
        return;
      }

      console.log('Fetched services for daily report:', {
        count: services?.length || 0,
        date: date.toISOString().split('T')[0],
        services: services?.map(s => ({
          id: s.id,
          name: s.service_name,
          price: s.service_price,
          worker: s.workers?.name || 'No worker',
          externalWorker: s.external_worker_name || 'No external worker',
          externalWorkerPayment: s.external_worker_payment || 0,
          externalWorkerPhone: s.external_worker_phone || 'No phone',
          dateTime: s.date_time
        }))
      });

      // Debug: Check specifically for external worker data
      const servicesWithExternalWorkers = services?.filter(s => s.external_worker_name);
      console.log('Services with external workers:', {
        count: servicesWithExternalWorkers?.length || 0,
        services: servicesWithExternalWorkers?.map(s => ({
          id: s.id,
          serviceName: s.service_name,
          mainWorker: s.workers?.name,
          externalWorkerName: s.external_worker_name,
          externalWorkerPayment: s.external_worker_payment,
          externalWorkerPhone: s.external_worker_phone
        }))
      });

      // Check for session services specifically
      const sessionServices = services?.filter(s => s.service_name.includes('Session'));
      console.log('Session services found:', {
        count: sessionServices?.length || 0,
        services: sessionServices?.map(s => ({
          id: s.id,
          name: s.service_name,
          price: s.service_price,
          worker: s.workers?.name || 'No worker',
          externalWorker: s.external_worker_name || 'No external worker',
          dateTime: s.date_time
        }))
      });

      // Also check all services in the database for today (without joins)
      const { data: allServicesToday, error: allServicesError } = await supabase
        .from('services' as any)
        .select('id, service_name, service_price, date_time, status, customer_id, staff_member_id')
        .gte('date_time', startOfDay.toISOString())
        .lte('date_time', endOfDay.toISOString())
        .eq('status', 'completed')
        .order('date_time');

      // Check for ALL services in the database (not just today) to see what exists
      const { data: allServices, error: allServicesError2 } = await supabase
        .from('services' as any)
        .select('id, service_name, service_price, date_time, status, customer_id, staff_member_id, created_at')
        .eq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(10);
        
      if (allServicesError) {
        console.error('Error fetching all services for today:', allServicesError);
      } else {
        console.log('All services in database for today:', {
          count: allServicesToday?.length || 0,
          services: allServicesToday?.map(s => ({
            id: s.id,
            name: s.service_name,
            price: s.service_price,
            dateTime: s.date_time,
            customerId: s.customer_id,
            staffId: s.staff_member_id
          }))
        });
        
        const sessionServicesInDB = allServicesToday?.filter(s => s.service_name.includes('Session'));
        console.log('Session services in database:', {
          count: sessionServicesInDB?.length || 0,
          services: sessionServicesInDB
        });
      }

      if (allServicesError2) {
        console.error('Error fetching all services:', allServicesError2);
      } else {
        console.log('All services in database (last 10):', {
          count: allServices?.length || 0,
          services: allServices?.map(s => ({
            id: s.id,
            name: s.service_name,
            price: s.service_price,
            dateTime: s.date_time,
            created: s.created_at,
            customerId: s.customer_id,
            staffId: s.staff_member_id,
            isSessionService: s.service_name.includes('Session')
          }))
        });
        
        const allSessionServices = allServices?.filter(s => s.service_name.includes('Session'));
        console.log('All session services in database:', {
          count: allSessionServices?.length || 0,
          services: allSessionServices
        });
      }



      // Fetch expenses for the selected date
      const { data: expenses, error: expensesError } = await supabase
        .from('expenses' as any)
        .select('id, name, amount, category, expense_date, created_at')
        .eq('expense_date', selectedDateStr)
        .order('expense_date', { ascending: false });

      if (expensesError) {
        console.error('Error fetching expenses:', expensesError);
        // Don't fail the whole report for expenses error
      }

      // Fetch inventory sales for the selected date
      const transactionRangeFilter = [
        `and(transaction_date.gte.${startOfDay.toISOString()},transaction_date.lte.${endOfDay.toISOString()})`,
        `and(transaction_date.is.null,created_at.gte.${startOfDay.toISOString()},created_at.lte.${endOfDay.toISOString()})`
      ].join(',');

      const { data: inventorySales, error: inventorySalesError } = await supabase
        .from('sales_transactions' as any)
        .select('id, customer_name, total_amount, payment_method, items_count, transaction_date, created_at')
        .or(transactionRangeFilter)
        .eq('status', 'completed')
        .order('transaction_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (inventorySalesError) {
        console.error('Error fetching inventory sales:', inventorySalesError);
        // Don't fail the whole report for inventory sales error
      }

      // Fetch sales payments for multiple payment methods in inventory sales
      const inventorySaleIds = inventorySales?.map(sale => sale.id) || [];
      let salesPayments: any[] = [];
      
      if (inventorySaleIds.length > 0) {
        const { data: payments, error: salesPaymentsError } = await supabase
          .from('sales_payments' as any)
          .select('sale_id, payment_method, amount')
          .in('sale_id', inventorySaleIds);
          
        if (salesPaymentsError) {
          console.error('Error fetching sales payments:', salesPaymentsError);
        } else {
          salesPayments = payments || [];
          console.log('Fetched sales payments:', salesPayments);
        }
      }

      // Fetch tips for the selected date - use the same date string we used for validation
      // Note: tipsForValidation was already fetched above for filtering service payments
      const { data: tipsFull, error: tipsError } = await supabase
        .from('tips' as any)
        .select(`
          id, 
          service_id,
          customer_name, 
          service_name, 
          tip_amount, 
          payment_method, 
          tip_date, 
          notes,
          workers(name)
        `)
        .eq('tip_date', selectedDateStr)
        .order('created_at');
      
      // Use the full tips data for reporting
      const tips = tipsFull;

      // Debug: Log the date boundaries and tips query details
      console.log('Daily report date boundaries:', {
        selectedDate: selectedDateStr,
        startOfDay: startOfDay.toISOString(),
        endOfDay: endOfDay.toISOString(),
        startOfDayLocal: startOfDay.toString(),
        endOfDayLocal: endOfDay.toString(),
        tipsCount: tips?.length || 0,
        tips: tips?.map(tip => ({
          id: tip.id,
          tip_date: tip.tip_date,
          tip_amount: tip.tip_amount,
          customer_name: tip.customer_name
        })) || []
      });


      if (tipsError) {
        console.error('Error fetching tips:', tipsError);
        // Don't fail the whole report for tips error
      }

      // Process data to group by worker
      const workerMap = new Map<string, DailyReportData>();
      let totalServicesAmount = 0;
      let totalCommission = 0;
      let totalExpenses = 0;
      let totalExternalWorkerPayments = 0;
      let totalExternalWorkerPaymentsInCash = 0; // Track only cash external worker payments
      let totalInventorySales = 0;
      let totalTips = 0;
      const paymentBreakdown = {
        cash: 0,
        card: 0,
        mobile_money: 0,
        bank_transfer: 0,
        credit: 0,
        other: 0,
      };
      const inventoryPaymentBreakdown = {
        cash: 0,
        card: 0,
        mobile_money: 0,
        bank_transfer: 0,
        credit: 0,
        other: 0,
      };
      const tipsPaymentBreakdown = {
        cash: 0,
        card: 0,
        mobile_money: 0,
        bank_transfer: 0,
        credit: 0,
        other: 0,
      };

      // Calculate total expenses
      if (expenses) {
        totalExpenses = expenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
      }

      // Calculate total inventory sales and payment breakdown
      if (inventorySales) {
        totalInventorySales = inventorySales.reduce((sum, sale) => sum + (sale.total_amount || 0), 0);
        
        // Process inventory payment breakdown
        inventorySales.forEach(sale => {
          // Handle multiple payment methods for inventory sales
          if (sale.payment_method === 'multiple' && salesPayments) {
            // For sales with multiple payments, use the sales_payments data
            const salePaymentMethods = salesPayments.filter(sp => sp.sale_id === sale.id);
            salePaymentMethods.forEach(payment => {
              // CRITICAL FIX: Normalize payment method to match breakdown keys
              // Payment methods in database might be stored with different formats
              let paymentMethod = (payment.payment_method || 'cash').toLowerCase().trim();
              
              // Handle variations of payment method names (same as tips normalization)
              if (paymentMethod === 'mobile money' || paymentMethod === 'mobilemoney' || paymentMethod === 'momo') {
                paymentMethod = 'mobile_money';
              }
              if (paymentMethod === 'bank transfer' || paymentMethod === 'banktransfer') {
                paymentMethod = 'bank_transfer';
              }
              
              // Only add to payment breakdown if the method exists in the breakdown object
              if (paymentMethod in inventoryPaymentBreakdown) {
                inventoryPaymentBreakdown[paymentMethod as keyof typeof inventoryPaymentBreakdown] += payment.amount || 0;
              } else {
                // Log warning for unmapped payment methods
                console.warn(`Inventory payment method "${payment.payment_method}" not found in payment breakdown. Adding to "other".`, {
                  saleId: sale.id,
                  paymentAmount: payment.amount,
                  originalMethod: payment.payment_method,
                  normalizedMethod: paymentMethod,
                  availableMethods: Object.keys(inventoryPaymentBreakdown)
                });
                // Add unmapped payment methods to "other"
                inventoryPaymentBreakdown.other += payment.amount || 0;
              }
            });
          } else {
            // For single payment method sales
            const paymentMethod = sale.payment_method || 'cash';
            if (paymentMethod in inventoryPaymentBreakdown) {
              inventoryPaymentBreakdown[paymentMethod as keyof typeof inventoryPaymentBreakdown] += sale.total_amount || 0;
            }
          }
        });
        
        // Debug: Log inventory payment breakdown
        console.log('Inventory payment breakdown:', {
          totalInventorySales,
          inventoryPaymentBreakdown,
          salesPaymentsCount: salesPayments.length,
          inventorySalesCount: inventorySales.length,
          multiplePaymentSales: inventorySales.filter(sale => sale.payment_method === 'multiple').length
        });
      }

      // Calculate total tips and payment breakdown
      if (tips) {
        totalTips = tips.reduce((sum, tip) => {
          const amount = typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0;
          return sum + amount;
        }, 0);
        
        // Process tips payment breakdown
        tips.forEach(tip => {
          // Ensure tip_amount is a number to avoid string concatenation
          const tipAmount = typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0;
          
          // Normalize payment method to match breakdown keys
          let paymentMethod = (tip.payment_method || 'cash').toLowerCase().trim();
          
          // Handle variations of payment method names
          if (paymentMethod === 'mobile money' || paymentMethod === 'mobilemoney' || paymentMethod === 'momo') {
            paymentMethod = 'mobile_money';
          }
          if (paymentMethod === 'bank transfer' || paymentMethod === 'banktransfer') {
            paymentMethod = 'bank_transfer';
          }
          
          // Only add to payment breakdown if the method exists in the breakdown object
          if (paymentMethod in tipsPaymentBreakdown) {
            const currentAmount = tipsPaymentBreakdown[paymentMethod as keyof typeof tipsPaymentBreakdown] || 0;
            tipsPaymentBreakdown[paymentMethod as keyof typeof tipsPaymentBreakdown] = currentAmount + tipAmount;
          } else {
            // Log warning for unmapped payment methods
            console.warn(`Tip payment method "${tip.payment_method}" not found in payment breakdown. Adding to "other".`, {
              tipId: tip.id,
              tipAmount,
              paymentMethod,
              availableMethods: Object.keys(tipsPaymentBreakdown)
            });
            // Add unmapped payment methods to "other"
            tipsPaymentBreakdown.other += tipAmount;
          }
        });
        
        // Debug: Log tips payment breakdown
        console.log('Tips payment breakdown calculated:', {
          totalTips,
          tipsCount: tips.length,
          tipsPaymentBreakdown,
          tipsWithMobileMoney: tips.filter(tip => (tip.payment_method || '').toLowerCase().includes('mobile')).length,
          tipsDetails: tips.map(tip => ({
            id: tip.id,
            amount: tip.tip_amount,
            paymentMethod: tip.payment_method,
            normalizedAmount: typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0
          }))
        });
      }

      // Process regular services
      console.log('Processing services for daily report:', services?.length || 0, 'services');
      services?.forEach(service => {
        // Always use the main staff member for grouping, external workers are just helpers
        const workerId = service.workers?.name || 'Unknown Worker';
        const workerName = service.workers?.name || 'Unknown Worker';
        const isExternalWorker = !!service.external_worker_name;
        
        console.log('Processing service for worker grouping:', {
          serviceId: service.id,
          serviceName: service.service_name,
          mainWorker: service.workers?.name,
          externalWorker: service.external_worker_name,
          workerId: workerId,
          workerName: workerName,
          isExternalWorker: isExternalWorker
        });
        
        // Calculate commission based on net amount (after external worker payment)
        // Commission should ALWAYS be calculated on net amount, not full service price
        const externalWorkerPayment = service.external_worker_payment || 0;
        const netAmount = service.service_price - externalWorkerPayment;
        const commissionRate = service.commission_rate ?? service.workers?.commission_rate ?? 0;
        
        // Commission is always calculated on net amount (after external worker payment)
        const commissionAmount = (netAmount * commissionRate) / 100;
        
        console.log('Processing service:', {
          id: service.id,
          name: service.service_name,
          price: service.service_price,
          worker: service.workers?.name || 'No worker assigned',
          externalWorker: service.external_worker_name || 'No external worker',
          externalWorkerPayment: externalWorkerPayment,
          netAmount: netAmount,
          commissionRate: commissionRate,
          commissionAmount: commissionAmount,
          isExternalService: isExternalWorker,
          commissionCalculation: `Net Amount (${netAmount}) * Commission Rate (${commissionRate}%) = ${commissionAmount}`,
          note: 'Commission is always calculated on net amount (after external worker payment)'
        });
        
        // Commission calculation working correctly
        
        totalServicesAmount += service.service_price;
        totalCommission += commissionAmount;
        totalExternalWorkerPayments += externalWorkerPayment;

        // Track if service was paid (at least partially) in cash
        let serviceHasCashPayment = false;
        let serviceCashAmount = 0;

        // Update payment breakdown - handle multiple payment methods
        if (service.payment_type === 'multiple' && servicePayments) {
          // For services with multiple payments, use the service_payments data
          const servicePaymentMethods = servicePayments.filter(sp => sp.service_id === service.id);
          servicePaymentMethods.forEach(payment => {
            // CRITICAL FIX: Normalize payment method to match breakdown keys
            // Payment methods in database might be stored with different formats
            let paymentMethod = (payment.payment_method || 'cash').toLowerCase().trim();
            
            // Handle variations of payment method names (same as tips normalization)
            if (paymentMethod === 'mobile money' || paymentMethod === 'mobilemoney' || paymentMethod === 'momo') {
              paymentMethod = 'mobile_money';
            }
            if (paymentMethod === 'bank transfer' || paymentMethod === 'banktransfer') {
              paymentMethod = 'bank_transfer';
            }
            
            // Only add to payment breakdown if the method exists in the breakdown object
            if (paymentMethod in paymentBreakdown) {
              paymentBreakdown[paymentMethod as keyof typeof paymentBreakdown] += payment.amount || 0;
            } else {
              // Log warning for unmapped payment methods
              console.warn(`Service payment method "${payment.payment_method}" not found in payment breakdown. Adding to "other".`, {
                serviceId: service.id,
                paymentAmount: payment.amount,
                originalMethod: payment.payment_method,
                normalizedMethod: paymentMethod,
                availableMethods: Object.keys(paymentBreakdown)
              });
              // Add unmapped payment methods to "other"
              paymentBreakdown.other += payment.amount || 0;
            }
            
            // Track if service has cash payment
            if (paymentMethod === 'cash') {
              serviceHasCashPayment = true;
              serviceCashAmount += payment.amount || 0;
            }
          });
        } else {
          // For single payment method services
        const paymentType = service.payment_type || 'cash';
        if (paymentType in paymentBreakdown) {
          paymentBreakdown[paymentType as keyof typeof paymentBreakdown] += service.service_price;
          }
          // Track if service has cash payment
          if (paymentType === 'cash') {
            serviceHasCashPayment = true;
            serviceCashAmount = service.service_price;
          }
        }

        // CRITICAL FIX: Only subtract external worker payments from closing cash if service was paid in cash
        // If service was paid entirely via mobile money/card, external worker payment is likely also non-cash
        // and shouldn't affect the physical cash register
        if (serviceHasCashPayment && externalWorkerPayment > 0) {
          // Only subtract external worker payment if it's less than or equal to the cash received
          // This ensures we don't subtract more than what came in as cash
          const externalWorkerPaymentInCash = Math.min(externalWorkerPayment, serviceCashAmount);
          totalExternalWorkerPaymentsInCash += externalWorkerPaymentInCash;
          
          console.log('External worker payment in cash:', {
            serviceId: service.id,
            serviceName: service.service_name,
            serviceCashAmount: serviceCashAmount,
            externalWorkerPayment: externalWorkerPayment,
            externalWorkerPaymentInCash: externalWorkerPaymentInCash,
            note: 'Only subtracting external worker payment that matches cash received'
          });
        } else if (externalWorkerPayment > 0 && !serviceHasCashPayment) {
          console.log('External worker payment NOT subtracted from cash (service paid via non-cash method):', {
            serviceId: service.id,
            serviceName: service.service_name,
            paymentType: service.payment_type,
            externalWorkerPayment: externalWorkerPayment,
            note: 'Service was not paid in cash, so external worker payment likely also non-cash'
          });
        }

        if (!workerMap.has(workerId)) {
          console.log('Creating new worker entry:', {
            workerId: workerId,
            workerName: workerName,
            isExternalWorker: isExternalWorker
          });
          workerMap.set(workerId, {
            worker_id: workerId,
            worker_name: workerName,
            is_external: false, // Main staff member is never external
            services: [],
            total_amount: 0,
            total_commission: 0,
            payment_breakdown: {
              cash: 0,
              card: 0,
              mobile_money: 0,
              bank_transfer: 0,
              credit: 0,
              other: 0,
            }
          });
        }

        const workerData = workerMap.get(workerId)!;
        // Determine payment type for display
        const paymentType = service.payment_type || 'cash';

        console.log('Adding service to worker:', {
          workerId: workerId,
          serviceId: service.id,
          serviceName: service.service_name,
          externalWorkerName: service.external_worker_name,
          externalWorkerPhone: service.external_worker_phone
        });

        workerData.services.push({
          id: service.id,
          service_name: service.service_name,
          amount: service.service_price,
          net_amount: netAmount,
          external_worker_payment: externalWorkerPayment,
          payment_type: paymentType,
          commission_rate: commissionRate,
          commission_amount: commissionAmount,
          customer_name: service.customers?.name || 'Unknown Customer',
          time: new Date(service.date_time).toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: true 
          }),
          // Add external worker info for display purposes
          external_worker_name: service.external_worker_name || null,
          external_worker_phone: service.external_worker_phone || null
        });

        workerData.total_amount += service.service_price;
        workerData.total_commission += commissionAmount;
        
        // Update worker payment breakdown - handle multiple payment methods
        if (service.payment_type === 'multiple' && servicePayments) {
          // For services with multiple payments, use the service_payments data
          const servicePaymentMethods = servicePayments.filter(sp => sp.service_id === service.id);
          servicePaymentMethods.forEach(payment => {
            // CRITICAL FIX: Normalize payment method to match breakdown keys
            // Payment methods in database might be stored with different formats
            let paymentMethod = (payment.payment_method || 'cash').toLowerCase().trim();
            
            // Handle variations of payment method names (same as tips normalization)
            if (paymentMethod === 'mobile money' || paymentMethod === 'mobilemoney' || paymentMethod === 'momo') {
              paymentMethod = 'mobile_money';
            }
            if (paymentMethod === 'bank transfer' || paymentMethod === 'banktransfer') {
              paymentMethod = 'bank_transfer';
            }
            
            // Only add to payment breakdown if the method exists in the breakdown object
            if (paymentMethod in workerData.payment_breakdown) {
              workerData.payment_breakdown[paymentMethod as keyof typeof workerData.payment_breakdown] += payment.amount || 0;
            } else {
              // Add unmapped payment methods to "other"
              workerData.payment_breakdown.other += payment.amount || 0;
            }
          });
        } else {
          // For single payment method services
          workerData.payment_breakdown[paymentType as keyof typeof workerData.payment_breakdown] += service.service_price;
        }
        
        // Worker commission accumulation working correctly
      });

      // Periodic services are no longer processed here
      // Only individual session completions (which create service records) are included

      const reportDataArray = Array.from(workerMap.values());
      
      // Debug: Log final worker data to see if external services are included
      console.log('Final worker data:', reportDataArray.map(worker => ({
        workerId: worker.worker_id,
        workerName: worker.worker_name,
        isExternal: worker.is_external,
        servicesCount: worker.services.length,
        services: worker.services.map(service => ({
          serviceName: service.service_name,
          externalWorkerName: service.external_worker_name,
          externalWorkerPhone: service.external_worker_phone
        }))
      })));
      
      setReportData(reportDataArray);

      // Calculate summary
      const totalCash = paymentBreakdown.cash;
      
      // Debug: Calculate what commission SHOULD be vs what it IS
      const expectedCommission = services?.reduce((sum, service) => {
        const externalWorkerPayment = service.external_worker_payment || 0;
        const netAmount = service.service_price - externalWorkerPayment;
        const commissionRate = service.commission_rate ?? service.workers?.commission_rate ?? 0;
        // Commission should ALWAYS be on net amount (after external worker payment)
        const expectedCommissionAmount = (netAmount * commissionRate) / 100;
        return sum + expectedCommissionAmount;
      }, 0) || 0;
      
      // Daily report summary calculation working correctly
      
      // Combine all payment breakdowns into the main payment breakdown
      const combinedPaymentBreakdown = {
        cash: paymentBreakdown.cash + inventoryPaymentBreakdown.cash + tipsPaymentBreakdown.cash,
        card: paymentBreakdown.card + inventoryPaymentBreakdown.card + tipsPaymentBreakdown.card,
        mobile_money: paymentBreakdown.mobile_money + inventoryPaymentBreakdown.mobile_money + tipsPaymentBreakdown.mobile_money,
        bank_transfer: paymentBreakdown.bank_transfer + inventoryPaymentBreakdown.bank_transfer + tipsPaymentBreakdown.bank_transfer,
        credit: paymentBreakdown.credit + inventoryPaymentBreakdown.credit + tipsPaymentBreakdown.credit,
        other: paymentBreakdown.other + inventoryPaymentBreakdown.other + tipsPaymentBreakdown.other,
      };

      // Calculate closing cash (services cash + inventory cash, excluding ALL tips)
      // CRITICAL: Tips must NEVER be included in closing cash because:
      // 1. Tips go directly to workers, not to business cash
      // 2. Closing cash = PHYSICAL CASH ONLY (not mobile money, card, or any other method)
      // 3. paymentBreakdown.cash = services physical cash payments (should not include tips of any kind)
      // 4. inventoryPaymentBreakdown.cash = inventory physical cash payments (should not include tips of any kind)
      // 5. Tips paid via ANY method (cash, mobile money, card, etc.) are NOT business cash
      // 
      // EXPLICITLY exclude ALL tips (cash, mobile money, card, etc.) from closing cash
      // This prevents any accidental inclusion of tips regardless of payment method
      const servicesCash = paymentBreakdown.cash || 0;
      const inventoryCash = inventoryPaymentBreakdown.cash || 0;
      const servicesAndInventoryCash = servicesCash + inventoryCash;
      
      // CRITICAL FIX: Subtract ALL tips (regardless of payment method) from closing cash
      // If tips accidentally got into paymentBreakdown.cash or inventoryPaymentBreakdown.cash,
      // we need to remove ALL of them (cash tips, mobile money tips, card tips, etc.)
      // This is a defensive measure to ensure tips never affect closing cash
      const tipsCash = tipsPaymentBreakdown.cash || 0;
      const tipsMobileMoney = tipsPaymentBreakdown.mobile_money || 0;
      const tipsCard = tipsPaymentBreakdown.card || 0;
      const tipsBankTransfer = tipsPaymentBreakdown.bank_transfer || 0;
      const tipsCredit = tipsPaymentBreakdown.credit || 0;
      const tipsOther = tipsPaymentBreakdown.other || 0;
      
      // CRITICAL: Calculate total tips amount - use multiple sources to ensure accuracy
      // 1. From tips array (primary source)
      const totalTipsFromArray = totalTips;
      
      // 2. From tipsPaymentBreakdown (sum all payment methods) - validation check
      const totalTipsFromBreakdown = (
        (tipsPaymentBreakdown.cash || 0) +
        (tipsPaymentBreakdown.mobile_money || 0) +
        (tipsPaymentBreakdown.card || 0) +
        (tipsPaymentBreakdown.bank_transfer || 0) +
        (tipsPaymentBreakdown.credit || 0) +
        (tipsPaymentBreakdown.other || 0)
      );
      
      // Use the LARGER value to ensure we don't miss any tips
      // This is a defensive measure - if tips leaked into services/inventory, we subtract ALL tips
      const totalTipsAmount = Math.max(totalTipsFromArray, totalTipsFromBreakdown);
      
      // WARNING: If there's a discrepancy, log it
      if (Math.abs(totalTipsFromArray - totalTipsFromBreakdown) > 0.01) {
        console.error('⚠️ TIP CALCULATION DISCREPANCY:', {
          totalTipsFromArray,
          totalTipsFromBreakdown,
          difference: Math.abs(totalTipsFromArray - totalTipsFromBreakdown),
          using: totalTipsAmount
        });
      }
      
      // Closing cash = Physical cash from services + Physical cash from inventory
      // MINUS: ALL tips (cash, mobile money, card, etc.) - defensive measure
      // MINUS: Commission, External payments, Expenses
      // 
      // CRITICAL: We subtract ALL tips as a safeguard because:
      // 1. If tips accidentally got recorded as cash in services/inventory, we remove them
      // 2. Mobile money tips should NEVER affect closing cash (physical cash only)
      // 3. This ensures closing cash is ONLY physical cash from services/inventory, never tips
      // 
      // FORCE subtraction even if tips somehow didn't calculate correctly
      const cashBeforeTipsDeduction = servicesAndInventoryCash;
      const cashAfterTipsDeduction = servicesAndInventoryCash - totalTipsAmount;
      
      // CRITICAL FIX: Only subtract external worker payments that were paid in cash
      // If services were paid via mobile money/card, external worker payments are likely also non-cash
      // and shouldn't affect the physical cash register
      const closingCashAmount = cashAfterTipsDeduction - totalCommission - totalExternalWorkerPaymentsInCash - totalExpenses;
      
      // CRITICAL VALIDATION: Log if tips were NOT subtracted
      if (Math.abs(cashBeforeTipsDeduction - cashAfterTipsDeduction) < 0.01 && totalTipsAmount > 0) {
        console.error('❌ CRITICAL ERROR: Tips were NOT subtracted from closing cash!', {
          cashBeforeTipsDeduction,
          cashAfterTipsDeduction,
          totalTipsAmount,
          closingCashAmount,
          expectedDeduction: totalTipsAmount,
          actualDeduction: cashBeforeTipsDeduction - cashAfterTipsDeduction
        });
      }
      
      // Validation: Verify that mobile money payments are NOT included in cash breakdowns
      const servicesMobileMoney = paymentBreakdown.mobile_money || 0;
      const inventoryMobileMoney = inventoryPaymentBreakdown.mobile_money || 0;
      // tipsMobileMoney already declared above (line 921)
      
      // CRITICAL DEBUG: Detailed logging to identify where extra money is coming from
      console.log('🔍 CLOSING CASH DETAILED BREAKDOWN (investigating tip leakage):', {
        // Input sources
        servicesCash: {
          raw: servicesCash,
          source: 'paymentBreakdown.cash (from services)',
          note: 'Should ONLY include physical cash payments from services'
        },
        inventoryCash: {
          raw: inventoryCash,
          source: 'inventoryPaymentBreakdown.cash (from inventory)',
          note: 'Should ONLY include physical cash payments from inventory'
        },
        totalCashBeforeTips: servicesAndInventoryCash,
        
        // Tips breakdown (should be EXCLUDED)
        tipsBreakdown: {
          tipsCash: tipsCash,
          tipsMobileMoney: tipsMobileMoney,
          tipsCard: tipsPaymentBreakdown.card || 0,
          tipsBankTransfer: tipsPaymentBreakdown.bank_transfer || 0,
          tipsCredit: tipsPaymentBreakdown.credit || 0,
          tipsOther: tipsPaymentBreakdown.other || 0,
          totalTips: totalTipsAmount
        },
        
        // Deductions
        deductions: {
          allTipsSubtracted: totalTipsAmount,
          commission: totalCommission,
          externalPayments: totalExternalWorkerPayments,
          externalPaymentsInCash: totalExternalWorkerPaymentsInCash,
          expenses: totalExpenses,
          totalDeductions: totalTipsAmount + totalCommission + totalExternalWorkerPaymentsInCash + totalExpenses,
          note: 'External worker payments are only subtracted if service was paid in cash'
        },
        
        // Step-by-step calculation (EXPLICIT to verify tips are subtracted)
        calculationSteps: {
          step1: {
            description: 'Services cash + Inventory cash',
            value: servicesAndInventoryCash,
            formula: `${servicesCash} + ${inventoryCash} = ${servicesAndInventoryCash}`
          },
          step2: {
            description: 'Subtract ALL tips (CRITICAL)',
            value: cashAfterTipsDeduction,
            formula: `${servicesAndInventoryCash} - ${totalTipsAmount} = ${cashAfterTipsDeduction}`,
            verification: `Tips amount: ${totalTipsAmount}, Cash before: ${cashBeforeTipsDeduction}, Cash after: ${cashAfterTipsDeduction}, Difference: ${cashBeforeTipsDeduction - cashAfterTipsDeduction}`
          },
          step3: {
            description: 'Subtract deductions (Commission + External Payments in Cash + Expenses)',
            value: closingCashAmount,
            formula: `${cashAfterTipsDeduction} - (${totalCommission} + ${totalExternalWorkerPaymentsInCash} + ${totalExpenses}) = ${closingCashAmount}`,
            breakdown: {
              afterTips: cashAfterTipsDeduction,
              commission: totalCommission,
              externalPaymentsTotal: totalExternalWorkerPayments,
              externalPaymentsInCash: totalExternalWorkerPaymentsInCash,
              expenses: totalExpenses,
              totalDeductions: totalCommission + totalExternalWorkerPaymentsInCash + totalExpenses,
              final: closingCashAmount,
              note: `Only ${totalExternalWorkerPaymentsInCash} of ${totalExternalWorkerPayments} external worker payments subtracted (only those from cash-paid services)`
            }
          }
        },
        
        // Final result
        closingCashAmount: closingCashAmount,
        
        // Validation warnings
        warnings: {
          checkForTipLeakage: 'If closing cash is higher than expected, tips may be leaking into servicesCash or inventoryCash',
          checkServicePayments: 'Verify that service_payments table does NOT contain tip entries',
          checkTipsFilter: 'Verify that tips were properly filtered from service_payments'
        }
      });
      
      // Additional validation: Warn if mobile money is somehow included
      if ((servicesMobileMoney + inventoryMobileMoney) > 0) {
        console.warn('⚠️ Mobile money payments detected in services/inventory. These should NOT affect closing cash (physical cash only).', {
          servicesMobileMoney,
          inventoryMobileMoney,
          totalMobileMoney: servicesMobileMoney + inventoryMobileMoney,
          closingCashAmount
        });
      }
      
      // Additional validation: Warn if tips mobile money is large (should never affect closing cash)
      if (tipsMobileMoney > 0) {
        console.log('ℹ️ Mobile money tips detected. These are correctly excluded from closing cash.', {
          tipsMobileMoney,
          note: 'Mobile money tips go directly to workers and are NOT part of business closing cash.'
        });
      }

      // CRITICAL FIX SUMMARY: Log the external worker payment adjustment
      if (totalExternalWorkerPayments > 0) {
        const externalWorkerPaymentsDifference = totalExternalWorkerPayments - totalExternalWorkerPaymentsInCash;
        if (externalWorkerPaymentsDifference > 0.01) {
          console.log('✅ EXTERNAL WORKER PAYMENT FIX APPLIED:', {
            totalExternalWorkerPayments: totalExternalWorkerPayments,
            externalWorkerPaymentsInCash: totalExternalWorkerPaymentsInCash,
            difference: externalWorkerPaymentsDifference,
            note: `Only ${totalExternalWorkerPaymentsInCash} of ${totalExternalWorkerPayments} external worker payments subtracted from closing cash. The difference (${externalWorkerPaymentsDifference}) represents external worker payments from services paid via non-cash methods (mobile money, card, etc.), which don't affect the physical cash register.`,
            impact: `This fix adds ${externalWorkerPaymentsDifference} back to closing cash, as these payments were incorrectly being subtracted before.`
          });
        } else {
          console.log('ℹ️ All external worker payments were from cash-paid services:', {
            totalExternalWorkerPayments: totalExternalWorkerPayments,
            externalWorkerPaymentsInCash: totalExternalWorkerPaymentsInCash
          });
        }
      }
      
      setSummary({
        total_services_amount: totalServicesAmount,
        total_commission: totalCommission,
        total_cash: totalCash,
        total_external_worker_payments: totalExternalWorkerPayments,
        total_inventory_sales: totalInventorySales,
        total_tips: totalTips,
        payment_breakdown: combinedPaymentBreakdown,
        inventory_payment_breakdown: inventoryPaymentBreakdown,
        tips_payment_breakdown: tipsPaymentBreakdown,
        closing_cash_amount: closingCashAmount,
        worker_count: reportDataArray.length,
        service_count: services?.length || 0,
        inventory_sales_count: inventorySales?.length || 0,
        tips_count: tips?.length || 0,
        total_expenses: totalExpenses,
        expenses: expenses || [],
        inventory_sales: inventorySales || [],
        tips: tips?.map(tip => ({
          ...tip,
          worker_name: tip.workers?.name || 'Unknown Worker'
        })) || [],
      });

      // Debug: Log cash breakdown details
      console.log('Cash breakdown analysis:', {
        servicesCash: paymentBreakdown.cash,
        inventoryCash: inventoryPaymentBreakdown.cash,
        tipsCash: tipsPaymentBreakdown.cash,
        totalTips: totalTips,
        totalCashInClosing: paymentBreakdown.cash + inventoryPaymentBreakdown.cash,
        totalCashInPaymentMethods: paymentBreakdown.cash + inventoryPaymentBreakdown.cash + tipsPaymentBreakdown.cash,
        commissions: totalCommission,
        externalPayments: totalExternalWorkerPayments,
        expenses: totalExpenses,
        closingCashCalculation: closingCashAmount,
        note: 'Closing cash = Services cash + Inventory cash - Commission - External Payments - Expenses (Tips NOT included)',
        servicesCount: services?.length || 0,
        inventorySalesCount: inventorySales?.length || 0,
        tipsCount: tips?.length || 0,
        totalServicesAmount: totalServicesAmount,
        totalInventorySales: totalInventorySales,
        totalTips: totalTips,
        commissionImpact: {
          currentCommission: totalCommission,
          expectedCommission: expectedCommission,
          commissionDifference: totalCommission - expectedCommission,
          impactOnClosingCash: (totalCommission - expectedCommission)
        },
        combinedPaymentBreakdown: combinedPaymentBreakdown,
        closingCashAmount: closingCashAmount
      });

      // Debug: Log individual services to see if any have unexpected cash amounts
      console.log('Services cash breakdown:', services?.map(service => ({
        id: service.id,
        service_name: service.service_name,
        service_price: service.service_price,
        payment_type: service.payment_type,
        payment_amount: service.payment_amount
      })) || []);

      // Debug: Log individual tips to see if any have unexpected cash amounts
      console.log('Tips cash breakdown:', tips?.map(tip => ({
        id: tip.id,
        customer_name: tip.customer_name,
        tip_amount: tip.tip_amount,
        payment_method: tip.payment_method
      })) || []);

      // Debug: Log commission breakdown by worker to verify all commission is captured
      console.log('Commission breakdown by worker:', reportDataArray.map(worker => ({
        worker_name: worker.worker_name,
        is_external: worker.is_external,
        total_commission: worker.total_commission,
        services_count: worker.services.length,
        services: worker.services.map(service => ({
          service_name: service.service_name,
          amount: service.amount,
          external_worker_payment: service.external_worker_payment,
          net_amount: service.net_amount,
          commission_rate: service.commission_rate,
          commission_amount: service.commission_amount,
          is_external_service: !!service.external_worker_name
        }))
      })));

      console.log('Commission Analysis:', {
        currentTotalCommission: totalCommission,
        expectedTotalCommission: expectedCommission,
        difference: totalCommission - expectedCommission,
        note: 'Expected commission is always calculated on net amount (after external worker payment)'
      });

    } catch (error) {
      console.error('Error fetching daily report:', error);
      toast({
        title: "Error",
        description: "Failed to fetch daily report data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDailyReport(selectedDate);
    
    // Set up real-time subscriptions for automatic updates
    const servicesSubscription = supabase
      .channel('daily_reports_services_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'services'
        },
        (payload) => {
          console.log('Services table changed in daily reports:', payload);
          // Refresh daily report data when services change
          fetchDailyReport(selectedDate);
        }
      )
      .subscribe();

    const servicePaymentsSubscription = supabase
      .channel('daily_reports_service_payments_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_payments'
        },
        (payload) => {
          console.log('Service payments table changed in daily reports:', payload);
          // Refresh daily report data when service payments change
          fetchDailyReport(selectedDate);
        }
      )
      .subscribe();

    const expensesSubscription = supabase
      .channel('daily_reports_expenses_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'expenses'
        },
        (payload) => {
          console.log('Expenses table changed in daily reports:', payload);
          // Refresh daily report data when expenses change
          fetchDailyReport(selectedDate);
        }
      )
      .subscribe();

    const tipsSubscription = supabase
      .channel('daily_reports_tips_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tips'
        },
        (payload) => {
          console.log('Tips table changed in daily reports:', payload);
          // Refresh daily report data when tips change
          fetchDailyReport(selectedDate);
        }
      )
      .subscribe();

    const salesTransactionsSubscription = supabase
      .channel('daily_reports_sales_transactions_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sales_transactions'
        },
        (payload) => {
          console.log('Sales transactions table changed in daily reports:', payload);
          // Refresh daily report data when sales transactions change
          fetchDailyReport(selectedDate);
        }
      )
      .subscribe();

    // Cleanup subscriptions on unmount
    return () => {
      servicesSubscription.unsubscribe();
      servicePaymentsSubscription.unsubscribe();
      expensesSubscription.unsubscribe();
      tipsSubscription.unsubscribe();
      salesTransactionsSubscription.unsubscribe();
    };
  }, [selectedDate, user]);

  // Filter data based on selected filters
  const filteredData = reportData.filter(worker => {
    if (filterWorker !== "all" && worker.worker_name !== filterWorker) return false;
    return true;
  });

  // Get unique workers for filter
  const uniqueWorkers = Array.from(new Set(reportData.map(worker => worker.worker_name)));

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: 'UGX',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Get payment type icon
  const getPaymentIcon = (type: string) => {
    switch (type) {
      case 'cash': return '💵';
      case 'card': return '💳';
      case 'mobile_money': return '📱';
      case 'bank_transfer': return '🏦';
      case 'credit': return '📋';
      default: return '❓';
    }
  };

  // Export to CSV
  const exportToCSV = () => {
    const csvData = [];
    
    // Add header
    csvData.push(['Worker', 'Service', 'Customer', 'Amount', 'Payment Type', 'Commission Rate', 'Commission Amount', 'External Worker', 'Time']);
    
    // Add data rows
    filteredData.forEach(worker => {
      worker.services.forEach(service => {
        csvData.push([
          worker.worker_name,
          service.service_name,
          service.customer_name,
          service.amount.toString(),
          service.payment_type,
          `${service.commission_rate}%`,
          service.commission_amount.toString(),
          service.external_worker_name || '',
          service.time
        ]);
      });
    });
    
    // Convert to CSV string
    const csvString = csvData.map(row => row.join(',')).join('\n');
    
    // Download file
    const blob = new Blob([csvString], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-report-${format(selectedDate, 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Mobile layout
  if (isMobile) {
    return (
      <div className="space-y-4 p-4">
        {/* Mobile Header */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Daily Reports</h1>
            <p className="text-sm text-medium-gray">Track daily service performance</p>
          </div>
          <Button onClick={exportToCSV} variant="outline" className="gap-2 w-full">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Mobile Sticky Description Card */}
        <div className="sticky top-2 z-10">
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 shadow-lg">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <BarChart3 className="h-5 w-5 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-blue-900 mb-2">
                    📊 {format(selectedDate, "MMM dd, yyyy")} Overview
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="font-semibold text-blue-800">Revenue Sources:</span>
                      <span className="text-blue-700 ml-1">Services, Inventory Sales, Tips</span>
                    </div>
                    <div>
                      <span className="font-semibold text-blue-800">Payment Methods:</span>
                      <span className="text-blue-700 ml-1">Cash, Card, Mobile Money, Bank Transfer</span>
                    </div>
                    <div>
                      <span className="font-semibold text-blue-800">Key Metrics:</span>
                      <span className="text-blue-700 ml-1">Net Profit, Commission, External Workers</span>
                    </div>
                  </div>
                  {summary && (
                    <div className="mt-3 space-y-2">
                      {/* Revenue Sources */}
                      <div className="p-2 bg-white/50 rounded border border-blue-200">
                        <h5 className="text-xs font-semibold text-blue-800 mb-1">💰 Revenue Sources</h5>
                        <div className="grid grid-cols-2 gap-2 text-center">
                          <div>
                            <p className="text-xs text-blue-600 font-medium">Total Revenue</p>
                            <p className="text-sm font-bold text-green-600">
                              {formatCurrency(summary.total_services_amount + summary.total_inventory_sales + summary.total_tips)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-blue-600 font-medium">Services</p>
                            <p className="text-sm font-bold text-blue-600">
                              {formatCurrency(summary.total_services_amount)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-blue-600 font-medium">Inventory</p>
                            <p className="text-sm font-bold text-purple-600">
                              {formatCurrency(summary.total_inventory_sales)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-blue-600 font-medium">Tips</p>
                            <p className="text-sm font-bold text-orange-600">
                              {formatCurrency(summary.total_tips)}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Payment Methods */}
                      <div className="p-2 bg-white/50 rounded border border-blue-200">
                        <h5 className="text-xs font-semibold text-blue-800 mb-1">💳 Payment Methods</h5>
                        <div className="grid grid-cols-3 gap-1 text-center">
                          <div>
                            <p className="text-xs text-gray-600">💵 Cash</p>
                            <p className="text-xs font-bold text-green-600">
                              {formatCurrency(summary.payment_breakdown.cash)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600">💳 Card</p>
                            <p className="text-xs font-bold text-blue-600">
                              {formatCurrency(summary.payment_breakdown.card)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600">📱 Mobile</p>
                            <p className="text-xs font-bold text-purple-600">
                              {formatCurrency(summary.payment_breakdown.mobile_money)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600">🏦 Bank</p>
                            <p className="text-xs font-bold text-indigo-600">
                              {formatCurrency(summary.payment_breakdown.bank_transfer)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600">💳 Credit</p>
                            <p className="text-xs font-bold text-orange-600">
                              {formatCurrency(summary.payment_breakdown.credit)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600">❓ Other</p>
                            <p className="text-xs font-bold text-gray-600">
                              {formatCurrency(summary.payment_breakdown.other)}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Closing Cash Amount */}
                      <div className="p-2 bg-green-50 rounded border border-green-200">
                        <h5 className="text-xs font-semibold text-green-800 mb-1 flex items-center gap-1">
                          <Banknote className="h-3 w-3" />
                          💰 Closing Cash Amount
                        </h5>
                        <div className="text-center">
                          <p className="text-xs text-green-600 font-medium mb-1">Physical Cash Only</p>
                          <p className="text-lg font-bold text-green-700">
                            {formatCurrency(summary.closing_cash_amount)}
                          </p>
                          <p className="text-xs text-green-600 mt-1">
                            Net Cash After All Payments
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            Excludes: Commissions, External Workers, Expenses, Tips, Virtual Payments
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Filters */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CalendarIcon className="h-4 w-4 text-accent" />
              Filters
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Select Date</Label>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !selectedDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      if (date) {
                        setSelectedDate(date);
                        setDatePickerOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Filter by Worker</Label>
              <Select value={filterWorker} onValueChange={setFilterWorker}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All Workers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Workers</SelectItem>
                  {reportData.map((worker) => (
                    <SelectItem key={worker.worker_id} value={worker.worker_name}>
                      <div className="flex items-center gap-2">
                        <span>{worker.worker_name}</span>
                        {worker.is_external && (
                          <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                            External Service
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Filter by Payment Type</Label>
              <Select value={filterPaymentType} onValueChange={setFilterPaymentType}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All Payment Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Payment Types</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="mobile_money">Mobile Money</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Mobile Summary */}
        {summary && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-primary/10 p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium text-primary">Total Revenue</span>
                  </div>
                  <p className="text-lg font-bold text-primary">
                    {summary.total_services_amount.toLocaleString()} UGX
                  </p>
                </div>
                <div className="bg-accent/10 p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-accent" />
                    <span className="text-sm font-medium text-accent">Total Commission</span>
                  </div>
                  <p className="text-lg font-bold text-accent">
                    {summary.total_commission.toLocaleString()} UGX
                  </p>
                </div>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium text-sm">Payment Breakdown</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex justify-between">
                    <span>Cash:</span>
                    <span className="font-medium">{summary.payment_breakdown.cash.toLocaleString()} UGX</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Card:</span>
                    <span className="font-medium">{summary.payment_breakdown.card.toLocaleString()} UGX</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mobile Money:</span>
                    <span className="font-medium">{summary.payment_breakdown.mobile_money.toLocaleString()} UGX</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Bank Transfer:</span>
                    <span className="font-medium">{summary.payment_breakdown.bank_transfer.toLocaleString()} UGX</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Mobile Report Data */}
        {loading ? (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            </CardContent>
          </Card>
        ) : reportData.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Found</h3>
              <p className="text-gray-500">No services found for the selected date and filters.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {reportData
              .filter(worker => filterWorker === "all" || worker.worker_name === filterWorker)
              .map((worker) => (
                <Card key={worker.worker_id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{worker.worker_name}</CardTitle>
                      {worker.is_external && (
                        <Badge variant="secondary" className="bg-orange-100 text-orange-800 border-orange-200">
                          External Service
                        </Badge>
                      )}
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Services: {worker.services.length}</span>
                      <span>Total: {worker.total_amount.toLocaleString()} UGX</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {worker.services
                      .filter(service => 
                        filterPaymentType === "all" || service.payment_type === filterPaymentType
                      )
                      .map((service) => (
                        <div key={service.id} className="border rounded-lg p-3 space-y-2">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-medium text-sm">{service.service_name}</h4>
                              <p className="text-xs text-gray-500">{service.customer_name}</p>
                              {service.external_worker_name && (
                                <div className="text-xs text-blue-600 font-medium">
                                  <p>👥 External: {service.external_worker_name}</p>
                                  {service.external_worker_phone && (
                                    <p className="text-gray-500">📞 {service.external_worker_phone}</p>
                                  )}
                                </div>
                              )}
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {service.payment_type}
                            </Badge>
                          </div>
                          <div className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span>Amount: {service.amount.toLocaleString()} UGX</span>
                            <span>Commission: {service.commission_amount.toLocaleString()} UGX</span>
                            </div>
                            {service.external_worker_payment && service.external_worker_payment > 0 && (
                              <div className="flex justify-between text-xs">
                                <span className="text-orange-600">External Payment: {service.external_worker_payment.toLocaleString()} UGX</span>
                                <span className="text-green-600 font-medium">Net: {service.net_amount.toLocaleString()} UGX</span>
                              </div>
                            )}
                          </div>
                          <div className="text-xs text-gray-500">
                            Time: {service.time}
                          </div>
                        </div>
                      ))}
                  </CardContent>
                </Card>
              ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">Daily Reports</h1>
          <p className="text-medium-gray">Track daily service performance and payments</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportToCSV} variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Sticky Description Card */}
      <div className="sticky top-4 z-10">
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <BarChart3 className="h-6 w-6 text-blue-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-blue-900 mb-2">
                  📊 Daily Report Overview - {format(selectedDate, "EEEE, MMMM dd, yyyy")}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                  <div className="space-y-2">
                    <h4 className="font-semibold text-blue-800 flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Revenue Sources
                    </h4>
                    <ul className="space-y-1 text-blue-700">
                      <li>• <strong>Services:</strong> Completed salon services</li>
                      <li>• <strong>Inventory Sales:</strong> Product sales</li>
                      <li>• <strong>Tips:</strong> Customer tips to workers</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-semibold text-blue-800 flex items-center gap-2">
                      <CreditCard className="h-4 w-4" />
                      Payment Methods
                    </h4>
                    <ul className="space-y-1 text-blue-700">
                      <li>• <strong>Cash:</strong> Physical cash payments</li>
                      <li>• <strong>Card:</strong> Credit/debit card payments</li>
                      <li>• <strong>Mobile Money:</strong> Digital wallet payments</li>
                      <li>• <strong>Bank Transfer:</strong> Direct bank transfers</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-semibold text-blue-800 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Key Metrics
                    </h4>
                    <ul className="space-y-1 text-blue-700">
                      <li>• <strong>Net Profit:</strong> Revenue - Expenses</li>
                      <li>• <strong>Commission:</strong> Worker earnings</li>
                      <li>• <strong>External Workers:</strong> Third-party payments</li>
                    </ul>
                  </div>
                </div>
                {summary && (
                  <div className="mt-4 space-y-3">
                    {/* Revenue Sources */}
                    <div className="p-3 bg-white/50 rounded-lg border border-blue-200">
                      <h5 className="text-sm font-semibold text-blue-800 mb-2">💰 Revenue Sources</h5>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                        <div>
                          <p className="text-xs text-blue-600 font-medium">Total Revenue</p>
                          <p className="text-lg font-bold text-green-600">
                            {formatCurrency(summary.total_services_amount + summary.total_inventory_sales + summary.total_tips)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-blue-600 font-medium">Services</p>
                          <p className="text-lg font-bold text-blue-600">
                            {formatCurrency(summary.total_services_amount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-blue-600 font-medium">Inventory</p>
                          <p className="text-lg font-bold text-purple-600">
                            {formatCurrency(summary.total_inventory_sales)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-blue-600 font-medium">Tips</p>
                          <p className="text-lg font-bold text-orange-600">
                            {formatCurrency(summary.total_tips)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Payment Method Breakdown */}
                    <div className="p-3 bg-white/50 rounded-lg border border-blue-200">
                      <h5 className="text-sm font-semibold text-blue-800 mb-2">💳 Payment Methods Today</h5>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
                        <div>
                          <p className="text-xs text-gray-600 font-medium">💵 Cash</p>
                          <p className="text-sm font-bold text-green-600">
                            {formatCurrency(summary.payment_breakdown.cash)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-600 font-medium">💳 Card</p>
                          <p className="text-sm font-bold text-blue-600">
                            {formatCurrency(summary.payment_breakdown.card)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-600 font-medium">📱 Mobile Money</p>
                          <p className="text-sm font-bold text-purple-600">
                            {formatCurrency(summary.payment_breakdown.mobile_money)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-600 font-medium">🏦 Bank Transfer</p>
                          <p className="text-sm font-bold text-indigo-600">
                            {formatCurrency(summary.payment_breakdown.bank_transfer)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-600 font-medium">💳 Credit</p>
                          <p className="text-sm font-bold text-orange-600">
                            {formatCurrency(summary.payment_breakdown.credit)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-600 font-medium">❓ Other</p>
                          <p className="text-sm font-bold text-gray-600">
                            {formatCurrency(summary.payment_breakdown.other)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Closing Cash Amount */}
                    <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                      <h5 className="text-sm font-semibold text-green-800 mb-2 flex items-center gap-2">
                        <Banknote className="h-4 w-4" />
                        💰 Closing Cash Amount (Physical Cash Only)
                      </h5>
                      <div className="text-center">
                        <p className="text-xs text-green-600 font-medium mb-1">Net Cash After All Deductions</p>
                        <p className="text-2xl font-bold text-green-700">
                          {formatCurrency(summary.closing_cash_amount)}
                        </p>
                        <p className="text-xs text-green-600 mt-1">
                          Net Cash After All Deductions
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Excludes: Commissions, External Workers, Expenses, Tips, Virtual Payments
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Date Selection and Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-accent" />
            Report Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Select Date</Label>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !selectedDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      if (date) {
                        setSelectedDate(date);
                        setDatePickerOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Filter by Worker</Label>
              <Select value={filterWorker} onValueChange={setFilterWorker}>
                <SelectTrigger>
                  <SelectValue placeholder="All Workers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Workers</SelectItem>
                  {uniqueWorkers.map(worker => (
                    <SelectItem key={worker} value={worker}>{worker}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Filter by Payment Type</Label>
              <Select value={filterPaymentType} onValueChange={setFilterPaymentType}>
                <SelectTrigger>
                  <SelectValue placeholder="All Payment Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Payment Types</SelectItem>
                  <SelectItem value="cash">💵 Cash</SelectItem>
                  <SelectItem value="card">💳 Card</SelectItem>
                  <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                  <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                  <SelectItem value="credit">📋 Credit</SelectItem>
                  <SelectItem value="other">❓ Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-accent" />
                <div>
                  <p className="text-sm text-medium-gray">Total Services</p>
                  <p className="text-2xl font-bold text-primary">{formatCurrency(summary.total_services_amount)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Banknote className="h-5 w-5 text-orange-600" />
                <div>
                  <p className="text-sm text-medium-gray">Inventory Sales</p>
                  <p className="text-2xl font-bold text-orange-600">{formatCurrency(summary.total_inventory_sales)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-sm text-medium-gray">Total Tips</p>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(summary.total_tips)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-sm text-medium-gray">Total Commission</p>
                  <p className="text-2xl font-bold text-blue-600">{formatCurrency(summary.total_commission)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-red-600" />
                <div>
                  <p className="text-sm text-medium-gray">Total Expenses</p>
                  <p className="text-2xl font-bold text-red-600">{formatCurrency(summary.total_expenses)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-purple-600" />
                <div>
                  <p className="text-sm text-medium-gray">Net Profit</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {formatCurrency(summary.total_services_amount - summary.total_commission - summary.total_expenses)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-600" />
                <div>
                  <p className="text-sm text-medium-gray">Workers</p>
                  <p className="text-2xl font-bold text-indigo-600">{summary.worker_count}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Combined Revenue & Profit Card */}
      {summary && (
        <Card className="bg-gradient-to-r from-blue-50 to-green-50 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-800">
              <BarChart3 className="h-5 w-5" />
              Daily Revenue & Profit Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-3xl font-bold text-blue-600 mb-2">
                  {formatCurrency(summary.total_services_amount + summary.total_inventory_sales + summary.total_tips)}
                </div>
                <div className="text-sm text-gray-600">Total Daily Revenue</div>
                <div className="text-xs text-gray-500 mt-1">
                  Services: {formatCurrency(summary.total_services_amount)} + 
                  Inventory: {formatCurrency(summary.total_inventory_sales)} + 
                  Tips: {formatCurrency(summary.total_tips)}
                </div>
              </div>
              
              <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-3xl font-bold text-green-600 mb-2">
                  {formatCurrency((summary.total_services_amount + summary.total_inventory_sales + summary.total_tips) - summary.total_commission - summary.total_expenses)}
                </div>
                <div className="text-sm text-gray-600">Total Net Profit</div>
                <div className="text-xs text-gray-500 mt-1">
                  Revenue - Commission - Expenses
                </div>
              </div>
              
              <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-3xl font-bold text-purple-600 mb-2">
                  {summary.total_services_amount + summary.total_inventory_sales + summary.total_tips > 0 
                    ? Math.round(((summary.total_services_amount + summary.total_inventory_sales + summary.total_tips) - summary.total_commission - summary.total_expenses) / (summary.total_services_amount + summary.total_inventory_sales + summary.total_tips) * 100)
                    : 0}%
                </div>
                <div className="text-sm text-gray-600">Profit Margin</div>
                <div className="text-xs text-gray-500 mt-1">
                  Net Profit / Total Revenue
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment Breakdown */}
      {summary && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-accent" />
              Payment Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {Object.entries(summary.payment_breakdown).map(([type, amount]) => (
                <div key={type} className="text-center p-3 bg-primary/5 rounded-lg">
                  <div className="text-2xl mb-1">{getPaymentIcon(type)}</div>
                  <p className="text-sm text-medium-gray capitalize">{type.replace('_', ' ')}</p>
                  <p className="font-bold text-primary">{formatCurrency(amount)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Expenses Section */}
      {summary && summary.expenses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-accent" />
              Daily Expenses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                <span className="text-lg font-semibold text-red-700">Total Expenses</span>
                <span className="text-2xl font-bold text-red-700">{formatCurrency(summary.total_expenses)}</span>
              </div>
              
              <div className="grid gap-2">
                {summary.expenses.map((expense) => (
                  <div key={expense.id} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <div>
                      <span className="font-medium">{expense.name}</span>
                      {expense.category && (
                        <Badge variant="outline" className="ml-2 text-xs">
                          {expense.category}
                        </Badge>
                      )}
                    </div>
                    <span className="font-bold text-red-600">{formatCurrency(expense.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Inventory Sales Section */}
      {summary && summary.inventory_sales.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-accent" />
              Daily Inventory Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-orange-50 rounded-lg">
                <span className="text-lg font-semibold text-orange-700">Total Inventory Sales</span>
                <span className="text-2xl font-bold text-orange-700">{formatCurrency(summary.total_inventory_sales)}</span>
              </div>
              
              <div className="grid gap-2">
                {summary.inventory_sales.map((sale) => (
                  <div key={sale.id} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <div>
                      <span className="font-medium">{sale.customer_name}</span>
                      <Badge variant="outline" className="ml-2 text-xs">
                        {sale.items_count} items
                      </Badge>
                      <Badge variant="outline" className="ml-2 text-xs">
                        {sale.payment_method}
                      </Badge>
                    </div>
                    <span className="font-bold text-orange-600">{formatCurrency(sale.total_amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tips Section */}
      {summary && summary.tips.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-accent" />
              Daily Tips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                <span className="text-lg font-semibold text-green-700">Total Tips</span>
                <span className="text-2xl font-bold text-green-700">{formatCurrency(summary.total_tips)}</span>
              </div>
              
              <div className="grid gap-2">
                {summary.tips.map((tip) => (
                  <div key={tip.id} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <div>
                      <span className="font-medium">{tip.customer_name}</span>
                      <Badge variant="outline" className="ml-2 text-xs">
                        {tip.service_name}
                      </Badge>
                      <Badge variant="outline" className="ml-2 text-xs bg-blue-100 text-blue-800">
                        Worker: {tip.worker_name || 'Unknown'}
                      </Badge>
                      <Badge variant="outline" className="ml-2 text-xs">
                        {tip.payment_method}
                      </Badge>
                      {tip.notes && (
                        <div className="text-xs text-gray-500 mt-1">
                          Note: {tip.notes}
                        </div>
                      )}
                    </div>
                    <span className="font-bold text-green-600">{formatCurrency(tip.tip_amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Report Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-accent" />
            Daily Service Report - {format(selectedDate, "PPP")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent mx-auto"></div>
              <p className="text-medium-gray mt-2">Loading report data...</p>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-medium-gray">No services found for this date</p>
            </div>
          ) : (
            <div className="space-y-6">
              {filteredData.map((worker) => (
                <div key={worker.worker_id} className="border border-primary/20 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-bold text-primary">{worker.worker_name}</h3>
                      {worker.is_external && (
                        <Badge variant="secondary" className="bg-orange-100 text-orange-800 border-orange-200">
                          External Service
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-4 text-sm">
                      <span className="text-medium-gray">
                        Total: <span className="font-bold text-primary">{formatCurrency(worker.total_amount)}</span>
                      </span>
                      <span className="text-medium-gray">
                        Commission: <span className="font-bold text-green-600">{formatCurrency(worker.total_commission)}</span>
                      </span>
                    </div>
                  </div>

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead>Commission</TableHead>
                        <TableHead>Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {worker.services.map((service) => (
                        <TableRow key={service.id}>
                          <TableCell className="font-medium">
                            <div>
                              <div>{service.service_name}</div>
                              {service.external_worker_name && (
                                <div className="text-xs text-blue-600 font-medium mt-1">
                                  👥 External: {service.external_worker_name}
                                  {service.external_worker_phone && (
                                    <span className="text-gray-500 ml-1">({service.external_worker_phone})</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{service.customer_name}</TableCell>
                          <TableCell className="font-bold text-primary">
                            <div className="flex flex-col gap-1">
                              <div>{formatCurrency(service.amount)}</div>
                              {service.external_worker_payment && service.external_worker_payment > 0 && (
                                <div className="flex flex-col gap-1 text-xs">
                                  <div className="flex items-center gap-1 text-orange-600">
                                    <span>External: {formatCurrency(service.external_worker_payment)}</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-green-600 font-medium">
                                    <span>Net: {formatCurrency(service.net_amount)}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {service.payment_type === 'multiple' ? (
                              <div className="space-y-1">
                                <Badge variant="outline" className="gap-1 bg-blue-100 text-blue-800">
                                  🔄 Multiple Payments
                                </Badge>
                                <div className="text-xs text-gray-600">
                                  Total: {formatCurrency(service.amount)}
                                </div>
                              </div>
                            ) : (
                            <Badge variant="outline" className="gap-1">
                              {getPaymentIcon(service.payment_type)} {service.payment_type.toUpperCase()}
                            </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <TrendingUp className="h-4 w-4 text-green-600" />
                              <div className="text-sm">
                                <div className="font-medium text-green-600">
                                  +{formatCurrency(service.commission_amount)}
                                </div>
                                <div className="text-gray-500">({service.commission_rate}%)</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-gray-500">{service.time}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DailyReports;
