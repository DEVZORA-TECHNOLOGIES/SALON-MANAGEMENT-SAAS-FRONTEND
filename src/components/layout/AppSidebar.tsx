import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Package,
  AlertTriangle,
  Settings,
  LogOut,
  ClipboardList,
  ShoppingBag,
  Shield,
  User,
  DollarSign,
  BarChart3,
  Repeat,
  Receipt,
  Scissors,
  Calendar,
  CalendarCheck,
  Gift,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getUserRoleDisplay, isAdmin } from "@/utils/permissions";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { usePagePermissions } from "@/hooks/usePagePermissions";
import { Badge } from "@/components/ui/badge";
import { useTodayAppointmentsCount } from "@/hooks/useTodayAppointmentsCount";

// All available menu items with page keys
const allMenuItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, pageKey: "dashboard", adminOnly: true },
  { title: "Services", url: "/services", icon: ClipboardList, pageKey: "services", adminOnly: false },
  { title: "Service Templates", url: "/service-templates", icon: Scissors, pageKey: "service-templates", adminOnly: false },
  { title: "Tips Management", url: "/tips-management", icon: Gift, pageKey: "tips-management", adminOnly: false },
  { title: "Periodic Services", url: "/periodic-services", icon: Repeat, pageKey: "periodic-services", adminOnly: false },
  { title: "Appointments", url: "/appointments", icon: CalendarCheck, pageKey: "appointments", adminOnly: false, showNewBadge: true },
  { title: "Customers", url: "/customers", icon: Users, pageKey: "customers", adminOnly: false },
  { title: "Workers", url: "/workers", icon: UserCheck, pageKey: "workers", adminOnly: true },
  { title: "Inventory", url: "/inventory", icon: Package, pageKey: "inventory", adminOnly: false },
  { title: "Expenses", url: "/expenses", icon: Receipt, pageKey: "expenses", adminOnly: false },
  { title: "Alerts", url: "/alerts", icon: AlertTriangle, pageKey: "alerts", adminOnly: false },
];

// Special Reports section with enhanced styling
const reportsItems = [
  { title: "Daily Reports", url: "/daily-reports", icon: BarChart3, pageKey: "daily-reports", adminOnly: false, isSpecial: true },
  { title: "Weekly Reports", url: "/weekly-reports", icon: BarChart3, pageKey: "weekly-reports", adminOnly: false, isSpecial: true },
  { title: "Monthly Reports", url: "/monthly-reports", icon: Calendar, pageKey: "monthly-reports", adminOnly: false, isSpecial: false },
];

const adminItems = [
  { title: "Admin Management", url: "/admin-management", icon: Shield, pageKey: "admin-management" },
  { title: "Worker Payroll", url: "/worker-payroll", icon: DollarSign, pageKey: "worker-payroll" },
  { title: "Financial Analytics", url: "/financial-analytics", icon: BarChart3, pageKey: "financial-analytics" },
  { title: "Settings", url: "/settings", icon: Settings, pageKey: "settings" },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { profile, signOut, isSigningOut } = useAuth();
  const { canAccess, isLoading } = usePagePermissions(profile);
  const currentPath = location.pathname;
  const { count: todayAppointmentsCount, isLoading: isLoadingAppointments } = useTodayAppointmentsCount();
  
  // Debug log
  console.log('📊 Sidebar - Today appointments count:', todayAppointmentsCount, 'Loading:', isLoadingAppointments);

  const handleSignOut = () => {
    if (window.confirm('Are you sure you want to sign out?')) {
      signOut();
    }
  };

  // Filter menu items based on user permissions
  const menuItems = allMenuItems.filter(item => {
    // If permissions are still loading, use basic role check as fallback
    if (isLoading) {
      return !item.adminOnly || isAdmin(profile);
    }
    // Use page permissions to determine visibility
    return canAccess(item.pageKey);
  });

  // Filter reports items based on user permissions
  const filteredReportsItems = reportsItems.filter(item => {
    if (isLoading) {
      return !item.adminOnly || isAdmin(profile);
    }
    return canAccess(item.pageKey);
  });

  // Filter admin items based on user permissions
  const filteredAdminItems = adminItems.filter(item => {
    if (isLoading) {
      return isAdmin(profile);
    }
    return canAccess(item.pageKey);
  });

  const isActive = (path: string) => {
    if (path === "/") return currentPath === "/";
    return currentPath.startsWith(path);
  };

  const getNavCls = ({ isActive, isSpecial = false }: { isActive: boolean; isSpecial?: boolean }) => {
    if (isSpecial) {
      return isActive 
        ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold shadow-lg border border-blue-400" 
        : "bg-gradient-to-r from-blue-50 to-purple-50 text-blue-700 font-medium border border-blue-200 hover:from-blue-100 hover:to-purple-100 hover:shadow-md transition-all duration-200";
    }
    return isActive 
      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" 
      : "hover:bg-sidebar-accent/50";
  };

  return (
    <Sidebar
      collapsible="icon"
    >
      <SidebarTrigger className="m-2 self-end" />

      <SidebarContent>
        {/* User Profile Section */}
        {profile && (
          <div className="p-4 border-b border-sidebar-border">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-full ${isAdmin(profile) ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'}`}>
                {isAdmin(profile) ? <Shield className="h-4 w-4" /> : <User className="h-4 w-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-sidebar-foreground truncate">
                  {profile.full_name}
                </p>
                <p className="text-xs text-sidebar-muted-foreground">
                  {getUserRoleDisplay(profile)}
                </p>
              </div>
            </div>
          </div>
        )}

        <SidebarGroup>
          <SidebarGroupLabel>Salon Management</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {isLoading ? (
                <SidebarMenuItem>
                  <div className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted-foreground">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary" />
                    <span>Loading...</span>
                  </div>
                </SidebarMenuItem>
              ) : (
                menuItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink 
                        to={item.url} 
                        end={item.url === "/"}
                        className={({ isActive }) => getNavCls({ isActive })}
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                        <div className="ml-auto flex items-center gap-1.5">
                          {item.pageKey === 'appointments' && (
                            <>
                              {!isLoadingAppointments && (
                                <Badge className="bg-blue-500 hover:bg-blue-600 text-white text-xs px-2 py-0.5 font-semibold flex items-center gap-1">
                                  <span className="text-[10px] opacity-80">Today</span>
                                  <span className="font-bold">{todayAppointmentsCount || 0}</span>
                                </Badge>
                              )}
                              {(item as any).showNewBadge && (
                                <Badge className="bg-green-500 hover:bg-green-600 text-white text-xs px-1.5 py-0.5 font-semibold animate-pulse">
                                  New
                                </Badge>
                              )}
                            </>
                          )}
                          {item.pageKey !== 'appointments' && (item as any).showNewBadge && (
                            <Badge className="bg-green-500 hover:bg-green-600 text-white text-xs px-1.5 py-0.5 font-semibold animate-pulse">
                              New
                            </Badge>
                          )}
                        </div>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Special Reports Section */}
        {!isLoading && filteredReportsItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-blue-600 font-semibold">📊 Reports & Analytics</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {filteredReportsItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink 
                        to={item.url} 
                        end={item.url === "/"}
                        className={({ isActive }) => getNavCls({ isActive, isSpecial: item.isSpecial })}
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                        {item.isSpecial && (
                          <span className="ml-auto text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full font-medium">
                            ★
                          </span>
                        )}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {!isLoading && filteredAdminItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {filteredAdminItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink 
                        to={item.url}
                        className={({ isActive }) => getNavCls({ isActive })}
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <div className="mt-auto p-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 hover:border-red-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSigningOut ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  <span className="ml-2">
                    {isSigningOut ? 'Signing Out...' : 'Sign Out'}
                  </span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Sign out of your account</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}