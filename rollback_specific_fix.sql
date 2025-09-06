-- Rollback script for the specific inventory visibility fix you ran
-- This will reverse the exact changes you made

-- Step 1: Drop the new policies that were created
DROP POLICY IF EXISTS "All authenticated users can view all inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Authenticated users can create inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can update their own inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all inventory transactions" ON public.inventory_transactions;

DROP POLICY IF EXISTS "All authenticated users can view all inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Authenticated users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update their own inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage all inventory items" ON public.inventory_items;

DROP POLICY IF EXISTS "All authenticated users can view all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage all inventory categories" ON public.inventory_categories;

-- Step 2: Restore the original policies that were dropped
-- These are the exact original policies that were removed

-- Restore original inventory_transactions policies
CREATE POLICY "Authenticated users can view transactions"
ON public.inventory_transactions FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Users can create transactions"
ON public.inventory_transactions FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Admins can manage all transactions"
ON public.inventory_transactions FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

-- Restore original inventory_items policies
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

-- Restore original inventory_categories policies
CREATE POLICY "Authenticated users can view categories"
ON public.inventory_categories FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Admins can manage categories"
ON public.inventory_categories FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

-- Step 3: Verify the rollback
SELECT 'Rollback completed - original policies restored' as status;

-- Step 4: Show current policies to confirm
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
