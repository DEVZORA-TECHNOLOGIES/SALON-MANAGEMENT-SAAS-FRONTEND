-- ============================================================================
-- TEST DAILY REPORTS ACCESS
-- ============================================================================
-- This script tests if daily-reports permissions are working correctly
-- ============================================================================

-- Check if page exists in page_permissions
SELECT 
  'Page exists in page_permissions' as test,
  page_key,
  page_name,
  page_description
FROM public.page_permissions 
WHERE page_key = 'daily-reports';

-- Check all user permissions for daily-reports
SELECT 
  'User permissions for daily-reports' as test,
  u.name,
  u.role,
  u.email,
  upp.can_access,
  upp.can_edit,
  upp.can_delete,
  upp.granted_at
FROM public.user_page_permissions upp
JOIN public.profiles u ON upp.user_id = u.id
WHERE upp.page_key = 'daily-reports'
ORDER BY u.role, u.name;

-- Check if there are any users without permissions
SELECT 
  'Users without daily-reports permissions' as test,
  u.name,
  u.role,
  u.email
FROM public.profiles u
LEFT JOIN public.user_page_permissions upp ON u.id = upp.user_id AND upp.page_key = 'daily-reports'
WHERE upp.user_id IS NULL
ORDER BY u.role, u.name;

-- Test the check_user_page_access function
SELECT 
  'Testing check_user_page_access function' as test,
  u.name,
  u.role,
  public.check_user_page_access(u.id, 'daily-reports') as has_access
FROM public.profiles u
ORDER BY u.role, u.name;
