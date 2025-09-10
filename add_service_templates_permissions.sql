-- ============================================================================
-- ADD SERVICE TEMPLATES PAGE PERMISSIONS
-- ============================================================================
-- This script adds the service-templates page to the permissions system
-- Date: January 2025
-- ============================================================================

-- Add service-templates page to page_permissions table
INSERT INTO public.page_permissions (page_key, page_name, page_description, category) VALUES
  ('service-templates', 'Service Templates', 'Manage salon service catalog and templates', 'core')
ON CONFLICT (page_key) DO UPDATE SET
  page_name = EXCLUDED.page_name,
  page_description = EXCLUDED.page_description,
  category = EXCLUDED.category,
  updated_at = NOW();

-- Grant access to all existing users for service-templates page
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete)
SELECT 
  p.user_id,
  'service-templates',
  CASE 
    WHEN p.role = 'admin' THEN true
    WHEN p.role = 'user' THEN true  -- All users can access service templates
    ELSE false
  END as can_access,
  CASE 
    WHEN p.role = 'admin' THEN true
    WHEN p.role = 'user' THEN true  -- All users can edit service templates
    ELSE false
  END as can_edit,
  CASE 
    WHEN p.role = 'admin' THEN true
    WHEN p.role = 'user' THEN true  -- All users can delete service templates
    ELSE false
  END as can_delete
FROM public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_page_permissions upp 
  WHERE upp.user_id = p.user_id AND upp.page_key = 'service-templates'
);

-- Update the check_user_page_access function to include service-templates
CREATE OR REPLACE FUNCTION public.check_user_page_access(p_user_id UUID, p_page_key TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  user_role TEXT;
  has_explicit_permission BOOLEAN;
BEGIN
  -- Get user role
  SELECT role INTO user_role FROM public.profiles WHERE user_id = p_user_id;
  
  -- If user doesn't exist, deny access
  IF user_role IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Check for explicit permission
  SELECT can_access INTO has_explicit_permission
  FROM public.user_page_permissions
  WHERE user_id = p_user_id AND page_key = p_page_key;
  
  -- If explicit permission exists, return it
  IF has_explicit_permission IS NOT NULL THEN
    RETURN has_explicit_permission;
  END IF;
  
  -- Default permissions based on role and page
  CASE p_page_key
    -- Admin-only pages
    WHEN 'dashboard', 'workers', 'worker-payroll', 'financial-analytics', 'admin-management', 'settings' THEN
      RETURN user_role = 'admin';
    
    -- User-accessible pages (including service-templates)
    WHEN 'services', 'service-templates', 'periodic-services', 'customers', 'inventory', 'alerts', 'expenses' THEN
      RETURN user_role IN ('admin', 'user');
    
    -- Default deny
    ELSE
      RETURN FALSE;
  END CASE;
END;
$$ LANGUAGE plpgsql;

-- Verify the permissions were added correctly
SELECT 
  pp.page_key,
  pp.page_name,
  pp.category,
  COUNT(upp.user_id) as user_count
FROM public.page_permissions pp
LEFT JOIN public.user_page_permissions upp ON pp.page_key = upp.page_key
WHERE pp.page_key = 'service-templates'
GROUP BY pp.page_key, pp.page_name, pp.category;

-- Test the function for a sample user
SELECT 
  p.user_id,
  p.role,
  public.check_user_page_access(p.user_id, 'service-templates') as can_access_service_templates
FROM public.profiles p
LIMIT 5;

SELECT 'Service templates permissions added successfully!' as status;
