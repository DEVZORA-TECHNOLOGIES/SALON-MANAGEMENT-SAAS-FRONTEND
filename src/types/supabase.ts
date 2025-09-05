// Supabase RPC function types
export interface ProcessCartCheckoutParams {
  p_created_by: string;
  p_customer_name: string;
  p_customer_phone?: string | null;
  p_items: Array<{
    id: string;
    name: string;
    quantity: number;
    unit_price: number;
  }>;
  p_payment_method?: string;
  p_reference_number?: string | null;
}

export interface ProcessCartCheckoutResult {
  success: boolean;
  sale_id?: string;
  total_amount?: number;
  items_count?: number;
  error?: string;
  message?: string;
}

// Extend the Supabase client types
declare module '@supabase/supabase-js' {
  interface SupabaseClient {
    rpc(
      fn: 'process_cart_checkout',
      params: ProcessCartCheckoutParams
    ): Promise<{ data: ProcessCartCheckoutResult | null; error: any }>;
  }
}
