# Sessions Tracking Setup Guide

This guide will help you set up the sessions tracking feature for your Periodic Services.

## Prerequisites

Make sure you have already:
1. ✅ Created the `periodic_services` table
2. ✅ Added the missing columns (`duration_type`, `duration_value`, `frequency_per_period`)

## Step 1: Create the Sessions Table

1. Go to your Supabase dashboard: https://supabase.com/dashboard/project/iqresezwfcmldzaqzuhz
2. Navigate to **SQL Editor**
3. Copy and paste the entire contents of `create-sessions-table.sql`
4. Click **Run** to execute the script

## Step 2: Add Missing Columns to Periodic Services

If you haven't already done this:

1. In the same SQL Editor, copy and paste the contents of `add-missing-periodic-services-columns.sql`
2. Click **Run** to execute the script

## What the Sessions Table Does

The sessions table will:

- **Track Individual Sessions**: Each session within a periodic service is stored separately
- **Store Session Status**: Track whether each session is pending, completed, missed, or cancelled
- **Record Completion Times**: Automatically timestamp when sessions are completed
- **Allow Notes**: Add optional notes for each session
- **Maintain Data Integrity**: Uses foreign keys and constraints to ensure data consistency

## Features You'll Get

### ✅ Real Session Tracking
- Sessions are now stored in the database
- Status changes are permanently saved
- You can see actual completion rates

### ✅ Automatic Session Creation
- When you create a new periodic service, all sessions are automatically created
- Sessions are generated based on your frequency and duration settings

### ✅ Persistent Status Updates
- Marking sessions as completed/missed now saves to the database
- Status changes persist across page refreshes
- You can track customer attendance patterns over time

### ✅ Customer-Specific Views
- Filter sessions by specific customers
- Click customer names to view their session history
- See completion statistics for each customer

## How It Works

1. **Create Periodic Service**: When you create a new periodic service, the system automatically creates all scheduled sessions in the database

2. **View Sessions**: Go to the Sessions tab to see all sessions for all customers, or filter by a specific customer

3. **Update Status**: Click the checkmark (✓) to mark a session as completed, or the X to mark it as missed

4. **Track Progress**: See real-time statistics showing completed, missed, and pending sessions

## Troubleshooting

### If you get errors about missing columns:
- Run the `add-missing-periodic-services-columns.sql` script first

### If sessions aren't being created:
- Make sure the `sessions` table was created successfully
- Check that your periodic service has valid start/end dates and frequency settings

### If status updates aren't working:
- Verify the sessions table exists and has the correct structure
- Check the browser console for any error messages

## Next Steps

After running both SQL scripts:

1. **Refresh your application** - The sessions tracking should now work properly
2. **Create a test periodic service** - Try creating a new service to see sessions being generated
3. **Test session updates** - Mark some sessions as completed or missed to verify the functionality

The sessions tracking feature is now fully functional and will help you monitor customer attendance and service completion rates!













