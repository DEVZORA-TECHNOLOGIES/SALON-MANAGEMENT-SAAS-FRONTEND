-- Rollback script to undo the inventory visibility fix
-- This will restore the original RLS policies

-- Step 1: Drop all the new policies we created
DROP POLICY IF EXISTS "inventory_transactions_select_all" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_insert_own" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_update_own" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_delete_own" ON public.inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_admin_all" ON public.inventory_transactions;

DROP POLICY IF EXISTS "inventory_items_select_all" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_insert_own" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_update_own" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_delete_own" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory_items_admin_all" ON public.inventory_items;

DROP POLICY IF EXISTS "inventory_categories_select_all" ON public.inventory_categories;
DROP POLICY IF EXISTS "inventory_categories_insert_admin" ON public.inventory_categories;
DROP POLICY IF EXISTS "inventory_categories_update_admin" ON public.inventory_categories;
DROP POLICY IF EXISTS "inventory_categories_delete_admin" ON public.inventory_categories;

-- Step 2: Drop the test function we created
DROP FUNCTION IF EXISTS test_inventory_visibility();

-- Step 3: Restore the original policies (as they were before our fix)
-- These are the original policies from the migration files

-- Original inventory_transactions policies
CREATE POLICY "Authenticated users can view transactions"
ON public.inventory_transactions FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Users can create transactions"
ON public.inventory_transactions FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Admins can manage all transactions"
ON public.inventory_transactions FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

-- Original inventory_items policies
CREATE POLICY "Authenticated users can view inventory"
ON public.inventory_items FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Admins can manage inventory"
ON public.inventory_items FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Users can create inventory items"
ON public.inventory_items FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update inventory items they created"
ON public.inventory_items FOR UPDATE
USING (created_by = auth.uid());

-- Original inventory_categories policies
CREATE POLICY "Authenticated users can view categories"
ON public.inventory_categories FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Admins can manage categories"
ON public.inventory_categories FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

-- Step 4: Verify the rollback
SELECT 'Rollback completed - original policies restored' as status;

-- Step 5: Check current policies
SELECT 
    schemaname, 
    tablename, 
    policyname, 
    cmd,
    CASE 
        WHEN qual = 'true' THEN 'Allows all data'
        ELSE 'Restricted access'
    END as access_level
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;
