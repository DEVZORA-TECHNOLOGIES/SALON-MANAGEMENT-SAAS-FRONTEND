-- Add missing columns to periodic_services table for duration and frequency controls
-- Run this script in your Supabase SQL Editor

-- Add duration_type column (weeks or months)
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS duration_type VARCHAR(10) DEFAULT 'weeks' CHECK (duration_type IN ('weeks', 'months'));

-- Add duration_value column (number of weeks/months)
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS duration_value INTEGER DEFAULT 4 CHECK (duration_value > 0);

-- Add frequency_per_period column (how many times per week/month)
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS frequency_per_period INTEGER DEFAULT 1 CHECK (frequency_per_period > 0);

-- Update existing records to have default values
UPDATE public.periodic_services 
SET 
  duration_type = 'weeks',
  duration_value = 4,
  frequency_per_period = 1
WHERE duration_type IS NULL OR duration_value IS NULL OR frequency_per_period IS NULL;

-- Add comments to document the new columns
COMMENT ON COLUMN public.periodic_services.duration_type IS 'Duration type: weeks or months';
COMMENT ON COLUMN public.periodic_services.duration_value IS 'Number of weeks or months for the service duration';
COMMENT ON COLUMN public.periodic_services.frequency_per_period IS 'How many times the service happens per week/month';

-- Verify the changes
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'periodic_services' 
AND table_schema = 'public'
ORDER BY ordinal_position;
