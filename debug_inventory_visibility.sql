-- Debug script to check inventory transactions visibility
-- Run this to diagnose the issue

-- Check if RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename = 'inventory_transactions';

-- Check current policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies 
WHERE tablename = 'inventory_transactions';

-- Check if there are any transactions in the table
SELECT COUNT(*) as total_transactions FROM public.inventory_transactions;

-- Check transactions by user
SELECT 
    created_by,
    COUNT(*) as transaction_count,
    MIN(created_at) as first_transaction,
    MAX(created_at) as last_transaction
FROM public.inventory_transactions 
GROUP BY created_by
ORDER BY transaction_count DESC;

-- Check if users have profiles
SELECT 
    p.user_id,
    p.role,
    p.full_name,
    COUNT(t.id) as transaction_count
FROM public.profiles p
LEFT JOIN public.inventory_transactions t ON p.user_id = t.created_by
GROUP BY p.user_id, p.role, p.full_name
ORDER BY transaction_count DESC;

-- Test query that should work for all authenticated users
-- This simulates what the frontend should see
SELECT 
    t.id,
    t.transaction_type,
    t.quantity,
    t.created_at,
    t.created_by,
    i.name as item_name
FROM public.inventory_transactions t
JOIN public.inventory_items i ON t.item_id = i.id
ORDER BY t.created_at DESC
LIMIT 10;











