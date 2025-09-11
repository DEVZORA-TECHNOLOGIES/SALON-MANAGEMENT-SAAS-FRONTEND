import { useState, useEffect } from "react";
import { 
  Bell, 
  AlertTriangle, 
  Info, 
  CheckCircle, 
  X, 
  Filter, 
  Zap, 
  Shield, 
  Eye, 
  EyeOff, 
  Clock,
  Search,
  RefreshCw,
  Settings,
  Trash2,
  Archive,
  Star,
  StarOff,
  MoreHorizontal,
  Calendar,
  TrendingUp,
  TrendingDown,
  Activity,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  BellOff,
  BellRing,
  Target,
  Award,
  Users,
  Package,
  DollarSign,
  ShoppingCart,
  Receipt,
  CreditCard,
  Calendar as CalendarIcon,
  Clock as ClockIcon,
  CheckCircle as CheckCircleIcon,
  XCircle as XCircleIcon,
  Pause as PauseIcon,
  Play as PlayIcon,
  RotateCcw as RotateCcwIcon,
  Volume2 as Volume2Icon,
  VolumeX as VolumeXIcon,
  BellOff as BellOffIcon,
  BellRing as BellRingIcon,
  Target as TargetIcon,
  Award as AwardIcon,
  Users as UsersIcon,
  Package as PackageIcon,
  DollarSign as DollarSignIcon,
  ShoppingCart as ShoppingCartIcon,
  Receipt as ReceiptIcon,
  CreditCard as CreditCardIcon,
  Calendar as CalendarIcon2,
  Clock as ClockIcon2,
  CheckCircle as CheckCircleIcon2,
  XCircle as XCircleIcon2,
  Pause as PauseIcon2,
  Play as PlayIcon2,
  RotateCcw as RotateCcwIcon2,
  Volume2 as Volume2Icon2,
  VolumeX as VolumeXIcon2,
  BellOff as BellOffIcon2,
  BellRing as BellRingIcon2,
  Target as TargetIcon2,
  Award as AwardIcon2,
  Users as UsersIcon2,
  Package as PackageIcon2,
  DollarSign as DollarSignIcon2,
  ShoppingCart as ShoppingCartIcon2,
  Receipt as ReceiptIcon2,
  CreditCard as CreditCardIcon2
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";

interface Alert {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  is_starred: boolean;
  expires_at: string | null;
  created_at: string;
}

export default function Alerts() {
  const isMobile = useIsMobile();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterRead, setFilterRead] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [activeTab, setActiveTab] = useState("all");
  
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchAlerts();
    // Set up real-time subscription
    const subscription = supabase
      .channel('alerts_channel')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'alerts' 
      }, (payload) => {
        console.log('Alert change received!', payload);
        fetchAlerts();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  const fetchAlerts = async () => {
    try {
      const { data, error } = await supabase
        .from("alerts")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAlerts(data || []);
    } catch (error) {
      console.error("Error fetching alerts:", error);
      toast({
        title: "Error",
        description: "Failed to load alerts",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async (alertId: string) => {
    try {
      const { error } = await supabase
        .from("alerts")
        .update({ is_read: true })
        .eq("id", alertId);

      if (error) throw error;
      
      setAlerts(prev => prev.map(alert => 
        alert.id === alertId ? { ...alert, is_read: true } : alert
      ));
      
      toast({ 
        title: "Success", 
        description: "Alert marked as read",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error marking alert as read:", error);
      toast({
        title: "Error",
        description: "Failed to mark alert as read",
        variant: "destructive",
      });
    }
  };

  const markAllAsRead = async () => {
    try {
      const { error } = await supabase
        .from("alerts")
        .update({ is_read: true })
        .eq("is_read", false);

      if (error) throw error;
      
      setAlerts(prev => prev.map(alert => ({ ...alert, is_read: true })));
      toast({ 
        title: "Success", 
        description: "All alerts marked as read",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error marking all alerts as read:", error);
      toast({
        title: "Error",
        description: "Failed to mark all alerts as read",
        variant: "destructive",
      });
    }
  };

  const deleteAlert = async (alertId: string) => {
    try {
      const { error } = await supabase
        .from("alerts")
        .delete()
        .eq("id", alertId);

      if (error) throw error;
      
      setAlerts(prev => prev.filter(alert => alert.id !== alertId));
      toast({ 
        title: "Success", 
        description: "Alert deleted successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error deleting alert:", error);
      toast({
        title: "Error",
        description: "Failed to delete alert",
        variant: "destructive",
      });
    }
  };

  const getSeverityConfig = (severity: string) => {
    const configs = {
      'error': {
        icon: AlertTriangle,
        color: 'text-red-500',
        bgColor: 'bg-red-50',
        borderColor: 'border-red-200',
        badgeColor: 'bg-red-100 text-red-800 border-red-200',
        ringColor: 'ring-red-100'
      },
      'warning': {
        icon: AlertTriangle,
        color: 'text-amber-500',
        bgColor: 'bg-amber-50',
        borderColor: 'border-amber-200',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        ringColor: 'ring-amber-100'
      },
      'info': {
        icon: Info,
        color: 'text-blue-500',
        bgColor: 'bg-blue-50',
        borderColor: 'border-blue-200',
        badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
        ringColor: 'ring-blue-100'
      },
      'success': {
        icon: CheckCircle,
        color: 'text-emerald-500',
        bgColor: 'bg-emerald-50',
        borderColor: 'border-emerald-200',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        ringColor: 'ring-emerald-100'
      },
      'critical': {
        icon: AlertCircle,
        color: 'text-red-600',
        bgColor: 'bg-red-100',
        borderColor: 'border-red-300',
        badgeColor: 'bg-red-200 text-red-900 border-red-300',
        ringColor: 'ring-red-200'
      }
    };
    return configs[severity as keyof typeof configs] || configs.info;
  };

  const getTypeConfig = (type: string) => {
    const configs = {
      'low_stock': { icon: Package, color: 'text-orange-600', label: 'Low Stock' },
      'expiring_soon': { icon: Clock, color: 'text-red-600', label: 'Expiring Soon' },
      'system': { icon: Settings, color: 'text-indigo-600', label: 'System' },
      'maintenance': { icon: Settings, color: 'text-purple-600', label: 'Maintenance' },
      'security': { icon: Shield, color: 'text-pink-600', label: 'Security' },
      'payment': { icon: CreditCard, color: 'text-green-600', label: 'Payment' },
      'inventory': { icon: Package, color: 'text-blue-600', label: 'Inventory' },
      'customer': { icon: Users, color: 'text-cyan-600', label: 'Customer' },
      'service': { icon: Activity, color: 'text-violet-600', label: 'Service' }
    };
    return configs[type.toLowerCase() as keyof typeof configs] || { icon: Bell, color: 'text-gray-600', label: type };
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return 'Yesterday';
    
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return 'Yesterday';
    
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filteredAlerts = alerts.filter(alert => {
    // Search filter
    if (searchQuery && !alert.title.toLowerCase().includes(searchQuery.toLowerCase()) && 
        !alert.message.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    
    // Severity filter
    if (filterSeverity !== "all" && alert.severity !== filterSeverity) return false;
    
    // Type filter
    if (filterType !== "all" && alert.type !== filterType) return false;
    
    // Read status filter
    if (filterRead !== "all") {
      if (filterRead === "read" && !alert.is_read) return false;
      if (filterRead === "unread" && alert.is_read) return false;
    }
    
    // Tab filter
    if (activeTab === "unread" && alert.is_read) return false;
    if (activeTab === "critical" && alert.severity !== "critical") return false;
    if (activeTab === "starred" && !alert.is_starred) return false;
    
    return true;
  });

  const sortedAlerts = [...filteredAlerts].sort((a, b) => {
    switch (sortBy) {
      case 'newest':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'oldest':
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'severity':
        const severityOrder = { critical: 0, error: 1, warning: 2, info: 3, success: 4 };
        return (severityOrder[a.severity as keyof typeof severityOrder] || 5) - 
               (severityOrder[b.severity as keyof typeof severityOrder] || 5);
      default:
        return 0;
    }
  });

  const unreadCount = alerts.filter(alert => !alert.is_read).length;
  const criticalCount = alerts.filter(alert => alert.severity === 'critical').length;
  const starredCount = alerts.filter(alert => alert.is_starred).length;

  const alertTypes = [...new Set(alerts.map(alert => alert.type))];

  // Mobile layout
  if (isMobile) {
    return (
      <div className="space-y-4 p-4">
        {/* Mobile Header */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Alerts & Notifications</h1>
            <p className="text-sm text-gray-600">Stay informed about important events</p>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline"
              onClick={markAllAsRead}
              className="flex-1"
            >
              <Eye className="mr-2 h-4 w-4" />
              Mark All Read
            </Button>
            <Button 
              variant="outline"
              onClick={fetchAlerts}
              className="flex-1"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Mobile Stats */}
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-primary">Total Alerts</span>
              </div>
              <p className="text-2xl font-bold text-primary">{alerts.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-orange-500" />
                <span className="text-sm font-medium text-orange-500">Unread</span>
              </div>
              <p className="text-2xl font-bold text-orange-500">
                {alerts.filter(alert => !alert.is_read).length}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Filters */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Filters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search alerts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Severity</Label>
                <Select value={filterSeverity} onValueChange={setFilterSeverity}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Severities" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Severities</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="warning">Warning</SelectItem>
                    <SelectItem value="info">Info</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label className="text-sm font-medium">Type</Label>
                <Select value={filterType} onValueChange={setFilterType}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {alertTypes.map(type => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Mobile Alerts List */}
        <div className="space-y-3">
          {filteredAlerts.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <Bell className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No alerts found</h3>
                <p className="text-gray-500">
                  {searchQuery ? 'Try adjusting your search criteria' : "You're all caught up!"}
                </p>
              </CardContent>
            </Card>
          ) : (
            filteredAlerts.map((alert) => {
              const severityConfig = getSeverityConfig(alert.severity);
              const typeConfig = getTypeConfig(alert.type);
              const SeverityIcon = severityConfig.icon;
              const TypeIcon = typeConfig.icon;
              
              return (
                <Card key={alert.id} className={`${alert.is_read ? 'opacity-60' : ''}`}>
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <div className={`p-2 rounded-lg ${severityConfig.bgColor}`}>
                            <SeverityIcon className={`h-4 w-4 ${severityConfig.color}`} />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-sm">{alert.title}</h3>
                            <p className="text-xs text-gray-500 mt-1">{alert.message}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {alert.is_starred && (
                            <Star className="h-4 w-4 text-yellow-500" />
                          )}
                          <Badge variant="outline" className="text-xs">
                            {alert.severity}
                          </Badge>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <div className="flex items-center gap-2">
                          <TypeIcon className="h-3 w-3" />
                          <span>{alert.type}</span>
                        </div>
                        <span>{formatTimeAgo(alert.created_at)}</span>
                      </div>
                      
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => markAsRead(alert.id)}
                          className="flex-1"
                        >
                          <Eye className="h-3 w-3 mr-1" />
                          {alert.is_read ? 'Mark Unread' : 'Mark Read'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleStar(alert.id)}
                          className="flex-1"
                        >
                          {alert.is_starred ? (
                            <StarOff className="h-3 w-3 mr-1" />
                          ) : (
                            <Star className="h-3 w-3 mr-1" />
                          )}
                          {alert.is_starred ? 'Unstar' : 'Star'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Alerts & Notifications
          </h1>
          <p className="text-muted-foreground">
            Stay informed about important events and system status
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline"
            onClick={markAllAsRead}
            className="border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
          >
            <Eye className="mr-2 h-4 w-4" />
            Mark All Read
          </Button>
          <Button 
            variant="outline"
            onClick={fetchAlerts}
            className="border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-2 border-primary/10 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Bell className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Alerts</p>
                <p className="text-2xl font-bold text-primary">{alerts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-accent/10 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-accent/10 rounded-lg">
                <Eye className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Unread</p>
                <p className="text-2xl font-bold text-accent">{unreadCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-medium-gray/10 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-medium-gray/10 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-medium-gray" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Critical</p>
                <p className="text-2xl font-bold text-medium-gray">{criticalCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-light-gray/10 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-light-gray/10 rounded-lg">
                <Star className="h-5 w-5 text-light-gray" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Starred</p>
                <p className="text-2xl font-bold text-light-gray">{starredCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Card className="border-2 border-primary/10 shadow-lg">
        <CardHeader className="bg-gradient-to-r from-primary/5 to-accent/5 border-b border-primary/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                Alert Center
              </CardTitle>
              <CardDescription>
                Manage and monitor all system alerts and notifications
              </CardDescription>
            </div>
            
            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search alerts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-full sm:w-64"
                />
              </div>
              
              <Select value={filterSeverity} onValueChange={setFilterSeverity}>
                <SelectTrigger className="w-full sm:w-32">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severity</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-full sm:w-32">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {alertTypes.map(type => (
                    <SelectItem key={type} value={type}>
                      {getTypeConfig(type).label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-full sm:w-32">
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="oldest">Oldest</SelectItem>
                  <SelectItem value="severity">Severity</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-4 bg-gray-50 rounded-none border-b">
              <TabsTrigger 
                value="all" 
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
              >
                All ({alerts.length})
              </TabsTrigger>
              <TabsTrigger 
                value="unread" 
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
              >
                Unread ({unreadCount})
              </TabsTrigger>
              <TabsTrigger 
                value="critical" 
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
              >
                Critical ({criticalCount})
              </TabsTrigger>
              <TabsTrigger 
                value="starred" 
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
              >
                Starred ({starredCount})
              </TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="flex items-center space-x-2">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                    <span className="text-muted-foreground">Loading alerts...</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {sortedAlerts.map((alert) => {
                    const severityConfig = getSeverityConfig(alert.severity);
                    const typeConfig = getTypeConfig(alert.type);
                    const SeverityIcon = severityConfig.icon;
                    const TypeIcon = typeConfig.icon;

                    return (
                      <div
                        key={alert.id}
                        className={`p-4 rounded-lg border transition-all duration-200 hover:shadow-md ${
                          alert.is_read
                            ? 'bg-gray-50 border-gray-200'
                            : `${severityConfig.bgColor} ${severityConfig.borderColor} ${!alert.is_read ? `ring-2 ${severityConfig.ringColor}` : ''}`
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3 flex-1">
                            <div className="mt-1">
                              <SeverityIcon className={`h-5 w-5 ${severityConfig.color}`} />
                            </div>
                            <div className="flex-1 space-y-2">
                              <div className="flex items-center gap-3 flex-wrap">
                                <h3 className={`font-semibold ${alert.is_read ? 'text-gray-600' : 'text-gray-900'}`}>
                                  {alert.title}
                                </h3>
                                <div className="flex items-center gap-2">
                                  <Badge className={severityConfig.badgeColor}>
                                    {alert.severity}
                                  </Badge>
                                  <Badge variant="outline" className="flex items-center gap-1">
                                    <TypeIcon className={`h-3 w-3 ${typeConfig.color}`} />
                                    {typeConfig.label}
                                  </Badge>
                                </div>
                              </div>
                              <p className={`text-sm ${alert.is_read ? 'text-gray-500' : 'text-gray-700'}`}>
                                {alert.message}
                              </p>
                              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatDate(alert.created_at)}
                                </span>
                                {alert.entity_type && (
                                  <span className="flex items-center gap-1">
                                    <Shield className="h-3 w-3" />
                                    {alert.entity_type}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {!alert.is_read && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => markAsRead(alert.id)}
                                className="text-primary hover:text-primary/80 hover:bg-primary/10"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteAlert(alert.id)}
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                            {alert.is_read && (
                              <Badge variant="outline" className="text-gray-500">
                                <EyeOff className="mr-1 h-3 w-3" />
                                Read
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  
                  {sortedAlerts.length === 0 && (
                    <div className="text-center py-12">
                      <Bell className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                      <p className="text-lg font-medium text-gray-500 mb-2">No alerts found</p>
                      <p className="text-sm text-gray-400">
                        {searchQuery ? 'Try adjusting your search criteria' : "You're all caught up! No alerts to display."}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}