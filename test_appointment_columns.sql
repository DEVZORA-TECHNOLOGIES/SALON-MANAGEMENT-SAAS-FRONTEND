-- Test if appointment scheduling columns exist in periodic_services table
-- Run this in Supabase SQL Editor to check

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

-- If no results, the columns don't exist yet
-- If results show, the columns exist and we can debug further









