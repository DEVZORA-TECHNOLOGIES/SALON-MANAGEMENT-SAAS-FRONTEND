-- Update the payment_type check constraint to include 'multiple'
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_payment_type_check;

ALTER TABLE public.services ADD CONSTRAINT services_payment_type_check 
CHECK (payment_type IN ('cash', 'card', 'mobile_money', 'bank_transfer', 'credit', 'other', 'multiple'));
