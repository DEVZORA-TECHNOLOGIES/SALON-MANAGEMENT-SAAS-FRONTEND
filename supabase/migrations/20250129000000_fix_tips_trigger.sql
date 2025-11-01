-- Fix the tips trigger to not overwrite user-selected worker_id
-- The trigger should only populate service_name and customer_name if not already set
-- It should NOT overwrite worker_id or tip_date that are explicitly set by the user

-- Drop the existing trigger and function
DROP TRIGGER IF EXISTS populate_tip_service_details_trigger ON public.tips;
DROP FUNCTION IF EXISTS populate_tip_service_details();

-- Create a new function that respects user-selected values
CREATE OR REPLACE FUNCTION populate_tip_service_details()
RETURNS TRIGGER AS $$
DECLARE
  service_date DATE;
  service_name_val TEXT;
  customer_name_val TEXT;
BEGIN
  -- Only populate service details from the service if they're not already set
  -- NEVER overwrite worker_id or tip_date - these are explicitly set by the user
  
  -- Fetch service details into variables first
  SELECT 
    s.service_name,
    s.date_time::DATE,
    c.name
  INTO 
    service_name_val,
    service_date,
    customer_name_val
  FROM public.services s
  LEFT JOIN public.customers c ON s.customer_id = c.id
  WHERE s.id = NEW.service_id;
  
  -- Only set values if they weren't explicitly provided (to preserve user input)
  -- Always set service_name and customer_name from service for data consistency
  IF service_name_val IS NOT NULL THEN
    NEW.service_name := service_name_val;
  END IF;
  
  IF customer_name_val IS NOT NULL THEN
    NEW.customer_name := customer_name_val;
  END IF;
  
  -- Only set tip_date from service if it's NULL (fallback)
  IF NEW.tip_date IS NULL AND service_date IS NOT NULL THEN
    NEW.tip_date := service_date;
  END IF;
  
  -- DO NOT overwrite worker_id - it's explicitly selected by the user
  -- DO NOT overwrite tip_date if it was explicitly set
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
CREATE TRIGGER populate_tip_service_details_trigger
  BEFORE INSERT ON public.tips
  FOR EACH ROW
  EXECUTE FUNCTION populate_tip_service_details();

-- Add a unique constraint or index to prevent duplicate tips per service
-- Allow multiple tips per service but warn in the application layer
-- Instead, we'll rely on application-level duplicate checking

-- Add index for faster duplicate checking
CREATE INDEX IF NOT EXISTS idx_tips_service_created_by ON public.tips(service_id, created_by);

