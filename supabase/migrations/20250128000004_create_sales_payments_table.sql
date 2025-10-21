-- Create sales_payments table for multiple payment methods support
-- This table stores individual payment methods for sales transactions

CREATE TABLE IF NOT EXISTS sales_payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sale_id UUID NOT NULL REFERENCES sales_transactions(id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'mobile_money', 'bank_transfer', 'other')),
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_sales_payments_sale_id ON sales_payments(sale_id);
CREATE INDEX IF NOT EXISTS idx_sales_payments_payment_method ON sales_payments(payment_method);
CREATE INDEX IF NOT EXISTS idx_sales_payments_created_at ON sales_payments(created_at);

-- Add RLS policies
ALTER TABLE sales_payments ENABLE ROW LEVEL SECURITY;

-- Policy to allow all authenticated users to view sales payments
CREATE POLICY "Allow all authenticated users to view sales payments" ON sales_payments
  FOR SELECT USING (auth.role() = 'authenticated');

-- Policy to allow all authenticated users to insert sales payments
CREATE POLICY "Allow all authenticated users to insert sales payments" ON sales_payments
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Policy to allow all authenticated users to update sales payments
CREATE POLICY "Allow all authenticated users to update sales payments" ON sales_payments
  FOR UPDATE USING (auth.role() = 'authenticated');

-- Policy to allow all authenticated users to delete sales payments
CREATE POLICY "Allow all authenticated users to delete sales payments" ON sales_payments
  FOR DELETE USING (auth.role() = 'authenticated');

-- Add comment explaining the table
COMMENT ON TABLE sales_payments IS 'Stores individual payment methods for sales transactions that use multiple payment methods';
COMMENT ON COLUMN sales_payments.sale_id IS 'Reference to the sales transaction';
COMMENT ON COLUMN sales_payments.payment_method IS 'The payment method used (cash, card, mobile_money, bank_transfer, other)';
COMMENT ON COLUMN sales_payments.amount IS 'The amount paid using this payment method';
COMMENT ON COLUMN sales_payments.created_by IS 'The user who created this payment record';
