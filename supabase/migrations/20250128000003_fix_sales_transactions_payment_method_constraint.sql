-- Fix sales_transactions payment_method constraint to allow 'multiple'
-- This allows sales transactions to use multiple payment methods

-- Drop the existing constraint
ALTER TABLE sales_transactions DROP CONSTRAINT IF EXISTS sales_transactions_payment_method_check;

-- Add the new constraint with 'multiple' included
ALTER TABLE sales_transactions ADD CONSTRAINT sales_transactions_payment_method_check 
CHECK (payment_method IN ('cash', 'card', 'mobile_money', 'bank_transfer', 'other', 'multiple'));

-- Add comment explaining the constraint
COMMENT ON CONSTRAINT sales_transactions_payment_method_check ON sales_transactions IS 
'Ensures payment_method is one of the allowed values including multiple for split payments';
