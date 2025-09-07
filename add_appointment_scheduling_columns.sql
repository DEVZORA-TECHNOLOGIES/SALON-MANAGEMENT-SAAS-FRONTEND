-- Add appointment scheduling columns to periodic_services table
-- This enables time slots, staff assignment, and conflict detection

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

-- Update existing records with default values
UPDATE public.periodic_services 
SET 
  service_duration_minutes = 60,
  appointment_time = '10:00:00',
  appointment_datetime = (start_date::text || ' 10:00:00')::timestamp with time zone,
  is_conflict = false
WHERE service_duration_minutes IS NULL 
   OR appointment_time IS NULL 
   OR appointment_datetime IS NULL;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_periodic_services_appointment_datetime ON public.periodic_services(appointment_datetime);
CREATE INDEX IF NOT EXISTS idx_periodic_services_assigned_staff ON public.periodic_services(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_periodic_services_conflict ON public.periodic_services(is_conflict);

-- Add comments to document the new columns
COMMENT ON COLUMN public.periodic_services.service_duration_minutes IS 'Duration of the service in minutes';
COMMENT ON COLUMN public.periodic_services.appointment_time IS 'Time of day for the appointment';
COMMENT ON COLUMN public.periodic_services.appointment_datetime IS 'Full date and time of the appointment';
COMMENT ON COLUMN public.periodic_services.assigned_staff_id IS 'ID of the staff member assigned to this service';
COMMENT ON COLUMN public.periodic_services.is_conflict IS 'Whether this appointment conflicts with another';
COMMENT ON COLUMN public.periodic_services.conflict_reason IS 'Description of the conflict if any';

-- Verify the changes
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'periodic_services' 
AND table_schema = 'public'
ORDER BY ordinal_position;
