const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

// Supabase configuration
const supabaseUrl = 'https://iqresezwfcmldzaqzuhz.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlxcmVzZXp3ZmNtbGR6YXF6dWh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY5MTUyMDksImV4cCI6MjA3MjQ5MTIwOX0.ceT9YD3jYIWXXXoysHU_pq4yWE2LID8fKqJc0tfz5K0';

const supabase = createClient(supabaseUrl, supabaseKey);

async function applyMigration() {
  try {
    console.log('Reading migration file...');
    const migrationSQL = fs.readFileSync('fix_periodic_services_schema.sql', 'utf8');
    
    console.log('Executing migration...');
    const { data, error } = await supabase.rpc('exec_sql', { sql: migrationSQL });
    
    if (error) {
      console.error('Migration error:', error);
    } else {
      console.log('Migration applied successfully:', data);
    }
  } catch (err) {
    console.error('Error applying migration:', err);
  }
}

applyMigration();








