-- =====================================================
-- Add VIP Field to Customers Table
-- =====================================================
-- This script adds the is_vip field to the customers table
-- for manual VIP selection (ministers, honourables, etc.)
-- 
-- Copy and paste this entire script into your Supabase SQL Editor
-- =====================================================

-- Add the is_vip field to customers table
DO $$
BEGIN
    -- Check if the column already exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'customers' 
        AND column_name = 'is_vip'
        AND table_schema = 'public'
    ) THEN
        -- Add the is_vip column
        ALTER TABLE public.customers 
        ADD COLUMN is_vip BOOLEAN NOT NULL DEFAULT false;
        
        RAISE NOTICE 'Successfully added is_vip field to customers table!';
    ELSE
        RAISE NOTICE 'is_vip field already exists in customers table.';
    END IF;
END $$;

-- Add comment to document the field
COMMENT ON COLUMN public.customers.is_vip IS 'Manual VIP flag for important customers like ministers and honourables';

-- Verify the column was added
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'customers' 
AND column_name = 'is_vip'
AND table_schema = 'public';

-- Success message
DO $$
BEGIN
    RAISE NOTICE '=====================================================';
    RAISE NOTICE 'VIP Field Addition Complete!';
    RAISE NOTICE 'Customers table now has is_vip field for manual selection.';
    RAISE NOTICE 'You can now mark customers as VIP regardless of spending.';
    RAISE NOTICE '=====================================================';
END $$;