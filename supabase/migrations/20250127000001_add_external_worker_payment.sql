-- Add external worker payment field to services table
-- This allows tracking payments to external workers and calculating commission on net amount

-- Add external_worker_payment column to services table
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS external_worker_payment DECIMAL(10,2) DEFAULT 0.00
CHECK (external_worker_payment >= 0);

-- Add external_worker_name column for tracking who the external worker is
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS external_worker_name TEXT;

-- Add external_worker_phone column for contact information
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS external_worker_phone TEXT;

-- Add net_amount column (calculated field: service_price - external_worker_payment)
ALTER TABLE public.services 
ADD COLUMN IF NOT EXISTS net_amount DECIMAL(10,2) DEFAULT 0.00
CHECK (net_amount >= 0);

-- Add index for better performance on external worker queries
CREATE INDEX IF NOT EXISTS idx_services_external_worker_payment ON public.services(external_worker_payment);
CREATE INDEX IF NOT EXISTS idx_services_net_amount ON public.services(net_amount);

-- Add comments for documentation
COMMENT ON COLUMN public.services.external_worker_payment IS 'Amount paid to external worker for this service';
COMMENT ON COLUMN public.services.external_worker_name IS 'Name of the external worker who received payment';
COMMENT ON COLUMN public.services.external_worker_phone IS 'Phone number of the external worker';
COMMENT ON COLUMN public.services.net_amount IS 'Net amount for commission calculation (service_price - external_worker_payment)';

-- Create function to calculate net amount
CREATE OR REPLACE FUNCTION calculate_service_net_amount()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate net amount when service_price or external_worker_payment changes
  NEW.net_amount = GREATEST(0, NEW.service_price - COALESCE(NEW.external_worker_payment, 0));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically calculate net amount
DROP TRIGGER IF EXISTS trigger_calculate_service_net_amount ON public.services;
CREATE TRIGGER trigger_calculate_service_net_amount
  BEFORE INSERT OR UPDATE ON public.services
  FOR EACH ROW
  EXECUTE FUNCTION calculate_service_net_amount();

-- Update existing services to calculate net_amount
UPDATE public.services 
SET net_amount = GREATEST(0, service_price - COALESCE(external_worker_payment, 0))
WHERE net_amount = 0;
