-- Fix sales_transactions table to allow collaborative access
-- This migration updates RLS policies to allow all authenticated users to see all sales transactions

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view their own sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Users can create sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Admins can manage all sales" ON public.sales_transactions;

-- Create new collaborative policies
CREATE POLICY "All authenticated users can view all sales transactions"
ON public.sales_transactions FOR SELECT
TO authenticated USING (true);

CREATE POLICY "All authenticated users can create sales transactions"
ON public.sales_transactions FOR INSERT
TO authenticated WITH CHECK (true);

CREATE POLICY "All authenticated users can update any sales transaction"
ON public.sales_transactions FOR UPDATE
TO authenticated USING (true);

CREATE POLICY "All authenticated users can delete any sales transaction"
ON public.sales_transactions FOR DELETE
TO authenticated USING (true);

-- Also fix sales_items table policies
DROP POLICY IF EXISTS "Users can view items for their sales" ON public.sales_items;
DROP POLICY IF EXISTS "Users can create items for their sales" ON public.sales_items;
DROP POLICY IF EXISTS "Admins can manage all sales items" ON public.sales_items;

CREATE POLICY "All authenticated users can view all sales items"
ON public.sales_items FOR SELECT
TO authenticated USING (true);

CREATE POLICY "All authenticated users can create sales items"
ON public.sales_items FOR INSERT
TO authenticated WITH CHECK (true);

CREATE POLICY "All authenticated users can update any sales item"
ON public.sales_items FOR UPDATE
TO authenticated USING (true);

CREATE POLICY "All authenticated users can delete any sales item"
ON public.sales_items FOR DELETE
TO authenticated USING (true);
