-- Complete fix for cart checkout to use unified transactions
-- Run this in Supabase SQL Editor

-- 1. Drop existing function if it exists
DROP FUNCTION IF EXISTS public.process_cart_checkout(UUID, TEXT, TEXT, JSONB, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.process_cart_checkout(TEXT, TEXT, TEXT, TEXT, JSONB, UUID);

-- 2. Ensure sales_transactions table exists
CREATE TABLE IF NOT EXISTS public.sales_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'mobile_money', 'bank_transfer')),
  reference_number TEXT,
  total_amount DECIMAL(10,2) NOT NULL,
  items_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'cancelled', 'refunded')),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 3. Ensure sales_items table exists
CREATE TABLE IF NOT EXISTS public.sales_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES public.sales_transactions(id) ON DELETE CASCADE NOT NULL,
  inventory_item_id UUID REFERENCES public.inventory_items(id) NOT NULL,
  item_name TEXT NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  quantity INTEGER NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 4. Create the correct process_cart_checkout function
CREATE OR REPLACE FUNCTION public.process_cart_checkout(
  p_created_by UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::jsonb,
  p_payment_method TEXT DEFAULT 'cash',
  p_reference_number TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_sale_id UUID;
  v_item JSONB;
  v_total_amount DECIMAL(10,2) := 0;
  v_items_count INTEGER := 0;
  v_inventory_item_id UUID;
  v_quantity INTEGER;
  v_unit_price DECIMAL(10,2);
  v_item_name TEXT;
  v_current_stock INTEGER;
  v_transaction_id UUID;
  v_sales_item_id UUID;
BEGIN
  -- Validate input
  IF p_customer_name IS NULL OR p_customer_name = '' THEN
    RAISE EXCEPTION 'Customer name is required';
  END IF;
  
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart items cannot be empty';
  END IF;
  
  -- Calculate total and validate stock
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_inventory_item_id := (v_item->>'id')::UUID;
    v_quantity := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'unit_price')::DECIMAL(10,2);
    v_item_name := v_item->>'name';
    
    -- Check stock availability
    SELECT current_stock INTO v_current_stock
    FROM public.inventory_items
    WHERE id = v_inventory_item_id;
    
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Inventory item not found: %', v_inventory_item_id;
    END IF;
    
    IF v_current_stock < v_quantity THEN
      RAISE EXCEPTION 'Insufficient stock for item "%". Required: %, Available: %', 
        v_item_name, v_quantity, v_current_stock;
    END IF;
    
    v_total_amount := v_total_amount + (v_unit_price * v_quantity);
    v_items_count := v_items_count + v_quantity;
  END LOOP;
  
  -- Create ONE sales transaction for all items
  INSERT INTO public.sales_transactions (
    customer_name,
    customer_phone,
    payment_method,
    reference_number,
    total_amount,
    items_count,
    created_by
  ) VALUES (
    p_customer_name,
    p_customer_phone,
    p_payment_method,
    p_reference_number,
    v_total_amount,
    v_items_count,
    p_created_by
  ) RETURNING id INTO v_sale_id;
  
  -- Process each item and link to the single sales transaction
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_inventory_item_id := (v_item->>'id')::UUID;
    v_quantity := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'unit_price')::DECIMAL(10,2);
    v_item_name := v_item->>'name';
    
    -- Create sales item record (linked to the single sale)
    INSERT INTO public.sales_items (
      sale_id,
      inventory_item_id,
      item_name,
      unit_price,
      quantity,
      total_price
    ) VALUES (
      v_sale_id,  -- All items link to the same sale_id
      v_inventory_item_id,
      v_item_name,
      v_unit_price,
      v_quantity,
      v_unit_price * v_quantity
    ) RETURNING id INTO v_sales_item_id;
    
    -- Create inventory transaction for stock tracking
    INSERT INTO public.inventory_transactions (
      item_id,
      transaction_type,
      quantity,
      unit_price,
      total_amount,
      reason,
      reference_number,
      created_by
    ) VALUES (
      v_inventory_item_id,
      'stock_out',
      v_quantity,
      v_unit_price,
      v_unit_price * v_quantity,
      'Sale to ' || p_customer_name,
      COALESCE(p_reference_number, 'SALE-' || v_sale_id),
      p_created_by
    ) RETURNING id INTO v_transaction_id;
    
    -- Update inventory stock
    UPDATE public.inventory_items 
    SET current_stock = current_stock - v_quantity
    WHERE id = v_inventory_item_id;
  END LOOP;
  
  -- Return success result
  RETURN jsonb_build_object(
    'success', true,
    'sale_id', v_sale_id,
    'total_amount', v_total_amount,
    'items_count', v_items_count,
    'message', 'Sale completed successfully'
  );
  
EXCEPTION
  WHEN OTHERS THEN
    -- Return error result
    RETURN jsonb_build_object(
      'success', false,
      'error', SQLERRM,
      'message', 'Failed to process cart checkout'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.process_cart_checkout(UUID, TEXT, TEXT, JSONB, TEXT, TEXT) TO authenticated;

-- 6. Enable RLS on the tables
ALTER TABLE public.sales_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_items ENABLE ROW LEVEL SECURITY;

-- 7. Create RLS policies
DROP POLICY IF EXISTS "Users can view their own sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Users can insert their own sales" ON public.sales_transactions;
DROP POLICY IF EXISTS "Users can view their own sales items" ON public.sales_items;
DROP POLICY IF EXISTS "Users can insert their own sales items" ON public.sales_items;

CREATE POLICY "Users can view their own sales" ON public.sales_transactions
  FOR SELECT USING (auth.uid() = created_by);

CREATE POLICY "Users can insert their own sales" ON public.sales_transactions
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can view their own sales items" ON public.sales_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sales_transactions 
      WHERE id = sale_id AND created_by = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own sales items" ON public.sales_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sales_transactions 
      WHERE id = sale_id AND created_by = auth.uid()
    )
  );

-- 8. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_sales_transactions_created_by ON public.sales_transactions(created_by);
CREATE INDEX IF NOT EXISTS idx_sales_transactions_created_at ON public.sales_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_sales_transactions_customer_name ON public.sales_transactions(customer_name);
CREATE INDEX IF NOT EXISTS idx_sales_items_sale_id ON public.sales_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_sales_items_inventory_item_id ON public.sales_items(inventory_item_id);

-- 9. Test the function
SELECT 'Function created successfully' as status;

-- 10. Verify the function exists
SELECT routine_name, routine_type, specific_name
FROM information_schema.routines 
WHERE routine_name = 'process_cart_checkout' 
AND routine_schema = 'public';
