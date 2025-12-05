-- =====================================================
-- Fix Service Products Schema
-- =====================================================
-- This script updates the service_products table to use the correct schema
-- that matches the application code expectations
-- 
-- Run this script in your Supabase SQL Editor
-- =====================================================

-- Check if the table exists and has the old schema
DO $$
BEGIN
    -- Check if product_id column exists (old schema)
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'service_products' 
        AND column_name = 'product_id'
        AND table_schema = 'public'
    ) THEN
        RAISE NOTICE 'Found old schema with product_id column. Updating to inventory_item_id...';
        
        -- Drop the existing foreign key constraint
        ALTER TABLE public.service_products DROP CONSTRAINT IF EXISTS service_products_product_id_fkey;
        
        -- Rename the column
        ALTER TABLE public.service_products RENAME COLUMN product_id TO inventory_item_id;
        
        -- Add the new foreign key constraint to inventory_items
        ALTER TABLE public.service_products 
        ADD CONSTRAINT service_products_inventory_item_id_fkey 
        FOREIGN KEY (inventory_item_id) REFERENCES public.inventory_items(id) ON DELETE CASCADE;
        
        RAISE NOTICE 'Successfully updated service_products table schema!';
        
    ELSIF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'service_products' 
        AND column_name = 'inventory_item_id'
        AND table_schema = 'public'
    ) THEN
        RAISE NOTICE 'service_products table already has the correct schema with inventory_item_id column.';
        
    ELSE
        RAISE NOTICE 'service_products table does not exist. Please run the complete-database-setup.sql script first.';
    END IF;
END $$;

-- Update the comment to reflect the correct schema
COMMENT ON COLUMN public.service_products.inventory_item_id IS 'References inventory_items.id for integration with inventory system';

-- Verify the schema is correct
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'service_products' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Success message
DO $$
BEGIN
    RAISE NOTICE '=====================================================';
    RAISE NOTICE 'Service Products Schema Fix Complete!';
    RAISE NOTICE 'The service_products table now uses inventory_item_id';
    RAISE NOTICE 'which references the inventory_items table.';
    RAISE NOTICE '=====================================================';
END $$;













