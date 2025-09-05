import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  RefreshCw, 
  Calendar, 
  User, 
  Settings, 
  Eye, 
  EyeOff,
  ChevronDown,
  ChevronUp,
  Clock,
  AlertTriangle,
  CheckCircle,
  Info,
  X,
  MoreHorizontal
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/utils';

interface Activity {
  id: string;
  activity_type: string;
  description: string;
  entity_type?: string;
  entity_id?: string;
  metadata?: any;
  created_at: string;
  user_id?: string;
  user_email?: string;
}

interface ActivityFilters {
  search: string;
  activityType: string;
  dateRange: string;
  user: string;
  severity: string;
}

interface ActivityStats {
  total: number;
  today: number;
  thisWeek: number;
  thisMonth: number;
}

const ACTIVITY_TYPES = [
  'all',
  'user_login',
  'user_logout',
  'user_created',
  'user_updated',
  'user_deleted',
  'service_created',
  'service_updated',
  'service_cancelled',
  'service_completed',
  'customer_created',
  'customer_updated',
  'inventory_added',
  'inventory_updated',
  'inventory_low_stock',
  'expense_created',
  'expense_updated',
  'permission_granted',
  'permission_revoked',
  'system_alert',
  'backup_created',
  'data_exported'
];

const DATE_RANGES = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_week', label: 'Last Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'last_90_days', label: 'Last 90 Days' }
];

const SEVERITY_LEVELS = [
  { value: 'all', label: 'All Severities', color: 'bg-gray-100 text-gray-800' },
  { value: 'low', label: 'Low', color: 'bg-blue-100 text-blue-800' },
  { value: 'medium', label: 'Medium', color: 'bg-yellow-100 text-yellow-800' },
  { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-800' },
  { value: 'critical', label: 'Critical', color: 'bg-red-100 text-red-800' }
];

const ITEMS_PER_PAGE = 20;

export function ActivityManager() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [filteredActivities, setFilteredActivities] = useState<Activity[]>([]);
  const [stats, setStats] = useState<ActivityStats>({ total: 0, today: 0, thisWeek: 0, thisMonth: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [expandedActivities, setExpandedActivities] = useState<Set<string>>(new Set());
  const [users, setUsers] = useState<Array<{id: string, email: string, name: string}>>([]);
  
  const [filters, setFilters] = useState<ActivityFilters>({
    search: '',
    activityType: 'all',
    dateRange: 'last_30_days',
    user: 'all',
    severity: 'all'
  });

  const { toast } = useToast();

  const fetchUsers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, email, full_name')
        .order('full_name', { ascending: true });

      if (error) {
        console.warn('Error fetching users:', error);
        return;
      }

      setUsers((data || []).map(user => ({
        id: user.user_id,
        email: user.email,
        name: user.full_name
      })));
    } catch (error) {
      console.warn('Error fetching users:', error);
    }
  }, []);

  const fetchActivities = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // Build date filter
      let dateFilter = {};
      const now = new Date();
      
      switch (filters.dateRange) {
        case 'today':
          dateFilter = {
            gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
          };
          break;
        case 'yesterday':
          const yesterday = new Date(now);
          yesterday.setDate(yesterday.getDate() - 1);
          dateFilter = {
            gte: new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate()).toISOString(),
            lt: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
          };
          break;
        case 'this_week':
          const startOfWeek = new Date(now);
          startOfWeek.setDate(now.getDate() - now.getDay());
          dateFilter = { gte: startOfWeek.toISOString() };
          break;
        case 'last_week':
          const lastWeekStart = new Date(now);
          lastWeekStart.setDate(now.getDate() - now.getDay() - 7);
          const lastWeekEnd = new Date(now);
          lastWeekEnd.setDate(now.getDate() - now.getDay());
          dateFilter = {
            gte: lastWeekStart.toISOString(),
            lt: lastWeekEnd.toISOString()
          };
          break;
        case 'this_month':
          dateFilter = {
            gte: new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
          };
          break;
        case 'last_month':
          dateFilter = {
            gte: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(),
            lt: new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
          };
          break;
        case 'last_30_days':
          const thirtyDaysAgo = new Date(now);
          thirtyDaysAgo.setDate(now.getDate() - 30);
          dateFilter = { gte: thirtyDaysAgo.toISOString() };
          break;
        case 'last_90_days':
          const ninetyDaysAgo = new Date(now);
          ninetyDaysAgo.setDate(now.getDate() - 90);
          dateFilter = { gte: ninetyDaysAgo.toISOString() };
          break;
      }

      // Build query
      let query = supabase
        .from('activity_log')
        .select(`
          id,
          activity_type,
          description,
          entity_type,
          entity_id,
          metadata,
          created_at,
          user_id
        `)
        .order('created_at', { ascending: false });

      // Apply date filter
      if (Object.keys(dateFilter).length > 0) {
        if (dateFilter.gte) query = query.gte('created_at', dateFilter.gte);
        if (dateFilter.lt) query = query.lt('created_at', dateFilter.lt);
      }

      // Apply activity type filter
      if (filters.activityType !== 'all') {
        query = query.eq('activity_type', filters.activityType);
      }

      // Apply user filter
      if (filters.user !== 'all') {
        query = query.eq('user_id', filters.user);
      }

      const { data, error } = await query;

      if (error) {
        console.warn('Activity log error, using fallback data:', error);
        // Fallback to mock data
        const mockActivities: Activity[] = generateMockActivities(50);
        setActivities(mockActivities);
        setFilteredActivities(mockActivities);
        setStats({
          total: mockActivities.length,
          today: mockActivities.filter(a => isToday(new Date(a.created_at))).length,
          thisWeek: mockActivities.filter(a => isThisWeek(new Date(a.created_at))).length,
          thisMonth: mockActivities.filter(a => isThisMonth(new Date(a.created_at))).length
        });
        return;
      }

      // Get user emails for activities
      const userIds = [...new Set((data || []).map(activity => activity.user_id).filter(Boolean))];
      let userEmails: Record<string, string> = {};
      
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, email')
          .in('user_id', userIds);
        
        if (profiles) {
          userEmails = profiles.reduce((acc, profile) => {
            acc[profile.user_id] = profile.email;
            return acc;
          }, {} as Record<string, string>);
        }
      }

      const activitiesWithEmails = (data || []).map(activity => ({
        ...activity,
        user_email: activity.user_id ? userEmails[activity.user_id] : undefined
      }));

      setActivities(activitiesWithEmails);
      setFilteredActivities(activitiesWithEmails);
      
      // Calculate stats
      setStats({
        total: activitiesWithEmails.length,
        today: activitiesWithEmails.filter(a => isToday(new Date(a.created_at))).length,
        thisWeek: activitiesWithEmails.filter(a => isThisWeek(new Date(a.created_at))).length,
        thisMonth: activitiesWithEmails.filter(a => isThisMonth(new Date(a.created_at))).length
      });

    } catch (error) {
      console.error('Error fetching activities:', error);
      toast({
        title: "Error",
        description: "Failed to load activities",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchUsers();
    fetchActivities();
  }, [fetchUsers, fetchActivities]);

  // Apply filters
  useEffect(() => {
    let filtered = [...activities];

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(activity => {
        const user = users.find(u => u.id === activity.user_id);
        const userName = user ? user.name : '';
        const userEmail = activity.user_email || '';
        
        return activity.description.toLowerCase().includes(searchLower) ||
               activity.activity_type.toLowerCase().includes(searchLower) ||
               userEmail.toLowerCase().includes(searchLower) ||
               userName.toLowerCase().includes(searchLower);
      });
    }

    // Severity filter (based on activity type)
    if (filters.severity !== 'all') {
      filtered = filtered.filter(activity => {
        const severity = getActivitySeverity(activity.activity_type);
        return severity === filters.severity;
      });
    }

    setFilteredActivities(filtered);
    setTotalPages(Math.ceil(filtered.length / ITEMS_PER_PAGE));
    setCurrentPage(1);
  }, [activities, filters, users]);

  const generateMockActivities = (count: number): Activity[] => {
    const types = [
      'user_login', 'user_logout', 'service_created', 'service_completed',
      'customer_created', 'inventory_added', 'expense_created', 'permission_granted',
      'system_alert', 'backup_created'
    ];
    
    const descriptions = [
      'User logged in successfully',
      'User logged out',
      'New service appointment created',
      'Service appointment completed',
      'New customer registered',
      'Inventory item added',
      'New expense recorded',
      'Permission granted to user',
      'System alert generated',
      'Backup created successfully'
    ];

    return Array.from({ length: count }, (_, i) => ({
      id: `mock-${i}`,
      activity_type: types[i % types.length],
      description: descriptions[i % descriptions.length],
      entity_type: 'user',
      entity_id: `user-${i}`,
      metadata: { test: true },
      created_at: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
      user_email: `user${i}@example.com`
    }));
  };

  const isToday = (date: Date): boolean => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isThisWeek = (date: Date): boolean => {
    const currentDate = new Date();
    const startOfWeek = new Date(currentDate);
    startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
    return date >= startOfWeek;
  };

  const isThisMonth = (date: Date): boolean => {
    const currentDate = new Date();
    return date.getMonth() === currentDate.getMonth() && date.getFullYear() === currentDate.getFullYear();
  };

  const getActivitySeverity = (activityType: string): string => {
    const criticalTypes = ['system_alert', 'user_deleted', 'permission_revoked'];
    const highTypes = ['service_cancelled', 'inventory_low_stock', 'backup_created'];
    const mediumTypes = ['service_created', 'customer_created', 'expense_created'];
    
    if (criticalTypes.includes(activityType)) return 'critical';
    if (highTypes.includes(activityType)) return 'high';
    if (mediumTypes.includes(activityType)) return 'medium';
    return 'low';
  };

  const getActivityIcon = (activityType: string) => {
    const iconMap: Record<string, React.ReactNode> = {
      user_login: <User className="h-4 w-4 text-green-600" />,
      user_logout: <User className="h-4 w-4 text-gray-600" />,
      user_created: <User className="h-4 w-4 text-blue-600" />,
      user_updated: <User className="h-4 w-4 text-yellow-600" />,
      user_deleted: <User className="h-4 w-4 text-red-600" />,
      service_created: <CheckCircle className="h-4 w-4 text-blue-600" />,
      service_updated: <CheckCircle className="h-4 w-4 text-yellow-600" />,
      service_cancelled: <X className="h-4 w-4 text-red-600" />,
      service_completed: <CheckCircle className="h-4 w-4 text-green-600" />,
      customer_created: <User className="h-4 w-4 text-blue-600" />,
      customer_updated: <User className="h-4 w-4 text-yellow-600" />,
      inventory_added: <CheckCircle className="h-4 w-4 text-green-600" />,
      inventory_updated: <CheckCircle className="h-4 w-4 text-yellow-600" />,
      inventory_low_stock: <AlertTriangle className="h-4 w-4 text-orange-600" />,
      expense_created: <CheckCircle className="h-4 w-4 text-green-600" />,
      expense_updated: <CheckCircle className="h-4 w-4 text-yellow-600" />,
      permission_granted: <CheckCircle className="h-4 w-4 text-green-600" />,
      permission_revoked: <X className="h-4 w-4 text-red-600" />,
      system_alert: <AlertTriangle className="h-4 w-4 text-red-600" />,
      backup_created: <CheckCircle className="h-4 w-4 text-blue-600" />,
      data_exported: <Download className="h-4 w-4 text-blue-600" />
    };
    
    return iconMap[activityType] || <Info className="h-4 w-4 text-gray-600" />;
  };

  const getSeverityBadge = (activityType: string) => {
    const severity = getActivitySeverity(activityType);
    const severityConfig = SEVERITY_LEVELS.find(s => s.value === severity);
    return (
      <Badge className={`${severityConfig?.color} text-xs`}>
        {severityConfig?.label}
      </Badge>
    );
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const currentTime = new Date();
    const diffInHours = Math.floor((currentTime.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return 'Yesterday';
    return date.toLocaleDateString();
  };

  const toggleActivityExpansion = (activityId: string) => {
    const newExpanded = new Set(expandedActivities);
    if (newExpanded.has(activityId)) {
      newExpanded.delete(activityId);
    } else {
      newExpanded.add(activityId);
    }
    setExpandedActivities(newExpanded);
  };

  const exportActivities = () => {
    const csvContent = [
      ['Timestamp', 'Type', 'Description', 'User', 'Severity'],
      ...filteredActivities.map(activity => [
        new Date(activity.created_at).toLocaleString(),
        activity.activity_type,
        activity.description,
        activity.user_email || 'System',
        getActivitySeverity(activity.activity_type)
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activities-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const paginatedActivities = filteredActivities.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Header with Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-2 border-primary/20 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-medium-gray">Total Activities</p>
                <p className="text-2xl font-bold text-primary">{stats.total}</p>
              </div>
              <Clock className="h-8 w-8 text-primary/60" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-green-200 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-medium-gray">Today</p>
                <p className="text-2xl font-bold text-green-600">{stats.today}</p>
              </div>
              <Calendar className="h-8 w-8 text-green-600/60" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-blue-200 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-medium-gray">This Week</p>
                <p className="text-2xl font-bold text-blue-600">{stats.thisWeek}</p>
              </div>
              <Calendar className="h-8 w-8 text-blue-600/60" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-purple-200 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-medium-gray">This Month</p>
                <p className="text-2xl font-bold text-purple-600">{stats.thisMonth}</p>
              </div>
              <Calendar className="h-8 w-8 text-purple-600/60" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <Card className="border-2 border-medium-gray/20 shadow-lg">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
            <div className="flex flex-col sm:flex-row gap-4 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-medium-gray" />
                <Input
                  placeholder="Search activities..."
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  className="pl-10"
                />
              </div>
              
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="border-2 border-primary/20 text-primary hover:bg-primary/10"
              >
                <Filter className="mr-2 h-4 w-4" />
                Filters
                {showFilters ? <ChevronUp className="ml-2 h-4 w-4" /> : <ChevronDown className="ml-2 h-4 w-4" />}
              </Button>
            </div>

            <div className="flex gap-2">
              <Button
                onClick={fetchActivities}
                variant="outline"
                size="sm"
                className="border-2 border-primary/20 text-primary hover:bg-primary/10"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh
              </Button>
              
              <Button
                onClick={exportActivities}
                variant="outline"
                size="sm"
                className="border-2 border-green-200 text-green-700 hover:bg-green-50"
              >
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
            </div>
          </div>

          {/* Advanced Filters */}
          {showFilters && (
            <div className="mt-6 pt-6 border-t border-medium-gray/20">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-dark-gray">Activity Type</label>
                  <Select
                    value={filters.activityType}
                    onValueChange={(value) => setFilters({ ...filters, activityType: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTIVITY_TYPES.map(type => (
                        <SelectItem key={type} value={type}>
                          {type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-dark-gray">Date Range</label>
                  <Select
                    value={filters.dateRange}
                    onValueChange={(value) => setFilters({ ...filters, dateRange: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select range" />
                    </SelectTrigger>
                    <SelectContent>
                      {DATE_RANGES.map(range => (
                        <SelectItem key={range.value} value={range.value}>
                          {range.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-dark-gray">Severity</label>
                  <Select
                    value={filters.severity}
                    onValueChange={(value) => setFilters({ ...filters, severity: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Severities" />
                    </SelectTrigger>
                    <SelectContent>
                      {SEVERITY_LEVELS.map(severity => (
                        <SelectItem key={severity.value} value={severity.value}>
                          {severity.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-dark-gray">User</label>
                  <Select
                    value={filters.user}
                    onValueChange={(value) => setFilters({ ...filters, user: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Users" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Users</SelectItem>
                      {users.map(user => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.name} ({user.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Activities List */}
      <Card className="border-2 border-medium-gray/20 shadow-lg">
        <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-primary font-bold">
                Activity Log ({filteredActivities.length})
              </CardTitle>
              <CardDescription className="text-dark-gray">
                System activities and user actions
              </CardDescription>
            </div>
            <div className="text-sm text-medium-gray">
              Page {currentPage} of {totalPages}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : paginatedActivities.length === 0 ? (
            <div className="text-center py-8">
              <Clock className="h-12 w-12 text-medium-gray mx-auto mb-4" />
              <p className="text-medium-gray">No activities found</p>
              <p className="text-sm text-light-gray">Try adjusting your filters</p>
            </div>
          ) : (
            <div className="space-y-4">
              {paginatedActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="border border-medium-gray/20 rounded-lg p-4 hover:bg-primary/5 hover:border-primary/20 transition-all duration-200"
                >
                  <div className="flex items-start gap-4">
                    <div className="h-10 w-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                      {getActivityIcon(activity.activity_type)}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-dark-gray mb-1">
                            {activity.description}
                          </p>
                          <div className="flex items-center gap-2 text-sm text-medium-gray">
                            <span>{activity.activity_type.replace(/_/g, ' ')}</span>
                            {(() => {
                              const user = users.find(u => u.id === activity.user_id);
                              const displayName = user ? `${user.name} (${user.email})` : activity.user_email || 'System';
                              return (
                                <>
                                  <span>•</span>
                                  <span>by {displayName}</span>
                                </>
                              );
                            })()}
                            <span>•</span>
                            <span>{formatDate(activity.created_at)}</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 ml-4">
                          {getSeverityBadge(activity.activity_type)}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleActivityExpansion(activity.id)}
                            className="h-8 w-8 p-0"
                          >
                            {expandedActivities.has(activity.id) ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                      
                      {expandedActivities.has(activity.id) && (
                        <div className="mt-4 pt-4 border-t border-medium-gray/20">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="font-medium text-dark-gray">Entity Type:</span>
                              <span className="ml-2 text-medium-gray">{activity.entity_type || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="font-medium text-dark-gray">Entity ID:</span>
                              <span className="ml-2 text-medium-gray">{activity.entity_id || 'N/A'}</span>
                            </div>
                            {activity.metadata && (
                              <div className="md:col-span-2">
                                <span className="font-medium text-dark-gray">Metadata:</span>
                                <pre className="mt-1 p-2 bg-gray-50 rounded text-xs text-medium-gray overflow-x-auto">
                                  {JSON.stringify(activity.metadata, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-6 border-t border-medium-gray/20">
              <div className="text-sm text-medium-gray">
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredActivities.length)} of {filteredActivities.length} activities
              </div>
              
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="border-2 border-primary/20 text-primary hover:bg-primary/10"
                >
                  Previous
                </Button>
                
                <div className="flex gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const page = i + 1;
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(page)}
                        className={currentPage === page 
                          ? "bg-primary text-white" 
                          : "border-2 border-primary/20 text-primary hover:bg-primary/10"
                        }
                      >
                        {page}
                      </Button>
                    );
                  })}
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="border-2 border-primary/20 text-primary hover:bg-primary/10"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
