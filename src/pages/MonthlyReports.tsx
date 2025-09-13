import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Download, DollarSign, Users, TrendingUp, BarChart3, FileText, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

interface MonthlyReportData {
  month: string;
  total_revenue: number;
  total_services: number;
  total_customers: number;
  average_service_value: number;
  top_services: Array<{
    service_name: string;
    count: number;
    revenue: number;
  }>;
  payment_breakdown: {
    cash: number;
    card: number;
    mobile_money: number;
    bank_transfer: number;
    credit: number;
    other: number;
  };
  worker_performance: Array<{
    worker_name: string;
    services_count: number;
    total_revenue: number;
    commission_earned: number;
  }>;
}

const MonthlyReports: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [reportData, setReportData] = useState<MonthlyReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Fetch monthly report data
  const fetchMonthlyReport = useCallback(async (date: Date) => {
    if (!user) return;

    setLoading(true);
    setReportData(null); // Clear previous data
    try {
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);

      // Fetch services for the month
      const { data: services, error: servicesError } = await supabase
        .from('services')
        .select(`
          id,
          service_name,
          service_price,
          created_at,
          customer_id,
          staff_member_id,
          payment_type,
          payment_amount,
          payment_status
        `)
        .gte('created_at', startOfMonth.toISOString())
        .lte('created_at', endOfMonth.toISOString())
        .eq('status', 'completed') as any;

      if (servicesError) throw servicesError;
      console.log('Fetched services:', services?.length || 0);

      // Fetch workers data to get names
      const { data: workers, error: workersError } = await supabase
        .from('workers')
        .select('id, name');

      if (workersError) throw workersError;
      console.log('Fetched workers:', workers?.length || 0);

      // Create worker ID to name mapping
      const workerMap = new Map(workers.map(worker => [worker.id, worker.name]));

      // Calculate report data
      const totalRevenue = services.reduce((sum, service) => sum + service.service_price, 0);
      const totalServices = services.length;
      const uniqueCustomers = new Set(services.map(s => s.customer_id)).size;
      const averageServiceValue = totalServices > 0 ? totalRevenue / totalServices : 0;

      // Payment breakdown - calculate from actual payment data
      const paymentBreakdown = services.reduce((acc, service) => {
        const paymentType = service.payment_type || 'cash'; // Default to cash if not set
        const amount = service.payment_amount || service.service_price; // Use payment_amount if available, otherwise service_price
        
        if (!acc[paymentType]) {
          acc[paymentType] = 0;
        }
        acc[paymentType] += amount;
        
        return acc;
      }, {
        cash: 0,
        card: 0,
        mobile_money: 0,
        bank_transfer: 0,
        credit: 0,
        other: 0
      });

      // Top services
      const serviceCounts = services.reduce((acc, service) => {
        const key = service.service_name;
        if (!acc[key]) {
          acc[key] = { count: 0, revenue: 0 };
        }
        acc[key].count++;
        acc[key].revenue += service.service_price;
        return acc;
      }, {} as Record<string, { count: number; revenue: number }>);

      const topServices = Object.entries(serviceCounts)
        .map(([name, data]) => ({ service_name: name, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

      // Worker performance with proper names
      const workerStats = services.reduce((acc, service) => {
        const workerId = service.staff_member_id || 'unknown';
        const workerName = workerMap.get(workerId) || `Worker ${workerId}`;
        if (!acc[workerName]) {
          acc[workerName] = { services_count: 0, total_revenue: 0, commission_earned: 0 };
        }
        acc[workerName].services_count++;
        acc[workerName].total_revenue += service.service_price;
        acc[workerName].commission_earned += service.service_price * 0.1; // Assuming 10% commission
        return acc;
      }, {} as Record<string, { services_count: number; total_revenue: number; commission_earned: number }>);

      const workerPerformance = Object.entries(workerStats)
        .map(([name, data]) => ({ worker_name: name, ...data }))
        .sort((a, b) => b.total_revenue - a.total_revenue);

      const reportData = {
        month: format(date, 'MMMM yyyy'),
        total_revenue: totalRevenue,
        total_services: totalServices,
        total_customers: uniqueCustomers,
        average_service_value: averageServiceValue,
        top_services: topServices,
        payment_breakdown: {
          cash: paymentBreakdown.cash || 0,
          card: paymentBreakdown.card || 0,
          mobile_money: paymentBreakdown.mobile_money || 0,
          bank_transfer: paymentBreakdown.bank_transfer || 0,
          credit: paymentBreakdown.credit || 0,
          other: paymentBreakdown.other || 0,
        },
        worker_performance: workerPerformance,
      };
      
      console.log('Setting report data:', reportData);
      setReportData(reportData);
    } catch (error) {
      console.error('Error fetching monthly report:', error);
      toast({
        title: "Error",
        description: "Failed to fetch monthly report data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    console.log('Month changed to:', selectedMonth);
    console.log('fetchMonthlyReport function:', fetchMonthlyReport);
    if (selectedMonth) {
      fetchMonthlyReport(selectedMonth);
    }
  }, [selectedMonth, fetchMonthlyReport]);

  const exportToCSV = () => {
    if (!reportData) return;

    const csvData = [
      ['Monthly Report', reportData.month],
      ['Total Revenue', reportData.total_revenue.toString()],
      ['Total Services', reportData.total_services.toString()],
      ['Total Customers', reportData.total_customers.toString()],
      ['Average Service Value', reportData.average_service_value.toString()],
      [''],
      ['Payment Breakdown', ''],
      ['Cash', reportData.payment_breakdown.cash.toString()],
      ['Card', reportData.payment_breakdown.card.toString()],
      ['Mobile Money', reportData.payment_breakdown.mobile_money.toString()],
      ['Bank Transfer', reportData.payment_breakdown.bank_transfer.toString()],
      ['Credit', reportData.payment_breakdown.credit.toString()],
      ['Other', reportData.payment_breakdown.other.toString()],
      [''],
      ['Top Services', 'Count', 'Revenue'],
      ...reportData.top_services.map(service => [
        service.service_name,
        service.count.toString(),
        service.revenue.toString()
      ]),
      [''],
      ['Worker Performance', 'Services', 'Revenue', 'Commission'],
      ...reportData.worker_performance.map(worker => [
        worker.worker_name,
        worker.services_count.toString(),
        worker.total_revenue.toString(),
        worker.commission_earned.toString()
      ])
    ];

    const csvString = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvString], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly-report-${format(selectedMonth, 'yyyy-MM')}.csv`;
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
            <h1 className="text-2xl font-bold text-primary">Monthly Reports</h1>
            <p className="text-sm text-medium-gray">Track monthly performance and trends</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={exportToCSV} variant="outline" className="gap-2 flex-1" disabled={!reportData}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={() => fetchMonthlyReport(selectedMonth)} variant="outline" className="gap-2" disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Mobile Month Selection */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CalendarIcon className="h-4 w-4 text-accent" />
              Select Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Choose Month</Label>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !selectedMonth && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedMonth ? format(selectedMonth, "MMMM yyyy") : "Pick a month"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedMonth}
                    onSelect={(date) => {
                      if (date) {
                        setSelectedMonth(date);
                        setDatePickerOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </CardContent>
        </Card>

        {/* Mobile Summary */}
        {loading ? (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            </CardContent>
          </Card>
        ) : reportData ? (
          <div className="space-y-4">
            {/* Key Metrics */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Key Metrics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-primary/10 p-3 rounded-lg">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium text-primary">Total Revenue</span>
                    </div>
                    <p className="text-lg font-bold text-primary">
                      {reportData.total_revenue.toLocaleString()} UGX
                    </p>
                  </div>
                  <div className="bg-accent/10 p-3 rounded-lg">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-accent" />
                      <span className="text-sm font-medium text-accent">Total Services</span>
                    </div>
                    <p className="text-lg font-bold text-accent">
                      {reportData.total_services}
                    </p>
                  </div>
                  <div className="bg-green-100 p-3 rounded-lg">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-green-600" />
                      <span className="text-sm font-medium text-green-600">Customers</span>
                    </div>
                    <p className="text-lg font-bold text-green-600">
                      {reportData.total_customers}
                    </p>
                  </div>
                  <div className="bg-blue-100 p-3 rounded-lg">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-blue-600" />
                      <span className="text-sm font-medium text-blue-600">Avg. Value</span>
                    </div>
                    <p className="text-lg font-bold text-blue-600">
                      {reportData.average_service_value.toLocaleString()} UGX
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Payment Breakdown */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Payment Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {Object.entries(reportData.payment_breakdown).map(([type, amount]) => (
                  <div key={type} className="flex justify-between items-center py-2 border-b last:border-b-0">
                    <span className="capitalize text-sm">{type.replace('_', ' ')}</span>
                    <span className="font-medium">{amount.toLocaleString()} UGX</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Top Services */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Top Services</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {reportData.top_services.map((service, index) => (
                  <div key={service.service_name} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <div>
                      <h4 className="font-medium text-sm">{service.service_name}</h4>
                      <p className="text-xs text-gray-500">{service.count} services</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{service.revenue.toLocaleString()} UGX</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Worker Performance */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Worker Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {reportData.worker_performance.map((worker) => (
                  <div key={worker.worker_name} className="p-3 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium text-sm">{worker.worker_name}</h4>
                      <Badge variant="outline">{worker.services_count} services</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-gray-500">Revenue:</span>
                        <p className="font-medium">{worker.total_revenue.toLocaleString()} UGX</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Commission:</span>
                        <p className="font-medium">{worker.commission_earned.toLocaleString()} UGX</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardContent className="p-6 text-center">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Found</h3>
              <p className="text-gray-500">No data available for the selected month.</p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // Desktop layout (same as mobile for now, but can be enhanced)
  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">Monthly Reports</h1>
          <p className="text-medium-gray">Track monthly performance and trends</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportToCSV} variant="outline" className="gap-2" disabled={!reportData}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => fetchMonthlyReport(selectedMonth)} variant="outline" className="gap-2" disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Month Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-accent" />
            Select Month
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="space-y-2">
              <Label>Choose Month</Label>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-[280px] justify-start text-left font-normal",
                      !selectedMonth && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedMonth ? format(selectedMonth, "MMMM yyyy") : "Pick a month"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedMonth}
                    onSelect={(date) => {
                      if (date) {
                        setSelectedMonth(date);
                        setDatePickerOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report Content */}
      {loading ? (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          </CardContent>
        </Card>
      ) : reportData ? (
        <div className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-primary" />
                  <span className="text-sm font-medium text-primary">Total Revenue</span>
                </div>
                <p className="text-2xl font-bold text-primary">
                  {reportData.total_revenue.toLocaleString()} UGX
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-accent" />
                  <span className="text-sm font-medium text-accent">Total Services</span>
                </div>
                <p className="text-2xl font-bold text-accent">
                  {reportData.total_services}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-green-600" />
                  <span className="text-sm font-medium text-green-600">Customers</span>
                </div>
                <p className="text-2xl font-bold text-green-600">
                  {reportData.total_customers}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                  <span className="text-sm font-medium text-blue-600">Avg. Value</span>
                </div>
                <p className="text-2xl font-bold text-blue-600">
                  {reportData.average_service_value.toLocaleString()} UGX
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Payment Breakdown and Top Services */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Payment Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {Object.entries(reportData.payment_breakdown).map(([type, amount]) => (
                  <div key={type} className="flex justify-between items-center py-2 border-b last:border-b-0">
                    <span className="capitalize">{type.replace('_', ' ')}</span>
                    <span className="font-medium">{amount.toLocaleString()} UGX</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top Services</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {reportData.top_services.map((service) => (
                  <div key={service.service_name} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <div>
                      <h4 className="font-medium">{service.service_name}</h4>
                      <p className="text-sm text-gray-500">{service.count} services</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{service.revenue.toLocaleString()} UGX</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Worker Performance */}
          <Card>
            <CardHeader>
              <CardTitle>Worker Performance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {reportData.worker_performance.map((worker) => (
                  <div key={worker.worker_name} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-medium text-lg">{worker.worker_name}</h4>
                      <Badge variant="outline">{worker.services_count} services</Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Total Revenue:</span>
                        <p className="font-medium text-lg">{worker.total_revenue.toLocaleString()} UGX</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Commission Earned:</span>
                        <p className="font-medium text-lg">{worker.commission_earned.toLocaleString()} UGX</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Avg. per Service:</span>
                        <p className="font-medium text-lg">
                          {worker.services_count > 0 ? (worker.total_revenue / worker.services_count).toLocaleString() : 0} UGX
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-center">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Found</h3>
            <p className="text-gray-500">No data available for the selected month.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default MonthlyReports;