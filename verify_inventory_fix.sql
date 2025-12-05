-- Verification script to test if inventory visibility is working
-- Run this after applying the simple fix to confirm it's working

-- Test 1: Check if all transactions are visible
SELECT 
  'Data Visibility Test' as test_category,
  'Total transactions visible' as test_name,
  COUNT(*)::text as result
FROM public.inventory_transactions;

-- Test 2: Check transactions by different users
SELECT 
  'Data Distribution Test' as test_category,
  'Transactions by user' as test_name,
  CONCAT('User: ', created_by, ' - Count: ', COUNT(*)) as result
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY COUNT(*) DESC;

-- Test 3: Check if all items are visible
SELECT 
  'Data Visibility Test' as test_category,
  'Total items visible' as test_name,
  COUNT(*)::text as result
FROM public.inventory_items;

-- Test 4: Check if all categories are visible
SELECT 
  'Data Visibility Test' as test_category,
  'Total categories visible' as test_name,
  COUNT(*)::text as result
FROM public.inventory_categories;

-- Test 5: Check sample transaction data
SELECT 
  'Sample Data Test' as test_category,
  'Sample transactions' as test_name,
  CONCAT('ID: ', id, ' - Type: ', transaction_type, ' - User: ', created_by) as result
FROM public.inventory_transactions 
ORDER BY created_at DESC
LIMIT 3;

-- Test 6: Verify RLS policies are simple and working
SELECT 
  'Policy Verification' as test_category,
  'Policies using simple approach' as test_name,
  COUNT(*)::text || ' simple policies found' as result
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
  AND qual = 'true';

-- Test 7: Show all current policies
SELECT 
  'Current Policy Status' as test_category,
  CONCAT(tablename, ' - ', policyname) as test_name,
  CASE 
    WHEN qual = 'true' THEN '✅ Allows all data'
    WHEN qual LIKE '%created_by = auth.uid()%' THEN '✅ User-specific access'
    ELSE '❌ Complex restriction'
  END as result
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;

-- Test 8: Check if there are any conflicting policies
SELECT 
  'Conflict Check' as test_category,
  'Multiple policies per table' as test_name,
  CONCAT(tablename, ': ', COUNT(*), ' policies') as result
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
GROUP BY tablename
HAVING COUNT(*) > 4;

-- Final verification
SELECT 
  'Final Status' as test_category,
  'Inventory visibility fix' as test_name,
  CASE 
    WHEN (SELECT COUNT(*) FROM public.inventory_transactions) > 0 
    THEN '✅ Data is visible - Fix appears to be working'
    ELSE '❌ No data visible - Fix may not be working'
  END as result;











