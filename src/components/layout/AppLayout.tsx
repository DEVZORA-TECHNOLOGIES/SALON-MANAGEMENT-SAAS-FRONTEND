import { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { NotificationBadge } from "./NotificationBadge";
import { useAuth } from "@/hooks/useAuth";
import { useInventoryAlerts } from "@/hooks/useInventoryAlerts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { profile, signOut, isSigningOut } = useAuth();
  
  // Initialize automated inventory alerts
  useInventoryAlerts();

  const handleSignOut = () => {
    if (window.confirm('Are you sure you want to sign out?')) {
      signOut();
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        
        <div className="flex-1 flex flex-col">
          <header className="h-14 flex items-center justify-between border-b bg-background px-2 sm:px-4">
            <div className="flex items-center gap-2">
              <SidebarTrigger />
              <h1 className="font-semibold text-sm sm:text-lg hidden sm:block">
                Salon Management System
              </h1>
            </div>
            
            {profile && (
              <div className="flex items-center gap-1 sm:gap-3">
                <NotificationBadge />
                <Card className="px-2 sm:px-3 py-1">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <span className="text-xs sm:text-sm font-medium truncate max-w-[100px] sm:max-w-none" title={profile.full_name}>
                      {profile.full_name}
                    </span>
                    <Badge variant={profile.role === 'admin' ? 'default' : 'secondary'} className="text-xs">
                      {profile.role}
                    </Badge>
                  </div>
                </Card>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleSignOut}
                        disabled={isSigningOut}
                        className="flex items-center gap-2 text-gray-600 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isSigningOut ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600" />
                        ) : (
                          <LogOut className="h-4 w-4" />
                        )}
                        <span className="hidden sm:inline">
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
            )}
          </header>

          <main className="flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full">
            {children}
          </main>
          
          {/* Footer with Professional Notice */}
          <footer className="bg-gray-50 border-t border-gray-200 py-4 sm:py-6 px-2 sm:px-6 w-full max-w-full overflow-x-hidden">
            <div className="container mx-auto w-full max-w-full">
              <div className="bg-gradient-to-r from-muted to-accent/20 border border-border rounded-lg p-3 sm:p-4">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-0">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="p-2 bg-primary/10 rounded-full">
                      <svg className="w-4 h-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm text-foreground text-center sm:text-left">
                        <strong>Devzora Technologies</strong> - Active system maintenance and future updates
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground text-center sm:text-right">
                    v1.0.0 • Powered by Devzora Technologies
                  </div>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </SidebarProvider>
  );
}