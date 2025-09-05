-- Test script to verify the process_cart_checkout function
-- Run this in Supabase SQL Editor to test the function

-- Test with sample data
SELECT public.process_cart_checkout(
  '550e8400-e29b-41d4-a716-446655440000'::UUID,  -- p_created_by (fake UUID)
  'Test Customer',                                -- p_customer_name
  '1234567890',                                  -- p_customer_phone
  '[{"id": "550e8400-e29b-41d4-a716-446655440001", "name": "Test Item", "quantity": 2, "unit_price": 10.50}]'::JSONB,  -- p_items
  'cash',                                        -- p_payment_method
  'TEST-001'                                     -- p_reference_number
);

-- Check if the function exists
SELECT routine_name, routine_type 
FROM information_schema.routines 
WHERE routine_name = 'process_cart_checkout' 
AND routine_schema = 'public';
