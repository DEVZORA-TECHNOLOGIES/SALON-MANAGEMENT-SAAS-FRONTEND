-- ============================================================================
-- ADD PAYMENT TYPE TO SERVICES TABLE
-- ============================================================================
-- This migration adds payment type tracking to services
-- Date: January 2025
-- ============================================================================

-- Add payment_type column to services table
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

-- Add payment_amount column to track actual amount paid (in case of discounts/partial payments)
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS payment_amount DECIMAL(10,2);

-- Create index for better performance on payment queries
CREATE INDEX IF NOT EXISTS idx_services_payment_type ON public.services(payment_type);
CREATE INDEX IF NOT EXISTS idx_services_payment_status ON public.services(payment_status);
CREATE INDEX IF NOT EXISTS idx_services_payment_date ON public.services(payment_date);

-- Update existing services to have default payment values
UPDATE public.services 
SET 
  payment_amount = service_price,
  payment_status = CASE 
    WHEN status = 'completed' THEN 'completed'
    WHEN status = 'cancelled' THEN 'failed'
    ELSE 'pending'
  END,
  payment_date = CASE 
    WHEN status = 'completed' THEN created_at
    ELSE NULL
  END
WHERE payment_amount IS NULL;

-- Add comments for documentation
COMMENT ON COLUMN public.services.payment_type IS 'Method of payment used for the service';
COMMENT ON COLUMN public.services.payment_reference IS 'Reference number or transaction ID for the payment';
COMMENT ON COLUMN public.services.payment_status IS 'Status of the payment (pending, completed, failed, etc.)';
COMMENT ON COLUMN public.services.payment_date IS 'Date and time when payment was made';
COMMENT ON COLUMN public.services.payment_amount IS 'Actual amount paid (may differ from service_price due to discounts)';

-- Create a function to update payment status when service status changes
CREATE OR REPLACE FUNCTION update_service_payment_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Update payment status based on service status
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    NEW.payment_status = 'completed';
    NEW.payment_date = NOW();
    -- If payment_amount is not set, use service_price
    IF NEW.payment_amount IS NULL THEN
      NEW.payment_amount = NEW.service_price;
    END IF;
  ELSIF NEW.status = 'cancelled' AND OLD.status != 'cancelled' THEN
    NEW.payment_status = 'failed';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update payment status
DROP TRIGGER IF EXISTS trigger_update_service_payment_status ON public.services;
CREATE TRIGGER trigger_update_service_payment_status
  BEFORE UPDATE ON public.services
  FOR EACH ROW
  EXECUTE FUNCTION update_service_payment_status();

-- Test the migration
SELECT 
  'Services table updated with payment tracking columns' as status,
  COUNT(*) as total_services,
  COUNT(CASE WHEN payment_type IS NOT NULL THEN 1 END) as services_with_payment_type,
  COUNT(CASE WHEN payment_status = 'completed' THEN 1 END) as completed_payments
FROM public.services;

SELECT 'Payment type tracking added to services successfully!' as result;
