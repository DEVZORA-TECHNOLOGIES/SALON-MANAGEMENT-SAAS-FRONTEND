-- ============================================================================
-- FIX PERIODIC SERVICES SCHEMA FOR NEW APPOINTMENT SYSTEM
-- ============================================================================
-- This migration adds all missing columns for the new appointment system
-- Date: January 2025
-- ============================================================================

-- Add multi-session columns
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS total_sessions INTEGER DEFAULT 4 CHECK (total_sessions > 0 AND total_sessions <= 12);

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS session_interval_months INTEGER DEFAULT 6 CHECK (session_interval_months > 0 AND session_interval_months <= 24);

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS first_appointment_date DATE;

-- Add dual alert system columns
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS early_reminder_months INTEGER DEFAULT 2 CHECK (early_reminder_months > 0 AND early_reminder_months <= 12);

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS final_reminder_days INTEGER DEFAULT 7 CHECK (final_reminder_days > 0 AND final_reminder_days <= 30);

-- Legacy columns for backward compatibility
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS appointment_date DATE;

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS return_period_months INTEGER DEFAULT 6 CHECK (return_period_months > 0);

-- Add time-related columns
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS service_duration_minutes INTEGER DEFAULT 60 CHECK (service_duration_minutes > 0);

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS appointment_time TIME;

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS appointment_datetime TIMESTAMP WITH TIME ZONE;

-- Add staff assignment column
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES public.workers(id);

-- Add conflict detection columns
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS is_conflict BOOLEAN DEFAULT false;

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS conflict_reason TEXT;

-- Add commission columns
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS commission_rate DECIMAL(5,2) DEFAULT 0.00
CHECK (commission_rate >= 0 AND commission_rate <= 100);

ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS commission_amount DECIMAL(10,2) DEFAULT 0.00
CHECK (commission_amount >= 0);

-- Update existing records with default values
UPDATE public.periodic_services 
SET 
  appointment_date = COALESCE(appointment_date, start_date::date),
  return_period_months = COALESCE(return_period_months, 6),
  service_duration_minutes = COALESCE(service_duration_minutes, 60),
  appointment_time = COALESCE(appointment_time, '10:00:00'),
  appointment_datetime = COALESCE(appointment_datetime, (start_date::text || ' 10:00:00')::timestamp with time zone),
  is_conflict = COALESCE(is_conflict, false),
  commission_rate = COALESCE(commission_rate, 0),
  commission_amount = COALESCE(commission_amount, 0)
WHERE appointment_date IS NULL 
   OR return_period_months IS NULL 
   OR service_duration_minutes IS NULL 
   OR appointment_time IS NULL 
   OR appointment_datetime IS NULL
   OR is_conflict IS NULL
   OR commission_rate IS NULL
   OR commission_amount IS NULL;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_periodic_services_total_sessions ON public.periodic_services(total_sessions);
CREATE INDEX IF NOT EXISTS idx_periodic_services_session_interval ON public.periodic_services(session_interval_months);
CREATE INDEX IF NOT EXISTS idx_periodic_services_first_appointment ON public.periodic_services(first_appointment_date);
CREATE INDEX IF NOT EXISTS idx_periodic_services_early_reminder ON public.periodic_services(early_reminder_months);
CREATE INDEX IF NOT EXISTS idx_periodic_services_final_reminder ON public.periodic_services(final_reminder_days);
CREATE INDEX IF NOT EXISTS idx_periodic_services_appointment_date ON public.periodic_services(appointment_date);
CREATE INDEX IF NOT EXISTS idx_periodic_services_appointment_datetime ON public.periodic_services(appointment_datetime);
CREATE INDEX IF NOT EXISTS idx_periodic_services_assigned_staff ON public.periodic_services(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_periodic_services_conflict ON public.periodic_services(is_conflict);
CREATE INDEX IF NOT EXISTS idx_periodic_services_commission_rate ON public.periodic_services(commission_rate);
CREATE INDEX IF NOT EXISTS idx_periodic_services_commission_amount ON public.periodic_services(commission_amount);

-- Add comments to document the new columns
COMMENT ON COLUMN public.periodic_services.total_sessions IS 'Total number of sessions in this service package';
COMMENT ON COLUMN public.periodic_services.session_interval_months IS 'Months between each session';
COMMENT ON COLUMN public.periodic_services.first_appointment_date IS 'Date of the first session';
COMMENT ON COLUMN public.periodic_services.early_reminder_months IS 'Months before each session for early reminder';
COMMENT ON COLUMN public.periodic_services.final_reminder_days IS 'Days before each session for final reminder';
COMMENT ON COLUMN public.periodic_services.appointment_date IS 'Date of the appointment (legacy)';
COMMENT ON COLUMN public.periodic_services.return_period_months IS 'Number of months until next appointment (legacy)';
COMMENT ON COLUMN public.periodic_services.service_duration_minutes IS 'Duration of the service in minutes';
COMMENT ON COLUMN public.periodic_services.appointment_time IS 'Time of day for the appointment';
COMMENT ON COLUMN public.periodic_services.appointment_datetime IS 'Full date and time of the appointment';
COMMENT ON COLUMN public.periodic_services.assigned_staff_id IS 'ID of the staff member assigned to this service';
COMMENT ON COLUMN public.periodic_services.is_conflict IS 'Whether this appointment conflicts with another';
COMMENT ON COLUMN public.periodic_services.conflict_reason IS 'Description of the conflict if any';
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

-- Verify the changes
SELECT 
  'Periodic services schema updated successfully!' as status,
  COUNT(*) as total_columns
FROM information_schema.columns 
WHERE table_name = 'periodic_services' 
AND table_schema = 'public';

-- Show all columns
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'periodic_services' 
AND table_schema = 'public'
ORDER BY ordinal_position;
