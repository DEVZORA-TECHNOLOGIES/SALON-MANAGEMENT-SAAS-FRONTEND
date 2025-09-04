-- =====================================================
-- Create Page Permissions System
-- =====================================================
-- This script creates a comprehensive page-level access control system
-- Run this in your Supabase SQL Editor
-- =====================================================

-- 1. Create page definitions table
CREATE TABLE IF NOT EXISTS public.page_permissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  page_key TEXT NOT NULL UNIQUE,
  page_name TEXT NOT NULL,
  page_description TEXT,
  category TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create user page permissions table
CREATE TABLE IF NOT EXISTS public.user_page_permissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  page_key TEXT REFERENCES public.page_permissions(page_key) ON DELETE CASCADE NOT NULL,
  can_access BOOLEAN NOT NULL DEFAULT false,
  can_edit BOOLEAN NOT NULL DEFAULT false,
  can_delete BOOLEAN NOT NULL DEFAULT false,
  granted_by UUID REFERENCES auth.users(id),
  granted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, page_key)
);

-- 3. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_page_permissions_page_key ON public.page_permissions(page_key);
CREATE INDEX IF NOT EXISTS idx_page_permissions_category ON public.page_permissions(category);
CREATE INDEX IF NOT EXISTS idx_user_page_permissions_user_id ON public.user_page_permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_page_permissions_page_key ON public.user_page_permissions(page_key);
CREATE INDEX IF NOT EXISTS idx_user_page_permissions_access ON public.user_page_permissions(can_access);

-- 4. Enable Row Level Security
ALTER TABLE public.page_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_page_permissions ENABLE ROW LEVEL SECURITY;

-- 5. Create RLS policies for page_permissions
CREATE POLICY "Everyone can view page permissions" ON public.page_permissions
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage page permissions" ON public.page_permissions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- 6. Create RLS policies for user_page_permissions
CREATE POLICY "Users can view their own permissions" ON public.user_page_permissions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can manage all user permissions" ON public.user_page_permissions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- 7. Insert default page definitions
INSERT INTO public.page_permissions (page_key, page_name, page_description, category) VALUES
  -- Core Pages
  ('dashboard', 'Dashboard', 'Main dashboard with analytics and overview', 'core'),
  ('services', 'Services', 'Manage salon services and appointments', 'core'),
  ('periodic-services', 'Periodic Services', 'Manage recurring services and sessions', 'core'),
  ('customers', 'Customers', 'Manage customer information and history', 'core'),
  ('inventory', 'Inventory', 'Manage salon products and inventory', 'core'),
  ('alerts', 'Alerts', 'View system alerts and notifications', 'core'),
  
  -- Admin Pages
  ('workers', 'Workers', 'Manage staff and worker information', 'admin'),
  ('worker-payroll', 'Worker Payroll', 'Manage worker payments and payroll', 'admin'),
  ('financial-analytics', 'Financial Analytics', 'View financial reports and analytics', 'admin'),
  ('admin-management', 'Admin Management', 'Manage users and system settings', 'admin'),
  ('settings', 'Settings', 'System configuration and settings', 'admin'),
  
  -- Additional Pages
  ('reports', 'Reports', 'Generate and view various reports', 'reports'),
  ('backup', 'Backup', 'System backup and restore', 'admin'),
  ('logs', 'System Logs', 'View system activity logs', 'admin')
ON CONFLICT (page_key) DO NOTHING;

-- 8. Create function to check user page access
CREATE OR REPLACE FUNCTION public.check_user_page_access(
  p_user_id UUID,
  p_page_key TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  user_role TEXT;
  has_permission BOOLEAN := false;
  page_exists BOOLEAN := false;
BEGIN
  -- Get user role
  SELECT role INTO user_role FROM public.profiles WHERE user_id = p_user_id;
  
  -- Check if page exists and is active
  SELECT EXISTS(
    SELECT 1 FROM public.page_permissions 
    WHERE page_key = p_page_key AND is_active = true
  ) INTO page_exists;
  
  IF NOT page_exists THEN
    RETURN false;
  END IF;
  
  -- Admins have access to all pages
  IF user_role = 'admin' THEN
    RETURN true;
  END IF;
  
  -- Check specific user permission
  SELECT can_access INTO has_permission
  FROM public.user_page_permissions
  WHERE user_id = p_user_id AND page_key = p_page_key;
  
  -- If no specific permission found, check if it's a default user page
  IF has_permission IS NULL THEN
    -- Default user pages (non-admin)
    IF p_page_key IN ('services', 'periodic-services', 'customers', 'inventory', 'alerts') THEN
      RETURN true;
    END IF;
    RETURN false;
  END IF;
  
  RETURN has_permission;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Create function to get user page permissions
CREATE OR REPLACE FUNCTION public.get_user_page_permissions(p_user_id UUID)
RETURNS TABLE (
  page_key TEXT,
  page_name TEXT,
  page_description TEXT,
  category TEXT,
  can_access BOOLEAN,
  can_edit BOOLEAN,
  can_delete BOOLEAN,
  granted_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    pp.page_key,
    pp.page_name,
    pp.page_description,
    pp.category,
    COALESCE(upp.can_access, 
      CASE 
        WHEN p.user_role = 'admin' THEN true
        WHEN pp.page_key IN ('services', 'periodic-services', 'customers', 'inventory', 'alerts') THEN true
        ELSE false
      END
    ) as can_access,
    COALESCE(upp.can_edit, false) as can_edit,
    COALESCE(upp.can_delete, false) as can_delete,
    upp.granted_at,
    upp.expires_at
  FROM public.page_permissions pp
  CROSS JOIN (
    SELECT role as user_role FROM public.profiles WHERE user_id = p_user_id
  ) p
  LEFT JOIN public.user_page_permissions upp ON pp.page_key = upp.page_key AND upp.user_id = p_user_id
  WHERE pp.is_active = true
  ORDER BY pp.category, pp.page_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 10. Create function to grant page permission
CREATE OR REPLACE FUNCTION public.grant_page_permission(
  p_user_id UUID,
  p_page_key TEXT,
  p_can_access BOOLEAN DEFAULT true,
  p_can_edit BOOLEAN DEFAULT false,
  p_can_delete BOOLEAN DEFAULT false,
  p_granted_by UUID DEFAULT NULL,
  p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  permission_id UUID;
BEGIN
  INSERT INTO public.user_page_permissions (
    user_id,
    page_key,
    can_access,
    can_edit,
    can_delete,
    granted_by,
    expires_at
  ) VALUES (
    p_user_id,
    p_page_key,
    p_can_access,
    p_can_edit,
    p_can_delete,
    p_granted_by,
    p_expires_at
  )
  ON CONFLICT (user_id, page_key) 
  DO UPDATE SET
    can_access = EXCLUDED.can_access,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    granted_by = EXCLUDED.granted_by,
    granted_at = NOW(),
    expires_at = EXCLUDED.expires_at,
    updated_at = NOW()
  RETURNING id INTO permission_id;
  
  RETURN permission_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 11. Create function to revoke page permission
CREATE OR REPLACE FUNCTION public.revoke_page_permission(
  p_user_id UUID,
  p_page_key TEXT
)
RETURNS BOOLEAN AS $$
BEGIN
  DELETE FROM public.user_page_permissions
  WHERE user_id = p_user_id AND page_key = p_page_key;
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 12. Grant permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.page_permissions TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.user_page_permissions TO postgres, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_user_page_access TO postgres, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_page_permissions TO postgres, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.grant_page_permission TO postgres, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_page_permission TO postgres, anon, authenticated, service_role;

-- 13. Set up default permissions for existing users
-- Grant default user permissions to all existing users
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete)
SELECT 
  p.user_id,
  pp.page_key,
  CASE 
    WHEN p.role = 'admin' THEN true
    WHEN pp.page_key IN ('services', 'periodic-services', 'customers', 'inventory', 'alerts') THEN true
    ELSE false
  END as can_access,
  CASE 
    WHEN p.role = 'admin' THEN true
    WHEN pp.page_key IN ('services', 'periodic-services', 'customers', 'inventory', 'alerts') THEN true
    ELSE false
  END as can_edit,
  CASE 
    WHEN p.role = 'admin' THEN true
    ELSE false
  END as can_delete
FROM public.profiles p
CROSS JOIN public.page_permissions pp
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_page_permissions upp 
  WHERE upp.user_id = p.user_id AND upp.page_key = pp.page_key
);

-- 14. Verify the setup
SELECT 
  'Page permissions system created successfully' as status,
  (SELECT COUNT(*) FROM public.page_permissions) as total_pages,
  (SELECT COUNT(*) FROM public.user_page_permissions) as total_permissions;
