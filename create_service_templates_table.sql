-- ============================================================================
-- SERVICE TEMPLATES TABLE MIGRATION
-- ============================================================================
-- This migration creates a service templates table for pre-defined services
-- Date: January 2025
-- Version: 1.0.0
-- ============================================================================

-- ============================================================================
-- STEP 1: Create service_templates table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.service_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  duration_minutes INTEGER DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- ============================================================================
-- STEP 2: Create indexes for better performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_service_templates_category ON public.service_templates(category);
CREATE INDEX IF NOT EXISTS idx_service_templates_is_active ON public.service_templates(is_active);
CREATE INDEX IF NOT EXISTS idx_service_templates_created_by ON public.service_templates(created_by);

-- ============================================================================
-- STEP 3: Enable Row Level Security
-- ============================================================================

ALTER TABLE public.service_templates ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- STEP 4: Create RLS policies
-- ============================================================================

-- Allow all authenticated users to view active service templates
CREATE POLICY "All users can view active service templates" ON public.service_templates
  FOR SELECT TO authenticated
  USING (is_active = true);

-- Allow all authenticated users to view all service templates (for admin purposes)
CREATE POLICY "All users can view all service templates" ON public.service_templates
  FOR SELECT TO authenticated
  USING (true);

-- Allow all authenticated users to create service templates
CREATE POLICY "All users can create service templates" ON public.service_templates
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

-- Allow all authenticated users to update service templates
CREATE POLICY "All users can update service templates" ON public.service_templates
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow all authenticated users to delete service templates
CREATE POLICY "All users can delete service templates" ON public.service_templates
  FOR DELETE TO authenticated
  USING (true);

-- ============================================================================
-- STEP 5: Insert sample service templates
-- ============================================================================

INSERT INTO public.service_templates (name, category, description, price, duration_minutes, created_by) VALUES
-- Hair Services
('Hair Cut & Style', 'Hair', 'Complete hair cut and styling service', 15000, 60, (SELECT id FROM auth.users LIMIT 1)),
('Hair Wash & Blow Dry', 'Hair', 'Professional hair wash and blow dry', 8000, 45, (SELECT id FROM auth.users LIMIT 1)),
('Hair Coloring', 'Hair', 'Full hair coloring service', 25000, 120, (SELECT id FROM auth.users LIMIT 1)),
('Hair Treatment', 'Hair', 'Deep conditioning hair treatment', 12000, 90, (SELECT id FROM auth.users LIMIT 1)),
('Hair Braiding', 'Hair', 'Professional hair braiding', 20000, 90, (SELECT id FROM auth.users LIMIT 1)),

-- Nail Services
('Manicure', 'Nails', 'Complete manicure service', 10000, 60, (SELECT id FROM auth.users LIMIT 1)),
('Pedicure', 'Nails', 'Complete pedicure service', 12000, 75, (SELECT id FROM auth.users LIMIT 1)),
('Nail Art', 'Nails', 'Creative nail art design', 15000, 90, (SELECT id FROM auth.users LIMIT 1)),
('Gel Polish', 'Nails', 'Gel polish application', 8000, 45, (SELECT id FROM auth.users LIMIT 1)),

-- Facial Services
('Basic Facial', 'Facial', 'Cleansing and moisturizing facial', 18000, 60, (SELECT id FROM auth.users LIMIT 1)),
('Deep Cleansing Facial', 'Facial', 'Deep pore cleansing facial treatment', 25000, 90, (SELECT id FROM auth.users LIMIT 1)),
('Anti-Aging Facial', 'Facial', 'Anti-aging facial treatment', 30000, 120, (SELECT id FROM auth.users LIMIT 1)),

-- Massage Services
('Head & Shoulder Massage', 'Massage', 'Relaxing head and shoulder massage', 15000, 45, (SELECT id FROM auth.users LIMIT 1)),
('Full Body Massage', 'Massage', 'Complete full body massage', 35000, 90, (SELECT id FROM auth.users LIMIT 1)),
('Foot Massage', 'Massage', 'Therapeutic foot massage', 12000, 30, (SELECT id FROM auth.users LIMIT 1)),

-- Makeup Services
('Bridal Makeup', 'Makeup', 'Complete bridal makeup package', 50000, 120, (SELECT id FROM auth.users LIMIT 1)),
('Evening Makeup', 'Makeup', 'Elegant evening makeup', 20000, 60, (SELECT id FROM auth.users LIMIT 1)),
('Natural Makeup', 'Makeup', 'Natural everyday makeup', 15000, 45, (SELECT id FROM auth.users LIMIT 1));

-- ============================================================================
-- STEP 6: Create function to update updated_at timestamp
-- ============================================================================

CREATE OR REPLACE FUNCTION update_service_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- STEP 7: Create trigger for updated_at
-- ============================================================================

CREATE TRIGGER update_service_templates_updated_at
  BEFORE UPDATE ON public.service_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_service_templates_updated_at();

-- ============================================================================
-- STEP 8: Add comments for documentation
-- ============================================================================

COMMENT ON TABLE public.service_templates IS 'Pre-defined service templates with fixed prices and categories';
COMMENT ON COLUMN public.service_templates.name IS 'Service template name';
COMMENT ON COLUMN public.service_templates.category IS 'Service category (Hair, Nails, Facial, etc.)';
COMMENT ON COLUMN public.service_templates.description IS 'Service description';
COMMENT ON COLUMN public.service_templates.price IS 'Fixed price for this service';
COMMENT ON COLUMN public.service_templates.duration_minutes IS 'Expected duration in minutes';
COMMENT ON COLUMN public.service_templates.is_active IS 'Whether this service template is active and available for selection';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

SELECT 'Service templates table created successfully with sample data' as status;
