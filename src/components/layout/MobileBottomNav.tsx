import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  Home, 
  Scissors, 
  Users, 
  Package, 
  BarChart3,
  MoreHorizontal,
  Calendar,
  CalendarCheck,
  AlertCircle,
  Settings,
  FileText,
  TrendingUp,
  DollarSign,
  Receipt,
  Shield,
  Gift
} from 'lucide-react';

interface MobileBottomNavProps {
  className?: string;
}

// Main navigation items (5 most important)
const mainNavigationItems = [
  {
    name: 'Dashboard',
    href: '/',
    icon: Home,
    label: 'Home'
  },
  {
    name: 'Services',
    href: '/services',
    icon: Scissors,
    label: 'Services'
  },
  {
    name: 'Customers',
    href: '/customers',
    icon: Users,
    label: 'Customers'
  },
  {
    name: 'Inventory',
    href: '/inventory',
    icon: Package,
    label: 'Inventory'
  },
  {
    name: 'More',
    href: '#',
    icon: MoreHorizontal,
    label: 'More',
    isDropdown: true
  }
];

// Secondary navigation items (in dropdown)
const secondaryNavigationItems = [
  {
    name: 'Daily Reports',
    href: '/daily-reports',
    icon: BarChart3,
    label: 'Daily Reports'
  },
  {
    name: 'Weekly Reports',
    href: '/weekly-reports',
    icon: BarChart3,
    label: 'Weekly Reports'
  },
  {
    name: 'Monthly Reports',
    href: '/monthly-reports',
    icon: FileText,
    label: 'Monthly Reports'
  },
  {
    name: 'Tips Management',
    href: '/tips-management',
    icon: Gift,
    label: 'Tips Management'
  },
  {
    name: 'Financial Analytics',
    href: '/financial-analytics',
    icon: TrendingUp,
    label: 'Financial Analytics'
  },
  {
    name: 'Workers',
    href: '/workers',
    icon: Users,
    label: 'Workers'
  },
  {
    name: 'Worker Payroll',
    href: '/worker-payroll',
    icon: DollarSign,
    label: 'Worker Payroll'
  },
  {
    name: 'Expenses',
    href: '/expenses',
    icon: Receipt,
    label: 'Expenses'
  },
  {
    name: 'Service Templates',
    href: '/service-templates',
    icon: Scissors,
    label: 'Service Templates'
  },
  {
    name: 'Periodic Services',
    href: '/periodic-services',
    icon: Calendar,
    label: 'Periodic Services'
  },
  {
    name: 'Appointments',
    href: '/appointments',
    icon: CalendarCheck,
    label: 'Appointments'
  },
  {
    name: 'Alerts',
    href: '/alerts',
    icon: AlertCircle,
    label: 'Alerts'
  },
  {
    name: 'Admin Management',
    href: '/admin-management',
    icon: Shield,
    label: 'Admin Management'
  },
  {
    name: 'Settings',
    href: '/settings',
    icon: Settings,
    label: 'Settings'
  }
];

export function MobileBottomNav({ className }: MobileBottomNavProps) {
  const location = useLocation();

  const isActive = (href: string) => {
    if (href === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(href);
  };

  const isSecondaryActive = () => {
    return secondaryNavigationItems.some(item => isActive(item.href));
  };

  return (
    <div className={cn(
      "fixed bottom-0 left-0 right-0 z-50",
      "bg-white/98 backdrop-blur-md border-t border-gray-200/60",
      "shadow-[0_-4px_20px_rgba(0,0,0,0.08)]",
      "md:hidden", // Only show on mobile
      className
    )}>
      {/* Main Navigation - Professional 5-item layout */}
      <div className="flex items-center justify-around px-4 py-3">
        {mainNavigationItems.map((item) => {
          const Icon = item.icon;
          const active = item.isDropdown ? isSecondaryActive() : isActive(item.href);
          
          if (item.isDropdown) {
            return (
              <DropdownMenu key={item.name}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className={cn(
                      "flex flex-col items-center justify-center h-14 w-14 p-0 rounded-2xl transition-all duration-300",
                      "hover:bg-gray-50 active:scale-95 hover:shadow-sm",
                      active
                        ? "text-[#854A1E] bg-[#854A1E]/12 shadow-sm"
                        : "text-gray-500 hover:text-gray-700"
                    )}
                  >
                    <div className={cn(
                      "p-2 rounded-xl transition-colors",
                      active ? "bg-[#854A1E]/10" : "bg-gray-100"
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold mt-1">{item.label}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent 
                  align="center" 
                  side="top"
                  className="w-64 mb-3 shadow-2xl border-0 bg-white/98 backdrop-blur-md rounded-2xl p-2"
                >
                  {secondaryNavigationItems.map((secondaryItem) => {
                    const SecondaryIcon = secondaryItem.icon;
                    const secondaryActive = isActive(secondaryItem.href);
                    
                    return (
                      <DropdownMenuItem key={secondaryItem.name} asChild>
                        <Link
                          to={secondaryItem.href}
                          className={cn(
                            "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer",
                            "hover:bg-gray-50 active:scale-95",
                            secondaryActive
                              ? "text-[#854A1E] bg-[#854A1E]/10 font-semibold"
                              : "text-gray-700 hover:text-gray-900"
                          )}
                        >
                          <div className={cn(
                            "p-1.5 rounded-lg transition-colors",
                            secondaryActive ? "bg-[#854A1E]/20" : "bg-gray-100"
                          )}>
                            <SecondaryIcon className="h-4 w-4" />
                          </div>
                          <span className="font-medium">{secondaryItem.label}</span>
                        </Link>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          }
          
          return (
            <Link
              key={item.name}
              to={item.href}
              className={cn(
                "flex flex-col items-center justify-center h-14 w-14 p-0 rounded-2xl transition-all duration-300",
                "hover:bg-gray-50 active:scale-95 hover:shadow-sm",
                active
                  ? "text-[#854A1E] bg-[#854A1E]/12 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              )}
            >
              <div className={cn(
                "p-2 rounded-xl transition-colors",
                active ? "bg-[#854A1E]/10" : "bg-gray-100"
              )}>
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-xs font-semibold mt-1">{item.label}</span>
            </Link>
          );
        })}
      </div>
      
      {/* Professional bottom accent */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#854A1E]/30 to-transparent"></div>
    </div>
  );
}
