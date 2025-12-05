# Setup Periodic Services Database Table

## Step 1: Create the Database Table

1. Go to your Supabase dashboard: https://supabase.com/dashboard/project/iqresezwfcmldzaqzuhz
2. Navigate to the **SQL Editor** (left sidebar)
3. Click **"New Query"**
4. Copy and paste the entire content from `create-periodic-services-table.sql`
5. Click **"Run"** to execute the script

## Step 2: Verify the Table was Created

1. Go to **Table Editor** in your Supabase dashboard
2. You should see a new table called `periodic_services`
3. The table should have all the required columns and relationships

## Step 3: Test the Periodic Services Page

1. Go back to your application
2. Navigate to **Periodic Services** in the sidebar
3. Try creating a new periodic service
4. All actions (create, edit, delete, mark complete) should now work

## What the Script Creates:

- **periodic_services table** with all required fields
- **Indexes** for better performance
- **Row Level Security (RLS)** policies
- **Triggers** for automatic timestamp updates
- **Real-time subscriptions** support

## Troubleshooting:

If you get errors when running the script:
1. Make sure you're in the correct Supabase project
2. Check that the `customers` table already exists
3. Verify you have the correct permissions

The Periodic Services feature will work perfectly once the database table is created!













