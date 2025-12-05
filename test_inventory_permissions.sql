-- Test script to verify inventory permissions system integration
-- Run this after applying the fix to confirm it's working with the admin management permissions

-- Test 1: Check if the permissions system is working
SELECT 
  'Permissions System Status' as test_category,
  'check_user_page_access function exists' as test_name,
  CASE 
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'check_user_page_access') 
    THEN '✅ Function exists'
    ELSE '❌ Function missing'
  END as result

UNION ALL

SELECT 
  'Permissions System Status',
  'get_user_role function exists',
  CASE 
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_user_role') 
    THEN '✅ Function exists'
    ELSE '❌ Function missing'
  END as result

UNION ALL

SELECT 
  'Permissions System Status',
  'page_permissions table exists',
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'page_permissions') 
    THEN '✅ Table exists'
    ELSE '❌ Table missing'
  END as result

UNION ALL

SELECT 
  'Permissions System Status',
  'user_page_permissions table exists',
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_page_permissions') 
    THEN '✅ Table exists'
    ELSE '❌ Table missing'
  END as result;

-- Test 2: Check current user's permissions
SELECT 
  'Current User Permissions' as test_category,
  'User role' as test_name,
  public.get_user_role(auth.uid()) as result

UNION ALL

SELECT 
  'Current User Permissions',
  'Has inventory access',
  CASE 
    WHEN public.check_user_page_access(auth.uid(), 'inventory') = true 
    THEN '✅ Has access'
    ELSE '❌ No access'
  END as result;

-- Test 3: Check data visibility (this will only work if user has inventory access)
SELECT 
  'Data Visibility' as test_category,
  'Total transactions visible' as test_name,
  COUNT(*)::text as result
FROM public.inventory_transactions

UNION ALL

SELECT 
  'Data Visibility',
  'Total items visible',
  COUNT(*)::text as result
FROM public.inventory_items

UNION ALL

SELECT 
  'Data Visibility',
  'Total categories visible',
  COUNT(*)::text as result
FROM public.inventory_categories;

-- Test 4: Check transactions by user (if any exist)
SELECT 
  'Data Distribution' as test_category,
  'Transactions by user' as test_name,
  CONCAT('User: ', created_by, ' - Count: ', COUNT(*)) as result
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY COUNT(*) DESC
LIMIT 5;

-- Test 5: Verify RLS policies are using permissions system
SELECT 
  'Policy Verification' as test_category,
  'Policies using permissions system' as test_name,
  COUNT(*)::text || ' policies found' as result
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
  AND qual LIKE '%check_user_page_access%';

-- Test 6: Show all current inventory policies
SELECT 
  'Policy Details' as test_category,
  CONCAT(tablename, ' - ', policyname) as test_name,
  CASE 
    WHEN qual LIKE '%check_user_page_access%' THEN '✅ Uses permissions'
    ELSE '❌ Does not use permissions'
  END as result
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;











