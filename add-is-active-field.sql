-- =====================================================
-- Add is_active field to profiles table
-- =====================================================
-- This script adds the missing is_active field to the profiles table
-- Run this in your Supabase SQL Editor
-- =====================================================

-- 1. Add is_active field to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- 2. Add last_login field for better user management
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS last_login TIMESTAMP WITH TIME ZONE;

-- 3. Update existing users to be active by default
UPDATE public.profiles 
SET is_active = true 
WHERE is_active IS NULL;

-- 4. Add RLS policy for updating user status (admin only)
DROP POLICY IF EXISTS "Admins can update user status" ON public.profiles;
CREATE POLICY "Admins can update user status" ON public.profiles
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role = 'admin'
    )
  );

-- 5. Grant necessary permissions
GRANT UPDATE ON public.profiles TO authenticated;

-- 6. Verify the changes
SELECT 
  column_name, 
  data_type, 
  is_nullable, 
  column_default
FROM information_schema.columns 
WHERE table_name = 'profiles' 
AND table_schema = 'public'
ORDER BY ordinal_position;
