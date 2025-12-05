-- ============================================================================
-- QUICK FIX: SERVICE TEMPLATES PERMISSIONS
-- ============================================================================
-- Run this immediately to fix the service-templates access issue
-- ============================================================================

-- 1. Add service-templates to page_permissions if it doesn't exist
INSERT INTO public.page_permissions (page_key, page_name, page_description, category) VALUES
  ('service-templates', 'Service Templates', 'Manage salon service catalog and templates', 'core')
ON CONFLICT (page_key) DO NOTHING;

-- 2. Grant immediate access to all existing users
INSERT INTO public.user_page_permissions (user_id, page_key, can_access, can_edit, can_delete)
SELECT 
  p.user_id,
  'service-templates',
  true,  -- All users can access
  true,  -- All users can edit
  true   -- All users can delete
FROM public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_page_permissions upp 
  WHERE upp.user_id = p.user_id AND upp.page_key = 'service-templates'
);

-- 3. Verify the fix worked
SELECT 
  'service-templates' as page_key,
  COUNT(*) as total_users,
  COUNT(CASE WHEN can_access = true THEN 1 END) as users_with_access
FROM public.user_page_permissions 
WHERE page_key = 'service-templates';

SELECT 'Service templates permissions fixed! All users now have access.' as status;








