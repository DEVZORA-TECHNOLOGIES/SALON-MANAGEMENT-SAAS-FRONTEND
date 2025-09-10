-- ============================================================================
-- FIX DAILY REPORTS FOREIGN KEY CONSTRAINT
-- ============================================================================
-- This script fixes the foreign key constraint issue by only granting permissions
-- to users who exist in both profiles and auth.users tables
-- ============================================================================

-- First, add the page to page_permissions (if not exists)
INSERT INTO public.page_permissions (page_key, page_name, page_description, category)
VALUES ('daily-reports', 'Daily Reports', 'View and export daily service reports with payment tracking', 'reports')
ON CONFLICT (page_key) DO NOTHING;

-- Grant permissions only to users who exist in both profiles and auth.users
-- This prevents foreign key constraint violations
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete, granted_by, granted_at)
SELECT 
  u.user_id,  -- Use user_id from profiles, not id
  'daily-reports',
  true,
  true,
  true,
  u.user_id,
  NOW()
FROM public.profiles u
WHERE u.role = 'admin'
  AND u.user_id IN (SELECT id FROM auth.users)  -- Ensure user exists in auth.users
ON CONFLICT (user_id, page_key) DO UPDATE SET
  can_access = true,
  can_edit = true,
  can_delete = true,
  updated_at = NOW();

-- Grant permissions to regular users who exist in both tables
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete, granted_by, granted_at)
SELECT 
  u.user_id,  -- Use user_id from profiles, not id
  'daily-reports',
  true,
  false,
  false,
  u.user_id,
  NOW()
FROM public.profiles u
WHERE u.role = 'user'
  AND u.user_id IN (SELECT id FROM auth.users)  -- Ensure user exists in auth.users
ON CONFLICT (user_id, page_key) DO UPDATE SET
  can_access = true,
  can_edit = false,
  can_delete = false,
  updated_at = NOW();

-- Show which users got permissions
SELECT 
  'Users with daily-reports permissions' as status,
  u.full_name,
  u.role,
  u.email,
  upp.can_access,
  upp.can_edit,
  upp.can_delete
FROM public.user_page_permissions upp
JOIN public.profiles u ON upp.user_id = u.user_id
WHERE upp.page_key = 'daily-reports'
ORDER BY u.role, u.full_name;

-- Show orphaned profiles (if any)
SELECT 
  'Orphaned profiles (not in auth.users)' as warning,
  u.full_name,
  u.role,
  u.email,
  u.user_id
FROM public.profiles u
LEFT JOIN auth.users au ON u.user_id = au.id
WHERE au.id IS NULL
ORDER BY u.role, u.full_name;
