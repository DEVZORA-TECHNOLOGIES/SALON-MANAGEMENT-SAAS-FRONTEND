@echo off
echo 🚀 Life Care Salon Management System - New Client Setup
echo ==================================================

REM Check if .env.local exists
if exist ".env.local" (
    echo ⚠️  Warning: .env.local already exists
    set /p overwrite="Do you want to overwrite it? (y/N): "
    if /i not "%overwrite%"=="y" (
        echo ❌ Setup cancelled. Please manually configure .env.local
        pause
        exit /b 1
    )
)

REM Copy environment template
echo 📋 Creating environment configuration...
copy env.example .env.local >nul

echo ✅ Environment template created: .env.local
echo.
echo 🔧 Next Steps:
echo 1. Edit .env.local and add your Supabase credentials:
echo    - VITE_SUPABASE_URL=https://your-project-id.supabase.co
echo    - VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
echo.
echo 2. Follow the SUPABASE_SETUP_GUIDE.md for complete setup
echo.
echo 3. Run 'npm install' to install dependencies
echo.
echo 4. Run 'npm run dev' to start the development server
echo.
echo 📚 For detailed instructions, see:
echo    - README.md (general setup)
echo    - SUPABASE_SETUP_GUIDE.md (database setup)
echo    - APP_DOCUMENTATION.md (feature documentation)
echo.
echo 🎉 Setup template ready for your new client!
pause













