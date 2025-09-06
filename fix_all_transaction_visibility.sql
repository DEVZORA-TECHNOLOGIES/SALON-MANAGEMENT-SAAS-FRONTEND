-- Comprehensive fix for all transaction visibility issues
-- This fixes both inventory_transactions AND sales_transactions tables

-- ============================================================================
-- PART 1: Fix sales_transactions table (the main issue)
-- ============================================================================

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view their own sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Users can create sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Admins can manage all sales" ON public.sales_transactions;

-- Create new policies that allow all users to see all sales transactions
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

-- ============================================================================
-- PART 2: Fix sales_items table
-- ============================================================================

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view items for their sales" ON public.sales_items;
DROP POLICY IF EXISTS "Users can create items for their sales" ON public.sales_items;
DROP POLICY IF EXISTS "Admins can manage all sales items" ON public.sales_items;

-- Create new policies that allow all users to see all sales items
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

-- ============================================================================
-- PART 3: Fix inventory_transactions table (backup)
-- ============================================================================

-- Drop existing policies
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
DROP POLICY IF EXISTS "view_all_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "create_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "update_own_transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "delete_own_transactions" ON public.inventory_transactions;

-- Create simple policies for inventory_transactions
CREATE POLICY "view_all_inventory_transactions"
ON public.inventory_transactions FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "create_inventory_transactions"
ON public.inventory_transactions FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "update_own_inventory_transactions"
ON public.inventory_transactions FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "delete_own_inventory_transactions"
ON public.inventory_transactions FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- ============================================================================
-- PART 4: Fix inventory_items table
-- ============================================================================

-- Drop existing policies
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
DROP POLICY IF EXISTS "inventory_items_view_with_permissions" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_create_with_permissions" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_update_with_permissions" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_delete_with_permissions" ON public.inventory_items;
DROP POLICY IF EXISTS "view_all_items" ON public.inventory_items;
DROP POLICY IF EXISTS "create_items" ON public.inventory_items;
DROP POLICY IF EXISTS "update_own_items" ON public.inventory_items;
DROP POLICY IF EXISTS "delete_own_items" ON public.inventory_items;

-- Create simple policies for inventory_items
CREATE POLICY "view_all_inventory_items"
ON public.inventory_items FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "create_inventory_items"
ON public.inventory_items FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "update_own_inventory_items"
ON public.inventory_items FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "delete_own_inventory_items"
ON public.inventory_items FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- ============================================================================
-- PART 5: Fix inventory_categories table
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "All authenticated users can view all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "everyone_can_see_all_categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "admins_can_manage_all_categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "inventory_categories_view_with_permissions" ON public.inventory_categories;
DROP POLICY IF EXISTS "inventory_categories_manage_with_permissions" ON public.inventory_categories;
DROP POLICY IF EXISTS "view_all_categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "manage_categories" ON public.inventory_categories;

-- Create simple policies for inventory_categories
CREATE POLICY "view_all_inventory_categories"
ON public.inventory_categories FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "manage_inventory_categories"
ON public.inventory_categories FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- ============================================================================
-- PART 6: Test the comprehensive fix
-- ============================================================================

SELECT 'Testing comprehensive transaction visibility fix...' as status;

-- Test 1: Check sales_transactions visibility
SELECT 
  'Sales Transactions Test' as test_category,
  'Total sales transactions visible' as test_name,
  COUNT(*)::text as result
FROM public.sales_transactions;

-- Test 2: Check sales_transactions by user
SELECT 
  'Sales Transactions Test' as test_category,
  'Sales by user' as test_name,
  CONCAT('User: ', created_by, ' - Count: ', COUNT(*)) as result
FROM public.sales_transactions 
GROUP BY created_by
ORDER BY COUNT(*) DESC;

-- Test 3: Check sales_items visibility
SELECT 
  'Sales Items Test' as test_category,
  'Total sales items visible' as test_name,
  COUNT(*)::text as result
FROM public.sales_items;

-- Test 4: Check inventory_transactions visibility
SELECT 
  'Inventory Transactions Test' as test_category,
  'Total inventory transactions visible' as test_name,
  COUNT(*)::text as result
FROM public.inventory_transactions;

-- Test 5: Check inventory_items visibility
SELECT 
  'Inventory Items Test' as test_category,
  'Total inventory items visible' as test_name,
  COUNT(*)::text as result
FROM public.inventory_items;

-- Test 6: Check inventory_categories visibility
SELECT 
  'Inventory Categories Test' as test_category,
  'Total inventory categories visible' as test_name,
  COUNT(*)::text as result
FROM public.inventory_categories;

-- Test 7: Show all current policies
SELECT 
  'Policy Summary' as info,
  tablename,
  policyname,
  cmd as operation,
  CASE 
    WHEN qual = 'true' THEN '✅ Allows all data'
    ELSE '❌ Restricted access'
  END as access_level
FROM pg_policies 
WHERE tablename IN ('sales_transactions', 'sales_items', 'inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;

-- Final success message
SELECT 'Comprehensive transaction visibility fix completed! All users should now see all transactions from all users.' as status;
