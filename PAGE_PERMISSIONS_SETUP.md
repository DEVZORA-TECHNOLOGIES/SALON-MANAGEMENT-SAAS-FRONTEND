# Page Permissions System Setup Guide

## Overview
This guide will help you set up a comprehensive page-level access control system that allows admins to grant or restrict access to specific pages for individual users.

## Features

### ✅ **Granular Page Control**
- Admins can grant/revoke access to any page for any user
- Set expiration dates for temporary access
- Control edit and delete permissions separately
- Real-time permission checking

### ✅ **User-Friendly Interface**
- Easy-to-use admin interface for managing permissions
- Visual indicators for access status
- Bulk permission management
- Search and filter capabilities

### ✅ **Flexible Access Model**
- Default permissions for new users
- Admin override capabilities
- Expiration date support
- Role-based fallbacks

## Step 1: Create Database Schema

1. Go to your Supabase dashboard: https://supabase.com/dashboard/project/iqresezwfcmldzaqzuhz
2. Navigate to **SQL Editor**
3. Copy and paste the entire contents of `create-page-permissions-system.sql`
4. Click **Run** to execute the script

## What This Creates

### ✅ **Database Tables**
- `page_permissions` - Defines all available pages
- `user_page_permissions` - Stores user-specific page access

### ✅ **Database Functions**
- `check_user_page_access()` - Checks if user can access a page
- `get_user_page_permissions()` - Gets all permissions for a user
- `grant_page_permission()` - Grants page access to a user
- `revoke_page_permission()` - Revokes page access from a user

### ✅ **Default Page Definitions**
- Dashboard, Services, Customers, Inventory, Alerts
- Workers, Admin Management, Financial Analytics
- Settings, Reports, Backup, System Logs

## Step 2: Verify Setup

After running the script, you should see:

1. **Page Permissions Table**: Contains all available pages
2. **User Page Permissions Table**: Contains user-specific permissions
3. **Default Permissions**: All existing users get default permissions
4. **Admin Interface**: New "Permissions" tab in Admin Management

## Step 3: Test the System

### **Admin Testing:**
1. Go to Admin Management → Permissions tab
2. Select a user to manage their permissions
3. Toggle access for different pages
4. Set expiration dates for temporary access
5. Save changes and verify they work

### **User Testing:**
1. Log in as a user with restricted permissions
2. Try to access pages you don't have permission for
3. Verify you see appropriate access denied messages
4. Test that allowed pages work normally

## How It Works

### **Permission Hierarchy:**
1. **Admin Role**: Has access to all pages by default
2. **User Role**: Has access to default user pages (services, customers, inventory, alerts)
3. **Custom Permissions**: Override default behavior for specific users

### **Access Control Flow:**
1. User tries to access a page
2. System checks `check_user_page_access()` function
3. If user is admin → Allow access
4. If user has custom permission → Use custom permission
5. If no custom permission → Use default role-based permission
6. If no access → Show access denied page

### **Permission Types:**
- **Access**: Can view the page
- **Edit**: Can modify data on the page
- **Delete**: Can delete data on the page

## Admin Interface Features

### **User Management:**
- Search and filter users
- View user status and role
- Click "Manage Permissions" for any user

### **Permission Management:**
- Toggle access for each page
- Set edit and delete permissions
- Set expiration dates
- Bulk operations (revoke all, save all)

### **Page Categories:**
- **Core**: Essential pages (services, customers, inventory)
- **Admin**: Administrative pages (workers, settings, analytics)
- **Reports**: Reporting and analytics pages

## Default Permissions

### **Admin Users:**
- ✅ Access to all pages
- ✅ Edit and delete permissions on all pages
- ✅ No expiration dates

### **Regular Users:**
- ✅ Services, Periodic Services, Customers, Inventory, Alerts
- ❌ Dashboard, Workers, Admin Management, Financial Analytics, Settings
- ✅ Edit permissions on their accessible pages
- ❌ Delete permissions (except on their own data)

## Customizing Permissions

### **Grant Access:**
1. Go to Admin Management → Permissions
2. Select a user
3. Toggle "Access" for desired pages
4. Set expiration date if needed
5. Save changes

### **Revoke Access:**
1. Select the user
2. Toggle "Access" off for the page
3. Or click "Revoke All" to remove all custom permissions
4. Save changes

### **Temporary Access:**
1. Grant access to a page
2. Set an expiration date
3. User will lose access after the date
4. Perfect for temporary projects or training

## Troubleshooting

### **If Pages Don't Load:**
1. Check if the page permissions system is set up
2. Verify the user has permission for that page
3. Check browser console for errors
4. Ensure the database functions are working

### **If Admin Can't Manage Permissions:**
1. Verify the user has admin role
2. Check if the PagePermissionsManager component is loaded
3. Ensure database permissions are correct

### **If Permissions Don't Save:**
1. Check database connection
2. Verify the grant_page_permission function exists
3. Check for RLS policy conflicts

## Benefits

- **Security**: Granular control over who can access what
- **Flexibility**: Easy to grant temporary or permanent access
- **Audit Trail**: Track who granted permissions and when
- **User Experience**: Clear access denied messages
- **Administration**: Easy-to-use interface for managing permissions

The page permissions system is now fully functional and ready to use!













