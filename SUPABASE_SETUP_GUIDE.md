# 🚀 Supabase Setup Guide for New Client

This guide will help you set up a new Supabase project for the Life Care Salon Management System.

## 📋 Prerequisites

- Supabase account (create one at [supabase.com](https://supabase.com))
- Node.js installed on your system
- Git (for version control)

## 🗄️ Step 1: Create New Supabase Project

1. **Go to Supabase Dashboard**
   - Visit [supabase.com](https://supabase.com)
   - Sign in to your account

2. **Create New Project**
   - Click "New Project"
   - Choose your organization
   - Enter project details:
     - **Name**: `life-care-salon` (or your preferred name)
     - **Database Password**: Generate a strong password
     - **Region**: Choose closest to your location
   - Click "Create new project"

3. **Wait for Setup**
   - Project creation takes 2-3 minutes
   - You'll see a progress indicator

## 🔑 Step 2: Get Project Credentials

1. **Go to Project Settings**
   - In your new project dashboard
   - Click "Settings" in the left sidebar
   - Click "API" tab

2. **Copy Credentials**
   - **Project URL**: Copy the URL (looks like `https://xxxxx.supabase.co`)
   - **Anon Key**: Copy the `anon` `public` key

## ⚙️ Step 3: Configure Environment Variables

1. **Create Environment File**
   ```bash
   cp env.example .env.local
   ```

2. **Edit .env.local**
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

3. **Replace Placeholder Values**
   - Replace `your-project-id` with your actual project ID
   - Replace `your-supabase-anon-key` with your actual anon key

## 🗃️ Step 4: Set Up Database Schema

1. **Go to SQL Editor**
   - In your Supabase dashboard
   - Click "SQL Editor" in the left sidebar

2. **Run Migration Scripts**
   - Copy and paste the contents of each file in `supabase/migrations/` folder
   - Run them in order (they're numbered by date)
   - Start with the earliest date first

3. **Verify Tables Created**
   - Go to "Table Editor"
   - You should see these tables:
     - `profiles`
     - `customers`
     - `services`
     - `inventory_items`
     - `inventory_transactions`
     - `workers`
     - `expenses`
     - `alerts`

## 🔐 Step 5: Configure Authentication

1. **Go to Authentication Settings**
   - Click "Authentication" in the left sidebar
   - Click "Settings" tab

2. **Configure Email Settings**
   - **Site URL**: Set to your domain (e.g., `https://yourdomain.com`)
   - **Redirect URLs**: Add your domain URLs
   - **Email Templates**: Customize if needed

3. **Enable Email Authentication**
   - Make sure "Enable email confirmations" is ON
   - Configure SMTP settings if you have custom email service

## 👤 Step 6: Create Admin User

1. **Go to Authentication > Users**
   - Click "Add user" button
   - Enter admin email: `devzoratech@gmail.com`
   - Set a strong password
   - Click "Create user"

2. **Verify Email** (if email confirmation is enabled)
   - Check the admin user's email
   - Click the verification link

3. **Update User Role**
   - Go to "Table Editor" > `profiles`
   - Find the admin user
   - Set `role` to `admin`

## 🛡️ Step 7: Verify Row Level Security

1. **Check RLS Policies**
   - Go to "Authentication" > "Policies"
   - Verify all tables have RLS enabled
   - Check that policies are properly configured

2. **Test Data Access**
   - Try creating a test user
   - Verify they can only access their own data
   - Test admin access to all data

## 🚀 Step 8: Start the Application

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Start Development Server**
   ```bash
   npm run dev
   ```

3. **Test the Application**
   - Open `http://localhost:5173`
   - Try logging in with the admin account
   - Test creating customers, services, and inventory items

## 🔧 Troubleshooting

### Common Issues

1. **"Missing Supabase environment variables"**
   - Check that `.env.local` exists and has correct values
   - Restart the development server

2. **"Invalid API key"**
   - Verify you copied the correct anon key
   - Check for extra spaces or characters

3. **"Database connection failed"**
   - Verify the project URL is correct
   - Check that your Supabase project is active

4. **"RLS policy violation"**
   - Ensure all migration scripts ran successfully
   - Check that RLS policies are properly configured

### Getting Help

- **Supabase Documentation**: [supabase.com/docs](https://supabase.com/docs)
- **Community Support**: [github.com/supabase/supabase/discussions](https://github.com/supabase/supabase/discussions)
- **Devzora Technologies Support**: info@devzoratech.com

## ✅ Verification Checklist

- [ ] Supabase project created
- [ ] Environment variables configured
- [ ] Database schema migrated
- [ ] Authentication configured
- [ ] Admin user created
- [ ] RLS policies verified
- [ ] Application starts successfully
- [ ] Login works with admin account
- [ ] Can create customers and services
- [ ] Inventory management works

## 🎉 Next Steps

Once everything is working:

1. **Customize Branding**: Update colors, logos, and text for your client
2. **Configure Domain**: Set up custom domain and SSL
3. **Backup Strategy**: Set up regular database backups
4. **User Training**: Train your client's staff on using the system
5. **Go Live**: Deploy to production environment

---

**Need Help?** Contact Devzora Technologies at info@devzoratech.com for professional setup assistance.
