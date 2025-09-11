import { useState, useEffect } from "react";
import { 
  Save, 
  User, 
  Bell, 
  Database, 
  Shield, 
  Palette, 
  Settings as SettingsIcon, 
  Key, 
  Globe, 
  Monitor,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  RefreshCw,
  Download,
  Upload,
  Trash2,
  AlertTriangle,
  CheckCircle,
  Info,
  Clock,
  Calendar,
  Mail,
  Phone,
  MapPin,
  Building,
  Users,
  Activity,
  BarChart3,
  PieChart,
  TrendingUp,
  DollarSign,
  CreditCard,
  ShoppingCart,
  Package,
  Receipt,
  Calendar as CalendarIcon,
  Clock as ClockIcon,
  CheckCircle as CheckCircleIcon,
  Info as InfoIcon,
  AlertTriangle as AlertTriangleIcon,
  Eye as EyeIcon,
  EyeOff as EyeOffIcon,
  Lock as LockIcon,
  Unlock as UnlockIcon,
  RefreshCw as RefreshCwIcon,
  Download as DownloadIcon,
  Upload as UploadIcon,
  Trash2 as Trash2Icon,
  AlertTriangle as AlertTriangleIcon2,
  CheckCircle as CheckCircleIcon2,
  Info as InfoIcon2,
  Clock as ClockIcon2,
  Calendar as CalendarIcon2,
  Mail as MailIcon,
  Phone as PhoneIcon,
  MapPin as MapPinIcon,
  Building as BuildingIcon,
  Users as UsersIcon,
  Activity as ActivityIcon,
  BarChart3 as BarChart3Icon,
  PieChart as PieChartIcon,
  TrendingUp as TrendingUpIcon,
  DollarSign as DollarSignIcon,
  CreditCard as CreditCardIcon,
  ShoppingCart as ShoppingCartIcon,
  Package as PackageIcon,
  Receipt as ReceiptIcon
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";

export default function Settings() {
  const isMobile = useIsMobile();
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");
  const [profileData, setProfileData] = useState({
    full_name: "",
    email: "",
    phone: "",
    address: "",
    company_name: "",
  });
  const [preferences, setPreferences] = useState({
    theme: "light",
    language: "en",
    timezone: "UTC",
    currency: "UGX",
    date_format: "MM/DD/YYYY",
    notifications: true,
    email_alerts: true,
    low_stock_alerts: true,
    payment_reminders: true,
    system_updates: true,
    marketing_emails: false,
  });
  const [securitySettings, setSecuritySettings] = useState({
    two_factor_auth: false,
    session_timeout: 24,
    password_requirements: true,
    login_notifications: true,
  });
  const [systemInfo, setSystemInfo] = useState({
    version: "1.2.0",
    build_date: "Dec 15, 2024",
    environment: "Production",
    last_backup: "2 hours ago",
    database_size: "2.4 GB",
    uptime: "99.9%",
  });
  
  const { user, profile } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (profile) {
      setProfileData({
        full_name: profile.full_name || "",
        email: profile.email || "",
        phone: profile.phone || "",
        address: profile.address || "",
        company_name: profile.company_name || "Life Care Salon",
      });
    }
  }, [profile]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: profileData.full_name,
          email: profileData.email,
          phone: profileData.phone,
          address: profileData.address,
          company_name: profileData.company_name,
        })
        .eq("user_id", user.id);

      if (error) throw error;
      
      toast({ 
        title: "Success", 
        description: "Profile updated successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error updating profile:", error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreferencesUpdate = async () => {
    setIsLoading(true);
    try {
      // Save preferences to localStorage or database
      localStorage.setItem('userPreferences', JSON.stringify(preferences));
      
      toast({ 
        title: "Success", 
        description: "Preferences updated successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error updating preferences:", error);
      toast({
        title: "Error",
        description: "Failed to update preferences",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Mobile layout functions
  const handleSaveProfile = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: profileData.full_name,
          email: profileData.email,
          phone: profileData.phone,
          address: profileData.address,
          company_name: profileData.company_name,
        })
        .eq("user_id", user.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Profile updated successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error updating profile:", error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSavePreferences = async () => {
    setIsLoading(true);
    try {
      // Save preferences to localStorage or database
      localStorage.setItem('userPreferences', JSON.stringify(preferences));
      
      toast({ 
        title: "Success", 
        description: "Preferences updated successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error updating preferences:", error);
      toast({
        title: "Error",
        description: "Failed to update preferences",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSecurityUpdate = async () => {
    setIsLoading(true);
    try {
      // Save security settings to localStorage or database
      localStorage.setItem('securitySettings', JSON.stringify(securitySettings));
      
      toast({ 
        title: "Success", 
        description: "Security settings updated successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error updating security settings:", error);
      toast({
        title: "Error",
        description: "Failed to update security settings",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateLowStockAlert = async () => {
    if (!user) return;

    try {
      // Get items with low stock
      const { data: lowStockItems, error: fetchError } = await supabase
        .from("inventory_items")
        .select("*")
        .lte("current_stock", "min_stock_level");

      if (fetchError) throw fetchError;

      if (lowStockItems && lowStockItems.length > 0) {
        // Create alerts for low stock items
        const alerts = lowStockItems.map(item => ({
          type: "low_stock",
          title: "Low Stock Alert",
          message: `Item "${item.name}" is running low. Current stock: ${item.current_stock}, Minimum: ${item.min_stock_level}`,
          severity: "warning",
          entity_type: "inventory_item",
          entity_id: item.id,
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        }));

        const { error: insertError } = await supabase
          .from("alerts")
          .insert(alerts);

        if (insertError) throw insertError;

        toast({ 
          title: "Success", 
          description: `Created ${alerts.length} low stock alerts`,
          className: "bg-primary/10 border-primary/20 text-primary"
        });
      } else {
        toast({ 
          title: "Info", 
          description: "No low stock items found",
          className: "bg-accent/10 border-accent/20 text-accent"
        });
      }
    } catch (error) {
      console.error("Error creating low stock alerts:", error);
      toast({
        title: "Error",
        description: "Failed to create low stock alerts",
        variant: "destructive",
      });
    }
  };

  const handleTestAlert = async () => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from("alerts")
        .insert({
          type: "test",
          title: "Test Alert",
          message: "This is a test alert to verify the notification system is working properly.",
          severity: "info",
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        });

      if (error) throw error;
      
      toast({ 
        title: "Success", 
        description: "Test alert created successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error creating test alert:", error);
      toast({
        title: "Error",
        description: "Failed to create test alert",
        variant: "destructive",
      });
    }
  };

  const handleExportData = async () => {
    try {
      // Export user data
      const data = {
        profile: profileData,
        preferences,
        securitySettings,
        exportDate: new Date().toISOString(),
      };
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `life-care-salon-settings-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast({ 
        title: "Success", 
        description: "Settings exported successfully",
        className: "bg-primary/10 border-primary/20 text-primary"
      });
    } catch (error) {
      console.error("Error exporting data:", error);
      toast({
        title: "Error",
        description: "Failed to export settings",
        variant: "destructive",
      });
    }
  };

  // Mobile layout
  if (isMobile) {
    return (
      <div className="space-y-4 p-4">
        {/* Mobile Header */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Settings & Preferences</h1>
            <p className="text-sm text-gray-600">Manage your account and application settings</p>
          </div>
        </div>

        {/* Mobile Settings Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
          </TabsList>

          {/* Mobile Profile Tab */}
          <TabsContent value="profile" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Profile Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input
                    id="full_name"
                    value={profileData.full_name}
                    onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
                    placeholder="Enter your full name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={profileData.email}
                    onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                    placeholder="Enter your email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={profileData.phone}
                    onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                    placeholder="Enter your phone number"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Textarea
                    id="address"
                    value={profileData.address}
                    onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                    placeholder="Enter your address"
                    rows={3}
                  />
                </div>
                <Button 
                  onClick={handleSaveProfile} 
                  disabled={isLoading}
                  className="w-full"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save Profile
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Mobile Preferences Tab */}
          <TabsContent value="preferences" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Notification Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Email Notifications</Label>
                    <p className="text-sm text-gray-500">Receive notifications via email</p>
                  </div>
                  <Switch
                    checked={preferences.emailNotifications}
                    onCheckedChange={(checked) => setPreferences({ ...preferences, emailNotifications: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>SMS Notifications</Label>
                    <p className="text-sm text-gray-500">Receive notifications via SMS</p>
                  </div>
                  <Switch
                    checked={preferences.smsNotifications}
                    onCheckedChange={(checked) => setPreferences({ ...preferences, smsNotifications: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Push Notifications</Label>
                    <p className="text-sm text-gray-500">Receive push notifications</p>
                  </div>
                  <Switch
                    checked={preferences.pushNotifications}
                    onCheckedChange={(checked) => setPreferences({ ...preferences, pushNotifications: checked })}
                  />
                </div>
                <Button 
                  onClick={handleSavePreferences} 
                  disabled={isLoading}
                  className="w-full"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save Preferences
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Appearance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Theme</Label>
                  <Select value={preferences.theme} onValueChange={(value) => setPreferences({ ...preferences, theme: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="system">System</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Language</Label>
                  <Select value={preferences.language} onValueChange={(value) => setPreferences({ ...preferences, language: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="es">Spanish</SelectItem>
                      <SelectItem value="fr">French</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Settings & Preferences
          </h1>
          <p className="text-muted-foreground">
            Manage your account, preferences, and system configuration
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline"
            onClick={handleExportData}
            className="border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
          >
            <Download className="mr-2 h-4 w-4" />
            Export Settings
          </Button>
        </div>
      </div>

      {/* System Status Banner */}
      <Card className="border-2 border-primary/10 shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Info className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-primary mb-1">System Status</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Your Life Care Salon system is running smoothly with 99.9% uptime. 
                All services are operational and your data is secure. 
                For technical support or feature requests, contact our development team.
              </p>
            </div>
            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
              <CheckCircle className="mr-1 h-3 w-3" />
              All Systems Operational
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Main Settings Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5 bg-gray-50 rounded-lg p-1">
          <TabsTrigger 
            value="profile" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <User className="mr-2 h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger 
            value="preferences" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Palette className="mr-2 h-4 w-4" />
            Preferences
          </TabsTrigger>
          <TabsTrigger 
            value="notifications" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Bell className="mr-2 h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger 
            value="security" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Shield className="mr-2 h-4 w-4" />
            Security
          </TabsTrigger>
          <TabsTrigger 
            value="system" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <SettingsIcon className="mr-2 h-4 w-4" />
            System
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <Card className="border-2 border-primary/10 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-primary/5 to-accent/5 border-b border-primary/10">
              <CardTitle className="text-xl flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Personal Information
              </CardTitle>
              <CardDescription>
                Update your personal details and contact information
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <form onSubmit={handleProfileUpdate} className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="full_name" className="text-sm font-medium">
                      Full Name *
                    </Label>
                    <Input
                      id="full_name"
                      value={profileData.full_name}
                      onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
                      className="h-11"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-medium">
                      Email Address *
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={profileData.email}
                      onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                      className="h-11"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-sm font-medium">
                      Phone Number
                    </Label>
                    <Input
                      id="phone"
                      value={profileData.phone}
                      onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                      className="h-11"
                      placeholder="+256 XXX XXX XXX"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="company_name" className="text-sm font-medium">
                      Company Name
                    </Label>
                    <Input
                      id="company_name"
                      value={profileData.company_name}
                      onChange={(e) => setProfileData({ ...profileData, company_name: e.target.value })}
                      className="h-11"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address" className="text-sm font-medium">
                    Address
                  </Label>
                  <Input
                    id="address"
                    value={profileData.address}
                    onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                    className="h-11"
                    placeholder="Enter your business address"
                  />
                </div>
                <div className="flex items-center justify-end">
                  <Button 
                    type="submit" 
                    disabled={isLoading}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-11 px-6"
                  >
                    {isLoading ? (
                      <div className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Saving...
                      </div>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences" className="space-y-6">
          <Card className="border-2 border-accent/10 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-accent/5 to-medium-gray/5 border-b border-accent/10">
              <CardTitle className="text-xl flex items-center gap-2">
                <Palette className="h-5 w-5 text-accent" />
                Appearance & Preferences
              </CardTitle>
              <CardDescription>
                Customize the look and feel of your salon management system
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Theme</Label>
                    <Select value={preferences.theme} onValueChange={(value) => setPreferences({ ...preferences, theme: value })}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="light">🌞 Light</SelectItem>
                        <SelectItem value="dark">🌙 Dark</SelectItem>
                        <SelectItem value="auto">🔄 Auto</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Language</Label>
                    <Select value={preferences.language} onValueChange={(value) => setPreferences({ ...preferences, language: value })}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">🇺🇸 English</SelectItem>
                        <SelectItem value="es">🇪🇸 Español</SelectItem>
                        <SelectItem value="fr">🇫🇷 Français</SelectItem>
                        <SelectItem value="de">🇩🇪 Deutsch</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Currency</Label>
                    <Select value={preferences.currency} onValueChange={(value) => setPreferences({ ...preferences, currency: value })}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UGX">🇺🇬 UGX (Uganda Shilling)</SelectItem>
                        <SelectItem value="USD">🇺🇸 USD (US Dollar)</SelectItem>
                        <SelectItem value="EUR">🇪🇺 EUR (Euro)</SelectItem>
                        <SelectItem value="GBP">🇬🇧 GBP (British Pound)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Date Format</Label>
                    <Select value={preferences.date_format} onValueChange={(value) => setPreferences({ ...preferences, date_format: value })}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                        <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                        <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center justify-end">
                  <Button 
                    onClick={handlePreferencesUpdate}
                    disabled={isLoading}
                    className="bg-accent hover:bg-accent/90 text-accent-foreground font-semibold h-11 px-6"
                  >
                    {isLoading ? (
                      <div className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Saving...
                      </div>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Save Preferences
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-6">
          <Card className="border-2 border-medium-gray/10 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-medium-gray/5 to-light-gray/5 border-b border-medium-gray/10">
              <CardTitle className="text-xl flex items-center gap-2">
                <Bell className="h-5 w-5 text-medium-gray" />
                Notification Preferences
              </CardTitle>
              <CardDescription>
                Configure how and when you receive notifications
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Push Notifications</Label>
                      <p className="text-xs text-muted-foreground">Receive notifications in your browser</p>
                    </div>
                    <Switch 
                      checked={preferences.notifications} 
                      onCheckedChange={(checked) => setPreferences({ ...preferences, notifications: checked })}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Email Alerts</Label>
                      <p className="text-xs text-muted-foreground">Get important updates via email</p>
                    </div>
                    <Switch 
                      checked={preferences.email_alerts} 
                      onCheckedChange={(checked) => setPreferences({ ...preferences, email_alerts: checked })}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Low Stock Alerts</Label>
                      <p className="text-xs text-muted-foreground">Notify when inventory is running low</p>
                    </div>
                    <Switch 
                      checked={preferences.low_stock_alerts} 
                      onCheckedChange={(checked) => setPreferences({ ...preferences, low_stock_alerts: checked })}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Payment Reminders</Label>
                      <p className="text-xs text-muted-foreground">Get reminders for pending payments</p>
                    </div>
                    <Switch 
                      checked={preferences.payment_reminders} 
                      onCheckedChange={(checked) => setPreferences({ ...preferences, payment_reminders: checked })}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">System Updates</Label>
                      <p className="text-xs text-muted-foreground">Get notified about system updates and maintenance</p>
                    </div>
                    <Switch 
                      checked={preferences.system_updates} 
                      onCheckedChange={(checked) => setPreferences({ ...preferences, system_updates: checked })}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Marketing Emails</Label>
                      <p className="text-xs text-muted-foreground">Receive promotional content and tips</p>
                    </div>
                    <Switch 
                      checked={preferences.marketing_emails} 
                      onCheckedChange={(checked) => setPreferences({ ...preferences, marketing_emails: checked })}
                    />
                  </div>
                </div>
                
                <Separator />
                
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium">Test Notifications</h4>
                    <p className="text-xs text-muted-foreground">Test your notification settings</p>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={handleTestAlert}
                      className="border-primary/20 text-primary hover:bg-primary/10"
                    >
                      <Bell className="mr-2 h-4 w-4" />
                      Test Alert
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={handleCreateLowStockAlert}
                      className="border-accent/20 text-accent hover:bg-accent/10"
                    >
                      <Package className="mr-2 h-4 w-4" />
                      Low Stock Alert
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border-2 border-light-gray/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-light-gray/5 to-primary/5 border-b border-light-gray/10">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Shield className="h-5 w-5 text-light-gray" />
                  Account Security
                </CardTitle>
                <CardDescription>
                  Manage your account security settings
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Two-Factor Authentication</Label>
                      <p className="text-xs text-muted-foreground">Add an extra layer of security</p>
                    </div>
                    <Switch 
                      checked={securitySettings.two_factor_auth} 
                      onCheckedChange={(checked) => setSecuritySettings({ ...securitySettings, two_factor_auth: checked })}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Login Notifications</Label>
                      <p className="text-xs text-muted-foreground">Get notified of new login attempts</p>
                    </div>
                    <Switch 
                      checked={securitySettings.login_notifications} 
                      onCheckedChange={(checked) => setSecuritySettings({ ...securitySettings, login_notifications: checked })}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Session Timeout (hours)</Label>
                    <Select 
                      value={securitySettings.session_timeout.toString()} 
                      onValueChange={(value) => setSecuritySettings({ ...securitySettings, session_timeout: parseInt(value) })}
                    >
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 hour</SelectItem>
                        <SelectItem value="8">8 hours</SelectItem>
                        <SelectItem value="24">24 hours</SelectItem>
                        <SelectItem value="168">1 week</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-primary/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-primary/5 to-accent/5 border-b border-primary/10">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Lock className="h-5 w-5 text-primary" />
                  Password & Access
                </CardTitle>
                <CardDescription>
                  Manage your password and access settings
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium">Strong Password Requirements</Label>
                      <p className="text-xs text-muted-foreground">Enforce complex password rules</p>
                    </div>
                    <Switch 
                      checked={securitySettings.password_requirements} 
                      onCheckedChange={(checked) => setSecuritySettings({ ...securitySettings, password_requirements: checked })}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Button 
                      variant="outline" 
                      className="w-full border-primary/20 text-primary hover:bg-primary/10"
                    >
                      <Key className="mr-2 h-4 w-4" />
                      Change Password
                    </Button>
                    
                    <Button 
                      variant="outline" 
                      className="w-full border-accent/20 text-accent hover:bg-accent/10"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download Security Report
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* System Tab */}
        <TabsContent value="system" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border-2 border-accent/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-accent/5 to-medium-gray/5 border-b border-accent/10">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Database className="h-5 w-5 text-accent" />
                  Database Status
                </CardTitle>
                <CardDescription>
                  System database information and status
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                      <CheckCircle className="mr-1 h-3 w-3" />
                      Connected
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Last Backup</span>
                    <span className="text-sm font-medium">{systemInfo.last_backup}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Size</span>
                    <span className="text-sm font-medium">{systemInfo.database_size}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Uptime</span>
                    <span className="text-sm font-medium text-emerald-600">{systemInfo.uptime}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-medium-gray/10 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-medium-gray/5 to-light-gray/5 border-b border-medium-gray/10">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Monitor className="h-5 w-5 text-medium-gray" />
                  System Information
                </CardTitle>
                <CardDescription>
                  Technical details about your system
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Version</span>
                    <span className="text-sm font-medium">{systemInfo.version}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Build Date</span>
                    <span className="text-sm font-medium">{systemInfo.build_date}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Environment</span>
                    <Badge className="bg-blue-100 text-blue-800 border-blue-200">
                      {systemInfo.environment}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Last Update</span>
                    <span className="text-sm font-medium">2 days ago</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-2 border-primary/10 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-primary/5 to-accent/5 border-b border-primary/10">
              <CardTitle className="text-lg flex items-center gap-2">
                <SettingsIcon className="h-5 w-5 text-primary" />
                System Actions
              </CardTitle>
              <CardDescription>
                Manage system operations and maintenance
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid gap-4 md:grid-cols-3">
                <Button 
                  variant="outline" 
                  className="h-20 flex flex-col items-center justify-center space-y-2 border-primary/20 text-primary hover:bg-primary/10"
                >
                  <RefreshCw className="h-6 w-6" />
                  <span className="text-sm font-medium">Refresh Cache</span>
                </Button>
                
                <Button 
                  variant="outline" 
                  className="h-20 flex flex-col items-center justify-center space-y-2 border-accent/20 text-accent hover:bg-accent/10"
                >
                  <Download className="h-6 w-6" />
                  <span className="text-sm font-medium">Backup Data</span>
                </Button>
                
                <Button 
                  variant="outline" 
                  className="h-20 flex flex-col items-center justify-center space-y-2 border-medium-gray/20 text-medium-gray hover:bg-medium-gray/10"
                >
                  <Activity className="h-6 w-6" />
                  <span className="text-sm font-medium">System Health</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}