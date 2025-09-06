-- Fix inventory transactions visibility while respecting the page permissions system
-- This ensures inventory data is visible based on the admin management permissions

-- Step 1: Drop all existing policies to start fresh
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

DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "All authenticated users can view all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "everyone_can_see_all_categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "admins_can_manage_all_categories" ON public.inventory_categories;

-- Step 2: Create policies that respect the page permissions system
-- These policies check if the user has access to the 'inventory' page

-- Inventory Transactions Policies
CREATE POLICY "inventory_transactions_view_with_permissions"
ON public.inventory_transactions FOR SELECT
TO authenticated 
USING (
  -- Check if user has access to inventory page using the permissions system
  public.check_user_page_access(auth.uid(), 'inventory') = true
);

CREATE POLICY "inventory_transactions_create_with_permissions"
ON public.inventory_transactions FOR INSERT
TO authenticated 
WITH CHECK (
  -- User must have inventory access AND be creating their own transaction
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
);

CREATE POLICY "inventory_transactions_update_with_permissions"
ON public.inventory_transactions FOR UPDATE
TO authenticated 
USING (
  -- User must have inventory access AND be updating their own transaction
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
)
WITH CHECK (
  -- User must have inventory access AND be updating their own transaction
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
);

CREATE POLICY "inventory_transactions_delete_with_permissions"
ON public.inventory_transactions FOR DELETE
TO authenticated 
USING (
  -- User must have inventory access AND be deleting their own transaction
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
);

-- Inventory Items Policies
CREATE POLICY "inventory_items_view_with_permissions"
ON public.inventory_items FOR SELECT
TO authenticated 
USING (
  -- Check if user has access to inventory page using the permissions system
  public.check_user_page_access(auth.uid(), 'inventory') = true
);

CREATE POLICY "inventory_items_create_with_permissions"
ON public.inventory_items FOR INSERT
TO authenticated 
WITH CHECK (
  -- User must have inventory access AND be creating their own item
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
);

CREATE POLICY "inventory_items_update_with_permissions"
ON public.inventory_items FOR UPDATE
TO authenticated 
USING (
  -- User must have inventory access AND be updating their own item
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
)
WITH CHECK (
  -- User must have inventory access AND be updating their own item
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
);

CREATE POLICY "inventory_items_delete_with_permissions"
ON public.inventory_items FOR DELETE
TO authenticated 
USING (
  -- User must have inventory access AND be deleting their own item
  public.check_user_page_access(auth.uid(), 'inventory') = true 
  AND created_by = auth.uid()
);

-- Inventory Categories Policies
CREATE POLICY "inventory_categories_view_with_permissions"
ON public.inventory_categories FOR SELECT
TO authenticated 
USING (
  -- Check if user has access to inventory page using the permissions system
  public.check_user_page_access(auth.uid(), 'inventory') = true
);

CREATE POLICY "inventory_categories_manage_with_permissions"
ON public.inventory_categories FOR ALL
TO authenticated 
USING (
  -- Only admins can manage categories, but they must have inventory access
  public.get_user_role(auth.uid()) = 'admin'::app_role 
  AND public.check_user_page_access(auth.uid(), 'inventory') = true
)
WITH CHECK (
  -- Only admins can manage categories, but they must have inventory access
  public.get_user_role(auth.uid()) = 'admin'::app_role 
  AND public.check_user_page_access(auth.uid(), 'inventory') = true
);

-- Step 3: Test the permissions system
SELECT 'Testing inventory permissions system...' as status;

-- Test 1: Check if the permissions function works
SELECT 
  'Permissions function test' as test,
  public.check_user_page_access(auth.uid(), 'inventory') as has_inventory_access;

-- Test 2: Check current user's role
SELECT 
  'Current user role' as test,
  public.get_user_role(auth.uid()) as user_role;

-- Test 3: Check if we can see transactions (this will only work if user has inventory access)
SELECT 
  'Transaction visibility test' as test,
  COUNT(*) as visible_transactions
FROM public.inventory_transactions;

-- Test 4: Check if we can see items
SELECT 
  'Item visibility test' as test,
  COUNT(*) as visible_items
FROM public.inventory_items;

-- Step 4: Show current policies
SELECT 
  'Current inventory policies' as info,
  tablename,
  policyname,
  cmd as operation,
  CASE 
    WHEN qual LIKE '%check_user_page_access%' THEN '✅ Uses permissions system'
    ELSE '❌ Does not use permissions system'
  END as uses_permissions
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;

-- Step 5: Success message
SELECT 'Inventory permissions system integration completed!' as status;
