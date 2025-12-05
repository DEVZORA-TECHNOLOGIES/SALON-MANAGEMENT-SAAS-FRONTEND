# User Signup Issue - Debugging Guide

## Problem
Getting "Database error saving new user" when trying to sign up a new user.

## Root Cause
The issue is likely with the `handle_new_user()` trigger function that automatically creates a profile when a new user signs up.

## Solution Steps

### 1. Run the Fix Script
Execute the `fix-user-signup.sql` script in your Supabase SQL Editor. This will:
- Recreate the `handle_new_user()` function with better error handling
- Ensure the `profiles` table exists with correct structure
- Set up proper RLS policies
- Grant necessary permissions

### 2. Check Supabase Auth Settings
In your Supabase dashboard:
1. Go to Authentication > Settings
2. Check "Enable email confirmations" - this should be ON
3. Check "Enable phone confirmations" - this should be OFF
4. Verify the site URL is set to `http://localhost:8080`

### 3. Check Database Tables
After running the fix script, verify these tables exist:
- `auth.users` (Supabase managed)
- `public.profiles` (should be created by our script)
- `public.app_role` enum (should be created by our script)

### 4. Test Signup Process
1. Try signing up with a new email
2. Check the browser console for any errors
3. Check the Supabase logs in the dashboard

### 5. Common Issues and Solutions

#### Issue: "relation 'public.profiles' does not exist"
**Solution**: Run the fix script - it will create the table

#### Issue: "type 'app_role' does not exist"
**Solution**: Run the fix script - it will create the enum

#### Issue: "permission denied for table profiles"
**Solution**: The fix script includes proper RLS policies and permissions

#### Issue: "function handle_new_user() does not exist"
**Solution**: The fix script recreates the function

### 6. Manual Profile Creation (if needed)
If the trigger still fails, you can manually create profiles for existing users:

```sql
-- Check for users without profiles
SELECT u.id, u.email, u.raw_user_meta_data
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.user_id
WHERE p.id IS NULL;

-- Manually create profile for a specific user
INSERT INTO public.profiles (user_id, email, full_name, role)
VALUES (
  'USER_ID_HERE',
  'user@example.com',
  'User Name',
  'user'::app_role
);
```

### 7. Verify Fix
After running the fix script:
1. Try signing up with a new email
2. Check that a profile is created in the `public.profiles` table
3. Verify the user can log in successfully

## Additional Debugging
If issues persist, check:
1. Supabase project logs in the dashboard
2. Browser network tab for failed requests
3. Console errors in the browser
4. Database logs in Supabase













