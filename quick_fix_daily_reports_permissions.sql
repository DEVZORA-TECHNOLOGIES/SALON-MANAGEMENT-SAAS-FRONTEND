-- ============================================================================
-- QUICK FIX: DAILY REPORTS PERMISSIONS
-- ============================================================================
-- This script ensures daily-reports page permissions are properly set up
-- Run this if you're getting access denied errors as an admin
-- ============================================================================

-- First, ensure the page exists in page_permissions
INSERT INTO public.page_permissions (page_key, page_name, page_description, category)
VALUES ('daily-reports', 'Daily Reports', 'View and export daily service reports with payment tracking', 'reports')
ON CONFLICT (page_key) DO NOTHING;

-- Grant full permissions to ALL admin users
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete, granted_by, granted_at)
SELECT 
  u.id,
  'daily-reports',
  true,
  true,
  true,
  u.id,
  NOW()
FROM public.profiles u
WHERE u.role = 'admin'
ON CONFLICT (user_id, page_key) DO UPDATE SET
  can_access = true,
  can_edit = true,
  can_delete = true,
  updated_at = NOW();

-- Grant access permissions to ALL regular users
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete, granted_by, granted_at)
SELECT 
  u.id,
  'daily-reports',
  true,
  false,
  false,
  u.id,
  NOW()
FROM public.profiles u
WHERE u.role = 'user'
ON CONFLICT (user_id, page_key) DO UPDATE SET
  can_access = true,
  can_edit = false,
  can_delete = false,
  updated_at = NOW();

-- Show current permissions status
SELECT 
  'Daily Reports permissions fixed!' as status,
  COUNT(*) as total_permissions
FROM public.user_page_permissions 
WHERE page_key = 'daily-reports';

-- Show which users have access
SELECT 
  u.name,
  u.role,
  upp.can_access,
  upp.can_edit,
  upp.can_delete
FROM public.user_page_permissions upp
JOIN public.profiles u ON upp.user_id = u.id
WHERE upp.page_key = 'daily-reports'
ORDER BY u.role, u.name;
