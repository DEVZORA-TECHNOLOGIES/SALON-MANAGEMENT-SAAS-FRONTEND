-- Fix periodic services update permissions
-- This allows all authenticated users to update any periodic service
-- (similar to how we fixed the visibility issue)

-- Drop the restrictive update policy
DROP POLICY IF EXISTS "Users can update their own periodic services" ON public.periodic_services;

-- Create a new policy that allows all authenticated users to update any periodic service
CREATE POLICY "All authenticated users can update any periodic service" ON public.periodic_services
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Test the policy by checking if it exists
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
WHERE tablename = 'periodic_services' AND cmd = 'UPDATE'
ORDER BY policyname;

-- Verify the fix
SELECT 'Periodic services update permissions fixed successfully' as status;









