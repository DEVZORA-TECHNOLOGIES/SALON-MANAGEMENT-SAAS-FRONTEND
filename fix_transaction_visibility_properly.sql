-- Proper fix for inventory transaction visibility
-- This ensures ALL users can see ALL transactions from ALL users

-- Step 1: Drop ALL existing policies to start fresh
DROP POLICY IF EXISTS "Authenticated users can view transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can create transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "All authenticated users can view all inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Authenticated users can create inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can update their own inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all inventory transactions" ON public.inventory_transactions;

-- Step 2: Create a single, simple policy that allows ALL authenticated users to see ALL transactions
CREATE POLICY "everyone_can_see_all_transactions"
ON public.inventory_transactions FOR SELECT
TO authenticated 
USING (true);

-- Step 3: Allow users to create transactions
CREATE POLICY "users_can_create_transactions"
ON public.inventory_transactions FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

-- Step 4: Allow users to update their own transactions
CREATE POLICY "users_can_update_own_transactions"
ON public.inventory_transactions FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

-- Step 5: Allow users to delete their own transactions
CREATE POLICY "users_can_delete_own_transactions"
ON public.inventory_transactions FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- Step 6: Allow admins to do everything
CREATE POLICY "admins_can_manage_all_transactions"
ON public.inventory_transactions FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Step 7: Do the same for inventory_items
DROP POLICY IF EXISTS "Authenticated users can view inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update inventory items they created" ON public.inventory_items;
DROP POLICY IF EXISTS "All authenticated users can view all inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Authenticated users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update their own inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage all inventory items" ON public.inventory_items;

CREATE POLICY "everyone_can_see_all_items"
ON public.inventory_items FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "users_can_create_items"
ON public.inventory_items FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "users_can_update_own_items"
ON public.inventory_items FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "users_can_delete_own_items"
ON public.inventory_items FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

CREATE POLICY "admins_can_manage_all_items"
ON public.inventory_items FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Step 8: Do the same for inventory_categories
DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "All authenticated users can view all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage all inventory categories" ON public.inventory_categories;

CREATE POLICY "everyone_can_see_all_categories"
ON public.inventory_categories FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "admins_can_manage_all_categories"
ON public.inventory_categories FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Step 9: Test the fix
SELECT 'Policies updated - testing visibility...' as status;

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

-- Step 10: Show current policies
SELECT 
    'Current policies:' as info,
    tablename,
    policyname,
    cmd as operation
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;
