-- Update Appointments RLS Policies to Allow All Users to See All Appointments
-- This script removes the restriction that users can only see their own appointments

-- Step 1: Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view their own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can update their own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can delete their own appointments" ON public.appointments;

-- Step 2: Create new policies that allow all authenticated users to view all appointments
CREATE POLICY "All authenticated users can view all appointments"
ON public.appointments FOR SELECT
TO authenticated USING (true);

-- Step 3: Allow all authenticated users to update any appointment
CREATE POLICY "All authenticated users can update any appointment"
ON public.appointments FOR UPDATE
TO authenticated USING (true);

-- Step 4: Allow all authenticated users to delete any appointment
CREATE POLICY "All authenticated users can delete any appointment"
ON public.appointments FOR DELETE
TO authenticated USING (true);

-- Note: The INSERT policy remains the same - users can create appointments and must set created_by
-- CREATE POLICY "Users can create appointments" ON public.appointments
--   FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Step 5: Verify the new policies
-- Check what policies exist on the appointments table
-- SELECT 
--     schemaname,
--     tablename,
--     policyname,
--     permissive,
--     roles,
--     cmd,
--     qual,
--     with_check
-- FROM pg_policies 
-- WHERE tablename = 'appointments'
-- ORDER BY policyname;

