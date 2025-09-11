import { ReactNode, useEffect, useState } from "react";
import { Profile } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Shield, AlertTriangle, Ban, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface PageAccessControlProps {
  profile: Profile | null;
  children: ReactNode;
  pageKey: string;
  fallback?: ReactNode;
  showAccessDenied?: boolean;
}

interface PagePermission {
  page_key: string;
  page_name: string;
  can_access: boolean;
  can_edit: boolean;
  can_delete: boolean;
  expires_at?: string;
}

export function PageAccessControl({ 
  profile, 
  children, 
  pageKey, 
  fallback,
  showAccessDenied = true 
}: PageAccessControlProps) {
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [permission, setPermission] = useState<PagePermission | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const checkPageAccess = async () => {
      if (!profile || !pageKey) {
        setHasAccess(false);
        setIsLoading(false);
        return;
      }

      try {
        // Check if user has access to this page
        const { data, error } = await supabase.rpc('check_user_page_access', {
          p_user_id: profile.user_id,
          p_page_key: pageKey
        });

        if (error) {
          console.error('Error checking page access:', error);
          // Fallback to basic role check
          setHasAccess(profile.role === 'admin' || isDefaultUserPage(pageKey));
        } else {
          // Admin users always have access, regardless of database permissions
          setHasAccess(data === true || profile.role === 'admin');
        }

        // Get detailed permission info
        const { data: permissions } = await supabase.rpc('get_user_page_permissions', {
          p_user_id: profile.user_id
        });

        const pagePermission = permissions?.find((p: PagePermission) => p.page_key === pageKey);
        setPermission(pagePermission || null);

      } catch (error) {
        console.error('Error checking page permissions:', error);
        // Fallback to basic role check
        setHasAccess(profile.role === 'admin' || isDefaultUserPage(pageKey));
      } finally {
        setIsLoading(false);
      }
    };

    checkPageAccess();
  }, [profile, pageKey]);

  const isDefaultUserPage = (pageKey: string): boolean => {
    const defaultUserPages = ['services', 'service-templates', 'daily-reports', 'monthly-reports', 'periodic-services', 'customers', 'inventory', 'alerts', 'expenses'];
    return defaultUserPages.includes(pageKey);
  };

  const isPermissionExpired = (expiresAt?: string): boolean => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  // Show loading state
  if (isLoading) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Checking permissions...</p>
        </div>
      </div>
    );
  }

  // If no profile, show loading or fallback
  if (!profile) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Check if user is banned
  if (profile.access_level === 'banned') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-red-100 rounded-full">
                <Ban className="h-8 w-8 text-red-600" />
              </div>
            </div>
            <CardTitle className="text-xl text-red-900">Account Banned</CardTitle>
            <CardDescription className="text-red-700">
              Your account has been banned from the system.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-gray-600 mb-4">
              Please contact an administrator for more information.
            </p>
            <Button 
              onClick={() => window.location.reload()} 
              variant="outline"
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if user access is restricted
  if (profile.access_level === 'restricted') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-yellow-100 rounded-full">
                <AlertTriangle className="h-8 w-8 text-yellow-600" />
              </div>
            </div>
            <CardTitle className="text-xl text-yellow-900">Access Restricted</CardTitle>
            <CardDescription className="text-yellow-700">
              Your account access has been restricted.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-gray-600 mb-4">
              Please contact an administrator for more information.
            </p>
            <Button 
              onClick={() => window.location.reload()} 
              variant="outline"
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if user account is inactive
  if (profile.is_active === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-red-100 rounded-full">
                <Shield className="h-8 w-8 text-red-600" />
              </div>
            </div>
            <CardTitle className="text-xl text-red-900">Account Deactivated</CardTitle>
            <CardDescription className="text-red-700">
              Your account has been deactivated.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-gray-600 mb-4">
              Please contact an administrator for more information.
            </p>
            <Button 
              onClick={() => window.location.reload()} 
              variant="outline"
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if user has access to this specific page
  if (!hasAccess) {
    if (!showAccessDenied) {
      return fallback || null;
    }

    const isExpired = permission && isPermissionExpired(permission.expires_at);
    
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-orange-100 rounded-full">
                <Lock className="h-8 w-8 text-orange-600" />
              </div>
            </div>
            <CardTitle className="text-xl text-orange-900">
              {isExpired ? 'Access Expired' : 'Access Denied'}
            </CardTitle>
            <CardDescription className="text-orange-700">
              {isExpired 
                ? 'Your access to this page has expired.'
                : 'You do not have permission to access this page.'
              }
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-gray-600 mb-4">
              {isExpired 
                ? 'Please contact an administrator to renew your access.'
                : 'Please contact an administrator to request access to this page.'
              }
            </p>
            <div className="space-y-2">
              <Button 
                onClick={() => window.history.back()} 
                variant="outline"
                className="w-full"
              >
                Go Back
              </Button>
              <Button 
                onClick={() => window.location.href = '/services'} 
                className="w-full"
              >
                Go to Services
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // User has proper access, render children
  return <>{children}</>;
}

