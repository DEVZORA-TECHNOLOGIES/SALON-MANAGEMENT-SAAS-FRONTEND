-- =====================================================
-- Life Care Salon Management System - Complete Database Setup
-- =====================================================
-- This script creates all necessary tables, policies, and functions
-- for the Life Care Salon Management System
-- 
-- Run this script in your Supabase SQL Editor
-- Project: iqresezwfcmldzaqzuhz
-- =====================================================

-- 1. Create user roles enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- 2. Create profiles table for user management
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 3. Create customers table
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  hair_type TEXT,
  style_preference TEXT,
  notes TEXT,
  is_vip BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 4. Create services table
CREATE TABLE public.services (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  service_category TEXT NOT NULL,
  service_price NUMERIC NOT NULL DEFAULT 0,
  staff_member_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  date_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  notes TEXT,
  commission_rate DECIMAL(5,2) DEFAULT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 5. Create products table (different from inventory - these are products used in services)
CREATE TABLE public.products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_price NUMERIC NOT NULL DEFAULT 0,
  description TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 6. Create service_products junction table (products used in a service)
CREATE TABLE public.service_products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1,
  price_per_unit NUMERIC NOT NULL DEFAULT 0,
  total_price NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 7. Create workers table
CREATE TABLE public.workers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  salary DECIMAL(10,2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  phone TEXT,
  email TEXT,
  hire_date DATE NOT NULL DEFAULT CURRENT_DATE,
  commission_rate DECIMAL(5,2) DEFAULT 10.0,
  payment_type TEXT DEFAULT 'monthly' CHECK (payment_type IN ('monthly', 'commission')),
  total_earnings DECIMAL(10,2) DEFAULT 0,
  current_month_earnings DECIMAL(10,2) DEFAULT 0,
  services_performed INTEGER DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 8. Create worker attendance table
CREATE TABLE public.worker_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID REFERENCES public.workers(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_time TIME,
  check_out_time TIME,
  status TEXT NOT NULL DEFAULT 'absent' CHECK (status IN ('present', 'absent', 'late', 'half_day')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(worker_id, date)
);

-- 9. Create worker schedules table
CREATE TABLE public.worker_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID REFERENCES public.workers(id) ON DELETE CASCADE NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_working_day BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(worker_id, day_of_week)
);

-- 10. Create inventory categories table
CREATE TABLE public.inventory_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 11. Create inventory items table
CREATE TABLE public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category_id UUID REFERENCES public.inventory_categories(id) ON DELETE SET NULL,
  current_stock INTEGER NOT NULL DEFAULT 0,
  min_stock_level INTEGER NOT NULL DEFAULT 10,
  max_stock_level INTEGER NOT NULL DEFAULT 100,
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  expiry_date DATE,
  supplier TEXT,
  barcode TEXT UNIQUE,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 12. Create inventory transactions table
CREATE TABLE public.inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID REFERENCES public.inventory_items(id) ON DELETE CASCADE NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('stock_in', 'stock_out', 'adjustment')),
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10,2),
  total_amount DECIMAL(10,2),
  reason TEXT,
  reference_number TEXT,
  transaction_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 13. Create expenses table for financial tracking
CREATE TABLE public.expenses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    date DATE NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 14. Create alerts table
CREATE TABLE public.alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('low_stock', 'out_of_stock', 'expiring_soon', 'salary_due', 'shift_reminder')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'error', 'success')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  entity_id UUID,
  entity_type TEXT,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =====================================================
-- ENABLE ROW LEVEL SECURITY (RLS)
-- =====================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- CREATE SECURITY FUNCTIONS
-- =====================================================

-- Create security definer function to check user role
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS app_role AS $$
  SELECT role FROM public.profiles WHERE user_id = _user_id;
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Create function to update updated_at columns
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'),
    CASE 
      WHEN NEW.email = 'devzoratech@gmail.com' THEN 'admin'::app_role
      ELSE 'user'::app_role
    END
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- CREATE ROW LEVEL SECURITY POLICIES
-- =====================================================

-- Profiles policies
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
USING (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Allow profile creation for new users"
ON public.profiles FOR INSERT
WITH CHECK (true);

-- Customers policies (all users can see all customers for collaboration)
CREATE POLICY "All authenticated users can view all customers"
ON public.customers FOR SELECT
TO authenticated USING (true);

CREATE POLICY "All authenticated users can create customers"
ON public.customers FOR INSERT
TO authenticated WITH CHECK (created_by = auth.uid());

CREATE POLICY "All authenticated users can update customers"
ON public.customers FOR UPDATE
TO authenticated USING (true);

CREATE POLICY "Admins can delete customers"
ON public.customers FOR DELETE
USING (public.get_user_role(auth.uid()) = 'admin');

-- Services policies (users see only their own services)
CREATE POLICY "Users can view their own services"
ON public.services FOR SELECT
USING (created_by = auth.uid());

CREATE POLICY "Users can create services"
ON public.services FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update their own services"
ON public.services FOR UPDATE
USING (created_by = auth.uid());

CREATE POLICY "Admins can manage all services"
ON public.services FOR ALL
USING (get_user_role(auth.uid()) = 'admin'::app_role);

-- Products policies
CREATE POLICY "Authenticated users can view products"
ON public.products FOR SELECT
USING (true);

CREATE POLICY "Users can create products"
ON public.products FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update their own products"
ON public.products FOR UPDATE
USING (created_by = auth.uid());

CREATE POLICY "Admins can manage all products"
ON public.products FOR ALL
USING (get_user_role(auth.uid()) = 'admin'::app_role);

-- Service products policies
CREATE POLICY "Users can view service products for their services"
ON public.service_products FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.services 
    WHERE services.id = service_products.service_id 
    AND (services.created_by = auth.uid() OR get_user_role(auth.uid()) = 'admin'::app_role)
  )
);

CREATE POLICY "Users can create service products for their services"
ON public.service_products FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.services 
    WHERE services.id = service_products.service_id 
    AND (services.created_by = auth.uid() OR get_user_role(auth.uid()) = 'admin'::app_role)
  )
);

CREATE POLICY "Users can update service products for their services"
ON public.service_products FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.services 
    WHERE services.id = service_products.service_id 
    AND (services.created_by = auth.uid() OR get_user_role(auth.uid()) = 'admin'::app_role)
  )
);

CREATE POLICY "Users can delete service products for their services"
ON public.service_products FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.services 
    WHERE services.id = service_products.service_id 
    AND (services.created_by = auth.uid() OR get_user_role(auth.uid()) = 'admin'::app_role)
  )
);

-- Workers policies
CREATE POLICY "Admins can manage all workers"
ON public.workers FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Users can view workers"
ON public.workers FOR SELECT
TO authenticated USING (true);

-- Worker attendance policies
CREATE POLICY "Admins can manage all attendance"
ON public.worker_attendance FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Users can manage their own attendance entries"
ON public.worker_attendance FOR ALL
USING (created_by = auth.uid());

-- Worker schedules policies
CREATE POLICY "Admins can manage all schedules"
ON public.worker_schedules FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Users can view schedules"
ON public.worker_schedules FOR SELECT
TO authenticated USING (true);

-- Inventory categories policies
CREATE POLICY "Authenticated users can view categories"
ON public.inventory_categories FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Admins can manage categories"
ON public.inventory_categories FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

-- Inventory items policies
CREATE POLICY "Authenticated users can view inventory"
ON public.inventory_items FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Admins can manage inventory"
ON public.inventory_items FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "Users can create inventory items"
ON public.inventory_items FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update inventory items they created"
ON public.inventory_items FOR UPDATE
USING (created_by = auth.uid());

-- Inventory transactions policies
CREATE POLICY "Authenticated users can view transactions"
ON public.inventory_transactions FOR SELECT
TO authenticated USING (true);

CREATE POLICY "Users can create transactions"
ON public.inventory_transactions FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Admins can manage all transactions"
ON public.inventory_transactions FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin');

-- Expenses policies
CREATE POLICY "Users can view their own expenses"
ON public.expenses FOR SELECT
USING (auth.uid() = created_by);

CREATE POLICY "Users can insert their own expenses"
ON public.expenses FOR INSERT
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update their own expenses"
ON public.expenses FOR UPDATE
USING (auth.uid() = created_by);

CREATE POLICY "Users can delete their own expenses"
ON public.expenses FOR DELETE
USING (auth.uid() = created_by);

-- Alerts policies
CREATE POLICY "All authenticated users can view alerts"
ON public.alerts FOR SELECT
TO authenticated USING (true);

CREATE POLICY "System can create alerts"
ON public.alerts FOR INSERT
TO authenticated WITH CHECK (true);

CREATE POLICY "Users can mark alerts as read"
ON public.alerts FOR UPDATE
TO authenticated USING (true);

-- =====================================================
-- CREATE TRIGGERS
-- =====================================================

-- Create triggers for updated_at columns
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_workers_updated_at
  BEFORE UPDATE ON public.workers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_worker_schedules_updated_at
  BEFORE UPDATE ON public.worker_schedules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_inventory_items_updated_at
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create trigger for new user registration
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================
-- CREATE INDEXES FOR PERFORMANCE
-- =====================================================

-- Workers indexes
CREATE INDEX IF NOT EXISTS idx_workers_payment_type ON public.workers(payment_type);
CREATE INDEX IF NOT EXISTS idx_workers_commission_rate ON public.workers(commission_rate);

-- Services indexes
CREATE INDEX IF NOT EXISTS idx_services_commission_rate ON public.services(commission_rate);

-- Expenses indexes
CREATE INDEX IF NOT EXISTS idx_expenses_created_by ON public.expenses(created_by);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON public.expenses(category);

-- =====================================================
-- ENABLE REALTIME FOR ALL TABLES
-- =====================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.customers;
ALTER PUBLICATION supabase_realtime ADD TABLE public.services;
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.service_products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.workers;
ALTER PUBLICATION supabase_realtime ADD TABLE public.worker_attendance;
ALTER PUBLICATION supabase_realtime ADD TABLE public.worker_schedules;
ALTER PUBLICATION supabase_realtime ADD TABLE public.inventory_categories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.inventory_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.inventory_transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses;
ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;

-- =====================================================
-- SET REPLICA IDENTITY FOR REALTIME UPDATES
-- =====================================================

ALTER TABLE public.profiles REPLICA IDENTITY FULL;
ALTER TABLE public.customers REPLICA IDENTITY FULL;
ALTER TABLE public.services REPLICA IDENTITY FULL;
ALTER TABLE public.products REPLICA IDENTITY FULL;
ALTER TABLE public.service_products REPLICA IDENTITY FULL;
ALTER TABLE public.workers REPLICA IDENTITY FULL;
ALTER TABLE public.worker_attendance REPLICA IDENTITY FULL;
ALTER TABLE public.worker_schedules REPLICA IDENTITY FULL;
ALTER TABLE public.inventory_categories REPLICA IDENTITY FULL;
ALTER TABLE public.inventory_items REPLICA IDENTITY FULL;
ALTER TABLE public.inventory_transactions REPLICA IDENTITY FULL;
ALTER TABLE public.expenses REPLICA IDENTITY FULL;
ALTER TABLE public.alerts REPLICA IDENTITY FULL;

-- =====================================================
-- GRANT PERMISSIONS
-- =====================================================

GRANT ALL ON public.profiles TO authenticated;
GRANT ALL ON public.customers TO authenticated;
GRANT ALL ON public.services TO authenticated;
GRANT ALL ON public.products TO authenticated;
GRANT ALL ON public.service_products TO authenticated;
GRANT ALL ON public.workers TO authenticated;
GRANT ALL ON public.worker_attendance TO authenticated;
GRANT ALL ON public.worker_schedules TO authenticated;
GRANT ALL ON public.inventory_categories TO authenticated;
GRANT ALL ON public.inventory_items TO authenticated;
GRANT ALL ON public.inventory_transactions TO authenticated;
GRANT ALL ON public.expenses TO authenticated;
GRANT ALL ON public.alerts TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;

-- =====================================================
-- SETUP COMPLETE
-- =====================================================

-- Add comments for documentation
COMMENT ON TABLE public.profiles IS 'User profiles with role-based access control';
COMMENT ON TABLE public.customers IS 'Customer database for salon management';
COMMENT ON TABLE public.services IS 'Service records with commission tracking';
COMMENT ON TABLE public.products IS 'Products used in salon services';
COMMENT ON TABLE public.service_products IS 'Junction table linking services to products';
COMMENT ON TABLE public.workers IS 'Staff management with dual payment system';
COMMENT ON TABLE public.inventory_items IS 'Inventory tracking with stock levels';
COMMENT ON TABLE public.expenses IS 'Financial expense tracking';

-- Success message
DO $$
BEGIN
    RAISE NOTICE '✅ Life Care Salon Management System database setup completed successfully!';
    RAISE NOTICE '📊 Created 13 tables with Row Level Security enabled';
    RAISE NOTICE '🔐 Configured role-based access control (admin/user)';
    RAISE NOTICE '⚡ Enabled realtime updates for all tables';
    RAISE NOTICE '🎯 Ready for application deployment!';
END $$;
