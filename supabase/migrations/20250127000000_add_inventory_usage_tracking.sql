-- Create inventory_usage table to track items currently in use
CREATE TABLE public.inventory_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID REFERENCES public.inventory_items(id) ON DELETE CASCADE NOT NULL,
  quantity_in_use INTEGER NOT NULL DEFAULT 1,
  customer_name TEXT,
  service_name TEXT,
  worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  finished_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for better performance
CREATE INDEX idx_inventory_usage_item_id ON public.inventory_usage(item_id);
CREATE INDEX idx_inventory_usage_finished_at ON public.inventory_usage(finished_at);
CREATE INDEX idx_inventory_usage_worker_id ON public.inventory_usage(worker_id);

-- Add RLS policies
ALTER TABLE public.inventory_usage ENABLE ROW LEVEL SECURITY;

-- Policy for users to see their own usage records
CREATE POLICY "Users can view their own inventory usage" ON public.inventory_usage
  FOR SELECT USING (auth.uid() = created_by);

-- Policy for users to insert their own usage records
CREATE POLICY "Users can insert their own inventory usage" ON public.inventory_usage
  FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Policy for users to update their own usage records
CREATE POLICY "Users can update their own inventory usage" ON public.inventory_usage
  FOR UPDATE USING (auth.uid() = created_by);

-- Policy for users to delete their own usage records
CREATE POLICY "Users can delete their own inventory usage" ON public.inventory_usage
  FOR DELETE USING (auth.uid() = created_by);

-- Add function to automatically update inventory_usage updated_at
CREATE OR REPLACE FUNCTION update_inventory_usage_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER update_inventory_usage_updated_at
  BEFORE UPDATE ON public.inventory_usage
  FOR EACH ROW
  EXECUTE FUNCTION update_inventory_usage_updated_at();
