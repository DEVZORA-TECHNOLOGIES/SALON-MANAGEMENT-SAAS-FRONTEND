-- =====================================================
-- Quick Activity Log Fix - No Conflicts
-- =====================================================
-- This script safely creates the activity log system without conflicts
-- Run this in your Supabase SQL Editor
-- =====================================================

-- 1. Create activity_log table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.activity_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  activity_type TEXT NOT NULL CHECK (activity_type IN (
    'user_login', 'user_logout', 'user_created', 'user_updated',
    'service_created', 'service_updated', 'service_completed', 'service_cancelled',
    'customer_created', 'customer_updated', 'customer_deleted',
    'worker_created', 'worker_updated', 'worker_deleted',
    'inventory_added', 'inventory_updated', 'inventory_transaction',
    'expense_created', 'expense_updated', 'expense_deleted',
    'periodic_service_created', 'periodic_service_updated', 'session_completed',
    'system_update', 'admin_action'
  )),
  description TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  metadata JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_activity_log_user_id ON public.activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_activity_type ON public.activity_log(activity_type);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON public.activity_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_log_entity ON public.activity_log(entity_type, entity_id);

-- 3. Enable Row Level Security
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- 4. Drop and recreate policies to avoid conflicts
DROP POLICY IF EXISTS "Users can view own activities and admins can view all" ON public.activity_log;
DROP POLICY IF EXISTS "System can insert activities" ON public.activity_log;

CREATE POLICY "Users can view own activities and admins can view all" ON public.activity_log
  FOR SELECT USING (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "System can insert activities" ON public.activity_log
  FOR INSERT WITH CHECK (true);

-- 5. Create or replace the log_activity function
CREATE OR REPLACE FUNCTION public.log_activity(
  p_user_id UUID,
  p_activity_type TEXT,
  p_description TEXT,
  p_entity_type TEXT DEFAULT NULL,
  p_entity_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  activity_id UUID;
BEGIN
  INSERT INTO public.activity_log (
    user_id,
    activity_type,
    description,
    entity_type,
    entity_id,
    metadata
  ) VALUES (
    p_user_id,
    p_activity_type,
    p_description,
    p_entity_type,
    p_entity_id,
    p_metadata
  ) RETURNING id INTO activity_id;
  
  RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Grant permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.activity_log TO postgres, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.log_activity TO postgres, anon, authenticated, service_role;

-- 7. Insert some sample activities for existing data
INSERT INTO public.activity_log (user_id, activity_type, description, entity_type, entity_id, created_at)
SELECT 
  p.user_id,
  'user_created',
  'User profile created: ' || p.full_name,
  'user',
  p.id,
  p.created_at
FROM public.profiles p
WHERE NOT EXISTS (SELECT 1 FROM public.activity_log WHERE entity_type = 'user' AND entity_id = p.id)
LIMIT 10;

-- 8. Verify the setup
SELECT 
  'Activity log setup completed successfully' as status,
  COUNT(*) as total_activities
FROM public.activity_log;
