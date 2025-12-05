-- Test unified transaction creation
-- Run this AFTER applying fix_cart_checkout_complete.sql

-- 1. Get some real inventory items
SELECT id, name, current_stock, unit_price 
FROM inventory_items 
WHERE current_stock > 0
LIMIT 3;

-- 2. Get a real user ID
SELECT id, email 
FROM auth.users 
LIMIT 1;

-- 3. Test with multiple items (replace UUIDs with real ones from steps 1 and 2)
SELECT public.process_cart_checkout(
  (SELECT id FROM auth.users LIMIT 1),  -- p_created_by
  'Test Unified Checkout',              -- p_customer_name
  '1234567890',                        -- p_customer_phone
  '[
    {"id": "REPLACE_WITH_REAL_ITEM_ID_1", "name": "Item 1", "quantity": 2, "unit_price": 10.50},
    {"id": "REPLACE_WITH_REAL_ITEM_ID_2", "name": "Item 2", "quantity": 1, "unit_price": 25.00}
  ]'::JSONB,  -- p_items (replace with real item IDs)
  'cash',                              -- p_payment_method
  'TEST-UNIFIED-001'                   -- p_reference_number
);

-- 4. Check the results - should show ONE sales transaction
SELECT 
  'Sales Transactions' as table_name,
  st.id as sale_id,
  st.customer_name,
  st.total_amount,
  st.items_count,
  st.created_at
FROM sales_transactions st
WHERE st.customer_name = 'Test Unified Checkout'
ORDER BY st.created_at DESC;

-- 5. Check individual items in the sale - should show multiple items under one sale_id
SELECT 
  'Sales Items' as table_name,
  si.sale_id,
  si.item_name,
  si.quantity,
  si.unit_price,
  si.total_price
FROM sales_items si
JOIN sales_transactions st ON si.sale_id = st.id
WHERE st.customer_name = 'Test Unified Checkout'
ORDER BY si.created_at;

-- 6. Check inventory transactions - should show separate transactions but same reference
SELECT 
  'Inventory Transactions' as table_name,
  it.reference_number,
  it.item_id,
  it.quantity,
  it.total_amount,
  it.reason
FROM inventory_transactions it
WHERE it.reason LIKE 'Sale to Test Unified Checkout%'
ORDER BY it.created_at;












