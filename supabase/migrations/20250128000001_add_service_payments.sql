-- Create service_payments table for multiple payment methods per service
CREATE TABLE public.service_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID REFERENCES public.services(id) ON DELETE CASCADE NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'mobile_money', 'bank_transfer', 'other')),
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) NOT NULL
);

-- Create indexes for better performance
CREATE INDEX idx_service_payments_service_id ON public.service_payments(service_id);
CREATE INDEX idx_service_payments_payment_method ON public.service_payments(payment_method);
CREATE INDEX idx_service_payments_created_at ON public.service_payments(created_at);

-- Enable RLS
ALTER TABLE public.service_payments ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own service payments" ON public.service_payments
  FOR SELECT USING (auth.uid() = created_by);

CREATE POLICY "Users can insert their own service payments" ON public.service_payments
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update their own service payments" ON public.service_payments
  FOR UPDATE USING (auth.uid() = created_by);

CREATE POLICY "Users can delete their own service payments" ON public.service_payments
  FOR DELETE USING (auth.uid() = created_by);

-- Add a constraint to ensure total payments don't exceed service price
-- This will be enforced at the application level for better UX
