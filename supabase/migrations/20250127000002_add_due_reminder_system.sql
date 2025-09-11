-- Add due reminder system to periodic services
-- This allows tracking when services are overdue by a certain number of months

-- Add due reminder fields to periodic_services table
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS due_reminder_months INTEGER DEFAULT 1
CHECK (due_reminder_months >= 0);

-- Add field to track when the due reminder was last sent
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS last_due_reminder_sent TIMESTAMP WITH TIME ZONE;

-- Add field to track if the service is currently in due reminder state
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS is_due_reminder_active BOOLEAN DEFAULT FALSE;

-- Add field to track the original due date for comparison
ALTER TABLE public.periodic_services 
ADD COLUMN IF NOT EXISTS original_due_date DATE;

-- Add indexes for better performance on due reminder queries
CREATE INDEX IF NOT EXISTS idx_periodic_services_due_reminder ON public.periodic_services(due_reminder_months);
CREATE INDEX IF NOT EXISTS idx_periodic_services_is_due_reminder_active ON public.periodic_services(is_due_reminder_active);
CREATE INDEX IF NOT EXISTS idx_periodic_services_last_due_reminder_sent ON public.periodic_services(last_due_reminder_sent);
CREATE INDEX IF NOT EXISTS idx_periodic_services_original_due_date ON public.periodic_services(original_due_date);

-- Add comments for documentation
COMMENT ON COLUMN public.periodic_services.due_reminder_months IS 'Number of months after due date to trigger reminder';
COMMENT ON COLUMN public.periodic_services.last_due_reminder_sent IS 'When the last due reminder was sent for this service';
COMMENT ON COLUMN public.periodic_services.is_due_reminder_active IS 'Whether the service is currently in due reminder state';
COMMENT ON COLUMN public.periodic_services.original_due_date IS 'The original due date for this service session';

-- Create function to check if a service is overdue for reminder
CREATE OR REPLACE FUNCTION check_service_due_reminder()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if service is active and has a due date
  IF NEW.status = 'active' AND NEW.next_appointment IS NOT NULL THEN
    -- Set original due date if not set
    IF NEW.original_due_date IS NULL THEN
      NEW.original_due_date = NEW.next_appointment::DATE;
    END IF;
    
    -- Check if service is overdue for reminder
    DECLARE
      due_date DATE := NEW.original_due_date;
      reminder_months INTEGER := COALESCE(NEW.due_reminder_months, 1);
      reminder_date DATE := due_date + INTERVAL '1 month' * reminder_months;
      today_date DATE := CURRENT_DATE;
    BEGIN
      -- If today is past the reminder date and reminder is not active
      IF today_date >= reminder_date AND NOT COALESCE(NEW.is_due_reminder_active, FALSE) THEN
        NEW.is_due_reminder_active := TRUE;
        NEW.last_due_reminder_sent := NOW();
      END IF;
    END;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically check due reminders
DROP TRIGGER IF EXISTS trigger_check_service_due_reminder ON public.periodic_services;
CREATE TRIGGER trigger_check_service_due_reminder
  BEFORE INSERT OR UPDATE ON public.periodic_services
  FOR EACH ROW
  EXECUTE FUNCTION check_service_due_reminder();

-- Create function to reset due reminder when service is completed
CREATE OR REPLACE FUNCTION reset_due_reminder_on_completion()
RETURNS TRIGGER AS $$
BEGIN
  -- If service is being marked as completed, reset due reminder state
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    NEW.is_due_reminder_active := FALSE;
    NEW.last_due_reminder_sent := NULL;
    NEW.original_due_date := NULL;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to reset due reminder on completion
DROP TRIGGER IF EXISTS trigger_reset_due_reminder_on_completion ON public.periodic_services;
CREATE TRIGGER trigger_reset_due_reminder_on_completion
  BEFORE UPDATE ON public.periodic_services
  FOR EACH ROW
  EXECUTE FUNCTION reset_due_reminder_on_completion();

-- Update existing services to have default due reminder settings
UPDATE public.periodic_services 
SET due_reminder_months = 1,
    is_due_reminder_active = FALSE
WHERE due_reminder_months IS NULL;
