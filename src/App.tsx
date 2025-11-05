import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { AuthPage } from "@/components/auth/AuthPage";
import { AppLayout } from "@/components/layout/AppLayout";
import { MobileLayout } from "@/components/layout/MobileLayout";
import Dashboard from "./pages/Dashboard";
import Services from "./pages/Services";
import PeriodicServices from "./pages/PeriodicServices";
import Appointments from "./pages/Appointments";
import Customers from "./pages/Customers";
import Workers from "./pages/Workers";
import Inventory from "./pages/Inventory";
import Alerts from "./pages/Alerts";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import { AccessDenied } from "./components/ui/AccessDenied";
import AdminManagement from "./pages/AdminManagement";
import { EmailConfirmation } from "./components/auth/EmailConfirmation";
import { ResetPasswordForm } from "./components/auth/ResetPasswordForm";
import { Profile } from "@/hooks/useAuth";
import { isAdmin } from "@/utils/permissions";
import { AccessControl } from "@/components/ui/AccessControl";
import { PageAccessControl } from "@/components/ui/PageAccessControl";
import WorkerPayroll from "./pages/WorkerPayroll";
import FinancialAnalytics from "./pages/FinancialAnalytics";
import Expenses from "./pages/Expenses";
import ServiceTemplates from "./pages/ServiceTemplates";
import DailyReports from "./pages/DailyReports";
import WeeklyReports from "./pages/WeeklyReports";
import MonthlyReports from "./pages/MonthlyReports";
import TipsManagement from "./pages/TipsManagement";
import { PWAInstallPrompt } from "./components/pwa/PWAInstallPrompt";

const queryClient = new QueryClient();

// Protected Route Component for Admin-only access
function AdminRoute({ children, profile }: { children: React.ReactNode; profile: Profile | null }) {
  if (!isAdmin(profile)) {
    return <AccessDenied 
      title="Admin Access Required"
      description="This section is only available to administrators. Regular users can manage services, customers, and inventory."
    />;
  }
  return <>{children}</>;
}

function AppContent() {
  const { user, profile, isLoading } = useAuth();

  // Show loading spinner while authentication is being determined
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // If no user, show login page
  if (!user) {
    return <AuthPage />;
  }

  // If user exists but no profile yet, keep showing loading until ensured
  if (user && !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Preparing your account...</p>
        </div>
      </div>
    );
  }

  // User and profile exist, show main app with access control
  return (
    <AccessControl profile={profile}>
      <MobileLayout>
        <Routes>
          {/* All routes with page-level access control */}
          <Route path="/" element={
            <PageAccessControl profile={profile} pageKey="dashboard">
              <Dashboard />
            </PageAccessControl>
          } />
          <Route path="/workers" element={
            <PageAccessControl profile={profile} pageKey="workers">
              <Workers />
            </PageAccessControl>
          } />
          <Route path="/admin-management" element={
            <PageAccessControl profile={profile} pageKey="admin-management">
              <AdminManagement />
            </PageAccessControl>
          } />
          <Route path="/worker-payroll" element={
            <PageAccessControl profile={profile} pageKey="worker-payroll">
              <WorkerPayroll />
            </PageAccessControl>
          } />
          <Route path="/financial-analytics" element={
            <PageAccessControl profile={profile} pageKey="financial-analytics">
              <FinancialAnalytics />
            </PageAccessControl>
          } />
          <Route path="/expenses" element={
            <PageAccessControl profile={profile} pageKey="expenses">
              <Expenses />
            </PageAccessControl>
          } />
            <Route path="/service-templates" element={
              <PageAccessControl profile={profile} pageKey="service-templates">
                <ServiceTemplates />
              </PageAccessControl>
            } />
            <Route path="/daily-reports" element={
              <PageAccessControl profile={profile} pageKey="daily-reports">
                <DailyReports />
              </PageAccessControl>
            } />
            <Route path="/weekly-reports" element={
              <PageAccessControl profile={profile} pageKey="weekly-reports">
                <WeeklyReports />
              </PageAccessControl>
            } />
            <Route path="/monthly-reports" element={
              <PageAccessControl profile={profile} pageKey="monthly-reports">
                <MonthlyReports />
              </PageAccessControl>
            } />
            <Route path="/tips-management" element={
              <PageAccessControl profile={profile} pageKey="tips-management">
                <TipsManagement />
              </PageAccessControl>
            } />
          <Route path="/settings" element={
            <PageAccessControl profile={profile} pageKey="settings">
              <Settings />
            </PageAccessControl>
          } />
          <Route path="/services" element={
            <PageAccessControl profile={profile} pageKey="services">
              <Services />
            </PageAccessControl>
          } />
          <Route path="/periodic-services" element={
            <PageAccessControl profile={profile} pageKey="periodic-services">
              <PeriodicServices />
            </PageAccessControl>
          } />
          <Route path="/appointments" element={
            <PageAccessControl profile={profile} pageKey="appointments">
              <Appointments />
            </PageAccessControl>
          } />
          <Route path="/customers" element={
            <PageAccessControl profile={profile} pageKey="customers">
              <Customers />
            </PageAccessControl>
          } />
          <Route path="/inventory" element={
            <PageAccessControl profile={profile} pageKey="inventory">
              <Inventory />
            </PageAccessControl>
          } />
          <Route path="/alerts" element={
            <PageAccessControl profile={profile} pageKey="alerts">
              <Alerts />
            </PageAccessControl>
          } />
          
          {/* Redirect root to services for non-admin users */}
          <Route path="/dashboard" element={<Navigate to="/services" replace />} />
          
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        <PWAInstallPrompt />
      </MobileLayout>
    </AccessControl>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <Routes>
            {/* Public routes that don't require authentication */}
            <Route path="/auth/confirm" element={<EmailConfirmation />} />
            <Route path="/auth/reset-password" element={<ResetPasswordForm />} />
            
            {/* Protected routes */}
            <Route path="/*" element={<AppContent />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
