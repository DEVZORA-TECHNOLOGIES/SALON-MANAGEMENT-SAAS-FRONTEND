-- Test script to verify that all users can see all transactions
-- Run this after applying the fix to confirm it's working

-- Test 1: Check total transactions visible
SELECT 
    'Total transactions visible' as test,
    COUNT(*) as count
FROM public.inventory_transactions;

-- Test 2: Check transactions from different users
SELECT 
    'Transactions by user' as test,
    created_by,
    COUNT(*) as transaction_count,
    MIN(created_at) as first_transaction,
    MAX(created_at) as last_transaction
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY transaction_count DESC;

-- Test 3: Check if we can see the full transaction details
SELECT 
    'Sample transactions' as test,
    t.id,
    t.transaction_type,
    t.quantity,
    t.created_at,
    t.created_by,
    i.name as item_name
FROM public.inventory_transactions t
JOIN public.inventory_items i ON t.item_id = i.id
ORDER BY t.created_at DESC
LIMIT 5;

-- Test 4: Check if all items are visible
SELECT 
    'Total items visible' as test,
    COUNT(*) as count
FROM public.inventory_items;

-- Test 5: Check if all categories are visible
SELECT 
    'Total categories visible' as test,
    COUNT(*) as count
FROM public.inventory_categories;

-- Test 6: Verify RLS policies are correct
SELECT 
    'Current policies' as info,
    tablename,
    policyname,
    cmd as operation,
    CASE 
        WHEN qual = 'true' THEN '✅ Allows all data'
        ELSE '❌ Restricted access'
    END as access_level
FROM pg_policies 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories')
ORDER BY tablename, policyname;











