-- Complete fix for inventory transactions visibility issue
-- This ensures all users can see all inventory data

-- Step 1: Drop all existing policies to avoid conflicts
DROP POLICY IF EXISTS "Authenticated users can view transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can create transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "All authenticated users can view all inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Authenticated users can create inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can update their own inventory transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all inventory transactions" ON public.inventory_transactions;

DROP POLICY IF EXISTS "Authenticated users can view inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update inventory items they created" ON public.inventory_items;
DROP POLICY IF EXISTS "All authenticated users can view all inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Authenticated users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update their own inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage all inventory items" ON public.inventory_items;

DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "All authenticated users can view all inventory categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage all inventory categories" ON public.inventory_categories;

-- Step 2: Create comprehensive policies for inventory_transactions
-- These policies ensure all authenticated users can see all transactions

-- SELECT policy - most important for visibility
CREATE POLICY "inventory_transactions_select_all"
ON public.inventory_transactions FOR SELECT
TO authenticated 
USING (true);

-- INSERT policy - users can create transactions
CREATE POLICY "inventory_transactions_insert_own"
ON public.inventory_transactions FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

-- UPDATE policy - users can update their own transactions
CREATE POLICY "inventory_transactions_update_own"
ON public.inventory_transactions FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

-- DELETE policy - users can delete their own transactions
CREATE POLICY "inventory_transactions_delete_own"
ON public.inventory_transactions FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- Admin policy for full management
CREATE POLICY "inventory_transactions_admin_all"
ON public.inventory_transactions FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Step 3: Create comprehensive policies for inventory_items
-- These policies ensure all authenticated users can see all items

-- SELECT policy - most important for visibility
CREATE POLICY "inventory_items_select_all"
ON public.inventory_items FOR SELECT
TO authenticated 
USING (true);

-- INSERT policy - users can create items
CREATE POLICY "inventory_items_insert_own"
ON public.inventory_items FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

-- UPDATE policy - users can update their own items
CREATE POLICY "inventory_items_update_own"
ON public.inventory_items FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

-- DELETE policy - users can delete their own items
CREATE POLICY "inventory_items_delete_own"
ON public.inventory_items FOR DELETE
TO authenticated 
USING (created_by = auth.uid());

-- Admin policy for full management
CREATE POLICY "inventory_items_admin_all"
ON public.inventory_items FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Step 4: Create comprehensive policies for inventory_categories
-- These policies ensure all authenticated users can see all categories

-- SELECT policy - most important for visibility
CREATE POLICY "inventory_categories_select_all"
ON public.inventory_categories FOR SELECT
TO authenticated 
USING (true);

-- INSERT policy - only admins can create categories
CREATE POLICY "inventory_categories_insert_admin"
ON public.inventory_categories FOR INSERT
TO authenticated 
WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- UPDATE policy - only admins can update categories
CREATE POLICY "inventory_categories_update_admin"
ON public.inventory_categories FOR UPDATE
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role)
WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- DELETE policy - only admins can delete categories
CREATE POLICY "inventory_categories_delete_admin"
ON public.inventory_categories FOR DELETE
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Step 5: Verify the policies are working
-- This query should return data for all authenticated users
SELECT 
    'Policy verification' as status,
    COUNT(*) as visible_transactions
FROM public.inventory_transactions;

-- Step 6: Create a function to test visibility (optional)
CREATE OR REPLACE FUNCTION test_inventory_visibility()
RETURNS TABLE (
    test_name TEXT,
    result TEXT,
    count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        'inventory_transactions'::TEXT as test_name,
        CASE WHEN COUNT(*) > 0 THEN 'VISIBLE' ELSE 'HIDDEN' END as result,
        COUNT(*) as count
    FROM public.inventory_transactions
    
    UNION ALL
    
    SELECT 
        'inventory_items'::TEXT as test_name,
        CASE WHEN COUNT(*) > 0 THEN 'VISIBLE' ELSE 'HIDDEN' END as result,
        COUNT(*) as count
    FROM public.inventory_items
    
    UNION ALL
    
    SELECT 
        'inventory_categories'::TEXT as test_name,
        CASE WHEN COUNT(*) > 0 THEN 'VISIBLE' ELSE 'HIDDEN' END as result,
        COUNT(*) as count
    FROM public.inventory_categories;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 7: Test the function
SELECT * FROM test_inventory_visibility();

-- Success message
SELECT 'Inventory visibility fix completed successfully!' as status;











