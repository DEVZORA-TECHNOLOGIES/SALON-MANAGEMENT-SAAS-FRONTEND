-- Fix tips table to allow collaborative access
-- This migration updates RLS policies to allow all authenticated users to see all tips

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view their own tips" ON public.tips;
DROP POLICY IF EXISTS "Users can insert their own tips" ON public.tips;
DROP POLICY IF EXISTS "Users can update their own tips" ON public.tips;
DROP POLICY IF EXISTS "Users can delete their own tips" ON public.tips;

-- Create new collaborative policies
CREATE POLICY "All authenticated users can view all tips"
ON public.tips FOR SELECT
TO authenticated USING (true);

CREATE POLICY "All authenticated users can create tips"
ON public.tips FOR INSERT
TO authenticated WITH CHECK (true);

CREATE POLICY "All authenticated users can update any tip"
ON public.tips FOR UPDATE
TO authenticated USING (true);

CREATE POLICY "All authenticated users can delete any tip"
ON public.tips FOR DELETE
TO authenticated USING (true);
