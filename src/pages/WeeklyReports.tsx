import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { 
  CalendarIcon, 
  Download, 
  DollarSign, 
  TrendingUp, 
  Banknote, 
  Users, 
  ShoppingBag, 
  Gift,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  PiggyBank,
  List
} from "lucide-react";
import { format, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, addWeeks, subWeeks } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

interface DailySummary {
  date: string;
  dayName: string;
  totalServices: number;
  totalInventory: number;
  totalTips: number;
  totalRevenue: number;
  closingCash: number;
  totalCommission: number;
  totalExpenses: number;
  netProfit: number;
  serviceCount: number;
  inventorySalesCount: number;
  tipsCount: number;
  workerCount: number;
}

interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  totalRevenue: number;
  totalClosingCash: number;
  totalCommission: number;
  totalExpenses: number;
  totalNetProfit: number;
  totalServices: number;
  totalInventory: number;
  totalTips: number;
  averageDailyRevenue: number;
  averageDailyCash: number;
  bestDay: string;
  worstDay: string;
  dailySummaries: DailySummary[];
}

const WeeklyReports: React.FC = () => {
  const [selectedWeek, setSelectedWeek] = useState<Date>(new Date());
  const [weeklyData, setWeeklyData] = useState<WeeklySummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Fetch weekly data
  const fetchWeeklyData = async (weekStart: Date) => {
    if (!user) return;

    setLoading(true);
    try {
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 }); // Monday start
      const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
      
      const dailySummaries: DailySummary[] = [];
      let totalRevenue = 0;
      let totalClosingCash = 0;
      let totalCommission = 0;
      let totalExternalWorkerPayments = 0;
      let totalExpenses = 0;
      let totalServices = 0;
      let totalInventory = 0;
      let totalTips = 0;
      let totalServiceCount = 0;
      let totalInventorySalesCount = 0;
      let totalTipsCount = 0;
      let totalWorkerCount = 0;

      // Fetch all data for the entire week in parallel (much faster!)
      const [servicesResponse, inventorySalesResponse, tipsResponse, expensesResponse] = await Promise.all([
        // Fetch all services for the week
        supabase
          .from('services' as any)
          .select('id, service_price, commission_rate, external_worker_payment, payment_type, date_time, workers(commission_rate)')
          .gte('date_time', weekStart.toISOString())
          .lte('date_time', weekEnd.toISOString())
          .eq('status', 'completed'),
        
        // Fetch all inventory sales for the week
        supabase
          .from('sales_transactions' as any)
          .select('id, total_amount, payment_method, created_at')
          .gte('created_at', weekStart.toISOString())
          .lte('created_at', weekEnd.toISOString())
          .eq('status', 'completed'),
        
        // Fetch all tips for the week
        supabase
          .from('tips' as any)
          .select('tip_amount, payment_method, tip_date')
          .gte('tip_date', format(weekStart, 'yyyy-MM-dd'))
          .lte('tip_date', format(weekEnd, 'yyyy-MM-dd')),
        
        // Fetch all expenses for the week
        supabase
          .from('expenses' as any)
          .select('amount, created_at')
          .gte('created_at', weekStart.toISOString())
          .lte('created_at', weekEnd.toISOString())
      ]);

      const services = servicesResponse.data || [];
      const inventorySales = inventorySalesResponse.data || [];
      const tips = tipsResponse.data || [];
      const expenses = expensesResponse.data || [];

      console.log('Weekly data fetched:', {
        servicesCount: services.length,
        inventorySalesCount: inventorySales.length,
        tipsCount: tips.length,
        expensesCount: expenses.length
      });

      // Fetch service payments for all services in the week
      const serviceIds = services.map(s => s.id).filter(Boolean);
      let servicePayments: any[] = [];
      
      if (serviceIds.length > 0) {
        const { data: payments } = await supabase
          .from('service_payments' as any)
          .select('service_id, payment_method, amount')
          .in('service_id', serviceIds);
        servicePayments = payments || [];
      }

      // Fetch sales payments for all sales in the week
      const inventorySaleIds = inventorySales.map(sale => sale.id).filter(Boolean);
      let salesPayments: any[] = [];
      
      if (inventorySaleIds.length > 0) {
        const { data: payments } = await supabase
          .from('sales_payments' as any)
          .select('sale_id, payment_method, amount')
          .in('sale_id', inventorySaleIds);
        salesPayments = payments || [];
      }

      // Process each day
      for (const day of days) {
        const year = day.getFullYear();
        const month = day.getMonth();
        const dayOfMonth = day.getDate();
        
        const startOfDay = new Date(year, month, dayOfMonth, 0, 0, 0, 0);
        const endOfDay = new Date(year, month, dayOfMonth, 23, 59, 59, 999);
        const selectedDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;

        // Filter data for this specific day
        const dayServices = services.filter(service => {
          const serviceDate = new Date(service.date_time);
          return serviceDate >= startOfDay && serviceDate <= endOfDay;
        });

        const dayInventorySales = inventorySales.filter(sale => {
          const saleDate = new Date(sale.created_at);
          return saleDate >= startOfDay && saleDate <= endOfDay;
        });

        const dayTips = tips.filter(tip => tip.tip_date === selectedDateStr);

        const dayExpenses = expenses.filter(expense => {
          const expenseDate = new Date(expense.created_at);
          return expenseDate >= startOfDay && expenseDate <= endOfDay;
        });

        // Calculate daily totals
        const dayServicesTotal = dayServices.reduce((sum, service) => sum + (service.service_price || 0), 0);
        const dayInventoryTotal = dayInventorySales.reduce((sum, sale) => sum + (sale.total_amount || 0), 0);
        const dayTipsTotal = dayTips.reduce((sum, tip) => sum + (tip.tip_amount || 0), 0);
        const dayExpensesTotal = dayExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
        const dayRevenue = dayServicesTotal + dayInventoryTotal + dayTipsTotal;

        // Calculate commission
        const dayCommission = dayServices.reduce((sum, service) => {
          const externalWorkerPayment = service.external_worker_payment || 0;
          const netAmount = service.service_price - externalWorkerPayment;
          const commissionRate = service.commission_rate ?? service.workers?.commission_rate ?? 0;
          return sum + ((netAmount * commissionRate) / 100);
        }, 0);

        // Calculate cash payments (matching Daily Reports logic exactly)
        let servicesCash = 0;
        let inventoryCash = 0;
        let dailyExternalWorkerPayments = 0;

        // Services cash and external worker payments
        dayServices.forEach(service => {
          const externalWorkerPayment = service.external_worker_payment || 0;
          dailyExternalWorkerPayments += externalWorkerPayment;

          if (service.payment_type === 'multiple' && servicePayments) {
            const servicePaymentMethods = servicePayments.filter(sp => sp.service_id === service.id);
            servicePaymentMethods.forEach(payment => {
              if (payment.payment_method === 'cash') {
                servicesCash += payment.amount || 0;
              }
            });
          } else if (service.payment_type === 'cash') {
            servicesCash += service.service_price;
          }
        });

        // Inventory cash
        dayInventorySales.forEach(sale => {
          if (sale.payment_method === 'multiple' && salesPayments) {
            const salePaymentMethods = salesPayments.filter(sp => sp.sale_id === sale.id);
            salePaymentMethods.forEach(payment => {
              if (payment.payment_method === 'cash') {
                inventoryCash += payment.amount || 0;
              }
            });
          } else if (sale.payment_method === 'cash') {
            inventoryCash += sale.total_amount;
          }
        });

        // Calculate closing cash exactly like Daily Reports: (services cash + inventory cash) - commission - external worker payments - expenses
        const closingCash = (servicesCash + inventoryCash) - dayCommission - dailyExternalWorkerPayments - dayExpensesTotal;
        const netProfit = dayRevenue - dayCommission - dayExpensesTotal;

        const dailySummary: DailySummary = {
          date: day.toISOString().split('T')[0],
          dayName: format(day, 'EEEE'),
          totalServices: dayServicesTotal,
          totalInventory: dayInventoryTotal,
          totalTips: dayTipsTotal,
          totalRevenue: dayRevenue,
          closingCash: closingCash,
          totalCommission: dayCommission,
          totalExpenses: dayExpensesTotal,
          netProfit: netProfit,
          serviceCount: dayServices.length,
          inventorySalesCount: dayInventorySales.length,
          tipsCount: dayTips.length,
          workerCount: new Set(dayServices.map(s => s.staff_member_id).filter(Boolean)).size || 0,
        };

        dailySummaries.push(dailySummary);

        // Add to totals
        totalRevenue += dayRevenue;
        totalClosingCash += closingCash;
        totalCommission += dayCommission;
        totalExternalWorkerPayments += dailyExternalWorkerPayments;
        totalExpenses += dayExpensesTotal;
        totalServices += dayServicesTotal;
        totalInventory += dayInventoryTotal;
        totalTips += dayTipsTotal;
        totalServiceCount += dailySummary.serviceCount;
        totalInventorySalesCount += dailySummary.inventorySalesCount;
        totalTipsCount += dailySummary.tipsCount;
      }

      // Find best and worst days
      const bestDay = dailySummaries.reduce((best, current) => 
        current.totalRevenue > best.totalRevenue ? current : best
      );
      const worstDay = dailySummaries.reduce((worst, current) => 
        current.totalRevenue < worst.totalRevenue ? current : worst
      );

      const weeklySummary: WeeklySummary = {
        weekStart: weekStart.toISOString().split('T')[0],
        weekEnd: weekEnd.toISOString().split('T')[0],
        totalRevenue,
        totalClosingCash,
        totalCommission,
        totalExpenses,
        totalNetProfit: totalRevenue - totalCommission - totalExpenses,
        totalServices,
        totalInventory,
        totalTips,
        averageDailyRevenue: totalRevenue / 7,
        averageDailyCash: totalClosingCash / 7,
        bestDay: bestDay.dayName,
        worstDay: worstDay.dayName,
        dailySummaries,
      };

      setWeeklyData(weeklySummary);
    } catch (error) {
      console.error('Error fetching weekly data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch weekly data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Export to CSV
  const exportToCSV = () => {
    if (!weeklyData) return;

    const headers = [
      'Date',
      'Day',
      'Services Revenue',
      'Inventory Revenue', 
      'Tips',
      'Total Revenue',
      'Closing Cash',
      'Commission',
      'Expenses',
      'Net Profit',
      'Services Count',
      'Inventory Sales Count',
      'Tips Count'
    ];

    const csvContent = [
      headers.join(','),
      ...weeklyData.dailySummaries.map(day => [
        day.date,
        day.dayName,
        day.totalServices,
        day.totalInventory,
        day.totalTips,
        day.totalRevenue,
        day.closingCash,
        day.totalCommission,
        day.totalExpenses,
        day.netProfit,
        day.serviceCount,
        day.inventorySalesCount,
        day.tipsCount
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weekly-report-${weeklyData.weekStart}-to-${weeklyData.weekEnd}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: 'UGX',
    }).format(amount);
  };

  // Navigation
  const goToPreviousWeek = () => {
    const newWeek = subWeeks(selectedWeek, 1);
    setSelectedWeek(newWeek);
    fetchWeeklyData(startOfWeek(newWeek, { weekStartsOn: 1 }));
  };

  const goToNextWeek = () => {
    const newWeek = addWeeks(selectedWeek, 1);
    setSelectedWeek(newWeek);
    fetchWeeklyData(startOfWeek(newWeek, { weekStartsOn: 1 }));
  };

  const goToCurrentWeek = () => {
    const now = new Date();
    setSelectedWeek(now);
    fetchWeeklyData(startOfWeek(now, { weekStartsOn: 1 }));
  };

  useEffect(() => {
    fetchWeeklyData(startOfWeek(selectedWeek, { weekStartsOn: 1 }));
  }, []);

  if (loading) {
    return (
      <div className="container mx-auto p-4">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-gray-600">Loading weekly data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-2">
            <BarChart3 className="h-8 w-8 text-primary" />
            Weekly Performance Report
          </h1>
          <p className="text-gray-600 mt-1">
            Track your weekly progress and plan your banking
          </p>
        </div>
        
        <div className="flex items-center gap-2 relative z-10">
          <Button
            variant="outline"
            size="sm"
            onClick={goToPreviousWeek}
            disabled={loading}
          >
            ← Previous
          </Button>
          
          <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "w-[200px] justify-start text-left font-normal",
                  !selectedWeek && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {selectedWeek ? format(selectedWeek, "MMM dd, yyyy") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 z-[100]" align="end" side="bottom" sideOffset={10} avoidCollisions={true}>
              <Calendar
                mode="single"
                selected={selectedWeek}
                onSelect={(date) => {
                  if (date) {
                    setSelectedWeek(date);
                    fetchWeeklyData(startOfWeek(date, { weekStartsOn: 1 }));
                    setDatePickerOpen(false);
                  }
                }}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          
          <Button
            variant="outline"
            size="sm"
            onClick={goToNextWeek}
            disabled={loading}
          >
            Next →
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={goToCurrentWeek}
            disabled={loading}
          >
            Today
          </Button>
        </div>
      </div>

      {weeklyData && (
        <>
          {/* Weekly Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-blue-600">Total Revenue</p>
                    <p className="text-2xl font-bold text-blue-700">
                      {formatCurrency(weeklyData.totalRevenue)}
                    </p>
                    <p className="text-xs text-blue-600 mt-1">
                      Avg: {formatCurrency(weeklyData.averageDailyRevenue)}/day
                    </p>
                  </div>
                  <DollarSign className="h-8 w-8 text-blue-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-600">Closing Cash</p>
                    <p className="text-2xl font-bold text-green-700">
                      {formatCurrency(weeklyData.totalClosingCash)}
                    </p>
                    <p className="text-xs text-green-600 mt-1">
                      Avg: {formatCurrency(weeklyData.averageDailyCash)}/day
                    </p>
                  </div>
                  <Banknote className="h-8 w-8 text-green-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-purple-600">Net Profit</p>
                    <p className="text-2xl font-bold text-purple-700">
                      {formatCurrency(weeklyData.totalNetProfit)}
                    </p>
                    <p className="text-xs text-purple-600 mt-1">
                      {((weeklyData.totalNetProfit / weeklyData.totalRevenue) * 100).toFixed(1)}% margin
                    </p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-purple-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-orange-600">Best Day</p>
                    <p className="text-lg font-bold text-orange-700">
                      {weeklyData.bestDay}
                    </p>
                    <p className="text-xs text-orange-600 mt-1">
                      {formatCurrency(weeklyData.dailySummaries.find(d => d.dayName === weeklyData.bestDay)?.totalRevenue || 0)}
                    </p>
                  </div>
                  <Target className="h-8 w-8 text-orange-500" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Revenue Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Weekly Revenue Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <ShoppingBag className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-blue-600">Services</p>
                  <p className="text-xl font-bold text-blue-700">
                    {formatCurrency(weeklyData.totalServices)}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    {weeklyData.totalServiceCount} transactions
                  </p>
                </div>
                
                <div className="text-center p-4 bg-orange-50 rounded-lg">
                  <Users className="h-8 w-8 text-orange-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-orange-600">Inventory</p>
                  <p className="text-xl font-bold text-orange-700">
                    {formatCurrency(weeklyData.totalInventory)}
                  </p>
                  <p className="text-xs text-orange-600 mt-1">
                    {weeklyData.totalInventorySalesCount} sales
                  </p>
                </div>
                
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <Gift className="h-8 w-8 text-green-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-green-600">Tips</p>
                  <p className="text-xl font-bold text-green-700">
                    {formatCurrency(weeklyData.totalTips)}
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    {weeklyData.totalTipsCount} tips
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Daily Breakdown Table */}
          <Card className="mt-12">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <List className="h-5 w-5 text-primary" />
                  Daily Performance Breakdown
                </CardTitle>
                <Button onClick={exportToCSV} size="sm" variant="outline">
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="space-y-4">
                  {weeklyData.dailySummaries.map((day, index) => (
                    <div key={day.date} className="p-4 border rounded-lg bg-gray-50">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-gray-900">{day.dayName}</h3>
                          <p className="text-sm text-gray-600">{format(new Date(day.date), 'MMM dd')}</p>
                        </div>
                        <Badge variant={day.totalRevenue > weeklyData.averageDailyRevenue ? "default" : "secondary"}>
                          {day.totalRevenue > weeklyData.averageDailyRevenue ? (
                            <ArrowUpRight className="h-3 w-3 mr-1" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3 mr-1" />
                          )}
                          {formatCurrency(day.totalRevenue)}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-gray-600">Closing Cash</p>
                          <p className="font-semibold text-green-600">{formatCurrency(day.closingCash)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Net Profit</p>
                          <p className="font-semibold text-purple-600">{formatCurrency(day.netProfit)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Services</p>
                          <p className="font-semibold">{formatCurrency(day.totalServices)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Inventory</p>
                          <p className="font-semibold">{formatCurrency(day.totalInventory)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Day</TableHead>
                      <TableHead>Services</TableHead>
                      <TableHead>Inventory</TableHead>
                      <TableHead>Tips</TableHead>
                      <TableHead>Total Revenue</TableHead>
                      <TableHead>Closing Cash</TableHead>
                      <TableHead>Commission</TableHead>
                      <TableHead>Expenses</TableHead>
                      <TableHead>Net Profit</TableHead>
                      <TableHead>Transactions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {weeklyData.dailySummaries.map((day, index) => (
                      <TableRow key={day.date}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{day.dayName}</div>
                            <div className="text-sm text-gray-500">
                              {format(new Date(day.date), 'MMM dd')}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{formatCurrency(day.totalServices)}</TableCell>
                        <TableCell>{formatCurrency(day.totalInventory)}</TableCell>
                        <TableCell>{formatCurrency(day.totalTips)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{formatCurrency(day.totalRevenue)}</span>
                            {day.totalRevenue > weeklyData.averageDailyRevenue ? (
                              <ArrowUpRight className="h-4 w-4 text-green-500" />
                            ) : (
                              <ArrowDownRight className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-semibold text-green-600">
                            {formatCurrency(day.closingCash)}
                          </span>
                        </TableCell>
                        <TableCell>{formatCurrency(day.totalCommission)}</TableCell>
                        <TableCell>{formatCurrency(day.totalExpenses)}</TableCell>
                        <TableCell>
                          <span className="font-semibold text-purple-600">
                            {formatCurrency(day.netProfit)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div>S: {day.serviceCount}</div>
                            <div>I: {day.inventorySalesCount}</div>
                            <div>T: {day.tipsCount}</div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Banking Summary */}
          <Card className="bg-gradient-to-r from-green-50 to-blue-50 border-green-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-700">
                <PiggyBank className="h-5 w-5" />
                Banking Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-semibold text-gray-900 mb-3">Weekly Cash to Bank</h4>
                  <div className="text-3xl font-bold text-green-600 mb-2">
                    {formatCurrency(weeklyData.totalClosingCash)}
                  </div>
                  <p className="text-sm text-gray-600">
                    Total physical cash collected this week
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 mb-3">Daily Average</h4>
                  <div className="text-3xl font-bold text-blue-600 mb-2">
                    {formatCurrency(weeklyData.averageDailyCash)}
                  </div>
                  <p className="text-sm text-gray-600">
                    Average daily cash collection
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default WeeklyReports;
