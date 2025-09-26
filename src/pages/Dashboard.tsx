import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, UserCheck, Package, AlertTriangle, TrendingUp, Calendar, Activity, DollarSign, Zap } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileDashboardLayout } from "@/components/mobile/MobileDashboardLayout";

interface DashboardStats {
  totalCustomers: number;
  totalWorkers: number;
  lowStockItems: number;
  unreadAlerts: number;
  totalInventoryValue: number;
  criticalAlerts: number;
  todayRevenue: number;
  pendingAppointments: number;
  recentActivities: Array<{
    id: string;
    type: string;
    message: string;
    time: string;
    timestamp: string;
  }>;
  totalActivities: number;
}

export default function Dashboard() {
  const isMobile = useIsMobile();
  const { profile } = useAuth();
  const { toast } = useToast();



  const [stats, setStats] = useState<DashboardStats>({
    totalCustomers: 0,
    totalWorkers: 0,
    lowStockItems: 0,
    unreadAlerts: 0,
    totalInventoryValue: 0,
    criticalAlerts: 0,
    todayRevenue: 0,
    pendingAppointments: 0,
    recentActivities: [],
    totalActivities: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [showAllActivities, setShowAllActivities] = useState(false);

  const fetchDashboardStats = useCallback(async () => {
    try {
      // Fetch all stats in parallel
      const [
        { data: customers, error: customersError },
        { data: workers, error: workersError },
        { data: inventoryItems, error: inventoryError },
        { data: alerts, error: alertsError },
        { data: recentCustomers, error: recentCustomersError },
        { data: recentTransactions, error: recentTransactionsError },
        { data: todayServices, error: todayServicesError },
        { data: periodicServices, error: periodicServicesError },
        { data: sessions, error: sessionsError }
      ] = await Promise.all([
        supabase.from('customers').select('id'),
        supabase.from('workers').select('id'),
        supabase.from('inventory_items').select('current_stock, min_stock_level, unit_price'),
        supabase.from('alerts').select('id, severity, is_read'),
        supabase.from('customers').select('name, created_at').order('created_at', { ascending: false }).limit(3),
        supabase.from('inventory_transactions').select(`
          transaction_type,
          quantity,
          transaction_date,
          inventory_items(name)
        `).order('transaction_date', { ascending: false }).limit(2),
        supabase.from('services').select('service_price, date_time').gte('date_time', new Date().toISOString().split('T')[0]).lt('date_time', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        supabase.from('periodic_services' as any).select('id, status').eq('status', 'active'),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        supabase.from('sessions' as any).select('id, status, scheduled_date').eq('status', 'pending').gte('scheduled_date', new Date().toISOString().split('T')[0])
      ]);

      if (customersError || workersError || inventoryError || alertsError || todayServicesError || periodicServicesError || sessionsError) {
        throw new Error('Failed to fetch dashboard data');
      }

      const lowStockItems = inventoryItems?.filter(item => 
        item.current_stock <= item.min_stock_level
      ) || [];

      const unreadAlerts = alerts?.filter(alert => !alert.is_read) || [];
      const criticalAlerts = alerts?.filter(alert => 
        alert.severity === 'critical' && !alert.is_read
      ) || [];

      const totalInventoryValue = inventoryItems?.reduce((total, item) => 
        total + (item.current_stock * item.unit_price), 0
      ) || 0;

      // Calculate today's revenue
      const todayRevenue = todayServices?.reduce((total, service) => 
        total + (service.service_price || 0), 0
      ) || 0;

      // Calculate pending appointments (sessions with pending status from today onwards)
      const pendingAppointments = sessions?.length || 0;

      // Build recent activities
      const activities: Array<{
        id: string;
        type: string;
        message: string;
        time: string;
        timestamp: string;
      }> = [];

      // Add recent customers
      recentCustomers?.forEach((customer, index) => {
        activities.push({
          id: `customer-${index}`,
          type: 'customer',
          message: `New customer added: ${customer.name}`,
          time: formatTimeAgo(customer.created_at),
          timestamp: customer.created_at
        });
      });

      // Add recent transactions
      recentTransactions?.forEach((transaction, index) => {
        activities.push({
          id: `transaction-${index}`,
          type: 'inventory',
          message: `Stock ${transaction.transaction_type === 'stock_in' ? 'added' : 'removed'}: ${transaction.inventory_items?.name || 'Unknown item'}`,
          time: formatTimeAgo(transaction.transaction_date),
          timestamp: transaction.transaction_date
        });
      });

      // Sort activities by actual timestamp (most recent first)
      activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      setStats({
        totalCustomers: customers?.length || 0,
        totalWorkers: workers?.length || 0,
        lowStockItems: lowStockItems.length,
        unreadAlerts: unreadAlerts.length,
        totalInventoryValue,
        criticalAlerts: criticalAlerts.length,
        todayRevenue,
        pendingAppointments,
        recentActivities: activities,
        totalActivities: activities.length
      });

    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      toast({
        title: "Error",
        description: "Failed to load dashboard data",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchDashboardStats();
    
    // Set up real-time subscription for updates
    const subscription = supabase
      .channel('dashboard_updates')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'customers' 
      }, () => fetchDashboardStats())
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'workers' 
      }, () => fetchDashboardStats())
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'inventory_items' 
      }, () => fetchDashboardStats())
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'alerts' 
      }, () => fetchDashboardStats())
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'services' 
      }, () => fetchDashboardStats())
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'periodic_services' 
      }, () => fetchDashboardStats())
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'sessions' 
      }, () => fetchDashboardStats())
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [fetchDashboardStats]);

  const formatTimeAgo = (dateString: string): string => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 60) {
      return diffInMinutes === 0 ? 'Just now' : `${diffInMinutes}m ago`;
    } else if (diffInMinutes < 1440) {
      return `${Math.floor(diffInMinutes / 60)}h ago`;
    } else {
      return `${Math.floor(diffInMinutes / 1440)}d ago`;
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'customer':
        return <Users className="h-4 w-4 text-primary" />;
      case 'inventory':
        return <Package className="h-4 w-4 text-accent" />;
      default:
        return <Activity className="h-4 w-4 text-secondary" />;
    }
  };

  // Mobile layout
  if (isMobile) {
    return (
      <MobileDashboardLayout
        stats={stats}
        isLoading={isLoading}
        showAllActivities={showAllActivities}
        setShowAllActivities={setShowAllActivities}
        fetchStats={fetchDashboardStats}
      />
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6 w-full max-w-full overflow-x-hidden">
      {/* Professional Notice */}
      <div className="bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 rounded-lg p-4 mb-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-primary rounded-full shadow-md">
            <svg className="w-5 h-5 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-dark-gray mb-1">System Updates & Maintenance</h3>
            <p className="text-sm text-medium-gray leading-relaxed">
              This system is actively maintained and enhanced by <strong className="text-primary">Devzora Technologies</strong>. 
              Future updates will include new features, security improvements, and performance optimizations. 
              For technical support or feature requests, please contact our development team.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Dashboard</h1>
          <p className="text-medium-gray">Welcome to your salon management dashboard</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-2 border-primary/30 shadow-lg bg-gradient-to-br from-pure-white to-primary/10 hover:shadow-xl hover:border-primary/50 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-dark-gray">Total Customers</CardTitle>
            <div className="p-2 bg-primary rounded-lg shadow-md">
              <Users className="h-4 w-4 text-primary-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">
              {isLoading ? "..." : stats.totalCustomers}
            </div>
            <p className="text-xs text-dark-gray font-semibold">
              Active customer profiles
            </p>
          </CardContent>
        </Card>

        <Card className="border-2 border-accent/30 shadow-lg bg-gradient-to-br from-pure-white to-accent/10 hover:shadow-xl hover:border-accent/50 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-dark-gray">Active Workers</CardTitle>
            <div className="p-2 bg-accent rounded-lg shadow-md">
              <UserCheck className="h-4 w-4 text-accent-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-accent">
              {isLoading ? "..." : stats.totalWorkers}
            </div>
            <p className="text-xs text-dark-gray font-semibold">
              Registered staff members
            </p>
          </CardContent>
        </Card>

        <Card className="border-2 border-medium-gray/30 shadow-lg bg-gradient-to-br from-pure-white to-medium-gray/10 hover:shadow-xl hover:border-medium-gray/50 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-dark-gray">Low Stock Items</CardTitle>
            <div className="p-2 bg-medium-gray rounded-lg shadow-md">
              <Package className="h-4 w-4 text-pure-white" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-medium-gray">
              {isLoading ? "..." : stats.lowStockItems}
            </div>
            <p className="text-xs text-dark-gray font-semibold">
              Need immediate attention
            </p>
          </CardContent>
        </Card>

        <Card className="border-2 border-destructive/30 shadow-lg bg-gradient-to-br from-pure-white to-destructive/10 hover:shadow-xl hover:border-destructive/50 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-dark-gray">Active Alerts</CardTitle>
            <div className="p-2 bg-destructive rounded-lg shadow-md">
              <AlertTriangle className="h-4 w-4 text-destructive-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">
              {isLoading ? "..." : stats.unreadAlerts}
            </div>
            <p className="text-xs text-dark-gray font-semibold">
              {stats.criticalAlerts} critical alerts
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2 border-2 border-primary/20 shadow-lg bg-gradient-to-br from-pure-white to-primary/10">
          <CardHeader className="bg-gradient-to-r from-primary/20 to-accent/20 border-b-2 border-primary/30">
            <CardTitle className="text-primary flex items-center gap-2 font-bold">
              <Activity className="h-5 w-5 text-primary" />
              Recent Activities
            </CardTitle>
            <CardDescription className="text-dark-gray font-medium">
              Latest updates and activities from your salon
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center justify-between animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="h-4 w-4 bg-light-gray rounded-full"></div>
                      <div className="h-4 bg-light-gray rounded w-3/4"></div>
                    </div>
                    <div className="h-6 bg-light-gray rounded-full w-20"></div>
                  </div>
                ))}
              </div>
            ) : stats.recentActivities.length > 0 ? (
              <div className="space-y-4 transition-all duration-300 ease-in-out">
                {stats.recentActivities.slice(0, showAllActivities ? stats.recentActivities.length : 5).map((activity) => (
                  <div key={activity.id} className="flex items-center justify-between p-3 bg-pure-white rounded-lg border-2 border-primary/20 hover:bg-primary/10 hover:border-primary/40 transition-all duration-200 shadow-sm">
                    <div className="flex items-center gap-3">
                      {getActivityIcon(activity.type)}
                      <p className="text-sm text-dark-gray font-semibold">{activity.message}</p>
                    </div>
                    <Badge className="bg-accent/30 text-accent border-2 border-accent/50 hover:bg-accent/40 font-semibold shadow-sm">
                      {activity.time}
                    </Badge>
                  </div>
                ))}
                
                {/* View More Footer */}
                {stats.totalActivities > 5 && (
                  <div className="border-t border-primary/20 pt-4 mt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-medium-gray">
                        <Activity className="h-4 w-4 text-primary" />
                        <span className="font-medium">
                          {showAllActivities 
                            ? `Showing all ${stats.totalActivities} activities` 
                            : `${Math.max(0, stats.totalActivities - 5)} more activities available`
                          }
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
                          onClick={() => setShowAllActivities(!showAllActivities)}
                        >
                          {showAllActivities ? 'Show Less' : 'Show More'}
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-accent hover:text-accent/80 hover:bg-accent/10"
                          asChild
                        >
                          <a href="/activities" className="text-sm font-medium">
                            View All
                          </a>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <Activity className="h-12 w-12 mx-auto mb-4 text-light-gray" />
                <p className="text-medium-gray font-medium">No recent activities</p>
                <p className="text-sm text-medium-gray">Activities will appear here as they happen</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-2 border-accent/30 shadow-lg bg-gradient-to-br from-pure-white to-accent/10">
          <CardHeader className="bg-gradient-to-r from-accent/20 to-cream/20 border-b-2 border-accent/30">
            <CardTitle className="text-accent flex items-center gap-2 font-bold">
              <DollarSign className="h-5 w-5 text-accent" />
              Inventory Value
            </CardTitle>
            <CardDescription className="text-dark-gray font-medium">
              Total stock value and quick actions
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-6">
                              <div className="text-center p-4 bg-accent/30 rounded-lg border-2 border-accent shadow-md">
                  <div className="text-3xl font-bold text-accent">
                    {isLoading ? "..." : formatCurrency(stats.totalInventoryValue)}
                  </div>
                  <p className="text-sm text-dark-gray font-semibold">Current stock value</p>
                </div>
              <div className="space-y-3">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full justify-start border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30" 
                  asChild
                >
                  <a href="/customers">
                    <Users className="mr-2 h-4 w-4 text-primary" />
                    Manage Customers
                  </a>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full justify-start border-accent/20 text-accent hover:bg-accent/10 hover:border-accent/30"
                  asChild
                >
                  <a href="/inventory">
                    <Package className="mr-2 h-4 w-4 text-accent" />
                    Check Inventory
                  </a>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full justify-start border-destructive/20 text-destructive hover:bg-destructive/10 hover:border-destructive/30"
                  asChild
                >
                  <a href="/alerts">
                    <AlertTriangle className="mr-2 h-4 w-4 text-destructive" />
                    View Alerts
                  </a>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-2 border-primary/30 shadow-md bg-gradient-to-r from-primary/10 to-primary/20 hover:shadow-lg transition-all duration-300">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
                              <div>
                  <p className="text-sm font-semibold text-dark-gray">Today's Revenue</p>
                  <p className="text-2xl font-bold text-primary">
                    {isLoading ? "..." : formatCurrency(stats.todayRevenue)}
                  </p>
                </div>
              <TrendingUp className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-accent/30 shadow-md bg-gradient-to-r from-accent/10 to-accent/20 hover:shadow-lg transition-all duration-300">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-sm font-semibold text-dark-gray">Appointments</p>
                  <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold bg-accent/30 text-accent rounded-full border-2 border-accent/50">
                    <div className="w-2 h-2 bg-accent rounded-full animate-pulse"></div>
                    Live
                  </span>
                </div>
                <p className="text-2xl font-bold text-accent">
                  {isLoading ? "..." : stats.pendingAppointments}
                </p>
                <p className="text-xs text-dark-gray mt-1 font-semibold">Pending sessions</p>
              </div>
              <Calendar className="h-8 w-8 text-accent" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-cream/30 shadow-md bg-gradient-to-r from-cream/10 to-cream/20 hover:shadow-lg transition-all duration-300">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-dark-gray">System Status</p>
                <p className="text-2xl font-bold text-dark-gray">Online</p>
              </div>
              <Zap className="h-8 w-8 text-cream" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}