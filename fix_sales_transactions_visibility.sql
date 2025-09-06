-- Fix sales_transactions visibility so all users can see all sales transactions
-- This is the actual table where inventory transactions are stored

-- Step 1: Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view their own sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Users can create sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Admins can manage all sales" ON public.sales_transactions;

-- Step 2: Create new policies that allow all users to see all sales transactions
CREATE POLICY "view_all_sales_transactions"
ON public.sales_transactions FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "create_sales_transactions"
ON public.sales_transactions FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "update_own_sales_transactions"
ON public.sales_transactions FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "delete_own_sales_transactions"
ON public.sales_transactions FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- Step 3: Also fix sales_items policies
DROP POLICY IF EXISTS "Users can view items for their sales" ON public.sales_items;
DROP POLICY IF EXISTS "Users can create items for their sales" ON public.sales_items;
DROP POLICY IF EXISTS "Admins can manage all sales items" ON public.sales_items;

CREATE POLICY "view_all_sales_items"
ON public.sales_items FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "create_sales_items"
ON public.sales_items FOR INSERT
TO authenticated 
WITH CHECK (true);

CREATE POLICY "update_sales_items"
ON public.sales_items FOR UPDATE
TO authenticated 
USING (true)
WITH CHECK (true);

CREATE POLICY "delete_sales_items"
ON public.sales_items FOR DELETE
TO authenticated 
USING (true);

-- Step 4: Test the fix
SELECT 'Testing sales_transactions visibility...' as status;

-- Test 1: Check if we can see all sales transactions
SELECT 
  'Test 1: All sales transactions visible' as test,
  COUNT(*) as total_sales_transactions
FROM public.sales_transactions;

-- Test 2: Check sales transactions by different users
SELECT 
  'Test 2: Sales transactions by user' as test,
  created_by,
  COUNT(*) as transaction_count
FROM public.sales_transactions 
GROUP BY created_by
ORDER BY transaction_count DESC;

-- Test 3: Check if we can see all sales items
SELECT 
  'Test 3: All sales items visible' as test,
  COUNT(*) as total_sales_items
FROM public.sales_items;

-- Test 4: Check sample sales transaction data
SELECT 
  'Test 4: Sample sales transactions' as test,
  CONCAT('ID: ', id, ' - Customer: ', customer_name, ' - User: ', created_by, ' - Amount: ', total_amount) as result
FROM public.sales_transactions 
ORDER BY created_at DESC
LIMIT 3;

-- Step 5: Show the new policies
SELECT 
  'New Sales Policies' as info,
  tablename,
  policyname,
  cmd as operation,
  CASE 
    WHEN qual = 'true' THEN '✅ Allows all data'
    ELSE '❌ Restricted access'
  END as access_level
FROM pg_policies 
WHERE tablename IN ('sales_transactions', 'sales_items')
ORDER BY tablename, policyname;

-- Step 6: Success message
SELECT 'Sales transactions visibility fix applied! All users should now see all sales transactions.' as status;
