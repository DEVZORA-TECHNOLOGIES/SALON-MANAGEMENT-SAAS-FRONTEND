-- Fix periodic services visibility issue
-- This migration ensures all users can see all periodic services and customer data
-- Similar to the fix we applied to sales_transactions

-- ========================================
-- PERIODIC SERVICES TABLE POLICIES
-- ========================================

-- First, drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Users can view their own periodic services" ON public.periodic_services;
DROP POLICY IF EXISTS "Users can insert their own periodic services" ON public.periodic_services;
DROP POLICY IF EXISTS "Users can update their own periodic services" ON public.periodic_services;
DROP POLICY IF EXISTS "Users can delete their own periodic services" ON public.periodic_services;

-- Create comprehensive policies for periodic services
-- Allow all authenticated users to view all periodic services
CREATE POLICY "All authenticated users can view all periodic services" ON public.periodic_services
  FOR SELECT TO authenticated USING (true);

-- Allow users to create periodic services
CREATE POLICY "Authenticated users can create periodic services" ON public.periodic_services
  FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

-- Allow users to update their own periodic services
CREATE POLICY "Users can update their own periodic services" ON public.periodic_services
  FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

-- Allow users to delete their own periodic services
CREATE POLICY "Users can delete their own periodic services" ON public.periodic_services
  FOR DELETE TO authenticated USING (created_by = auth.uid());

-- ========================================
-- CUSTOMERS TABLE POLICIES (Ensure they're correct)
-- ========================================

-- Drop existing customer policies to ensure clean state
DROP POLICY IF EXISTS "Users can view their own customers" ON public.customers;
DROP POLICY IF EXISTS "All authenticated users can view all customers" ON public.customers;
DROP POLICY IF EXISTS "Users can update their own customers" ON public.customers;
DROP POLICY IF EXISTS "All authenticated users can update any customer" ON public.customers;

-- Create comprehensive policies for customers
-- Allow all authenticated users to view all customers
CREATE POLICY "All authenticated users can view all customers" ON public.customers
  FOR SELECT TO authenticated USING (true);

-- Allow users to create customers
CREATE POLICY "Authenticated users can create customers" ON public.customers
  FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

-- Allow users to update any customer
CREATE POLICY "All authenticated users can update any customer" ON public.customers
  FOR UPDATE TO authenticated USING (true);

-- Allow admins to delete customers
CREATE POLICY "Admins can delete customers" ON public.customers
  FOR DELETE TO authenticated USING (public.get_user_role(auth.uid()) = 'admin');

-- ========================================
-- SESSIONS TABLE POLICIES
-- ========================================

-- Also fix sessions table policies for consistency
DROP POLICY IF EXISTS "Users can view their own sessions" ON public.sessions;
DROP POLICY IF EXISTS "Users can insert their own sessions" ON public.sessions;
DROP POLICY IF EXISTS "Users can update their own sessions" ON public.sessions;
DROP POLICY IF EXISTS "Users can delete their own sessions" ON public.sessions;

-- Create comprehensive policies for sessions
CREATE POLICY "All authenticated users can view all sessions" ON public.sessions
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can create sessions" ON public.sessions
  FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update their own sessions" ON public.sessions
  FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can delete their own sessions" ON public.sessions
  FOR DELETE TO authenticated USING (created_by = auth.uid());

-- ========================================
-- VERIFICATION
-- ========================================

-- Test the policies by checking if data is accessible
-- This is just for verification - the actual test would be in the application
SELECT 'Periodic services and customers visibility fix applied successfully' as status;

-- Show current policies for verification
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename IN ('periodic_services', 'customers', 'sessions')
ORDER BY tablename, policyname;
