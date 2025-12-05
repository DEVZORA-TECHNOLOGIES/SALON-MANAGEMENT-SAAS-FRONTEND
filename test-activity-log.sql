-- =====================================================
-- Test Activity Log System
-- =====================================================
-- This script tests if the activity log system is working
-- Run this in your Supabase SQL Editor
-- =====================================================

-- 1. Check if activity_log table exists
SELECT 
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'activity_log' AND table_schema = 'public')
    THEN '✅ Activity log table exists'
    ELSE '❌ Activity log table does not exist'
  END as table_status;

-- 2. Check if log_activity function exists
SELECT 
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.routines WHERE routine_name = 'log_activity' AND routine_schema = 'public')
    THEN '✅ log_activity function exists'
    ELSE '❌ log_activity function does not exist'
  END as function_status;

-- 3. Check current activity count
SELECT 
  'Current activities in log' as description,
  COUNT(*) as count
FROM public.activity_log;

-- 4. Show recent activities
SELECT 
  'Recent activities' as description,
  activity_type,
  description,
  created_at,
  user_id
FROM public.activity_log
ORDER BY created_at DESC
LIMIT 10;

-- 5. Test the log_activity function (if it exists)
-- This will create a test activity entry
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.routines WHERE routine_name = 'log_activity' AND routine_schema = 'public') THEN
    PERFORM public.log_activity(
      (SELECT user_id FROM public.profiles LIMIT 1),
      'system_update',
      'Activity log system test',
      'system',
      NULL,
      '{"test": true, "timestamp": "' || now() || '"}'::jsonb
    );
    RAISE NOTICE '✅ Test activity logged successfully';
  ELSE
    RAISE NOTICE '❌ log_activity function not found';
  END IF;
END $$;

-- 6. Check if the test activity was created
SELECT 
  'Test activity created' as description,
  COUNT(*) as count
FROM public.activity_log
WHERE description = 'Activity log system test';

-- 7. Check RLS policies
SELECT 
  'RLS policies' as description,
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual
FROM pg_policies 
WHERE tablename = 'activity_log';

-- 8. Final status
SELECT 
  CASE 
    WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'activity_log' AND table_schema = 'public')
    AND EXISTS (SELECT 1 FROM information_schema.routines WHERE routine_name = 'log_activity' AND routine_schema = 'public')
    AND (SELECT COUNT(*) FROM public.activity_log) > 0
    THEN '✅ Activity log system is working correctly'
    ELSE '❌ Activity log system has issues'
  END as final_status;













