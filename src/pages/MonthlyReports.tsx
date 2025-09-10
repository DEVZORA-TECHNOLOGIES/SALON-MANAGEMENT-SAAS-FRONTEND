import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Calendar, 
  TrendingUp, 
  TrendingDown, 
  Users, 
  UserCheck, 
  DollarSign, 
  BarChart3, 
  PieChart,
  Activity,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Download,
  RefreshCw
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";

interface MonthlyStats {
  totalRevenue: number;
  totalServices: number;
  completedServices: number;
  pendingServices: number;
  cancelledServices: number;
  totalCustomers: number;
  newCustomers: number;
  totalWorkers: number;
  averageServiceValue: number;
  revenueGrowth: number;
  serviceGrowth: number;
  customerGrowth: number;
  topServices: Array<{
    service_name: string;
    count: number;
    revenue: number;
  }>;
  topWorkers: Array<{
    worker_name: string;
    services_completed: number;
    revenue_generated: number;
  }>;
  dailyBreakdown: Array<{
    date: string;
    revenue: number;
    services: number;
  }>;
}

export default function MonthlyReports() {
  const { toast } = useToast();
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const monthString = `${year}-${month}`;
    console.log('Initial month set to:', monthString);
    return monthString;
  }); // YYYY-MM format
  const [stats, setStats] = useState<MonthlyStats>({
    totalRevenue: 0,
    totalServices: 0,
    completedServices: 0,
    pendingServices: 0,
    cancelledServices: 0,
    totalCustomers: 0,
    newCustomers: 0,
    totalWorkers: 0,
    averageServiceValue: 0,
    revenueGrowth: 0,
    serviceGrowth: 0,
    customerGrowth: 0,
    topServices: [],
    topWorkers: [],
    dailyBreakdown: []
  });
  const [isLoading, setIsLoading] = useState(true);
  const [previousMonthStats, setPreviousMonthStats] = useState<MonthlyStats | null>(null);
  const [displayedMonth, setDisplayedMonth] = useState(selectedMonth);

  // Generate month options for the last 12 months (chronological order)
  const generateMonthOptions = () => {
    const options = [];
    const currentDate = new Date();
    
    // Generate months from 12 months ago to current month
    for (let i = 11; i >= 0; i--) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      const value = date.toISOString().slice(0, 7);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const monthName = date.toLocaleDateString('en-US', { month: 'long' });
      
      // Create clearer labels
      const isCurrentMonth = i === 0;
      const label = isCurrentMonth 
        ? `${monthName} ${year} (Current)`
        : `${monthName} ${year}`;
      
      options.push({ value, label });
    }
    
    return options;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const calculateMonthlyStats = useCallback((services: any[], sessions: any[], customers: any[], workers: any[]) => {
    // Calculate revenue - ONLY from 'services' table
    const servicesRevenue = services?.reduce((total, service) => total + (service.service_price || 0), 0) || 0;
    const totalRevenue = servicesRevenue; // No sessions revenue

    // Calculate service counts - ONLY from 'services' table
    const completedServices = services?.filter(s => s.status === 'completed').length || 0;
    const pendingServices = services?.filter(s => s.status === 'pending').length || 0;
    const cancelledServices = services?.filter(s => s.status === 'cancelled').length || 0;
    const totalServices = completedServices + pendingServices + cancelledServices;

    // Calculate customer stats
    const newCustomers = customers?.length || 0;
    const totalCustomers = newCustomers; // This would need to be calculated differently for total customers

    // Calculate worker stats
    const totalWorkers = workers?.length || 0;

    // Calculate averages
    const averageServiceValue = totalServices > 0 ? totalRevenue / totalServices : 0;

    // Top services
    const serviceCounts: { [key: string]: { count: number; revenue: number } } = {};
    
    services?.forEach(service => {
      if (service.status === 'completed') {
        const key = service.service_name || 'Unknown Service';
        if (!serviceCounts[key]) {
          serviceCounts[key] = { count: 0, revenue: 0 };
        }
        serviceCounts[key].count++;
        serviceCounts[key].revenue += service.service_price || 0;
      }
    });

    // No session processing - only using services table

    const topServices = Object.entries(serviceCounts)
      .map(([service_name, data]) => ({ service_name, ...data }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Top workers
    const workerStats: { [key: string]: { services_completed: number; revenue_generated: number; worker_name: string } } = {};
    
    services?.forEach(service => {
      if (service.status === 'completed' && service.staff_member_id) {
        const worker = workers?.find(w => w.id === service.staff_member_id);
        const workerName = worker?.name || 'Unknown Worker';
        if (!workerStats[service.staff_member_id]) {
          workerStats[service.staff_member_id] = { services_completed: 0, revenue_generated: 0, worker_name: workerName };
        }
        workerStats[service.staff_member_id].services_completed++;
        workerStats[service.staff_member_id].revenue_generated += service.service_price || 0;
      }
    });

    // No session processing - only using services table

    const topWorkers = Object.values(workerStats)
      .sort((a, b) => b.revenue_generated - a.revenue_generated)
      .slice(0, 5);

    // Daily breakdown - calculate for the selected month
    const dailyBreakdown = [];
    const [year, monthNum] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(year, monthNum, 0).getDate();
    
    for (let i = 1; i <= daysInMonth; i++) {
      const date = `${selectedMonth}-${i.toString().padStart(2, '0')}`;
      const dayServices = services?.filter(s => {
        if (!s.date_time) return false;
        const serviceDate = new Date(s.date_time);
        return serviceDate.getFullYear() === year && 
               serviceDate.getMonth() === monthNum - 1 && 
               serviceDate.getDate() === i;
      }) || [];
      const dayRevenue = dayServices.reduce((total, service) => total + (service.service_price || 0), 0);
      
      dailyBreakdown.push({
        date,
        revenue: dayRevenue,
        services: dayServices.length
      });
    }

    return {
      totalRevenue,
      totalServices,
      completedServices,
      pendingServices,
      cancelledServices,
      totalCustomers,
      newCustomers,
      totalWorkers,
      averageServiceValue,
      revenueGrowth: 0, // Will be calculated with previous month data
      serviceGrowth: 0,
      customerGrowth: 0,
      topServices,
      topWorkers,
      dailyBreakdown
    };
  }, [selectedMonth]);

  const fetchMonthlyStats = useCallback(async (month: string) => {
    try {
      setIsLoading(true);
      
      // Parse the month string (YYYY-MM format)
      const [year, monthNum] = month.split('-').map(Number);
      
      // Create proper date ranges
      const startDate = new Date(year, monthNum - 1, 1); // monthNum - 1 because months are 0-indexed
      const endDate = new Date(year, monthNum, 1); // First day of next month
      
      // Format dates for database queries (ISO format)
      const startDateStr = startDate.toISOString();
      const endDateStr = endDate.toISOString();
      
      // Calculate previous month dates
      const prevMonthStart = new Date(year, monthNum - 2, 1);
      const prevMonthEnd = new Date(year, monthNum - 1, 1);
      const prevMonthStartStr = prevMonthStart.toISOString();
      const prevMonthEndStr = prevMonthEnd.toISOString();

      console.log('Monthly Reports Date Ranges:', {
        selectedMonth: month,
        startDate: startDateStr,
        endDate: endDateStr,
        prevMonthStart: prevMonthStartStr,
        prevMonthEnd: prevMonthEndStr
      });

      // Test query to see what services exist in the database
      const { data: allServicesTest, error: allServicesTestError } = await supabase
        .from('services')
        .select('date_time, service_name, service_price, status')
        .order('date_time', { ascending: false })
        .limit(5);
      
      console.log('All services in database (latest 5):', allServicesTest);
      console.log('All services test error:', allServicesTestError);
      
      // Fetch all data in parallel
      const [
        { data: services, error: servicesError },
        { data: customers, error: customersError },
        { data: workers, error: workersError },
        { data: previousMonthServices, error: prevServicesError },
        { data: previousMonthCustomers, error: prevCustomersError }
      ] = await Promise.all([
        // Current month data - ONLY from 'services' table
        supabase.from('services').select('service_price, status, date_time, service_name, staff_member_id, created_at').gte('date_time', startDateStr).lt('date_time', endDateStr),
        supabase.from('customers').select('id, created_at').gte('created_at', startDateStr).lt('created_at', endDateStr),
        supabase.from('workers').select('id, name'),
        
        // Previous month data for comparison - ONLY from 'services' table
        supabase.from('services').select('service_price, status, date_time').gte('date_time', prevMonthStartStr).lt('date_time', prevMonthEndStr),
        supabase.from('customers').select('id, created_at').gte('created_at', prevMonthStartStr).lt('created_at', prevMonthEndStr)
      ]);

      if (servicesError || customersError || workersError) {
        console.error('Database errors:', { servicesError, customersError, workersError });
        throw new Error('Failed to fetch monthly data');
      }

      // Filter out service records that are duplicates from periodic service sessions
      // These are created when periodic service sessions are completed and should not be counted
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const validServices = (services as any[])?.filter(service => 
        !service.service_name?.includes(' - Session ') || 
        !service.notes?.includes('Periodic service session')
      ) || [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const validPreviousServices = (previousMonthServices as any[])?.filter(service => 
        !service.service_name?.includes(' - Session ') || 
        !service.notes?.includes('Periodic service session')
      ) || [];

      // Debug logging
      console.log('Monthly Reports Debug:', {
        selectedMonth: month,
        currentMonthServices: validServices.length,
        previousMonthServices: validPreviousServices.length,
        currentMonthCustomers: customers?.length || 0,
        previousMonthCustomers: previousMonthCustomers?.length || 0,
        dateRange: `${startDateStr} to ${endDateStr}`
      });

      // Calculate current month stats
      const currentMonthStats = calculateMonthlyStats(validServices, [], customers, workers);
      
      // Calculate previous month stats for comparison
      const prevStats = calculateMonthlyStats(validPreviousServices, [], previousMonthCustomers, workers);
      
      console.log('Setting stats for month:', month, {
        currentMonthStats,
        prevStats,
        validServicesCount: validServices.length,
        validPreviousServicesCount: validPreviousServices.length
      });
      
      console.log('Before state update - selectedMonth:', selectedMonth, 'displayedMonth:', displayedMonth);
      
      setStats(currentMonthStats);
      setPreviousMonthStats(prevStats);
      setDisplayedMonth(month); // Ensure displayed month matches the data
      setSelectedMonth(month); // Ensure dropdown shows the correct month
      
      console.log('After state update - month:', month, 'selectedMonth will be:', month, 'displayedMonth will be:', month);

    } catch (error) {
      console.error('Error fetching monthly stats:', error);
      toast({
        title: "Error",
        description: "Failed to load monthly reports",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast, calculateMonthlyStats, selectedMonth, displayedMonth]);

  const calculateGrowth = (current: number, previous: number) => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  };

  useEffect(() => {
    console.log('Month changed, fetching data for:', selectedMonth);
    fetchMonthlyStats(selectedMonth);
  }, [selectedMonth, fetchMonthlyStats]);

  // Ensure dropdown is always in sync with displayed month
  useEffect(() => {
    if (displayedMonth !== selectedMonth) {
      console.log('Syncing dropdown with displayed month:', displayedMonth);
      setSelectedMonth(displayedMonth);
    }
  }, [displayedMonth, selectedMonth]);

  // Calculate growth percentages when both current and previous stats are available
  useEffect(() => {
    if (previousMonthStats) {
      setStats(prev => ({
        ...prev,
        revenueGrowth: calculateGrowth(prev.totalRevenue, previousMonthStats.totalRevenue),
        serviceGrowth: calculateGrowth(prev.totalServices, previousMonthStats.totalServices),
        customerGrowth: calculateGrowth(prev.newCustomers, previousMonthStats.newCustomers)
      }));
    }
  }, [previousMonthStats]);

  const formatGrowth = (growth: number) => {
    const isPositive = growth >= 0;
    return (
      <span className={`flex items-center gap-1 ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
        {isPositive ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
        {Math.abs(growth).toFixed(1)}%
      </span>
    );
  };

  const exportToCSV = () => {
    const csvData = [
      ['Metric', 'Value'],
      ['Total Revenue', formatCurrency(stats.totalRevenue)],
      ['Total Services', stats.totalServices.toString()],
      ['Completed Services', stats.completedServices.toString()],
      ['Pending Services', stats.pendingServices.toString()],
      ['Cancelled Services', stats.cancelledServices.toString()],
      ['New Customers', stats.newCustomers.toString()],
      ['Average Service Value', formatCurrency(stats.averageServiceValue)],
      ['Revenue Growth', `${stats.revenueGrowth.toFixed(1)}%`],
      ['Service Growth', `${stats.serviceGrowth.toFixed(1)}%`],
      ['Customer Growth', `${stats.customerGrowth.toFixed(1)}%`]
    ];

    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly-report-${selectedMonth}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Monthly Reports</h1>
          <p className="text-gray-600 mt-1">Comprehensive monthly analytics and insights</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Select Month:</label>
            <Select value={selectedMonth} onValueChange={(value) => {
              console.log('Month selector changed from', selectedMonth, 'to', value);
              console.log('Current displayedMonth:', displayedMonth);
              setSelectedMonth(value);
              setDisplayedMonth(value);
              // Force immediate data fetch for the new month
              fetchMonthlyStats(value);
            }}>
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Select month" />
              </SelectTrigger>
              <SelectContent>
                {generateMonthOptions().map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex items-center justify-between w-full">
                      <span>{option.label}</span>
                      {option.value === selectedMonth && (
                        <span className="text-xs text-blue-600 ml-2">✓</span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center gap-1">
            <Button 
              onClick={() => {
                const [year, month] = selectedMonth.split('-').map(Number);
                const prevMonth = new Date(year, month - 2, 1);
                const prevMonthStr = `${prevMonth.getFullYear()}-${(prevMonth.getMonth() + 1).toString().padStart(2, '0')}`;
                setSelectedMonth(prevMonthStr);
                setDisplayedMonth(prevMonthStr);
                fetchMonthlyStats(prevMonthStr);
              }}
              disabled={isLoading}
              variant="outline"
              size="sm"
            >
              ←
            </Button>
            <Button 
              onClick={() => {
                const [year, month] = selectedMonth.split('-').map(Number);
                const nextMonth = new Date(year, month, 1);
                const nextMonthStr = `${nextMonth.getFullYear()}-${(nextMonth.getMonth() + 1).toString().padStart(2, '0')}`;
                setSelectedMonth(nextMonthStr);
                setDisplayedMonth(nextMonthStr);
                fetchMonthlyStats(nextMonthStr);
              }}
              disabled={isLoading}
              variant="outline"
              size="sm"
            >
              →
            </Button>
          </div>
          
          <Button onClick={() => fetchMonthlyStats(selectedMonth)} disabled={isLoading} variant="outline">
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          
          <Button onClick={exportToCSV} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Current Month Display */}
      <div key={displayedMonth} className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-blue-600" />
          <span className="font-medium text-blue-900">
            Showing data for: {new Date(displayedMonth + '-01').toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}
          </span>
          {displayedMonth === selectedMonth && (
            <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
              ✓ Selected
            </span>
          )}
        </div>
        <p className="text-sm text-blue-700 mt-1">
          Date range: {displayedMonth}-01 to {new Date(new Date(displayedMonth + '-01').getFullYear(), new Date(displayedMonth + '-01').getMonth() + 1, 1).toISOString().split('T')[0]}
        </p>
        <p className="text-xs text-blue-600 mt-1">
          Services: {stats.totalServices} | Revenue: {formatCurrency(stats.totalRevenue)} | Customers: {stats.newCustomers}
        </p>
        <p className="text-xs text-gray-500 mt-1">
          Debug - Selected: {selectedMonth} | Displayed: {displayedMonth}
        </p>
        {isLoading && (
          <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
            <RefreshCw className="h-3 w-3 animate-spin" />
            Loading data for {displayedMonth}...
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-6 w-6 animate-spin" />
            <span className="text-lg">Loading monthly reports...</span>
          </div>
        </div>
      ) : (
        <>
          {/* Key Metrics Row */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="border-2 border-primary/30 shadow-md bg-gradient-to-r from-primary/10 to-primary/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-600">Total Revenue</p>
                    <p className="text-3xl font-bold text-primary">{formatCurrency(stats.totalRevenue)}</p>
                    <div className="flex items-center gap-2 mt-2">
                      {formatGrowth(stats.revenueGrowth)}
                      <span className="text-xs text-gray-500">vs last month</span>
                    </div>
                  </div>
                  <DollarSign className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-accent/30 shadow-md bg-gradient-to-r from-accent/10 to-accent/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-600">Total Services</p>
                    <p className="text-3xl font-bold text-accent">{stats.totalServices}</p>
                    <div className="flex items-center gap-2 mt-2">
                      {formatGrowth(stats.serviceGrowth)}
                      <span className="text-xs text-gray-500">vs last month</span>
                    </div>
                  </div>
                  <BarChart3 className="h-8 w-8 text-accent" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-green-500/30 shadow-md bg-gradient-to-r from-green-500/10 to-green-500/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-600">Completed</p>
                    <p className="text-3xl font-bold text-green-600">{stats.completedServices}</p>
                    <p className="text-xs text-gray-500 mt-2">
                      {stats.totalServices > 0 ? ((stats.completedServices / stats.totalServices) * 100).toFixed(1) : 0}% completion rate
                    </p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-blue-500/30 shadow-md bg-gradient-to-r from-blue-500/10 to-blue-500/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-600">New Customers</p>
                    <p className="text-3xl font-bold text-blue-600">{stats.newCustomers}</p>
                    <div className="flex items-center gap-2 mt-2">
                      {formatGrowth(stats.customerGrowth)}
                      <span className="text-xs text-gray-500">vs last month</span>
                    </div>
                  </div>
                  <Users className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Service Status Breakdown */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-yellow-600" />
                  Pending Services
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-yellow-600">{stats.pendingServices}</p>
                <p className="text-sm text-gray-500 mt-1">Awaiting completion</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-red-600" />
                  Cancelled Services
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-red-600">{stats.cancelledServices}</p>
                <p className="text-sm text-gray-500 mt-1">Cancelled this month</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-purple-600" />
                  Average Service Value
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-purple-600">{formatCurrency(stats.averageServiceValue)}</p>
                <p className="text-sm text-gray-500 mt-1">Per service</p>
              </CardContent>
            </Card>
          </div>

          {/* Top Services and Workers */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PieChart className="h-5 w-5 text-primary" />
                  Top Services
                </CardTitle>
                <CardDescription>Most popular services by revenue</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats.topServices.length > 0 ? (
                    stats.topServices.map((service, index) => (
                      <div key={service.service_name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="text-xs">
                            #{index + 1}
                          </Badge>
                          <span className="font-medium">{service.service_name}</span>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-primary">{formatCurrency(service.revenue)}</p>
                          <p className="text-xs text-gray-500">{service.count} services</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-center py-4">No service data available</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-accent" />
                  Top Workers
                </CardTitle>
                <CardDescription>Most productive workers by revenue</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats.topWorkers.length > 0 ? (
                    stats.topWorkers.map((worker, index) => (
                      <div key={worker.worker_name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="text-xs">
                            #{index + 1}
                          </Badge>
                          <span className="font-medium">{worker.worker_name}</span>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-accent">{formatCurrency(worker.revenue_generated)}</p>
                          <p className="text-xs text-gray-500">{worker.services_completed} services</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-center py-4">No worker data available</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Daily Revenue Chart Placeholder */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Daily Revenue Breakdown
              </CardTitle>
              <CardDescription>Revenue and service count by day</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {stats.dailyBreakdown.map((day, index) => (
                  <div key={day.date} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-gray-600">
                        {new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="font-semibold text-primary">{formatCurrency(day.revenue)}</p>
                        <p className="text-xs text-gray-500">Revenue</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-accent">{day.services}</p>
                        <p className="text-xs text-gray-500">Services</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
