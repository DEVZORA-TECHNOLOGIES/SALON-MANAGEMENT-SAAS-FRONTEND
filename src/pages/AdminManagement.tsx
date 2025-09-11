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
import { useIsMobile } from '@/hooks/use-mobile';
import { formatCurrency } from '@/lib/utils';
import { PagePermissionsManager } from '@/components/admin/PagePermissionsManager';
import { PermissionTestPanel } from '@/components/admin/PermissionTestPanel';
import { ActivityManager } from '@/components/admin/ActivityManager';

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'user';
  created_at: string;
  updated_at: string;
  is_active?: boolean;
  last_login?: string;
}

interface SystemStats {
  totalUsers: number;
  activeUsers: number;
  totalServices: number;
  totalRevenue: number;
  recentActivity: number;
}


export default function AdminManagement() {
  const isMobile = useIsMobile();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [systemStats, setSystemStats] = useState<SystemStats>({
    totalUsers: 0,
    activeUsers: 0,
    totalServices: 0,
    totalRevenue: 0,
    recentActivity: 0
  });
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
      
      // Ensure all users have is_active field (default to true if missing)
      const usersWithDefaults = (data || []).map(user => ({
        ...user,
        is_active: (user as any).is_active !== undefined ? (user as any).is_active : true,
        last_login: (user as any).last_login || null
      }));
      
      setUsers(usersWithDefaults);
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


  const handleUserStatusToggle = async (userId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: !currentStatus } as any)
        .eq('id', userId);

      if (error) {
        console.error('Database error:', error);
        throw error;
      }

      setUsers(users.map(user => 
        user.id === userId ? { ...user, is_active: !currentStatus } : user
      ));


      toast({
        title: "Success",
        description: `User ${!currentStatus ? 'activated' : 'deactivated'} successfully`,
      });
    } catch (error) {
      console.error('Error updating user status:', error);
      
      // Check if it's a column doesn't exist error
      if (error instanceof Error && error.message.includes('column "is_active" does not exist')) {
        toast({
          title: "Database Schema Error",
          description: "The is_active field is missing from the profiles table. Please run the database migration script.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: `Failed to update user status: ${error instanceof Error ? error.message : 'Unknown error'}`,
          variant: "destructive",
        });
      }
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
        fetchSystemStats()
      ]);
      setIsLoading(false);
    };

    loadData();
  }, [fetchUsers, fetchSystemStats]);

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

  // Mobile layout
  if (isMobile) {
    return (
      <div className="space-y-4 p-4">
        {/* Mobile Header */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Admin Management</h1>
            <p className="text-sm text-gray-600">System administration and user management</p>
          </div>
          <Button 
            onClick={() => {
              fetchUsers();
              fetchSystemStats();
            }} 
            disabled={isLoading} 
            className="w-full"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Data
          </Button>
        </div>

        {/* Mobile System Overview Cards */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/20 border-2 border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Total Users</p>
                  <p className="text-xl font-bold text-primary">{systemStats.totalUsers}</p>
                </div>
                <div className="h-8 w-8 bg-primary/20 rounded-full flex items-center justify-center">
                  <Users className="h-4 w-4 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500/10 to-green-500/20 border-2 border-green-500/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Active Users</p>
                  <p className="text-xl font-bold text-green-600">{systemStats.activeUsers}</p>
                </div>
                <div className="h-8 w-8 bg-green-500/20 rounded-full flex items-center justify-center">
                  <UserCheck className="h-4 w-4 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-500/20 border-2 border-blue-500/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Total Services</p>
                  <p className="text-xl font-bold text-blue-600">{systemStats.totalServices}</p>
                </div>
                <div className="h-8 w-8 bg-blue-500/20 rounded-full flex items-center justify-center">
                  <Scissors className="h-4 w-4 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-500/20 border-2 border-yellow-500/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Total Revenue</p>
                  <p className="text-xl font-bold text-yellow-600">{formatCurrency(systemStats.totalRevenue)}</p>
                </div>
                <div className="h-8 w-8 bg-yellow-500/20 rounded-full flex items-center justify-center">
                  <DollarSign className="h-4 w-4 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-5 bg-gradient-to-r from-primary/10 to-accent/10">
            <TabsTrigger value="overview" className="text-xs">
              <BarChart3 className="mr-1 h-3 w-3" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="users" className="text-xs">
              <Users className="mr-1 h-3 w-3" />
              Users
            </TabsTrigger>
            <TabsTrigger value="permissions" className="text-xs">
              <Shield className="mr-1 h-3 w-3" />
              Permissions
            </TabsTrigger>
            <TabsTrigger value="test" className="text-xs">
              <Settings className="mr-1 h-3 w-3" />
              Test
            </TabsTrigger>
            <TabsTrigger value="activity" className="text-xs">
              <Clock className="mr-1 h-3 w-3" />
              Activity
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            {/* User Status Overview */}
            <Card className="border-2 border-primary/10">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold text-lg">User Status Overview</CardTitle>
                <CardDescription className="text-gray-600">
                  Current user distribution and status
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="font-medium text-gray-700">Active Users</span>
                    </div>
                    <span className="text-xl font-bold text-green-600">{systemStats.activeUsers}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-yellow-500/10 rounded-lg border border-yellow-500/20">
                    <div className="flex items-center gap-2">
                      <UserX className="h-4 w-4 text-yellow-600" />
                      <span className="font-medium text-gray-700">Inactive Users</span>
                    </div>
                    <span className="text-xl font-bold text-yellow-600">{systemStats.totalUsers - systemStats.activeUsers}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* System Performance */}
            <Card className="border-2 border-primary/10">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold text-lg">System Performance</CardTitle>
                <CardDescription className="text-gray-600">
                  Key performance indicators
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-600">User Activity Rate</span>
                    <span className="text-sm font-bold text-primary">
                      {systemStats.totalUsers > 0 ? Math.round((systemStats.activeUsers / systemStats.totalUsers) * 100) : 0}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-600">Total Services</span>
                    <span className="text-sm font-bold text-primary">{systemStats.totalServices}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-600">Total Revenue</span>
                    <span className="text-sm font-bold text-primary">{formatCurrency(systemStats.totalRevenue)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-4">
            {/* Search and Filters */}
            <Card>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search users..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Select value={filterRole} onValueChange={setFilterRole}>
                      <SelectTrigger>
                        <SelectValue placeholder="Role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Roles</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="user">User</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                      <SelectTrigger>
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Users List */}
            <div className="space-y-3">
              {filteredUsers.map((user) => (
                <Card key={user.id}>
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-semibold text-lg">{user.full_name}</h3>
                          <p className="text-sm text-gray-600">{user.email}</p>
                        </div>
                        <Badge variant={user.is_active ? 'default' : 'secondary'}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          <span className="text-gray-600">
                            Joined: {new Date(user.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-gray-400" />
                          <span className="text-gray-600 capitalize">{user.role}</span>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleUserStatusToggle(user.id, user.is_active)}
                          className="flex-1"
                        >
                          {user.is_active ? (
                            <UserX className="h-4 w-4 mr-1" />
                          ) : (
                            <UserCheck className="h-4 w-4 mr-1" />
                          )}
                          {user.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleUserRoleUpdate(user.id, user.role === 'admin' ? 'user' : 'admin')}
                          className="flex-1"
                        >
                          <Shield className="h-4 w-4 mr-1" />
                          {user.role === 'admin' ? 'Make User' : 'Make Admin'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Empty State */}
            {filteredUsers.length === 0 && (
              <Card>
                <CardContent className="p-6 text-center">
                  <Users className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No users found</h3>
                  <p className="text-gray-500 mb-4">
                    {searchQuery ? 'Try adjusting your search criteria' : "No users match your filters"}
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Permissions Tab */}
          <TabsContent value="permissions" className="space-y-4">
            <Card className="border-2 border-primary/10">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold text-lg">Permission Management</CardTitle>
                <CardDescription className="text-gray-600">
                  Manage user roles and system permissions
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-4">
                  {/* Role Overview */}
                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-800">Role Overview</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                        <div className="flex items-center gap-2 mb-2">
                          <Shield className="h-4 w-4 text-primary" />
                          <span className="font-medium text-primary">Admin</span>
                        </div>
                        <p className="text-xs text-gray-600">Full system access</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {users.filter(u => u.role === 'admin').length} users
                        </p>
                      </div>
                      <div className="p-3 bg-gray-100 rounded-lg border border-gray-200">
                        <div className="flex items-center gap-2 mb-2">
                          <Users className="h-4 w-4 text-gray-600" />
                          <span className="font-medium text-gray-700">User</span>
                        </div>
                        <p className="text-xs text-gray-600">Limited access</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {users.filter(u => u.role === 'user').length} users
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Permission Settings */}
                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-800">Permission Settings</h4>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                        <span className="text-sm text-gray-700">Service Management</span>
                        <Badge variant="default" className="bg-green-100 text-green-800">Enabled</Badge>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                        <span className="text-sm text-gray-700">User Management</span>
                        <Badge variant="default" className="bg-green-100 text-green-800">Admin Only</Badge>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                        <span className="text-sm text-gray-700">Financial Reports</span>
                        <Badge variant="default" className="bg-green-100 text-green-800">Admin Only</Badge>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                        <span className="text-sm text-gray-700">Inventory Management</span>
                        <Badge variant="default" className="bg-green-100 text-green-800">Enabled</Badge>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-800">Quick Actions</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <Button size="sm" variant="outline" className="text-xs">
                        <Shield className="h-3 w-3 mr-1" />
                        Manage Roles
                      </Button>
                      <Button size="sm" variant="outline" className="text-xs">
                        <Settings className="h-3 w-3 mr-1" />
                        Edit Permissions
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Test Tab */}
          <TabsContent value="test" className="space-y-4">
            <Card className="border-2 border-primary/10">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold text-lg">System Testing</CardTitle>
                <CardDescription className="text-gray-600">
                  Test system functionality and performance
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-4">
                  {/* Test Status */}
                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-800">System Status</h4>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                        <span className="text-sm text-gray-700">Database Connection</span>
                        <Badge variant="default" className="bg-green-100 text-green-800">Online</Badge>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                        <span className="text-sm text-gray-700">API Endpoints</span>
                        <Badge variant="default" className="bg-green-100 text-green-800">Healthy</Badge>
                      </div>
                      <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                        <span className="text-sm text-gray-700">Authentication</span>
                        <Badge variant="default" className="bg-green-100 text-green-800">Active</Badge>
                      </div>
                    </div>
                  </div>

                  {/* Test Actions */}
                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-800">Test Actions</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <Button size="sm" variant="outline" className="text-xs">
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Run Tests
                      </Button>
                      <Button size="sm" variant="outline" className="text-xs">
                        <BarChart3 className="h-3 w-3 mr-1" />
                        Performance
                      </Button>
                      <Button size="sm" variant="outline" className="text-xs">
                        <Shield className="h-3 w-3 mr-1" />
                        Security
                      </Button>
                      <Button size="sm" variant="outline" className="text-xs">
                        <Settings className="h-3 w-3 mr-1" />
                        Config
                      </Button>
                    </div>
                  </div>

                  {/* System Info */}
                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-800">System Information</h4>
                    <div className="text-xs text-gray-600 space-y-1">
                      <p>Version: 1.0.0</p>
                      <p>Last Updated: {new Date().toLocaleDateString()}</p>
                      <p>Environment: Production</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Activity Tab */}
          <TabsContent value="activity" className="space-y-4">
            <Card className="border-2 border-primary/10">
              <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-primary font-bold text-lg">Recent Activity</CardTitle>
                <CardDescription className="text-gray-600">
                  System activity and user actions
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="text-center text-gray-500 py-8">
                    <Clock className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <p className="text-sm">Activity monitoring coming soon</p>
                    <p className="text-xs text-gray-400">This feature will show recent user actions and system events</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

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
        <TabsList className="grid w-full grid-cols-5 bg-gradient-to-r from-primary/10 to-accent/10 border-2 border-primary/20">
          <TabsTrigger 
            value="overview" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger 
            value="users" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Users className="mr-2 h-4 w-4" />
            Users
          </TabsTrigger>
          <TabsTrigger 
            value="permissions" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Shield className="mr-2 h-4 w-4" />
            Permissions
          </TabsTrigger>
          <TabsTrigger 
            value="test" 
            className="data-[state=active]:bg-green-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Settings className="mr-2 h-4 w-4" />
            Test
          </TabsTrigger>
          <TabsTrigger 
            value="activity" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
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

        {/* Page Permissions Tab */}
        <TabsContent value="permissions" className="space-y-6">
          <PagePermissionsManager />
        </TabsContent>

        {/* Permission Test Tab */}
        <TabsContent value="test" className="space-y-6">
          <PermissionTestPanel />
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="space-y-6">
          <ActivityManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
