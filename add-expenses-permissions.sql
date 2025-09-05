-- Add Expenses page to the permissions system
-- This script adds the expenses page to the existing page permissions system

-- 1. Insert the expenses page definition
INSERT INTO public.page_permissions (page_key, page_name, page_description, category) VALUES
  ('expenses', 'Expenses', 'Manage business expenses and financial tracking', 'core')
ON CONFLICT (page_key) DO NOTHING;

-- 2. Update the check_user_page_access function to include expenses as a default user page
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
    -- Default user pages (non-admin) - now includes expenses
    IF p_page_key IN ('services', 'periodic-services', 'customers', 'inventory', 'alerts', 'expenses') THEN
      RETURN true;
    END IF;
    RETURN false;
  END IF;
  
  RETURN has_permission;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Grant default permissions for expenses to all existing users
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete)
SELECT 
  p.user_id,
  'expenses',
  CASE 
    WHEN p.role = 'admin' THEN true
    ELSE true  -- expenses is a default user page
  END as can_access,
  CASE 
    WHEN p.role = 'admin' THEN true
    ELSE true  -- users can edit expenses
  END as can_edit,
  CASE 
    WHEN p.role = 'admin' THEN true
    ELSE true  -- users can delete their own expenses
  END as can_delete
FROM public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_page_permissions upp 
  WHERE upp.user_id = p.user_id AND upp.page_key = 'expenses'
);

-- 4. Update the usePagePermissions hook default pages list
-- Note: This is a comment for the developer - the hook needs to be updated in the code

-- 5. Update the PageAccessControl default pages list  
-- Note: This is a comment for the developer - the component needs to be updated in the code

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.check_user_page_access TO postgres, anon, authenticated, service_role;

-- Verify the setup
SELECT 'Expenses page added to permissions system' as status;
SELECT page_key, page_name, category FROM public.page_permissions WHERE page_key = 'expenses';
