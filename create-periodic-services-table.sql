-- Create periodic_services table
CREATE TABLE public.periodic_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  service_category TEXT NOT NULL,
  service_price NUMERIC NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'bi-weekly', 'monthly', 'custom')),
  custom_frequency_days INTEGER DEFAULT 7,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reminder_days_before INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'cancelled')),
  total_sessions INTEGER NOT NULL DEFAULT 0,
  completed_sessions INTEGER NOT NULL DEFAULT 0,
  next_appointment DATE NOT NULL,
  last_appointment DATE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX idx_periodic_services_customer_id ON public.periodic_services(customer_id);
CREATE INDEX idx_periodic_services_status ON public.periodic_services(status);
CREATE INDEX idx_periodic_services_next_appointment ON public.periodic_services(next_appointment);
CREATE INDEX idx_periodic_services_created_by ON public.periodic_services(created_by);

-- Enable Row Level Security
ALTER TABLE public.periodic_services ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own periodic services" ON public.periodic_services
  FOR SELECT USING (auth.uid() = created_by);

CREATE POLICY "Users can insert their own periodic services" ON public.periodic_services
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update their own periodic services" ON public.periodic_services
  FOR UPDATE USING (auth.uid() = created_by);

CREATE POLICY "Users can delete their own periodic services" ON public.periodic_services
  FOR DELETE USING (auth.uid() = created_by);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_periodic_services_updated_at 
  BEFORE UPDATE ON public.periodic_services 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add to replication
ALTER PUBLICATION supabase_realtime ADD TABLE public.periodic_services;
ALTER TABLE public.periodic_services REPLICA IDENTITY FULL;
