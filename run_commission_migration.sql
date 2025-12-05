-- ============================================================================
-- RUN COMMISSION MIGRATION FOR PERIODIC SERVICES
-- ============================================================================
-- Run this first to add commission columns to periodic_services table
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

-- Update existing periodic services to have default commission values
UPDATE public.periodic_services 
SET 
  commission_rate = 0,
  commission_amount = 0
WHERE commission_rate IS NULL;

-- Test the migration
SELECT 
  'Periodic services commission columns added successfully!' as status,
  COUNT(*) as total_periodic_services,
  COUNT(CASE WHEN commission_rate IS NOT NULL THEN 1 END) as services_with_commission_rate,
  COUNT(CASE WHEN commission_amount IS NOT NULL THEN 1 END) as services_with_commission_amount
FROM public.periodic_services;








