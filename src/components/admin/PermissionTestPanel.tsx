import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { usePagePermissions } from '@/hooks/usePagePermissions';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { CheckCircle, XCircle, Clock, RefreshCw } from 'lucide-react';

interface PageInfo {
  pageKey: string;
  pageName: string;
  hasAccess: boolean;
  isDefault: boolean;
}

export function PermissionTestPanel() {
  const { profile } = useAuth();
  const { permissions, isLoading, canAccess, loadAllPermissions } = usePagePermissions(profile);
  const [pageInfos, setPageInfos] = useState<PageInfo[]>([]);
  const [isUpdating, setIsUpdating] = useState(false);
  const { toast } = useToast();

  const allPages = [
    { key: 'dashboard', name: 'Dashboard' },
    { key: 'services', name: 'Services' },
    { key: 'periodic-services', name: 'Periodic Services' },
    { key: 'customers', name: 'Customers' },
    { key: 'workers', name: 'Workers' },
    { key: 'inventory', name: 'Inventory' },
    { key: 'expenses', name: 'Expenses' },
    { key: 'alerts', name: 'Alerts' },
    { key: 'admin-management', name: 'Admin Management' },
    { key: 'worker-payroll', name: 'Worker Payroll' },
    { key: 'financial-analytics', name: 'Financial Analytics' },
    { key: 'settings', name: 'Settings' },
  ];

  const defaultUserPages = ['services', 'periodic-services', 'customers', 'inventory', 'expenses', 'alerts'];

  useEffect(() => {
    const updatePageInfos = () => {
      const infos = allPages.map(page => ({
        pageKey: page.key,
        pageName: page.name,
        hasAccess: canAccess(page.key),
        isDefault: defaultUserPages.includes(page.key)
      }));
      setPageInfos(infos);
    };

    updatePageInfos();
  }, [permissions, canAccess]);

  const togglePageAccess = async (pageKey: string, hasAccess: boolean) => {
    if (!profile) return;

    setIsUpdating(true);
    try {
      await supabase.rpc('grant_page_permission', {
        p_user_id: profile.user_id,
        p_page_key: pageKey,
        p_can_access: !hasAccess,
        p_can_edit: !hasAccess,
        p_can_delete: false,
        p_granted_by: profile.user_id
      });

      // Refresh permissions
      await loadAllPermissions();
      
      toast({
        title: "Permission Updated",
        description: `Access to ${pageKey} has been ${!hasAccess ? 'granted' : 'revoked'}`,
      });
    } catch (error) {
      console.error('Error updating permission:', error);
      toast({
        title: "Error",
        description: "Failed to update permission",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const refreshPermissions = async () => {
    setIsUpdating(true);
    try {
      await loadAllPermissions();
      toast({
        title: "Permissions Refreshed",
        description: "Page permissions have been updated",
      });
    } catch (error) {
      console.error('Error refreshing permissions:', error);
      toast({
        title: "Error",
        description: "Failed to refresh permissions",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  if (!profile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Permission Test Panel</CardTitle>
          <CardDescription>Please log in to test page permissions</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Permission Test Panel</CardTitle>
            <CardDescription>
              Test and manage page permissions for {profile.full_name}
            </CardDescription>
          </div>
          <Button
            onClick={refreshPermissions}
            disabled={isUpdating}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isUpdating ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span>Has Access</span>
            </div>
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600" />
              <span>No Access</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-600" />
              <span>Default User Page</span>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading permissions...</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pageInfos.map((page) => (
                <div
                  key={page.pageKey}
                  className={`p-4 border rounded-lg ${
                    page.hasAccess 
                      ? 'border-green-200 bg-green-50' 
                      : 'border-red-200 bg-red-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium">{page.pageName}</h4>
                        {page.isDefault && (
                          <Badge variant="outline" className="text-xs">
                            Default
                          </Badge>
                        )}
                        {page.hasAccess ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {page.pageKey}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        id={`access-${page.pageKey}`}
                        checked={page.hasAccess}
                        onCheckedChange={() => togglePageAccess(page.pageKey, page.hasAccess)}
                        disabled={isUpdating}
                      />
                      <Label htmlFor={`access-${page.pageKey}`} className="text-sm">
                        {page.hasAccess ? 'Enabled' : 'Disabled'}
                      </Label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">How to Test:</h4>
            <ol className="text-sm text-blue-800 space-y-1">
              <li>1. Toggle page access using the switches above</li>
              <li>2. Check the sidebar navigation - pages should appear/disappear</li>
              <li>3. Try to access pages directly via URL - should show access denied if no permission</li>
              <li>4. Refresh the page to see the changes take effect</li>
            </ol>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

