-- ============================================================================
-- FIX PAYMENT BREAKDOWN IN MONTHLY REPORTS
-- ============================================================================
-- This script ensures the services table has all necessary payment columns
-- for accurate payment breakdown calculations in monthly reports
-- ============================================================================

-- Add payment_type column to services table if it doesn't exist
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS payment_type TEXT NOT NULL DEFAULT 'cash' 
CHECK (payment_type IN ('cash', 'card', 'mobile_money', 'bank_transfer', 'credit', 'other'));

-- Add payment_reference column for tracking payment details
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS payment_reference TEXT;

-- Add payment_status column to track payment completion
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending' 
CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded', 'partial'));

-- Add payment_date column for when payment was made
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS payment_date TIMESTAMP WITH TIME ZONE;

-- Add payment_amount column to track actual amount paid
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS payment_amount DECIMAL(10,2);

-- Create indexes for better performance on payment queries
CREATE INDEX IF NOT EXISTS idx_services_payment_type ON public.services(payment_type);
CREATE INDEX IF NOT EXISTS idx_services_payment_status ON public.services(payment_status);
CREATE INDEX IF NOT EXISTS idx_services_payment_date ON public.services(payment_date);

-- Update existing services to have proper payment values
UPDATE public.services 
SET 
  payment_amount = COALESCE(payment_amount, service_price),
  payment_status = CASE 
    WHEN status = 'completed' THEN 'completed'
    WHEN status = 'cancelled' THEN 'failed'
    ELSE 'pending'
  END,
  payment_date = CASE 
    WHEN status = 'completed' THEN COALESCE(payment_date, created_at)
    ELSE NULL
  END
WHERE payment_amount IS NULL OR payment_status = 'pending';

-- Add comments for documentation
COMMENT ON COLUMN public.services.payment_type IS 'Method of payment used for the service';
COMMENT ON COLUMN public.services.payment_reference IS 'Reference number or transaction ID for the payment';
COMMENT ON COLUMN public.services.payment_status IS 'Status of the payment (pending, completed, failed, etc.)';
COMMENT ON COLUMN public.services.payment_date IS 'Date and time when payment was made';
COMMENT ON COLUMN public.services.payment_amount IS 'Actual amount paid (may differ from service_price due to discounts)';

-- Verify the changes
SELECT 
  'Payment columns added successfully' as status,
  COUNT(*) as total_services,
  COUNT(CASE WHEN payment_type IS NOT NULL THEN 1 END) as services_with_payment_type,
  COUNT(CASE WHEN payment_amount IS NOT NULL THEN 1 END) as services_with_payment_amount
FROM public.services;




