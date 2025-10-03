-- Create tips tracking table
CREATE TABLE public.tips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID REFERENCES public.services(id) ON DELETE CASCADE NOT NULL,
  worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  service_name TEXT NOT NULL,
  tip_amount DECIMAL(10,2) NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'mobile_money', 'bank_transfer', 'other')),
  tip_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX idx_tips_service_id ON public.tips(service_id);
CREATE INDEX idx_tips_worker_id ON public.tips(worker_id);
CREATE INDEX idx_tips_tip_date ON public.tips(tip_date);
CREATE INDEX idx_tips_created_by ON public.tips(created_by);

-- Add RLS policies
ALTER TABLE public.tips ENABLE ROW LEVEL SECURITY;

-- Policy for users to see their own tips records
CREATE POLICY "Users can view their own tips" ON public.tips
  FOR SELECT USING (auth.uid() = created_by);

-- Policy for users to insert their own tips records
CREATE POLICY "Users can insert their own tips" ON public.tips
  FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Policy for users to update their own tips records
CREATE POLICY "Users can update their own tips" ON public.tips
  FOR UPDATE USING (auth.uid() = created_by);

-- Policy for users to delete their own tips records
CREATE POLICY "Users can delete their own tips" ON public.tips
  FOR DELETE USING (auth.uid() = created_by);

-- Add function to automatically update updated_at
CREATE OR REPLACE FUNCTION update_tips_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER update_tips_updated_at_trigger
  BEFORE UPDATE ON public.tips
  FOR EACH ROW
  EXECUTE FUNCTION update_tips_updated_at();

-- Add function to automatically populate service details when inserting tips
CREATE OR REPLACE FUNCTION populate_tip_service_details()
RETURNS TRIGGER AS $$
BEGIN
  -- Fetch service details and populate tip record
  SELECT 
    s.service_name,
    s.date_time::DATE,
    COALESCE(w.name, s.external_worker_name, 'Unknown Worker') as worker_name,
    c.name as customer_name
  INTO 
    NEW.service_name,
    NEW.tip_date,
    NEW.worker_id,
    NEW.customer_name
  FROM public.services s
  LEFT JOIN public.workers w ON s.staff_member_id = w.id
  LEFT JOIN public.customers c ON s.customer_id = c.id
  WHERE s.id = NEW.service_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to populate service details
CREATE TRIGGER populate_tip_service_details_trigger
  BEFORE INSERT ON public.tips
  FOR EACH ROW
  EXECUTE FUNCTION populate_tip_service_details();
