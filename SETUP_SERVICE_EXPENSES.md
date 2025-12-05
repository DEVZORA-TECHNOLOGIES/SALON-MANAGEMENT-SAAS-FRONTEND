# Service Expenses Setup Guide

This guide will help you set up the service expenses feature for budget and financial management.

## Database Setup

### Step 1: Create the Service Expenses Table

1. Open your Supabase project dashboard
2. Go to the SQL Editor
3. Copy and paste the entire contents of `create-service-expenses-table.sql`
4. Click "Run" to execute the SQL script

### Step 2: Verify Table Creation

1. Go to the Table Editor in Supabase
2. You should see a new table called `service_expenses`
3. Verify the following columns exist:
   - `id` (uuid, primary key)
   - `service_id` (uuid, foreign key to services table)
   - `expense_name` (text)
   - `expense_description` (text, nullable)
   - `amount` (decimal)
   - `expense_date` (date)
   - `category` (text, nullable)
   - `created_at` (timestamptz)
   - `updated_at` (timestamptz)
   - `created_by` (uuid, foreign key to auth.users)

## Features Overview

### What This Feature Does:

1. **Expense Tracking**: Record expenses associated with each service
2. **Budget Management**: Track costs for financial planning
3. **Service Details**: View expenses alongside service information
4. **Financial Reports**: Include expenses in financial analytics
5. **Category Management**: Organize expenses by category

### How It Works:

- When creating or editing a service, you can add multiple expenses
- Each expense has a name, description, amount, date, and category
- Expenses are linked to the specific service but are NOT included in the customer's bill
- Expenses are used for internal budget tracking and financial management
- All expenses are tracked with proper dates for accurate financial reporting

### Example Use Cases:

- **Hair Dye Service**: Record expenses for hair dye, developer, gloves, etc.
- **Manicure Service**: Track costs for nail polish, tools, sanitizers
- **Haircut Service**: Record expenses for styling products, tools, etc.
- **Facial Service**: Track costs for facial products, masks, equipment

## Usage Instructions

1. **Adding Expenses to Services**:
   - When creating a new service, use the "Add Expense" button
   - Fill in expense details (name, amount, date, category)
   - Add multiple expenses as needed

2. **Viewing Service Expenses**:
   - Go to the Services page
   - Click on any service to view details
   - Expenses will be displayed in the service details section

3. **Financial Management**:
   - Expenses are included in financial reports
   - Use the Dashboard to see expense vs revenue analysis
   - Track profitability by comparing service prices to expenses

## Categories

Common expense categories you might use:
- Materials (hair dye, nail polish, etc.)
- Tools (scissors, brushes, etc.)
- Supplies (gloves, towels, etc.)
- Equipment (dryers, chairs, etc.)
- Products (shampoos, conditioners, etc.)

## Security

- All expenses are protected by Row Level Security (RLS)
- Users can only see and manage their own expenses
- Expenses are automatically linked to the user who created them













