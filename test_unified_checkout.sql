-- Test unified checkout with real data
-- Run this in Supabase SQL Editor

-- 1. First, let's see what inventory items we have
SELECT id, name, current_stock, unit_price 
FROM inventory_items 
WHERE current_stock > 0
LIMIT 5;

-- 2. Test the function with a real user ID (replace with actual user ID from your auth.users table)
SELECT id, email 
FROM auth.users 
LIMIT 1;

-- 3. Test the function (replace the UUIDs with real ones from steps 1 and 2)
-- This should create ONE sales transaction with multiple items
SELECT public.process_cart_checkout(
  (SELECT id FROM auth.users LIMIT 1),  -- p_created_by (real user ID)
  'Test Multi-Item Customer',           -- p_customer_name
  '1234567890',                        -- p_customer_phone
  '[
    {"id": "REPLACE_WITH_REAL_ITEM_ID_1", "name": "Item 1", "quantity": 2, "unit_price": 10.50},
    {"id": "REPLACE_WITH_REAL_ITEM_ID_2", "name": "Item 2", "quantity": 1, "unit_price": 25.00}
  ]'::JSONB,  -- p_items (replace with real item IDs from step 1)
  'cash',                              -- p_payment_method
  'TEST-UNIFIED-001'                   -- p_reference_number
);

-- 4. Check the results - should show ONE sales transaction
SELECT 
  st.id as sale_id,
  st.customer_name,
  st.total_amount,
  st.items_count,
  st.created_at,
  COUNT(si.id) as individual_items
FROM sales_transactions st
LEFT JOIN sales_items si ON st.id = si.sale_id
WHERE st.customer_name = 'Test Multi-Item Customer'
GROUP BY st.id, st.customer_name, st.total_amount, st.items_count, st.created_at
ORDER BY st.created_at DESC;

-- 5. Check individual items in the sale - should show multiple items under one sale_id
SELECT 
  si.sale_id,
  si.item_name,
  si.quantity,
  si.unit_price,
  si.total_price
FROM sales_items si
JOIN sales_transactions st ON si.sale_id = st.id
WHERE st.customer_name = 'Test Multi-Item Customer'
ORDER BY si.created_at;












