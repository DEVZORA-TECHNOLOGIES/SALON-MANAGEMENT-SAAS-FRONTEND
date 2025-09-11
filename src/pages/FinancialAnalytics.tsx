import React, { useState, useEffect, useCallback } from 'react';
import { 
  TrendingUp, 
  DollarSign, 
  BarChart3, 
  Users,
  Scissors,
  Calendar,
  RefreshCw,
  Eye,
  EyeOff,
  PieChart as PieChartIcon,
  Activity,
  ClipboardList,
  Receipt
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/use-mobile';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { formatCurrency } from '@/lib/utils';

interface FinancialOverview {
  totalRevenue: number;
  totalExpenses: number;
  totalServiceExpenses: number;
  totalGeneralExpenses: number;
  netProfit: number;
  profitMargin: number;
  totalCustomers: number;
  totalServices: number;
  averageServiceValue: number;
}

interface MonthlyData {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
  services: number;
  customers: number;
}

interface ServicePerformance {
  service_name: string;
  total_revenue: number;
  service_count: number;
  average_value: number;
}

interface ExpenseBreakdown {
  category: string;
  amount: number;
  percentage: number;
}

export default function FinancialAnalytics() {
  const isMobile = useIsMobile();
  const [overview, setOverview] = useState<FinancialOverview>({
    totalRevenue: 0,
    totalExpenses: 0,
    totalServiceExpenses: 0,
    totalGeneralExpenses: 0,
    netProfit: 0,
    profitMargin: 0,
    totalCustomers: 0,
    totalServices: 0,
    averageServiceValue: 0
  });
  
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [servicePerformance, setServicePerformance] = useState<ServicePerformance[]>([]);
  const [expenseBreakdown, setExpenseBreakdown] = useState<ExpenseBreakdown[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [showDetailedView, setShowDetailedView] = useState(false);
  
  const { user } = useAuth();
  const { toast } = useToast();

  // Color palette for charts
  const colors = {
    primary: '#3A2719',
    accent: '#854A1E',
    light: '#BA8D6C',
    medium: '#DDC3A8',
    background: '#FDEDDE',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444'
  };

  const chartColors = [colors.primary, colors.accent, colors.light, colors.medium, colors.success, colors.warning];

  const fetchFinancialData = useCallback(async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      const currentDate = new Date();
      const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
      
      // Fetch services data
      const { data: services, error: servicesError } = await supabase
        .from('services')
        .select('service_price, date_time, status')
        .gte('date_time', startOfMonth.toISOString())
        .lte('date_time', endOfMonth.toISOString())
        .eq('status', 'completed');

      if (servicesError) throw servicesError;

      // Fetch service expenses data
      const { data: serviceExpenses, error: serviceExpensesError } = await (supabase as any)
        .from('service_expenses')
        .select('amount, category')
        .gte('expense_date', startOfMonth.toISOString())
        .lte('expense_date', endOfMonth.toISOString());

      if (serviceExpensesError) throw serviceExpensesError;

      // Fetch general expenses data
      const { data: generalExpenses, error: generalExpensesError } = await (supabase as any)
        .from('expenses')
        .select('amount, category')
        .gte('expense_date', startOfMonth.toISOString())
        .lte('expense_date', endOfMonth.toISOString());

      if (generalExpensesError) throw generalExpensesError;

      // Fetch customers data
      const { data: customers, error: customersError } = await supabase
        .from('customers')
        .select('id, created_at');

      if (customersError) throw customersError;

      // Calculate overview metrics
      const totalRevenue = services?.reduce((sum, service) => sum + (service.service_price || 0), 0) || 0;
      const totalServiceExpenses = serviceExpenses?.reduce((sum, expense) => sum + (expense.amount || 0), 0) || 0;
      const totalGeneralExpenses = generalExpenses?.reduce((sum, expense) => sum + (expense.amount || 0), 0) || 0;
      const totalExpenses = totalServiceExpenses + totalGeneralExpenses;
      const netProfit = totalRevenue - totalExpenses;
      const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
      const totalServices = services?.length || 0;
      const totalCustomers = customers?.length || 0;
      const averageServiceValue = totalServices > 0 ? totalRevenue / totalServices : 0;

      setOverview({
        totalRevenue,
        totalExpenses,
        totalServiceExpenses,
        totalGeneralExpenses,
        netProfit,
        profitMargin,
        totalCustomers,
        totalServices,
        averageServiceValue
      });

      // Fetch additional data
      await fetchMonthlyData();
      await fetchServicePerformance();
      await fetchExpenseBreakdown();

    } catch (error) {
      console.error('Error fetching financial data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch financial data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [user, toast]);

  const fetchMonthlyData = async () => {
    try {
      const months = [];
      const currentDate = new Date();
      
      for (let i = 5; i >= 0; i--) {
        const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
        const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
        const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);
        
        const { data: services } = await supabase
          .from('services')
          .select('service_price, status')
          .gte('date_time', startOfMonth.toISOString())
          .lte('date_time', endOfMonth.toISOString())
          .eq('status', 'completed');

        const { data: expenses } = await (supabase as any)
          .from('service_expenses')
          .select('amount')
          .gte('expense_date', startOfMonth.toISOString())
          .lte('expense_date', endOfMonth.toISOString());

        const { data: customers } = await supabase
          .from('customers')
          .select('id')
          .gte('created_at', startOfMonth.toISOString())
          .lte('created_at', endOfMonth.toISOString());

        const revenue = services?.reduce((sum, s) => sum + (s.service_price || 0), 0) || 0;
        const expensesAmount = expenses?.reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
        const profit = revenue - expensesAmount;

        months.push({
          month: date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
          revenue,
          expenses: expensesAmount,
          profit,
          services: services?.length || 0,
          customers: customers?.length || 0
        });
      }
      
      setMonthlyData(months);
    } catch (error) {
      console.error('Error fetching monthly data:', error);
    }
  };

  const fetchServicePerformance = async () => {
    try {
      const { data: services } = await supabase
        .from('services')
        .select('service_name, service_price, status')
        .eq('status', 'completed');

      if (!services) return;

      const serviceMap = new Map<string, { revenue: number; count: number }>();
      
      services.forEach(service => {
        const name = service.service_name;
        const price = service.service_price || 0;
        
        if (serviceMap.has(name)) {
          const existing = serviceMap.get(name)!;
          serviceMap.set(name, {
            revenue: existing.revenue + price,
            count: existing.count + 1
          });
        } else {
          serviceMap.set(name, { revenue: price, count: 1 });
        }
      });

      const performance = Array.from(serviceMap.entries())
        .map(([name, data]) => ({
          service_name: name,
          total_revenue: data.revenue,
          service_count: data.count,
          average_value: data.revenue / data.count
        }))
        .sort((a, b) => b.total_revenue - a.total_revenue)
        .slice(0, 10);

      setServicePerformance(performance);
    } catch (error) {
      console.error('Error fetching service performance:', error);
    }
  };

  const fetchExpenseBreakdown = async () => {
    try {
      const { data: expenses } = await (supabase as any)
        .from('service_expenses')
        .select('amount, category');

      if (!expenses) return;

      const categoryMap = new Map<string, number>();
      const totalAmount = expenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);

      expenses.forEach(expense => {
        const category = expense.category || 'Uncategorized';
        const amount = expense.amount || 0;
        
        if (categoryMap.has(category)) {
          categoryMap.set(category, categoryMap.get(category)! + amount);
        } else {
          categoryMap.set(category, amount);
        }
      });

      const breakdown = Array.from(categoryMap.entries())
        .map(([category, amount]) => ({
          category,
          amount,
          percentage: totalAmount > 0 ? (amount / totalAmount) * 100 : 0
        }))
        .sort((a, b) => b.amount - a.amount);

      setExpenseBreakdown(breakdown);
    } catch (error) {
      console.error('Error fetching expense breakdown:', error);
    }
  };

  useEffect(() => {
    fetchFinancialData();
  }, [fetchFinancialData]);

  const formatCurrencyValue = (value: number) => {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: 'UGX',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercentage = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-medium-gray">Loading financial data...</p>
        </div>
      </div>
    );
  }

  // Mobile layout
  if (isMobile) {
    return (
      <div className="space-y-4 p-4">
        {/* Mobile Header */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Financial Analytics</h1>
            <p className="text-sm text-gray-600">Track your salon's financial performance</p>
          </div>
          <Button onClick={fetchFinancialData} disabled={isLoading} className="w-full">
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Data
          </Button>
        </div>

        {/* Mobile Overview Cards */}
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium text-green-500">Revenue</span>
              </div>
              <p className="text-xl font-bold text-green-500">{formatCurrency(overview.totalRevenue)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-red-500" />
                <span className="text-sm font-medium text-red-500">Expenses</span>
              </div>
              <p className="text-xl font-bold text-red-500">{formatCurrency(overview.totalExpenses)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-500" />
                <span className="text-sm font-medium text-blue-500">Net Profit</span>
              </div>
              <p className="text-xl font-bold text-blue-500">{formatCurrency(overview.netProfit)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-purple-500" />
                <span className="text-sm font-medium text-purple-500">Margin</span>
              </div>
              <p className="text-xl font-bold text-purple-500">{overview.profitMargin.toFixed(1)}%</p>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Stats */}
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-primary">Customers</span>
              </div>
              <p className="text-2xl font-bold text-primary">{overview.totalCustomers}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Scissors className="h-4 w-4 text-accent" />
                <span className="text-sm font-medium text-accent">Services</span>
              </div>
              <p className="text-2xl font-bold text-accent">{overview.totalServices}</p>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Charts */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Monthly Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(value) => [formatCurrency(Number(value)), 'Revenue']} />
                  <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Monthly Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(value) => [formatCurrency(Number(value)), 'Expenses']} />
                  <Bar dataKey="expenses" fill="#ef4444" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Monthly Data Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {monthlyData.slice(0, 6).map((month, index) => (
                <div key={month.month} className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                    <span className="text-sm font-medium">{month.month}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-green-600">{formatCurrency(month.revenue)}</div>
                    <div className="text-xs text-red-600">{formatCurrency(month.expenses)}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 bg-gradient-to-br from-pure-white to-primary/5 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">
            Financial Analytics
          </h1>
          <p className="text-medium-gray mt-2">
            Track your salon's financial performance and growth
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            onClick={() => setShowDetailedView(!showDetailedView)}
            variant="outline"
            className="border-2 border-primary/20 text-primary hover:bg-primary/10"
          >
            {showDetailedView ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
            {showDetailedView ? 'Simple View' : 'Detailed View'}
          </Button>
          <Button
            onClick={fetchFinancialData}
            variant="outline"
            className="border-2 border-primary/20 text-primary hover:bg-primary/10"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-gradient-to-br from-accent/10 to-accent/20 border-2 border-accent/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Total Revenue</p>
                <p className="text-3xl font-bold text-accent">{formatCurrencyValue(overview.totalRevenue)}</p>
              </div>
              <div className="h-12 w-12 bg-accent/20 rounded-full flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-primary/10 to-primary/20 border-2 border-primary/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Net Profit</p>
                <p className="text-3xl font-bold text-primary">{formatCurrencyValue(overview.netProfit)}</p>
              </div>
              <div className="h-12 w-12 bg-primary/20 rounded-full flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-success/10 to-success/20 border-2 border-success/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Profit Margin</p>
                <p className="text-3xl font-bold text-success">{formatPercentage(overview.profitMargin)}</p>
              </div>
              <div className="h-12 w-12 bg-success/20 rounded-full flex items-center justify-center">
                <Activity className="h-6 w-6 text-success" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-medium-gray/10 to-medium-gray/20 border-2 border-medium-gray/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Total Services</p>
                <p className="text-3xl font-bold text-medium-gray">{overview.totalServices}</p>
              </div>
              <div className="h-12 w-12 bg-medium-gray/20 rounded-full flex items-center justify-center">
                <Scissors className="h-6 w-6 text-medium-gray" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 bg-gradient-to-r from-primary/10 to-accent/10 border-2 border-primary/20">
          <TabsTrigger 
            value="overview" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger 
            value="services" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Scissors className="mr-2 h-4 w-4" />
            Services
          </TabsTrigger>
          <TabsTrigger 
            value="expenses" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <PieChartIcon className="mr-2 h-4 w-4" />
            Expenses
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue Trend Chart */}
            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold">Revenue Trend</CardTitle>
                <CardDescription className="text-dark-gray">
                  Monthly revenue and profit over the last 6 months
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DDC3A8" />
                      <XAxis dataKey="month" stroke="#3A2719" />
                      <YAxis stroke="#3A2719" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#FDEDDE', 
                          border: '2px solid #3A2719',
                          borderRadius: '8px'
                        }} 
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stackId="1"
                        stroke={colors.primary}
                        fill={colors.primary}
                        fillOpacity={0.6}
                        name="Revenue"
                      />
                      <Area
                        type="monotone"
                        dataKey="profit"
                        stackId="2"
                        stroke={colors.accent}
                        fill={colors.accent}
                        fillOpacity={0.6}
                        name="Profit"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Services & Customers Chart */}
            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold">Services & Customers</CardTitle>
                <CardDescription className="text-dark-gray">
                  Monthly service count and new customers
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DDC3A8" />
                      <XAxis dataKey="month" stroke="#3A2719" />
                      <YAxis stroke="#3A2719" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#FDEDDE', 
                          border: '2px solid #3A2719',
                          borderRadius: '8px'
                        }} 
                      />
                      <Bar dataKey="services" fill={colors.primary} name="Services" />
                      <Bar dataKey="customers" fill={colors.accent} name="New Customers" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Additional Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="border-2 border-primary/10 shadow-lg">
              <CardContent className="p-6">
                <div className="text-center">
                  <div className="h-16 w-16 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Users className="h-8 w-8 text-accent" />
                  </div>
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">Total Customers</h3>
                  <p className="text-3xl font-bold text-accent">{overview.totalCustomers}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-primary/10 shadow-lg">
              <CardContent className="p-6">
                <div className="text-center">
                  <div className="h-16 w-16 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <DollarSign className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">Avg. Service Value</h3>
                  <p className="text-3xl font-bold text-primary">{formatCurrencyValue(overview.averageServiceValue)}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-orange-200 shadow-lg">
              <CardContent className="p-6">
                <div className="text-center">
                  <div className="h-16 w-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <ClipboardList className="h-8 w-8 text-orange-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">Service Expenses</h3>
                  <p className="text-3xl font-bold text-orange-600">{formatCurrencyValue(overview.totalServiceExpenses)}</p>
                  <p className="text-sm text-medium-gray mt-1">Direct service costs</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-red-200 shadow-lg">
              <CardContent className="p-6">
                <div className="text-center">
                  <div className="h-16 w-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Receipt className="h-8 w-8 text-red-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">General Expenses</h3>
                  <p className="text-3xl font-bold text-red-600">{formatCurrencyValue(overview.totalGeneralExpenses)}</p>
                  <p className="text-sm text-medium-gray mt-1">Business operations</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-medium-gray/20 shadow-lg">
              <CardContent className="p-6">
                <div className="text-center">
                  <div className="h-16 w-16 bg-medium-gray/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Calendar className="h-8 w-8 text-medium-gray" />
                  </div>
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">Total Expenses</h3>
                  <p className="text-3xl font-bold text-medium-gray">{formatCurrencyValue(overview.totalExpenses)}</p>
                  <p className="text-sm text-medium-gray mt-1">All business costs</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Services Tab */}
        <TabsContent value="services" className="space-y-6">
          <Card className="border-2 border-primary/10 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
              <CardTitle className="text-primary font-bold">Top Performing Services</CardTitle>
              <CardDescription className="text-dark-gray">
                Revenue and performance by service type
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-4">
                {servicePerformance.map((service, index) => (
                  <div key={service.service_name} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 bg-accent/20 rounded-full flex items-center justify-center">
                        <span className="text-accent font-bold">{index + 1}</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-dark-gray">{service.service_name}</h4>
                        <p className="text-sm text-medium-gray">{service.service_count} services</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-accent">{formatCurrencyValue(service.total_revenue)}</p>
                      <p className="text-sm text-medium-gray">Avg: {formatCurrencyValue(service.average_value)}</p>
                    </div>
                  </div>
                ))}
                {servicePerformance.length === 0 && (
                  <div className="text-center py-8 text-medium-gray">
                    No service data available
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Expenses Tab */}
        <TabsContent value="expenses" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold">Expense Breakdown</CardTitle>
                <CardDescription className="text-dark-gray">
                  Expenses by category
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {expenseBreakdown.map((expense, index) => (
                    <div key={expense.category} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex items-center gap-3">
                        <div 
                          className="h-4 w-4 rounded-full" 
                          style={{ backgroundColor: chartColors[index % chartColors.length] }}
                        ></div>
                        <span className="font-medium text-dark-gray">{expense.category}</span>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-accent">{formatCurrencyValue(expense.amount)}</p>
                        <p className="text-sm text-medium-gray">{expense.percentage.toFixed(1)}%</p>
                      </div>
                    </div>
                  ))}
                  {expenseBreakdown.length === 0 && (
                    <div className="text-center py-8 text-medium-gray">
                      No expense data available
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold">Expense Distribution</CardTitle>
                <CardDescription className="text-dark-gray">
                  Visual breakdown of expenses
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseBreakdown}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ category, percentage }) => `${category}: ${percentage.toFixed(1)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="amount"
                      >
                        {expenseBreakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#FDEDDE', 
                          border: '2px solid #3A2719',
                          borderRadius: '8px'
                        }} 
                        formatter={(value) => [formatCurrencyValue(Number(value)), 'Amount']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
