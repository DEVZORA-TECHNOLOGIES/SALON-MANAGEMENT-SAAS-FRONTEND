import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// Supabase configuration - Direct values for development
const SUPABASE_URL = 'https://iqresezwfcmldzaqzuhz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlxcmVzZXp3ZmNtbGR6YXF6dWh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY5MTUyMDksImV4cCI6MjA3MjQ5MTIwOX0.ceT9YD3jYIWXXXoysHU_pq4yWE2LID8fKqJc0tfz5K0';

 

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});