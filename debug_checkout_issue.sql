-- Debug and fix checkout issue
-- Run this in Supabase SQL Editor

-- 1. First, check if the function exists
SELECT routine_name, routine_type, specific_name
FROM information_schema.routines 
WHERE routine_name = 'process_cart_checkout' 
AND routine_schema = 'public';

-- 2. Check if sales_transactions table exists
SELECT table_name, column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'sales_transactions' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- 3. Check if sales_items table exists
SELECT table_name, column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'sales_items' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- 4. Test the function with sample data (replace with actual inventory item IDs)
-- First, get some real inventory item IDs
SELECT id, name, current_stock, unit_price 
FROM inventory_items 
LIMIT 2;

-- 5. Test the function (replace the UUIDs with actual ones from step 4)
-- This will create a test transaction with multiple items
SELECT public.process_cart_checkout(
  '550e8400-e29b-41d4-a716-446655440000'::UUID,  -- p_created_by (replace with real user ID)
  'Test Customer Multi-Item',                     -- p_customer_name
  '1234567890',                                  -- p_customer_phone
  '[
    {"id": "REPLACE_WITH_REAL_ITEM_ID_1", "name": "Test Item 1", "quantity": 2, "unit_price": 10.50},
    {"id": "REPLACE_WITH_REAL_ITEM_ID_2", "name": "Test Item 2", "quantity": 1, "unit_price": 25.00}
  ]'::JSONB,  -- p_items (replace with real item IDs)
  'cash',                                        -- p_payment_method
  'TEST-MULTI-001'                               -- p_reference_number
);

-- 6. Check the results
SELECT 
  st.id as sale_id,
  st.customer_name,
  st.total_amount,
  st.items_count,
  st.created_at,
  COUNT(si.id) as items_in_sale
FROM sales_transactions st
LEFT JOIN sales_items si ON st.id = si.sale_id
WHERE st.customer_name = 'Test Customer Multi-Item'
GROUP BY st.id, st.customer_name, st.total_amount, st.items_count, st.created_at
ORDER BY st.created_at DESC;

-- 7. Check individual items in the sale
SELECT 
  si.item_name,
  si.quantity,
  si.unit_price,
  si.total_price
FROM sales_items si
JOIN sales_transactions st ON si.sale_id = st.id
WHERE st.customer_name = 'Test Customer Multi-Item'
ORDER BY si.created_at;
