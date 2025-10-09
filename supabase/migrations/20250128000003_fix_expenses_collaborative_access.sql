-- Fix expenses table to allow collaborative access
-- This migration updates RLS policies to allow all authenticated users to see all expenses

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view their own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users can insert their own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users can update their own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users can delete their own expenses" ON public.expenses;

-- Create new collaborative policies
CREATE POLICY "All authenticated users can view all expenses"
ON public.expenses FOR SELECT
TO authenticated USING (true);

CREATE POLICY "All authenticated users can create expenses"
ON public.expenses FOR INSERT
TO authenticated WITH CHECK (true);

CREATE POLICY "All authenticated users can update any expense"
ON public.expenses FOR UPDATE
TO authenticated USING (true);

CREATE POLICY "All authenticated users can delete any expense"
ON public.expenses FOR DELETE
TO authenticated USING (true);
