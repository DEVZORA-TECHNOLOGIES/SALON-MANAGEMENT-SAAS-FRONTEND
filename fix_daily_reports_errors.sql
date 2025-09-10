-- ============================================================================
-- FIX DAILY REPORTS ERRORS
-- ============================================================================
-- This script fixes the database issues causing daily reports errors
-- ============================================================================

-- 1. Add commission columns to periodic_services table
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS commission_rate DECIMAL(5,2) DEFAULT 0.00
CHECK (commission_rate >= 0 AND commission_rate <= 100);

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS commission_amount DECIMAL(10,2) DEFAULT 0.00
CHECK (commission_amount >= 0);

-- 2. Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_periodic_services_commission_rate ON public.periodic_services(commission_rate);
CREATE INDEX IF NOT EXISTS idx_periodic_services_commission_amount ON public.periodic_services(commission_amount);

-- 3. Update existing periodic services to have default commission values
UPDATE public.periodic_services 
SET 
  commission_rate = 0,
  commission_amount = 0
WHERE commission_rate IS NULL;

-- 4. Create function to calculate commission amount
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

-- 5. Create trigger to automatically calculate commission amount
DROP TRIGGER IF EXISTS trigger_calculate_periodic_service_commission ON public.periodic_services;
CREATE TRIGGER trigger_calculate_periodic_service_commission
  BEFORE INSERT OR UPDATE ON public.periodic_services
  FOR EACH ROW
  EXECUTE FUNCTION calculate_periodic_service_commission();

-- 6. Test the migration
SELECT 
  'Daily reports errors fixed successfully!' as status,
  COUNT(*) as total_periodic_services,
  COUNT(CASE WHEN commission_rate IS NOT NULL THEN 1 END) as services_with_commission_rate,
  COUNT(CASE WHEN commission_amount IS NOT NULL THEN 1 END) as services_with_commission_amount
FROM public.periodic_services;

-- 7. Show sample data
SELECT 
  'Sample periodic services data' as info,
  id,
  service_name,
  service_price,
  commission_rate,
  commission_amount
FROM public.periodic_services
LIMIT 5;
