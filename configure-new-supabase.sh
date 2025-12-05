#!/bin/bash

echo "🚀 Configuring Life Care Salon with New Supabase Project"
echo "======================================================="

echo "📋 Creating .env.local with your Supabase credentials..."

# Create .env.local file with the new Supabase credentials
cat > .env.local << EOF
# Supabase Configuration for New Client
VITE_SUPABASE_URL=https://iqresezwfcmldzaqzuhz.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlxcmVzZXp3ZmNtbGR6YXF6dWh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY5MTUyMDksImV4cCI6MjA3MjQ5MTIwOX0.ceT9YD3jYIWXXXoysHU_pq4yWE2LID8fKqJc0tfz5K0
EOF

echo "✅ Environment variables configured successfully!"
echo ""
echo "🔧 Next Steps:"
echo "1. Run 'npm install' to install dependencies"
echo "2. Follow the database setup in SUPABASE_SETUP_GUIDE.md"
echo "3. Run 'npm run dev' to start the application"
echo ""
echo "📚 Your Supabase Project Details:"
echo "   - Project ID: iqresezwfcmldzaqzuhz"
echo "   - Dashboard: https://supabase.com/dashboard/project/iqresezwfcmldzaqzuhz"
echo ""
echo "🎉 Ready to set up your database!"













