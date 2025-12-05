-- Test script to verify inventory transactions are visible to all users
-- This should be run after applying the fix

-- Test 1: Check if we can see all transactions as any authenticated user
-- This simulates what the frontend query should return
SELECT 
    'Test 1: All transactions visibility' as test_name,
    COUNT(*) as transaction_count
FROM public.inventory_transactions;

-- Test 2: Check transactions with item details (like the frontend query)
SELECT 
    'Test 2: Transactions with item details' as test_name,
    COUNT(*) as transaction_count
FROM public.inventory_transactions t
JOIN public.inventory_items i ON t.item_id = i.id;

-- Test 3: Check if we can see transactions from different users
SELECT 
    'Test 3: Transactions by different users' as test_name,
    created_by,
    COUNT(*) as user_transaction_count
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY user_transaction_count DESC;

-- Test 4: Check the exact query structure used by the frontend
SELECT 
    'Test 4: Frontend query simulation' as test_name,
    t.id,
    t.transaction_type,
    t.quantity,
    t.created_at,
    i.name as item_name,
    i.unit_price,
    i.supplier,
    i.current_stock
FROM public.inventory_transactions t
JOIN public.inventory_items i ON t.item_id = i.id
ORDER BY t.created_at DESC
LIMIT 5;

-- Test 5: Check if RLS policies are working correctly
-- This should return true if policies are working
SELECT 
    'Test 5: RLS Policy Check' as test_name,
    CASE 
        WHEN COUNT(*) > 0 THEN 'PASS - Can see transactions'
        ELSE 'FAIL - Cannot see transactions'
    END as result
FROM public.inventory_transactions;











