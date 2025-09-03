-- Create sessions table for tracking individual periodic service sessions
-- Run this script in your Supabase SQL Editor

-- Create the sessions table
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  periodic_service_id UUID NOT NULL REFERENCES public.periodic_services(id) ON DELETE CASCADE,
  session_number INTEGER NOT NULL,
  scheduled_date DATE NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'missed', 'cancelled')),
  completed_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  UNIQUE(periodic_service_id, session_number)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_sessions_periodic_service_id ON public.sessions(periodic_service_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON public.sessions(status);
CREATE INDEX IF NOT EXISTS idx_sessions_scheduled_date ON public.sessions(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_sessions_created_by ON public.sessions(created_by);

-- Enable Row Level Security (RLS)
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own sessions" ON public.sessions
  FOR SELECT USING (created_by = auth.uid());

CREATE POLICY "Users can insert their own sessions" ON public.sessions
  FOR INSERT WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update their own sessions" ON public.sessions
  FOR UPDATE USING (created_by = auth.uid());

CREATE POLICY "Users can delete their own sessions" ON public.sessions
  FOR DELETE USING (created_by = auth.uid());

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_sessions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER trigger_update_sessions_updated_at
  BEFORE UPDATE ON public.sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_sessions_updated_at();

-- Enable Realtime for sessions table
ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;

-- Add comments for documentation
COMMENT ON TABLE public.sessions IS 'Individual sessions for periodic services';
COMMENT ON COLUMN public.sessions.periodic_service_id IS 'Reference to the periodic service';
COMMENT ON COLUMN public.sessions.session_number IS 'Sequential number of the session (1, 2, 3, etc.)';
COMMENT ON COLUMN public.sessions.scheduled_date IS 'Date when the session is scheduled';
COMMENT ON COLUMN public.sessions.status IS 'Current status of the session';
COMMENT ON COLUMN public.sessions.completed_at IS 'Timestamp when the session was completed';
COMMENT ON COLUMN public.sessions.notes IS 'Optional notes about the session';

-- Verify the table was created
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'sessions' 
AND table_schema = 'public'
ORDER BY ordinal_position;
