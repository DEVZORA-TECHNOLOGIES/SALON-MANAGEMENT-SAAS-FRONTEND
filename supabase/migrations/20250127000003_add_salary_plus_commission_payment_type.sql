-- ============================================================================
-- ADD SALARY + COMMISSION PAYMENT TYPE TO WORKERS
-- ============================================================================
-- This migration adds support for workers who receive both salary and commission
-- Date: January 2025
-- ============================================================================

-- Update payment_type constraint to include 'salary_plus_commission'
ALTER TABLE public.workers 
DROP CONSTRAINT IF EXISTS workers_payment_type_check;

ALTER TABLE public.workers 
ADD CONSTRAINT workers_payment_type_check 
CHECK (payment_type IN ('monthly', 'commission', 'salary_plus_commission'));

-- Add monthly_salary column for workers with salary + commission
ALTER TABLE public.workers 
ADD COLUMN IF NOT EXISTS monthly_salary DECIMAL(10,2) DEFAULT 0.00
CHECK (monthly_salary >= 0);

-- Add commission_earnings column to track commission-only earnings
ALTER TABLE public.workers 
ADD COLUMN IF NOT EXISTS commission_earnings DECIMAL(10,2) DEFAULT 0.00
CHECK (commission_earnings >= 0);

-- Add current_month_commission column to track current month commission
ALTER TABLE public.workers 
ADD COLUMN IF NOT EXISTS current_month_commission DECIMAL(10,2) DEFAULT 0.00
CHECK (current_month_commission >= 0);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_workers_payment_type ON public.workers(payment_type);
CREATE INDEX IF NOT EXISTS idx_workers_monthly_salary ON public.workers(monthly_salary);
CREATE INDEX IF NOT EXISTS idx_workers_commission_earnings ON public.workers(commission_earnings);

-- Add comments for documentation
COMMENT ON COLUMN public.workers.monthly_salary IS 'Fixed monthly salary for workers with salary + commission payment type';
COMMENT ON COLUMN public.workers.commission_earnings IS 'Total commission earnings (separate from salary)';
COMMENT ON COLUMN public.workers.current_month_commission IS 'Commission earnings for current month';

-- Update existing workers based on their current payment type
UPDATE public.workers 
SET monthly_salary = COALESCE(salary, 0)
WHERE payment_type = 'monthly' AND monthly_salary = 0;

-- Set default values for new columns
UPDATE public.workers 
SET 
  commission_earnings = COALESCE(total_earnings, 0),
  current_month_commission = COALESCE(current_month_earnings, 0)
WHERE payment_type = 'commission' AND commission_earnings = 0;

-- Test the migration
SELECT 
  'Salary + Commission payment type added successfully!' as status,
  COUNT(*) as total_workers,
  COUNT(CASE WHEN payment_type = 'monthly' THEN 1 END) as monthly_workers,
  COUNT(CASE WHEN payment_type = 'commission' THEN 1 END) as commission_workers,
  COUNT(CASE WHEN payment_type = 'salary_plus_commission' THEN 1 END) as salary_plus_commission_workers
FROM public.workers;
