-- Create the service_expenses table
CREATE TABLE public.service_expenses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id uuid REFERENCES public.services(id) ON DELETE CASCADE NOT NULL,
    expense_name TEXT NOT NULL,
    expense_description TEXT,
    amount DECIMAL(10,2) NOT NULL,
    expense_date DATE NOT NULL,
    category TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    created_by uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.service_expenses ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow authenticated users to view their service expenses" ON public.service_expenses
FOR SELECT TO authenticated USING (auth.uid() = created_by);

CREATE POLICY "Allow authenticated users to insert their service expenses" ON public.service_expenses
FOR INSERT TO authenticated WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Allow authenticated users to update their service expenses" ON public.service_expenses
FOR UPDATE TO authenticated USING (auth.uid() = created_by);

CREATE POLICY "Allow authenticated users to delete their service expenses" ON public.service_expenses
FOR DELETE TO authenticated USING (auth.uid() = created_by);

-- Enable Realtime for the service_expenses table
ALTER PUBLICATION supabase_realtime ADD TABLE public.service_expenses;

-- Set up trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.service_expenses
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add indexes for better performance
CREATE INDEX idx_service_expenses_service_id ON public.service_expenses(service_id);
CREATE INDEX idx_service_expenses_expense_date ON public.service_expenses(expense_date);
CREATE INDEX idx_service_expenses_category ON public.service_expenses(category);

-- Add comments for documentation
COMMENT ON TABLE public.service_expenses IS 'Expenses associated with specific services for budget management';
COMMENT ON COLUMN public.service_expenses.expense_name IS 'Name of the expense (e.g., "Hair Dye", "Shampoo", "Tools")';
COMMENT ON COLUMN public.service_expenses.expense_description IS 'Detailed description of the expense';
COMMENT ON COLUMN public.service_expenses.amount IS 'Cost of the expense (not included in customer bill)';
COMMENT ON COLUMN public.service_expenses.expense_date IS 'Date when the expense was incurred';
COMMENT ON COLUMN public.service_expenses.category IS 'Category of expense (e.g., "Materials", "Tools", "Supplies")';
