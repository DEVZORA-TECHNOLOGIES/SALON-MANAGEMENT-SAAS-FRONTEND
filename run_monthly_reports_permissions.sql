-- ============================================================================
-- QUICK FIX: MONTHLY REPORTS PERMISSIONS
-- ============================================================================
-- Run this in the Supabase SQL Editor to fix monthly-reports permissions
-- ============================================================================

-- Add monthly-reports page to page_permissions table
INSERT INTO public.page_permissions (page_key, page_name, page_description, category)
VALUES ('monthly-reports', 'Monthly Reports', 'View comprehensive monthly analytics and insights', 'reports')
ON CONFLICT (page_key) DO NOTHING;

-- Grant permissions to all existing admin users
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete, granted_by, granted_at)
SELECT 
  u.user_id,
  'monthly-reports',
  true,
  true,
  true,
  u.user_id,
  NOW()
FROM public.profiles u
WHERE u.role = 'admin'
ON CONFLICT (user_id, page_key) DO UPDATE SET
  can_access = true,
  can_edit = true,
  can_delete = true,
  updated_at = NOW();

-- Grant permissions to all existing regular users
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete, granted_by, granted_at)
SELECT 
  u.user_id,
  'monthly-reports',
  true,
  false,
  false,
  u.user_id,
  NOW()
FROM public.profiles u
WHERE u.role = 'user'
ON CONFLICT (user_id, page_key) DO UPDATE SET
  can_access = true,
  can_edit = false,
  can_delete = false,
  updated_at = NOW();

-- Verify the permissions were added
SELECT 
  'Monthly Reports permissions added successfully!' as status,
  COUNT(*) as total_permissions_granted
FROM public.user_page_permissions 
WHERE page_key = 'monthly-reports';








