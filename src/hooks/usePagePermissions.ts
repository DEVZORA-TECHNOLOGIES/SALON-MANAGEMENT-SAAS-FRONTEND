import { useState, useEffect, useCallback } from 'react';
import { Profile } from './useAuth';
import { supabase } from '@/integrations/supabase/client';

interface PagePermission {
  page_key: string;
  page_name: string;
  can_access: boolean;
  can_edit: boolean;
  can_delete: boolean;
  expires_at?: string;
}

interface MenuItem {
  title: string;
  url: string;
  icon: any;
  pageKey: string;
  adminOnly?: boolean;
}

export function usePagePermissions(profile: Profile | null) {
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);

  const checkPageAccess = useCallback(async (pageKey: string): Promise<boolean> => {
    if (!profile || !pageKey) return false;

    try {
      const { data, error } = await supabase.rpc('check_user_page_access', {
        p_user_id: profile.user_id,
        p_page_key: pageKey
      });

      if (error) {
        console.error('Error checking page access:', error);
        // Fallback to basic role check
        return profile.role === 'admin' || isDefaultUserPage(pageKey);
      }

      // Admin users always have access, regardless of database permissions
      return data === true || profile.role === 'admin';
    } catch (error) {
      console.error('Error checking page permissions:', error);
      // Fallback to basic role check
      return profile.role === 'admin' || isDefaultUserPage(pageKey);
    }
  }, [profile]);

  const isDefaultUserPage = (pageKey: string): boolean => {
    const defaultUserPages = ['services', 'service-templates', 'daily-reports', 'monthly-reports', 'periodic-services', 'customers', 'inventory', 'alerts', 'expenses'];
    return defaultUserPages.includes(pageKey);
  };

  const loadAllPermissions = useCallback(async () => {
    if (!profile) {
      setPermissions({});
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      
      // Get all page permissions for the user
      const { data, error } = await supabase.rpc('get_user_page_permissions', {
        p_user_id: profile.user_id
      });

      if (error) {
        console.error('Error fetching user permissions:', error);
        // Fallback to basic role-based permissions
        const fallbackPermissions: Record<string, boolean> = {};
        const allPages = [
          'dashboard', 'services', 'periodic-services', 'customers', 'workers',
          'inventory', 'alerts', 'expenses', 'admin-management', 'worker-payroll',
          'financial-analytics', 'settings'
        ];
        
        allPages.forEach(pageKey => {
          fallbackPermissions[pageKey] = profile.role === 'admin' || isDefaultUserPage(pageKey);
        });
        
        setPermissions(fallbackPermissions);
      } else {
        // Convert permissions array to object
        const permissionsMap: Record<string, boolean> = {};
        data.forEach((permission: PagePermission) => {
          permissionsMap[permission.page_key] = permission.can_access;
        });
        setPermissions(permissionsMap);
      }
    } catch (error) {
      console.error('Error loading permissions:', error);
      // Fallback to basic role-based permissions
      const fallbackPermissions: Record<string, boolean> = {};
      const allPages = [
        'dashboard', 'services', 'periodic-services', 'customers', 'workers',
        'inventory', 'alerts', 'expenses', 'admin-management', 'worker-payroll',
        'financial-analytics', 'settings'
      ];
      
      allPages.forEach(pageKey => {
        fallbackPermissions[pageKey] = profile.role === 'admin' || isDefaultUserPage(pageKey);
      });
      
      setPermissions(fallbackPermissions);
    } finally {
      setIsLoading(false);
    }
  }, [profile]);

  const hasAccess = useCallback((pageKey: string): boolean => {
    return permissions[pageKey] || false;
  }, [permissions]);

  const canAccess = useCallback((pageKey: string): boolean => {
    if (!profile) return false;
    
    // Check if permission is already loaded
    if (pageKey in permissions) {
      return permissions[pageKey];
    }
    
    // Fallback to basic role check
    return profile.role === 'admin' || isDefaultUserPage(pageKey);
  }, [profile, permissions]);

  useEffect(() => {
    loadAllPermissions();
  }, [loadAllPermissions]);

  return {
    permissions,
    isLoading,
    hasAccess,
    canAccess,
    checkPageAccess,
    loadAllPermissions
  };
}

