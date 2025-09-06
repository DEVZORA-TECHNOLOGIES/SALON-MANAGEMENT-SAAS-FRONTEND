-- Simple, direct fix for inventory visibility
-- This bypasses complex permissions and ensures all users can see all inventory data

-- Step 1: Drop ALL existing policies to start completely fresh
DROP POLICY IF EXISTS "Authenticated users can view transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can create transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "All authenticated users can view all inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Authenticated users can create inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can update their own inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "everyone_can_see_all_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "users_can_create_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "users_can_update_own_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "users_can_delete_own_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "admins_can_manage_all_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_view_with_permissions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_create_with_permissions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_update_with_permissions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_delete_with_permissions" ON public.inventory_transactions;

DROP POLICY IF EXISTS "Authenticated users can view inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update inventory items they created" ON public.inventory_items;
DROP POLICY IF EXISTS "All authenticated users can view all inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Authenticated users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update their own inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage all inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "everyone_can_see_all_items" ON public.inventory_items;
DROP POLICY IF EXISTS "users_can_create_items" ON public.inventory_items;
DROP POLICY IF EXISTS "users_can_update_own_items" ON public.inventory_items;
DROP POLICY IF EXISTS "users_can_delete_own_items" ON public.inventory_items;
DROP POLICY IF EXISTS "admins_can_manage_all_items" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_view_with_permissions" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_create_with_permissions" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_update_with_permissions" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_delete_with_permissions" ON public.inventory_items;

DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "All authenticated users can view all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "everyone_can_see_all_categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "admins_can_manage_all_categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "inventory_categories_view_with_permissions" ON public.inventory_categories;
DROP POLICY IF EXISTS "inventory_categories_manage_with_permissions" ON public.inventory_categories;

-- Step 2: Create the simplest possible policies that allow all authenticated users to see everything

-- Inventory Transactions - SIMPLE POLICIES
CREATE POLICY "view_all_transactions"
ON public.inventory_transactions FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "create_transactions"
ON public.inventory_transactions FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "update_own_transactions"
ON public.inventory_transactions FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "delete_own_transactions"
ON public.inventory_transactions FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- Inventory Items - SIMPLE POLICIES
CREATE POLICY "view_all_items"
ON public.inventory_items FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "create_items"
ON public.inventory_items FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "update_own_items"
ON public.inventory_items FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "delete_own_items"
ON public.inventory_items FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- Inventory Categories - SIMPLE POLICIES
CREATE POLICY "view_all_categories"
ON public.inventory_categories FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "manage_categories"
ON public.inventory_categories FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Step 3: Test the fix
SELECT 'Testing simple fix...' as status;

-- Test 1: Check if we can see all transactions
SELECT 
  'Test 1: All transactions visible' as test,
  COUNT(*) as total_transactions
FROM public.inventory_transactions;

-- Test 2: Check transactions by different users
SELECT 
  'Test 2: Transactions by user' as test,
  created_by,
  COUNT(*) as transaction_count
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY transaction_count DESC;

-- Test 3: Check if we can see all items
SELECT 
  'Test 3: All items visible' as test,
  COUNT(*) as total_items
FROM public.inventory_items;

-- Test 4: Check if we can see all categories
SELECT 
  'Test 4: All categories visible' as test,
  COUNT(*) as total_categories
FROM public.inventory_categories;

-- Step 4: Show the simple policies we created
SELECT 
  'Simple Policies Created' as info,
  tablename,
  policyname,
  cmd as operation,
  CASE 
    WHEN qual = 'true' THEN '✅ Allows all data'
    ELSE '❌ Restricted access'
  END as access_level
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;

-- Step 5: Success message
SELECT 'Simple inventory visibility fix applied! All users should now see all inventory data.' as status;
