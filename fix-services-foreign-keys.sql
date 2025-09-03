-- =====================================================
-- Fix Services Table Foreign Key Relationships
-- =====================================================
-- This script fixes the missing foreign key relationships
-- in the services table that are causing the 400 errors
-- =====================================================

-- First, check if the foreign key constraints already exist
-- If they do, drop them first to avoid conflicts

-- Drop existing foreign key constraints if they exist
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_customer_id_fkey;
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_staff_member_id_fkey;

-- Add the foreign key constraints
ALTER TABLE public.services 
ADD CONSTRAINT services_customer_id_fkey 
FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE public.services 
ADD CONSTRAINT services_staff_member_id_fkey 
FOREIGN KEY (staff_member_id) REFERENCES public.workers(id) ON DELETE SET NULL;

-- Verify the constraints were added
SELECT 
    tc.table_name, 
    tc.constraint_name, 
    tc.constraint_type,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name 
FROM 
    information_schema.table_constraints AS tc 
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
  AND tc.table_name = 'services'
  AND tc.table_schema = 'public';

-- Success message
DO $$
BEGIN
    RAISE NOTICE '✅ Services table foreign key relationships fixed successfully!';
    RAISE NOTICE '🔗 customer_id now references customers(id)';
    RAISE NOTICE '🔗 staff_member_id now references workers(id)';
    RAISE NOTICE '🎯 Services page should now work correctly!';
END $$;
