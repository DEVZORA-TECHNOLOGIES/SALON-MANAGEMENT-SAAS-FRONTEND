-- Verify and fix the process_cart_checkout function
-- Run this in Supabase SQL Editor

-- First, drop the existing function if it exists
DROP FUNCTION IF EXISTS public.process_cart_checkout(UUID, TEXT, TEXT, JSONB, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.process_cart_checkout(TEXT, TEXT, TEXT, TEXT, JSONB, UUID);

-- Create the correct function with proper parameter order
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
  v_new_stock INTEGER;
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
  
  -- Create sales transaction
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
  
  -- Process each item
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_inventory_item_id := (v_item->>'id')::UUID;
    v_quantity := (v_item->>'quantity')::INTEGER;
    v_unit_price := (v_item->>'unit_price')::DECIMAL(10,2);
    v_item_name := v_item->>'name';
    
    -- Create sales item record
    INSERT INTO public.sales_items (
      sale_id,
      inventory_item_id,
      item_name,
      unit_price,
      quantity,
      total_price
    ) VALUES (
      v_sale_id,
      v_inventory_item_id,
      v_item_name,
      v_unit_price,
      v_quantity,
      v_unit_price * v_quantity
    ) RETURNING id INTO v_sales_item_id;
    
    -- Create inventory transaction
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
    
    -- Log successful processing
    RAISE NOTICE 'Processed item: % x % = %', v_item_name, v_quantity, v_unit_price * v_quantity;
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

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.process_cart_checkout(UUID, TEXT, TEXT, JSONB, TEXT, TEXT) TO authenticated;

-- Verify the function exists
SELECT routine_name, routine_type, specific_name
FROM information_schema.routines 
WHERE routine_name = 'process_cart_checkout' 
AND routine_schema = 'public';












