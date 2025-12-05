import React from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  History, 
  Calendar, 
  DollarSign, 
  User, 
  Mail, 
  Phone, 
  Scissors, 
  Palette, 
  Star, 
  TrendingUp, 
  Crown, 
  BarChart3, 
  PieChart,
  X
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  hair_type: string | null;
  style_preference: string | null;
  notes: string | null;
  is_vip: boolean;
  created_at: string;
  created_by: string;
  total_spent?: number;
  service_count?: number;
  last_visit?: string;
}

interface MobileCustomersLayoutProps {
  // Customer data
  customers: Customer[];
  filteredCustomers: Customer[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // Handlers
  openDialog: (customer?: Customer) => void;
  handleEdit: (customer: Customer) => void;
  handleDelete: (customer: Customer) => void;
  handleViewHistory: (customer: Customer) => void;
  
  // Stats
  totalCustomers: number;
  vipCustomers: number;
  totalRevenue: number;
  averageSpending: number;
}

export function MobileCustomersLayout({
  customers,
  filteredCustomers,
  searchQuery,
  setSearchQuery,
  openDialog,
  handleEdit,
  handleDelete,
  handleViewHistory,
  totalCustomers,
  vipCustomers,
  totalRevenue,
  averageSpending
}: MobileCustomersLayoutProps) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null; // This component is only for mobile
  }

  return (
    <div className="space-y-4 p-4 w-full max-w-full overflow-x-hidden">
      {/* Mobile Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">Customers</h1>
          <p className="text-sm text-gray-600">Manage customer database</p>
        </div>
        <Button
          onClick={() => openDialog()}
          size="sm"
          className="bg-primary hover:bg-primary/90 text-white"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Mobile Stats Cards */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-blue-600" />
            <span className="text-xs font-medium text-gray-600">Total</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {totalCustomers}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-yellow-600" />
            <span className="text-xs font-medium text-gray-600">VIP</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {vipCustomers}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-gray-600">Revenue</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {formatCurrency(totalRevenue)}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-purple-600" />
            <span className="text-xs font-medium text-gray-600">Avg Spend</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {formatCurrency(averageSpending)}
          </div>
        </Card>
      </div>

      {/* Mobile Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search customers..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
        />
      </div>

      {/* Mobile Customer Cards */}
      <div className="space-y-3">
        {filteredCustomers.map((customer) => (
          <Card key={customer.id} className="p-4">
            <CardHeader className="p-0 pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <CardTitle className="text-base font-semibold text-gray-900 truncate">
                      {customer.name}
                    </CardTitle>
                    {customer.is_vip && (
                      <Crown className="h-4 w-4 text-yellow-500" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {customer.hair_type && (
                      <Badge variant="outline" className="text-xs">
                        {customer.hair_type}
                      </Badge>
                    )}
                    {customer.style_preference && (
                      <Badge variant="outline" className="text-xs">
                        {customer.style_preference}
                      </Badge>
                    )}
                  </div>
                </div>
                
                {/* Mobile Action Menu */}
                <div className="flex items-center gap-1 ml-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(customer)}
                    className="h-8 w-8 p-0"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleViewHistory(customer)}
                    className="h-8 w-8 p-0"
                  >
                    <History className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(customer)}
                    className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0">
              <div className="space-y-2">
                {/* Contact Info */}
                {customer.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600 truncate">
                      {customer.email}
                    </span>
                  </div>
                )}
                
                {customer.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">
                      {customer.phone}
                    </span>
                  </div>
                )}
                
                {/* Stats */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3 text-gray-400" />
                    <span className="text-xs text-gray-600">Spent:</span>
                    <span className="text-xs font-medium text-gray-900">
                      {formatCurrency(customer.total_spent || 0)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Scissors className="h-3 w-3 text-gray-400" />
                    <span className="text-xs text-gray-600">Services:</span>
                    <span className="text-xs font-medium text-gray-900">
                      {customer.service_count || 0}
                    </span>
                  </div>
                </div>
                
                {/* Last Visit */}
                {customer.last_visit && (
                  <div className="flex items-center gap-2 pt-1">
                    <Calendar className="h-3 w-3 text-gray-400" />
                    <span className="text-xs text-gray-600">
                      Last visit: {new Date(customer.last_visit).toLocaleDateString()}
                    </span>
                  </div>
                )}
                
                {/* Notes */}
                {customer.notes && (
                  <div className="mt-2 p-2 bg-gray-50 rounded text-sm text-gray-600">
                    {customer.notes}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty State */}
      {filteredCustomers.length === 0 && (
        <div className="text-center py-8">
          <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No customers found</h3>
          <p className="text-gray-600 mb-4">
            {searchQuery ? 'Try adjusting your search terms' : 'Get started by adding a new customer'}
          </p>
          <Button onClick={() => openDialog()} className="bg-primary hover:bg-primary/90">
            <Plus className="mr-2 h-4 w-4" />
            New Customer
          </Button>
        </div>
      )}
    </div>
  );
}






