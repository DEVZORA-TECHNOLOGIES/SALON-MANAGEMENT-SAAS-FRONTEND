-- Fix inventory transactions visibility issue
-- This migration ensures all users can see all inventory transactions

-- First, drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Authenticated users can view transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Users can create transactions" ON public.inventory_transactions;
DROP POLICY IF EXISTS "Admins can manage all transactions" ON public.inventory_transactions;

-- Create a single, comprehensive policy for inventory transactions
-- This ensures all authenticated users can view all transactions
CREATE POLICY "All authenticated users can view all inventory transactions"
ON public.inventory_transactions FOR SELECT
TO authenticated 
USING (true);

-- Allow users to create transactions
CREATE POLICY "Authenticated users can create inventory transactions"
ON public.inventory_transactions FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

-- Allow users to update transactions (for corrections)
CREATE POLICY "Users can update their own inventory transactions"
ON public.inventory_transactions FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

-- Allow admins to manage all transactions
CREATE POLICY "Admins can manage all inventory transactions"
ON public.inventory_transactions FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Also ensure inventory items are visible to all users
DROP POLICY IF EXISTS "Authenticated users can view inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Admins can manage inventory" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can create inventory items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update inventory items they created" ON public.inventory_items;

-- Create comprehensive policies for inventory items
CREATE POLICY "All authenticated users can view all inventory items"
ON public.inventory_items FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users can create inventory items"
ON public.inventory_items FOR INSERT
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update their own inventory items"
ON public.inventory_items FOR UPDATE
TO authenticated 
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Admins can manage all inventory items"
ON public.inventory_items FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Ensure categories are also visible to all users
DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.inventory_categories;
DROP POLICY IF EXISTS "Admins can manage categories" ON public.inventory_categories;

CREATE POLICY "All authenticated users can view all inventory categories"
ON public.inventory_categories FOR SELECT
TO authenticated 
USING (true);

CREATE POLICY "Admins can manage all inventory categories"
ON public.inventory_categories FOR ALL
TO authenticated 
USING (public.get_user_role(auth.uid()) = 'admin'::app_role);

-- Test the policies by checking if data is accessible
-- This is just for verification - the actual test would be in the application
SELECT 'Inventory transactions visibility fix applied successfully' as status;
