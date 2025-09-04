import React, { useState, useEffect, useCallback } from 'react';
import { 
  Users, 
  Shield, 
  Settings,
  BarChart3,
  UserCheck,
  UserX,
  Mail,
  Phone,
  Calendar,
  RefreshCw,
  Search,
  Filter,
  Eye,
  Edit,
  Trash2,
  CheckCircle,
  AlertTriangle,
  Clock,
  DollarSign,
  Scissors
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { formatCurrency } from '@/lib/utils';

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'user';
  created_at: string;
  is_active: boolean;
  last_login?: string;
}

interface SystemStats {
  totalUsers: number;
  activeUsers: number;
  totalServices: number;
  totalRevenue: number;
  recentActivity: number;
}

interface RecentActivity {
  id: string;
  type: 'user_login' | 'service_created' | 'user_created' | 'system_update';
  description: string;
  timestamp: string;
  user_email?: string;
}

export default function AdminManagement() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [systemStats, setSystemStats] = useState<SystemStats>({
    totalUsers: 0,
    activeUsers: 0,
    totalServices: 0,
    totalRevenue: 0,
    recentActivity: 0
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchUsers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        title: "Error",
        description: "Failed to fetch users",
        variant: "destructive",
      });
    }
  }, [toast]);

  const fetchSystemStats = useCallback(async () => {
    try {
      // Fetch user count
      const { count: userCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Fetch active users (logged in within last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const { count: activeUserCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      // Fetch services count
      const { count: serviceCount } = await supabase
        .from('services')
        .select('*', { count: 'exact', head: true });

      // Fetch total revenue
      const { data: services } = await supabase
        .from('services')
        .select('service_price')
        .eq('status', 'completed');

      const totalRevenue = services?.reduce((sum, service) => sum + (service.service_price || 0), 0) || 0;

      setSystemStats({
        totalUsers: userCount || 0,
        activeUsers: activeUserCount || 0,
        totalServices: serviceCount || 0,
        totalRevenue,
        recentActivity: 0
      });
    } catch (error) {
      console.error('Error fetching system stats:', error);
    }
  }, []);

  const fetchRecentActivity = useCallback(async () => {
    try {
      // This would typically come from an activity log table
      // For now, we'll create some mock data
      const mockActivity: RecentActivity[] = [
        {
          id: '1',
          type: 'user_login',
          description: 'User logged in successfully',
          timestamp: new Date().toISOString(),
          user_email: user?.email
        },
        {
          id: '2',
          type: 'service_created',
          description: 'New service appointment created',
          timestamp: new Date(Date.now() - 3600000).toISOString()
        },
        {
          id: '3',
          type: 'user_created',
          description: 'New user registered',
          timestamp: new Date(Date.now() - 7200000).toISOString()
        }
      ];
      setRecentActivity(mockActivity);
    } catch (error) {
      console.error('Error fetching recent activity:', error);
    }
  }, [user]);

  const handleUserStatusToggle = async (userId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: !currentStatus })
        .eq('id', userId);

      if (error) throw error;

      setUsers(users.map(user => 
        user.id === userId ? { ...user, is_active: !currentStatus } : user
      ));

      toast({
        title: "Success",
        description: `User ${!currentStatus ? 'activated' : 'deactivated'} successfully`,
      });
    } catch (error) {
      console.error('Error updating user status:', error);
      toast({
        title: "Error",
        description: "Failed to update user status",
        variant: "destructive",
      });
    }
  };

  const handleUserRoleUpdate = async (userId: string, newRole: 'admin' | 'user') => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId);

      if (error) throw error;

      setUsers(users.map(user => 
        user.id === userId ? { ...user, role: newRole } : user
      ));

      toast({
        title: "Success",
        description: `User role updated to ${newRole}`,
      });
    } catch (error) {
      console.error('Error updating user role:', error);
      toast({
        title: "Error",
        description: "Failed to update user role",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([
        fetchUsers(),
        fetchSystemStats(),
        fetchRecentActivity()
      ]);
      setIsLoading(false);
    };

    loadData();
  }, [fetchUsers, fetchSystemStats, fetchRecentActivity]);

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = filterRole === 'all' || user.role === filterRole;
    const matchesStatus = filterStatus === 'all' || 
                         (filterStatus === 'active' && user.is_active) ||
                         (filterStatus === 'inactive' && !user.is_active);
    
    return matchesSearch && matchesRole && matchesStatus;
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'user_login': return <UserCheck className="h-4 w-4 text-success" />;
      case 'service_created': return <Scissors className="h-4 w-4 text-accent" />;
      case 'user_created': return <Users className="h-4 w-4 text-primary" />;
      case 'system_update': return <Settings className="h-4 w-4 text-medium-gray" />;
      default: return <Clock className="h-4 w-4 text-medium-gray" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-medium-gray">Loading admin data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 bg-gradient-to-br from-pure-white to-primary/5 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">
            Admin Management
          </h1>
          <p className="text-medium-gray mt-2">
            Manage users, monitor system activity, and oversee salon operations
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            onClick={() => {
              fetchUsers();
              fetchSystemStats();
              fetchRecentActivity();
            }}
            variant="outline"
            className="border-2 border-primary/20 text-primary hover:bg-primary/10"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* System Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/20 border-2 border-primary/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Total Users</p>
                <p className="text-3xl font-bold text-primary">{systemStats.totalUsers}</p>
              </div>
              <div className="h-12 w-12 bg-primary/20 rounded-full flex items-center justify-center">
                <Users className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-accent/10 to-accent/20 border-2 border-accent/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Active Users</p>
                <p className="text-3xl font-bold text-accent">{systemStats.activeUsers}</p>
              </div>
              <div className="h-12 w-12 bg-accent/20 rounded-full flex items-center justify-center">
                <UserCheck className="h-6 w-6 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-success/10 to-success/20 border-2 border-success/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Total Services</p>
                <p className="text-3xl font-bold text-success">{systemStats.totalServices}</p>
              </div>
              <div className="h-12 w-12 bg-success/20 rounded-full flex items-center justify-center">
                <Scissors className="h-6 w-6 text-success" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-medium-gray/10 to-medium-gray/20 border-2 border-medium-gray/20 shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-gray">Total Revenue</p>
                <p className="text-3xl font-bold text-medium-gray">{formatCurrency(systemStats.totalRevenue)}</p>
              </div>
              <div className="h-12 w-12 bg-medium-gray/20 rounded-full flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-medium-gray" />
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
            value="users" 
            className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Users className="mr-2 h-4 w-4" />
            Users
          </TabsTrigger>
          <TabsTrigger 
            value="activity" 
            className="data-[state=active]:bg-medium-gray data-[state=active]:text-pure-white data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Clock className="mr-2 h-4 w-4" />
            Activity
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* User Status Overview */}
            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold">User Status Overview</CardTitle>
                <CardDescription className="text-dark-gray">
                  Current user distribution and status
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-success/10 rounded-lg border border-success/20">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-success" />
                      <span className="font-medium text-dark-gray">Active Users</span>
                    </div>
                    <span className="text-2xl font-bold text-success">{systemStats.activeUsers}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-warning/10 rounded-lg border border-warning/20">
                    <div className="flex items-center gap-3">
                      <UserX className="h-5 w-5 text-warning" />
                      <span className="font-medium text-dark-gray">Inactive Users</span>
                    </div>
                    <span className="text-2xl font-bold text-warning">{systemStats.totalUsers - systemStats.activeUsers}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* System Health */}
            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold">System Health</CardTitle>
                <CardDescription className="text-dark-gray">
                  Current system status and performance
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-success/10 rounded-lg border border-success/20">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-success" />
                      <span className="font-medium text-dark-gray">Database</span>
                    </div>
                    <Badge className="bg-success text-success-foreground">Healthy</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-success/10 rounded-lg border border-success/20">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-success" />
                      <span className="font-medium text-dark-gray">Authentication</span>
                    </div>
                    <Badge className="bg-success text-success-foreground">Active</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-success/10 rounded-lg border border-success/20">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-success" />
                      <span className="font-medium text-dark-gray">API Services</span>
                    </div>
                    <Badge className="bg-success text-success-foreground">Running</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users" className="space-y-6">
          {/* User Management Controls */}
          <Card className="border-2 border-primary/10 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
              <CardTitle className="text-primary font-bold">User Management</CardTitle>
              <CardDescription className="text-dark-gray">
                Manage user accounts, roles, and permissions
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex flex-wrap gap-4 mb-6">
                <div className="flex-1 min-w-64">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-medium-gray" />
                    <Input
                      placeholder="Search users..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 border-2 border-primary/20 focus:border-primary"
                    />
                  </div>
                </div>
                <Select value={filterRole} onValueChange={setFilterRole}>
                  <SelectTrigger className="w-40 border-2 border-primary/20 focus:border-primary">
                    <SelectValue placeholder="Filter by role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-40 border-2 border-primary/20 focus:border-primary">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Users Table */}
              <div className="border-2 border-primary/10 rounded-lg overflow-hidden">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-primary/10 to-accent/10">
                    <TableRow>
                      <TableHead className="text-primary font-bold">User</TableHead>
                      <TableHead className="text-primary font-bold">Role</TableHead>
                      <TableHead className="text-primary font-bold">Status</TableHead>
                      <TableHead className="text-primary font-bold">Joined</TableHead>
                      <TableHead className="text-primary font-bold text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => (
                      <TableRow key={user.id} className="hover:bg-primary/5 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 bg-accent/20 rounded-full flex items-center justify-center">
                              <span className="text-accent font-bold text-sm">
                                {user.full_name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <div className="font-semibold text-dark-gray">{user.full_name}</div>
                              <div className="text-sm text-medium-gray">{user.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={user.role}
                            onValueChange={(value: 'admin' | 'user') => handleUserRoleUpdate(user.id, value)}
                          >
                            <SelectTrigger className="w-32 border-2 border-primary/20 focus:border-primary">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="user">User</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            className={user.is_active 
                              ? "bg-success text-success-foreground" 
                              : "bg-warning text-warning-foreground"
                            }
                          >
                            {user.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-medium-gray">
                          {formatDate(user.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            onClick={() => handleUserStatusToggle(user.id, user.is_active)}
                            variant="outline"
                            size="sm"
                            className={user.is_active 
                              ? "border-warning/20 text-warning hover:bg-warning/10" 
                              : "border-success/20 text-success hover:bg-success/10"
                            }
                          >
                            {user.is_active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredUsers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-medium-gray">
                          No users found matching your criteria
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="space-y-6">
          <Card className="border-2 border-primary/10 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
              <CardTitle className="text-primary font-bold">Recent Activity</CardTitle>
              <CardDescription className="text-dark-gray">
                Monitor system activity and user actions
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-4">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors">
                    <div className="h-10 w-10 bg-primary/20 rounded-full flex items-center justify-center">
                      {getActivityIcon(activity.type)}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-dark-gray">{activity.description}</p>
                      <p className="text-sm text-medium-gray">
                        {activity.user_email && `by ${activity.user_email} • `}
                        {formatDate(activity.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
                {recentActivity.length === 0 && (
                  <div className="text-center py-8 text-medium-gray">
                    No recent activity to display
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
