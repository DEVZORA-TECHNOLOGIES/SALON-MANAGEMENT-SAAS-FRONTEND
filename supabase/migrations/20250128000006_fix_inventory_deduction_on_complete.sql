-- Fix inventory deduction when services are completed
-- This migration ensures that inventory is properly consumed when services are marked as complete

-- Drop existing triggers and functions to avoid conflicts
DROP TRIGGER IF EXISTS trigger_service_completion ON public.services;
DROP FUNCTION IF EXISTS public.service_completion_trigger();
DROP FUNCTION IF EXISTS public.deduct_inventory_for_service(UUID, UUID);

-- Create clean inventory deduction function
CREATE OR REPLACE FUNCTION public.deduct_inventory_for_service(
  p_service_id UUID,
  p_created_by UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_product_record RECORD;
  v_new_stock INTEGER;
  v_service_record RECORD;
BEGIN
  -- Get service details
  SELECT * INTO v_service_record 
  FROM public.services 
  WHERE id = p_service_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service not found: %', p_service_id;
  END IF;
  
  -- Check if service is completed
  IF v_service_record.status != 'completed' THEN
    RAISE EXCEPTION 'Service must be completed to deduct inventory';
  END IF;
  
  -- Process each product used in the service
  FOR v_product_record IN 
    SELECT 
      sp.inventory_item_id,
      sp.quantity,
      sp.price_per_unit,
      COALESCE(sp.total_price, sp.quantity * sp.price_per_unit) as total_price,
      ii.name as item_name,
      ii.current_stock,
      ii.min_stock_level
    FROM public.service_products sp
    JOIN public.inventory_items ii ON sp.inventory_item_id = ii.id
    WHERE sp.service_id = p_service_id
  LOOP
    -- Check if we have enough stock
    IF v_product_record.current_stock < v_product_record.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for item %: required %, available %', 
        v_product_record.item_name, 
        v_product_record.quantity, 
        v_product_record.current_stock;
    END IF;
    
    -- Calculate new stock level
    v_new_stock := v_product_record.current_stock - v_product_record.quantity;
    
    -- Update inventory stock
    UPDATE public.inventory_items 
    SET 
      current_stock = v_new_stock,
      updated_at = NOW()
    WHERE id = v_product_record.inventory_item_id;
    
    -- Log the inventory transaction
    INSERT INTO public.inventory_transactions (
      item_id,
      transaction_type,
      quantity,
      unit_price,
      total_amount,
      reason,
      reference_number,
      transaction_date,
      created_by
    ) VALUES (
      v_product_record.inventory_item_id,
      'stock_out',
      v_product_record.quantity,
      v_product_record.price_per_unit,
      v_product_record.total_price,
      'Service completion: ' || v_service_record.service_name,
      'SERVICE-' || p_service_id,
      NOW(),
      p_created_by
    );
    
    RAISE NOTICE 'Deducted % units of % for service %', 
      v_product_record.quantity, 
      v_product_record.item_name, 
      p_service_id;
  END LOOP;
  
  RAISE NOTICE 'Successfully processed inventory deduction for service %', p_service_id;
  RETURN TRUE;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error in deduct_inventory_for_service: %', SQLERRM;
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create clean service completion trigger
CREATE OR REPLACE FUNCTION public.service_completion_trigger()
RETURNS TRIGGER AS $$
DECLARE
  v_has_products BOOLEAN;
  v_deduction_success BOOLEAN;
BEGIN
  -- Only process when status changes to 'completed'
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    
    -- Check if service has products that need inventory deduction
    SELECT EXISTS (
      SELECT 1 FROM public.service_products WHERE service_id = NEW.id
    ) INTO v_has_products;
    
    IF v_has_products THEN
      -- Attempt to deduct inventory
      v_deduction_success := public.deduct_inventory_for_service(NEW.id, NEW.created_by);
      
      -- If deduction fails, revert the status change
      IF NOT v_deduction_success THEN
        RAISE EXCEPTION 'Failed to deduct inventory for service. Please check stock levels.';
      END IF;
      
      RAISE NOTICE 'Service % completed successfully with inventory deduction', NEW.id;
    ELSE
      RAISE NOTICE 'Service % completed successfully (no inventory items)', NEW.id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger
CREATE TRIGGER trigger_service_completion
  BEFORE UPDATE ON public.services
  FOR EACH ROW
  EXECUTE FUNCTION public.service_completion_trigger();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.deduct_inventory_for_service(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_service_inventory_availability(UUID) TO authenticated;

-- Add helpful comments
COMMENT ON FUNCTION public.deduct_inventory_for_service IS 'Deducts inventory when a service is completed - FIXED VERSION';
COMMENT ON FUNCTION public.service_completion_trigger IS 'Triggers inventory deduction when service status changes to completed - FIXED VERSION';
