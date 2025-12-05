import React from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  UserCheck, 
  Package, 
  AlertTriangle, 
  TrendingUp, 
  Calendar, 
  Activity, 
  DollarSign, 
  Zap,
  ArrowRight,
  Clock,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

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

interface MobileDashboardLayoutProps {
  stats: DashboardStats;
  isLoading: boolean;
  showAllActivities: boolean;
  setShowAllActivities: (show: boolean) => void;
  fetchStats: () => void;
}

export function MobileDashboardLayout({
  stats,
  isLoading,
  showAllActivities,
  setShowAllActivities,
  fetchStats
}: MobileDashboardLayoutProps) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null; // This component is only for mobile
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'service':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'customer':
        return <Users className="h-4 w-4 text-blue-600" />;
      case 'inventory':
        return <Package className="h-4 w-4 text-orange-600" />;
      case 'alert':
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      default:
        return <Activity className="h-4 w-4 text-gray-600" />;
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4 w-full max-w-full overflow-x-hidden">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded mb-4"></div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-20 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 w-full max-w-full overflow-x-hidden">
      {/* Mobile Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">Dashboard</h1>
          <p className="text-sm text-gray-600">Salon overview</p>
        </div>
        <Button
          onClick={fetchStats}
          size="sm"
          variant="outline"
          className="text-primary border-primary/20 hover:bg-primary/10"
        >
          <TrendingUp className="h-4 w-4" />
        </Button>
      </div>

      {/* Mobile Stats Grid */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-600" />
            <span className="text-xs font-medium text-gray-600">Customers</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {stats.totalCustomers}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-gray-600">Workers</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {stats.totalWorkers}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-gray-600">Today's Revenue</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {formatCurrency(stats.todayRevenue)}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-purple-600" />
            <span className="text-xs font-medium text-gray-600">Appointments</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {stats.pendingAppointments}
          </div>
        </Card>
      </div>

      {/* Inventory & Alerts Row */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-orange-600" />
            <span className="text-xs font-medium text-gray-600">Low Stock</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {stats.lowStockItems}
          </div>
          <div className="text-xs text-gray-500">
            {formatCurrency(stats.totalInventoryValue)} total value
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <span className="text-xs font-medium text-gray-600">Alerts</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {stats.unreadAlerts}
          </div>
          <div className="text-xs text-gray-500">
            {stats.criticalAlerts} critical
          </div>
        </Card>
      </div>

      {/* Recent Activities */}
      <Card className="p-4">
        <CardHeader className="p-0 pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Recent Activities</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAllActivities(!showAllActivities)}
              className="text-xs text-primary hover:text-primary/80"
            >
              {showAllActivities ? 'Show Less' : 'Show All'}
            </Button>
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          <div className="space-y-3">
            {(showAllActivities ? stats.recentActivities : stats.recentActivities.slice(0, 3)).map((activity) => (
              <div key={activity.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50">
                <div className="flex-shrink-0 mt-0.5">
                  {getActivityIcon(activity.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900">{activity.message}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Clock className="h-3 w-3 text-gray-400" />
                    <span className="text-xs text-gray-500">{activity.time}</span>
                  </div>
                </div>
              </div>
            ))}
            
            {stats.recentActivities.length === 0 && (
              <div className="text-center py-4">
                <Activity className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No recent activities</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="p-4">
        <CardHeader className="p-0 pb-3">
          <CardTitle className="text-base font-semibold">Quick Actions</CardTitle>
        </CardHeader>
        
        <CardContent className="p-0">
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="h-12 flex flex-col items-center gap-1 text-xs"
              onClick={() => window.location.href = '/services'}
            >
              <Zap className="h-4 w-4" />
              New Service
            </Button>
            <Button
              variant="outline"
              className="h-12 flex flex-col items-center gap-1 text-xs"
              onClick={() => window.location.href = '/customers'}
            >
              <Users className="h-4 w-4" />
              Add Customer
            </Button>
            <Button
              variant="outline"
              className="h-12 flex flex-col items-center gap-1 text-xs"
              onClick={() => window.location.href = '/inventory'}
            >
              <Package className="h-4 w-4" />
              Check Inventory
            </Button>
            <Button
              variant="outline"
              className="h-12 flex flex-col items-center gap-1 text-xs"
              onClick={() => window.location.href = '/alerts'}
            >
              <AlertTriangle className="h-4 w-4" />
              View Alerts
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}






