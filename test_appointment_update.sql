-- Test updating appointment fields in periodic_services table
-- Run this in Supabase SQL Editor to test

-- First, check if the columns exist
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'periodic_services' 
AND table_schema = 'public'
AND column_name IN (
  'service_duration_minutes',
  'appointment_time', 
  'appointment_datetime',
  'assigned_staff_id',
  'is_conflict',
  'conflict_reason'
)
ORDER BY ordinal_position;

-- If columns exist, test updating them
-- Replace 'your-service-id' with an actual service ID from your table
UPDATE public.periodic_services 
SET 
  service_duration_minutes = 90,
  appointment_time = '14:30',
  appointment_datetime = '2024-01-15 14:30:00+00',
  assigned_staff_id = NULL,
  is_conflict = false,
  conflict_reason = NULL
WHERE id = 'your-service-id';

-- Check if the update worked
SELECT 
  id,
  service_name,
  service_duration_minutes,
  appointment_time,
  appointment_datetime,
  assigned_staff_id,
  is_conflict,
  conflict_reason
FROM public.periodic_services 
WHERE id = 'your-service-id';









