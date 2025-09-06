-- Debug script to check the current state of permissions and data visibility
-- This will help us understand why the problem persists

-- Step 1: Check if the permissions system exists and is working
SELECT 
  'Permissions System Check' as category,
  'check_user_page_access function' as item,
  CASE 
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'check_user_page_access') 
    THEN '✅ EXISTS'
    ELSE '❌ MISSING'
  END as status

UNION ALL

SELECT 
  'Permissions System Check',
  'page_permissions table',
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'page_permissions') 
    THEN '✅ EXISTS'
    ELSE '❌ MISSING'
  END as status

UNION ALL

SELECT 
  'Permissions System Check',
  'user_page_permissions table',
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_page_permissions') 
    THEN '✅ EXISTS'
    ELSE '❌ MISSING'
  END as status;

-- Step 2: Check current user's role and permissions
SELECT 
  'Current User Info' as category,
  'User ID' as item,
  auth.uid()::text as status

UNION ALL

SELECT 
  'Current User Info',
  'User Role',
  COALESCE(public.get_user_role(auth.uid()), 'UNKNOWN') as status

UNION ALL

SELECT 
  'Current User Info',
  'Has Inventory Access',
  CASE 
    WHEN public.check_user_page_access(auth.uid(), 'inventory') = true 
    THEN '✅ YES'
    ELSE '❌ NO'
  END as status;

-- Step 3: Check what data is currently visible
SELECT 
  'Data Visibility' as category,
  'Total Transactions' as item,
  COUNT(*)::text as status
FROM public.inventory_transactions

UNION ALL

SELECT 
  'Data Visibility',
  'Total Items',
  COUNT(*)::text as status
FROM public.inventory_items

UNION ALL

SELECT 
  'Data Visibility',
  'Total Categories',
  COUNT(*)::text as status
FROM public.inventory_categories;

-- Step 4: Check transactions by user
SELECT 
  'Transaction Distribution' as category,
  'Transactions by User' as item,
  CONCAT('User: ', created_by, ' - Count: ', COUNT(*)) as status
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY COUNT(*) DESC;

-- Step 5: Check current RLS policies
SELECT 
  'Current Policies' as category,
  CONCAT(tablename, ' - ', policyname) as item,
  CASE 
    WHEN qual LIKE '%check_user_page_access%' THEN '✅ Uses Permissions'
    WHEN qual = 'true' THEN '✅ Allows All'
    ELSE '❌ Restricted'
  END as status
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;

-- Step 6: Test the permissions function directly
SELECT 
  'Permission Test' as category,
  'Test inventory access' as item,
  CASE 
    WHEN public.check_user_page_access(auth.uid(), 'inventory') = true 
    THEN '✅ User has inventory access'
    ELSE '❌ User does NOT have inventory access'
  END as status;
