-- ============================================================================
-- ADD COMMISSION TRACKING TO PERIODIC SERVICES
-- ============================================================================
-- This migration adds commission tracking to periodic services
-- Date: January 2025
-- ============================================================================

-- Add commission columns to periodic_services table
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS commission_rate DECIMAL(5,2) DEFAULT 0.00
CHECK (commission_rate >= 0 AND commission_rate <= 100);

-- Add commission amount column (calculated field)
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS commission_amount DECIMAL(10,2) DEFAULT 0.00
CHECK (commission_amount >= 0);

-- Add index for better performance on commission queries
CREATE INDEX IF NOT EXISTS idx_periodic_services_commission_rate ON public.periodic_services(commission_rate);
CREATE INDEX IF NOT EXISTS idx_periodic_services_commission_amount ON public.periodic_services(commission_amount);

-- Add comments for documentation
COMMENT ON COLUMN public.periodic_services.commission_rate IS 'Commission rate percentage for the assigned staff member';
COMMENT ON COLUMN public.periodic_services.commission_amount IS 'Calculated commission amount based on service price and commission rate';

-- Create function to calculate commission amount
CREATE OR REPLACE FUNCTION calculate_periodic_service_commission()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate commission amount when commission_rate or service_price changes
  IF NEW.commission_rate IS NOT NULL AND NEW.service_price IS NOT NULL THEN
    NEW.commission_amount = (NEW.service_price * NEW.commission_rate) / 100;
  ELSE
    NEW.commission_amount = 0;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically calculate commission amount
DROP TRIGGER IF EXISTS trigger_calculate_periodic_service_commission ON public.periodic_services;
CREATE TRIGGER trigger_calculate_periodic_service_commission
  BEFORE INSERT OR UPDATE ON public.periodic_services
  FOR EACH ROW
  EXECUTE FUNCTION calculate_periodic_service_commission();

-- Update existing periodic services to have default commission values
-- Set commission_rate to 0 for existing services (they can be updated manually)
UPDATE public.periodic_services 
SET 
  commission_rate = 0,
  commission_amount = 0
WHERE commission_rate IS NULL;

-- Test the migration
SELECT 
  'Periodic services commission tracking added successfully!' as status,
  COUNT(*) as total_periodic_services,
  COUNT(CASE WHEN commission_rate IS NOT NULL THEN 1 END) as services_with_commission_rate,
  COUNT(CASE WHEN commission_amount IS NOT NULL THEN 1 END) as services_with_commission_amount
FROM public.periodic_services;








