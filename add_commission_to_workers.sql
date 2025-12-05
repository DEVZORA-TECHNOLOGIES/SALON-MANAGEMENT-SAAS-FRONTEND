-- ============================================================================
-- ADD COMMISSION RATE TO WORKERS TABLE
-- ============================================================================
-- This migration adds commission rate tracking to workers
-- Date: January 2025
-- ============================================================================

-- Add commission_rate column to workers table
ALTER TABLE public.workers 
ADD COLUMN IF NOT EXISTS commission_rate DECIMAL(5,2) DEFAULT 10.00
CHECK (commission_rate >= 0 AND commission_rate <= 100);

-- Add index for better performance on commission queries
CREATE INDEX IF NOT EXISTS idx_workers_commission_rate ON public.workers(commission_rate);

-- Add comment for documentation
COMMENT ON COLUMN public.workers.commission_rate IS 'Default commission rate percentage for this worker';

-- Update existing workers to have a default commission rate
UPDATE public.workers 
SET commission_rate = 10.00
WHERE commission_rate IS NULL;

-- Test the migration
SELECT 
  'Workers commission tracking added successfully!' as status,
  COUNT(*) as total_workers,
  COUNT(CASE WHEN commission_rate IS NOT NULL THEN 1 END) as workers_with_commission_rate,
  AVG(commission_rate) as average_commission_rate
FROM public.workers;

-- Show sample data
SELECT 
  'Sample workers data' as info,
  id,
  name,
  role,
  commission_rate
FROM public.workers
LIMIT 5;








