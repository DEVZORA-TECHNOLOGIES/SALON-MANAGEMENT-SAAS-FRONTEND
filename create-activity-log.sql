-- =====================================================
-- Create Activity Log System
-- =====================================================
-- This script creates an activity log table and functions to track real system activities
-- Run this in your Supabase SQL Editor
-- =====================================================

-- 1. Create activity_log table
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
  entity_type TEXT, -- 'user', 'service', 'customer', 'worker', 'inventory', etc.
  entity_id UUID, -- ID of the affected entity
  metadata JSONB, -- Additional data about the activity
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_activity_log_user_id ON public.activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_activity_type ON public.activity_log(activity_type);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON public.activity_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_log_entity ON public.activity_log(entity_type, entity_id);

-- 3. Enable Row Level Security
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- 4. Create RLS policies
-- Drop existing policies first to avoid conflicts
DROP POLICY IF EXISTS "Users can view own activities and admins can view all" ON public.activity_log;
DROP POLICY IF EXISTS "System can insert activities" ON public.activity_log;

-- Users can view their own activities and admins can view all
CREATE POLICY "Users can view own activities and admins can view all" ON public.activity_log
  FOR SELECT USING (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- System can insert activities
CREATE POLICY "System can insert activities" ON public.activity_log
  FOR INSERT WITH CHECK (true);

-- 5. Create function to log activities
-- Drop existing function first to avoid conflicts
DROP FUNCTION IF EXISTS public.log_activity(UUID, TEXT, TEXT, TEXT, UUID, JSONB);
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

-- 6. Create function to get recent activities
-- Drop existing function first to avoid conflicts
DROP FUNCTION IF EXISTS public.get_recent_activities(INTEGER);
CREATE OR REPLACE FUNCTION public.get_recent_activities(limit_count INTEGER DEFAULT 50)
RETURNS TABLE (
  id UUID,
  activity_type TEXT,
  description TEXT,
  entity_type TEXT,
  entity_id UUID,
  metadata JSONB,
  user_email TEXT,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    al.id,
    al.activity_type,
    al.description,
    al.entity_type,
    al.entity_id,
    al.metadata,
    p.email as user_email,
    al.created_at
  FROM public.activity_log al
  LEFT JOIN public.profiles p ON al.user_id = p.user_id
  ORDER BY al.created_at DESC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Create triggers to automatically log activities

-- Log user profile changes
-- Drop existing function first to avoid conflicts
DROP FUNCTION IF EXISTS public.log_profile_changes();
CREATE OR REPLACE FUNCTION public.log_profile_changes()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.log_activity(
      NEW.user_id,
      'user_created',
      'New user profile created: ' || NEW.full_name,
      'user',
      NEW.id,
      jsonb_build_object('email', NEW.email, 'role', NEW.role)
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.is_active != NEW.is_active THEN
      PERFORM public.log_activity(
        NEW.user_id,
        'user_updated',
        'User status changed to ' || CASE WHEN NEW.is_active THEN 'active' ELSE 'inactive' END,
        'user',
        NEW.id,
        jsonb_build_object('email', NEW.email, 'old_status', OLD.is_active, 'new_status', NEW.is_active)
      );
    END IF;
    
    IF OLD.role != NEW.role THEN
      PERFORM public.log_activity(
        NEW.user_id,
        'user_updated',
        'User role changed from ' || OLD.role || ' to ' || NEW.role,
        'user',
        NEW.id,
        jsonb_build_object('email', NEW.email, 'old_role', OLD.role, 'new_role', NEW.role)
      );
    END IF;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger for profile changes
DROP TRIGGER IF EXISTS profile_activity_log ON public.profiles;
CREATE TRIGGER profile_activity_log
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.log_profile_changes();

-- Log service changes
-- Drop existing function first to avoid conflicts
DROP FUNCTION IF EXISTS public.log_service_changes();
CREATE OR REPLACE FUNCTION public.log_service_changes()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.log_activity(
      NEW.created_by,
      'service_created',
      'New service created: ' || NEW.service_name,
      'service',
      NEW.id,
      jsonb_build_object('service_name', NEW.service_name, 'customer_id', NEW.customer_id, 'status', NEW.status)
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status != NEW.status THEN
      PERFORM public.log_activity(
        NEW.created_by,
        CASE 
          WHEN NEW.status = 'completed' THEN 'service_completed'
          WHEN NEW.status = 'cancelled' THEN 'service_cancelled'
          ELSE 'service_updated'
        END,
        'Service status changed to ' || NEW.status,
        'service',
        NEW.id,
        jsonb_build_object('service_name', NEW.service_name, 'old_status', OLD.status, 'new_status', NEW.status)
      );
    END IF;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger for service changes
DROP TRIGGER IF EXISTS service_activity_log ON public.services;
CREATE TRIGGER service_activity_log
  AFTER INSERT OR UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.log_service_changes();

-- 8. Grant permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.activity_log TO postgres, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.log_activity TO postgres, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_recent_activities TO postgres, anon, authenticated, service_role;

-- 9. Insert some sample activities for existing data
-- This will create activity entries for existing users and services
INSERT INTO public.activity_log (user_id, activity_type, description, entity_type, entity_id, created_at)
SELECT 
  p.user_id,
  'user_created',
  'User profile created: ' || p.full_name,
  'user',
  p.id,
  p.created_at
FROM public.profiles p
WHERE NOT EXISTS (SELECT 1 FROM public.activity_log WHERE entity_type = 'user' AND entity_id = p.id);

-- 10. Verify the setup
SELECT 
  'Activity log table created successfully' as status,
  COUNT(*) as total_activities
FROM public.activity_log;
