-- Diagnose current RLS policies to understand why data isn't visible
-- Run this to see what's currently blocking data visibility

-- Check current policies on inventory_transactions
SELECT 
    'inventory_transactions' as table_name,
    policyname,
    cmd as operation,
    roles,
    qual as condition,
    with_check as insert_condition
FROM pg_policies 
WHERE tablename = 'inventory_transactions'
ORDER BY policyname;

-- Check current policies on inventory_items
SELECT 
    'inventory_items' as table_name,
    policyname,
    cmd as operation,
    roles,
    qual as condition,
    with_check as insert_condition
FROM pg_policies 
WHERE tablename = 'inventory_items'
ORDER BY policyname;

-- Check if RLS is enabled
SELECT 
    schemaname, 
    tablename, 
    rowsecurity as rls_enabled
FROM pg_tables 
WHERE tablename IN ('inventory_transactions', 'inventory_items', 'inventory_categories');

-- Test data visibility - this should show all transactions
SELECT 
    'Data visibility test' as test,
    COUNT(*) as total_transactions,
    COUNT(DISTINCT created_by) as unique_users
FROM public.inventory_transactions;

-- Check if there are transactions from different users
SELECT 
    'Transactions by user' as test,
    created_by,
    COUNT(*) as transaction_count
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY transaction_count DESC;











