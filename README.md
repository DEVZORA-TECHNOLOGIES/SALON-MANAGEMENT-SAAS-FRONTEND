# Life Care Salon Management System

A comprehensive, modern salon management system built with React, TypeScript, and Supabase. This system provides complete salon operations management including customer management, service tracking, inventory control, worker management, and financial analytics.

## 🚀 Features

### Core Functionality
- **Customer Management**: Complete customer profiles with service and product history
- **Service Management**: Booking, tracking, and completion with inventory integration
- **Inventory System**: Real-time stock tracking with automatic deduction
- **Worker Management**: Dual payment system (salary/commission) with earnings tracking
- **Financial Analytics**: Revenue, expenses, and profit margin analysis
- **Alert System**: Low stock, expiry, and system notifications

### Advanced Features
- **Automatic Inventory Deduction**: Smart completion with stock validation
- **Commission System**: Flexible rates with real-time calculations
- **Shopping Cart**: E-commerce style product purchasing
- **Customer Product History**: Detailed usage analytics and preferences
- **Real-time Updates**: Live data synchronization across all users

## 🛠️ Technology Stack

- **Frontend**: React 18, TypeScript, Vite
- **UI Components**: shadcn/ui with Radix UI primitives
- **Styling**: Tailwind CSS
- **Backend**: Supabase (PostgreSQL + Auth + Real-time)
- **State Management**: React Query for server state
- **Routing**: React Router v6
- **Charts**: Recharts for analytics

## 📦 Installation

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- Supabase account

### Quick Setup (Recommended)

**For Windows:**
```bash
# Run the automated setup script
setup-new-client.bat
```

**For Mac/Linux:**
```bash
# Run the automated setup script
./setup-new-client.sh
```

### Manual Setup Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd life-care-salon-management
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   - Copy `env.example` to `.env.local`:
   ```bash
   cp env.example .env.local
   ```
   - Edit `.env.local` and add your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Database Setup**
   - Follow the detailed guide in `SUPABASE_SETUP_GUIDE.md`
   - Run the SQL migrations in the `supabase/migrations` folder
   - Set up Row Level Security (RLS) policies
   - Configure authentication settings

5. **Start Development Server**
   ```bash
   npm run dev
   ```

## 🗄️ Database Schema

The system uses PostgreSQL with the following main tables:
- `profiles` - User management and roles
- `customers` - Customer information and preferences
- `services` - Service tracking and completion
- `inventory_items` - Product catalog and stock levels
- `inventory_transactions` - Stock movement history
- `workers` - Staff management and earnings
- `expenses` - Financial tracking
- `alerts` - System notifications

## 🔐 Security Features

- **Authentication**: Supabase Auth with email verification
- **Authorization**: Role-based access control (admin/user)
- **Data Security**: Row Level Security (RLS) on all tables
- **Input Validation**: Zod schema validation
- **XSS Protection**: Content sanitization and escaping

## 📱 Usage

### Admin Features
- Complete system access and management
- User role management
- System configuration
- Financial analytics and reporting

### User Features
- Customer management
- Service creation and tracking
- Inventory management
- Worker management
- Basic financial reporting

## 🚀 Deployment

### Build for Production
```bash
npm run build
```

### Deploy to Vercel/Netlify
1. Connect your repository to your hosting platform
2. Set environment variables
3. Deploy automatically on push

### Deploy to Custom Server
1. Build the project: `npm run build`
2. Serve the `dist` folder with a web server
3. Configure your domain and SSL

## 📊 Performance

- **Code Splitting**: Lazy loading of components
- **Bundle Optimization**: Vite with tree shaking
- **Caching Strategy**: React Query for intelligent caching
- **Real-time Updates**: Optimized WebSocket connections

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -m 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Submit a pull request

## 📄 License

This project is proprietary software developed by Devzora Technologies.

## 📞 Support

For support and inquiries:
- Email: info@devzoratech.com
- Phone: +1 (256) 755-543-250
- Location: Kampala Central Region, UG

## 🏆 Credits

Developed by **Devzora Technologies** - Leading software solutions for modern businesses.

---

**Life Care Salon Management System** - Streamlining salon operations with modern technology.