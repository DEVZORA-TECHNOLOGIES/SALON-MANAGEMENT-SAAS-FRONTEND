-- Enable Collaborative Services Access
-- This migration allows all users to see and edit all services for better collaboration

-- ========================================
-- SERVICES TABLE POLICIES
-- ========================================

-- Drop existing restrictive service policies
DROP POLICY IF EXISTS "Users can view their own services" ON public.services;
DROP POLICY IF EXISTS "Users can update their own services" ON public.services;

-- Create new collaborative policies for services
CREATE POLICY "All authenticated users can view all services"
ON public.services FOR SELECT
TO authenticated USING (true);

CREATE POLICY "All authenticated users can update any service"
ON public.services FOR UPDATE
TO authenticated USING (true);

-- Keep existing policies for INSERT and admin management
-- CREATE POLICY "Users can create services" ON public.services FOR INSERT WITH CHECK (created_by = auth.uid());
-- CREATE POLICY "Admins can manage all services" ON public.services FOR ALL USING (get_user_role(auth.uid()) = 'admin'::app_role);

-- ========================================
-- SERVICE_PRODUCTS TABLE POLICIES
-- ========================================

-- Drop existing restrictive service_products policies
DROP POLICY IF EXISTS "Users can view service products for their services" ON public.service_products;
DROP POLICY IF EXISTS "Users can update service products for their services" ON public.service_products;
DROP POLICY IF EXISTS "Users can create service products for their services" ON public.service_products;
DROP POLICY IF EXISTS "Users can delete service products for their services" ON public.service_products;

-- Create new collaborative policies for service_products
CREATE POLICY "All authenticated users can view all service products"
ON public.service_products FOR SELECT
TO authenticated USING (true);

CREATE POLICY "All authenticated users can create service products"
ON public.service_products FOR INSERT
TO authenticated WITH CHECK (true);

CREATE POLICY "All authenticated users can update any service product"
ON public.service_products FOR UPDATE
TO authenticated USING (true);

CREATE POLICY "All authenticated users can delete any service product"
ON public.service_products FOR DELETE
TO authenticated USING (true);

-- ========================================
-- SERVICE_EXPENSES TABLE POLICIES (if exists)
-- ========================================

-- Check if service_expenses table exists and update its policies
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'service_expenses' AND table_schema = 'public') THEN
        -- Drop existing restrictive policies
        DROP POLICY IF EXISTS "Users can view service expenses for their services" ON public.service_expenses;
        DROP POLICY IF EXISTS "Users can update service expenses for their services" ON public.service_expenses;
        DROP POLICY IF EXISTS "Users can create service expenses for their services" ON public.service_expenses;
        DROP POLICY IF EXISTS "Users can delete service expenses for their services" ON public.service_expenses;
        
        -- Create new collaborative policies
        CREATE POLICY "All authenticated users can view all service expenses"
        ON public.service_expenses FOR SELECT
        TO authenticated USING (true);
        
        CREATE POLICY "All authenticated users can create service expenses"
        ON public.service_expenses FOR INSERT
        TO authenticated WITH CHECK (true);
        
        CREATE POLICY "All authenticated users can update any service expense"
        ON public.service_expenses FOR UPDATE
        TO authenticated USING (true);
        
        CREATE POLICY "All authenticated users can delete any service expense"
        ON public.service_expenses FOR DELETE
        TO authenticated USING (true);
    END IF;
END $$;

-- ========================================
-- ADMIN ACCESS FIX
-- ========================================

-- Ensure admin users have full access to all pages by updating the page permissions
-- This will grant admin users access to all pages without restrictions

-- Update the check_user_page_access function to always return true for admins
CREATE OR REPLACE FUNCTION public.check_user_page_access(p_user_id UUID, p_page_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_role TEXT;
BEGIN
    -- Get user role
    SELECT role INTO user_role FROM public.profiles WHERE user_id = p_user_id;
    
    -- If user is admin, grant access to all pages
    IF user_role = 'admin' THEN
        RETURN TRUE;
    END IF;
    
    -- For non-admin users, check if it's a default user page
    IF p_page_key IN ('services', 'service-templates', 'daily-reports', 'monthly-reports', 'periodic-services', 'customers', 'inventory', 'alerts', 'expenses', 'worker-payroll', 'financial-analytics') THEN
        RETURN TRUE;
    END IF;
    
    -- For other pages, check if user has explicit permission
    RETURN EXISTS (
        SELECT 1 FROM public.page_permissions 
        WHERE user_id = p_user_id 
        AND page_key = p_page_key 
        AND (expires_at IS NULL OR expires_at > NOW())
    );
END;
$$;

-- ========================================
-- VERIFICATION QUERIES
-- ========================================

-- Verify the new policies are in place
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
WHERE tablename IN ('services', 'service_products', 'service_expenses')
ORDER BY tablename, policyname;
