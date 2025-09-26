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
  Receipt, 
  Calendar, 
  Users, 
  Scissors, 
  DollarSign, 
  Clock, 
  UserCheck, 
  TrendingUp, 
  RefreshCw, 
  Package, 
  FileText, 
  BarChart3,
  CheckCircle,
  X
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { MobileServiceDialog } from './MobileServiceDialog';

interface MobileServicesLayoutProps {
  // Services data
  services: any[];
  filteredServices: any[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // Handlers
  openDialog: (service?: any) => void;
  handleEdit: (service: any) => void;
  handleDelete: (service: any) => void;
  handleServiceCompletion: (service: any) => void;
  handleReceipt: (service: any) => void;
  fetchData: () => void;
  
  // Status functions
  getStatusBadge: (service: any) => React.ReactNode;
  getServiceCategoryBadge: (category: string) => React.ReactNode;
  
  // Stats
  totalRevenue: number;
  completedServices: number;
  pendingServices: number;
  totalServices: number;
  
  // Dialog state
  isDialogOpen: boolean;
  setIsDialogOpen: (open: boolean) => void;
  editingService: any;
  setEditingService: (service: any) => void;
  formData: any;
  setFormData: (data: any) => void;
  serviceProducts: any[];
  setServiceProducts: (products: any[]) => void;
  serviceExpenses: any[];
  setServiceExpenses: (expenses: any[]) => void;
  resetForm: () => void;
  handleSubmit: (data: any, products: any[], expenses: any[]) => Promise<void>;
  
  // Data for dialog
  customers: any[];
  workers: any[];
  inventoryItems: any[];
  serviceTemplates: any[];
}

export function MobileServicesLayout({
  services,
  filteredServices,
  searchQuery,
  setSearchQuery,
  openDialog,
  handleEdit,
  handleDelete,
  handleServiceCompletion,
  handleReceipt,
  fetchData,
  getStatusBadge,
  getServiceCategoryBadge,
  totalRevenue,
  completedServices,
  pendingServices,
  totalServices,
  isDialogOpen,
  setIsDialogOpen,
  editingService,
  setEditingService,
  formData,
  setFormData,
  serviceProducts,
  setServiceProducts,
  serviceExpenses,
  setServiceExpenses,
  resetForm,
  handleSubmit,
  customers,
  workers,
  inventoryItems,
  serviceTemplates
}: MobileServicesLayoutProps) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null; // This component is only for mobile
  }

  return (
    <div className="space-y-4 p-4 w-full max-w-full overflow-x-hidden">
      {/* Mobile Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">Services</h1>
          <p className="text-sm text-gray-600">Manage salon services</p>
        </div>
        <Button
          onClick={openDialog}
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
            <DollarSign className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-gray-600">Revenue</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {formatCurrency(totalRevenue)}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-blue-600" />
            <span className="text-xs font-medium text-gray-600">Completed</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {completedServices}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-yellow-600" />
            <span className="text-xs font-medium text-gray-600">Pending</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {pendingServices}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Scissors className="h-4 w-4 text-purple-600" />
            <span className="text-xs font-medium text-gray-600">Total</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {totalServices}
          </div>
        </Card>
      </div>

      {/* Mobile Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search services..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
        />
      </div>

      {/* Mobile Service Cards */}
      <div className="space-y-3">
        {filteredServices.map((service) => (
          <Card key={service.id} className="p-4">
            <CardHeader className="p-0 pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-base font-semibold text-gray-900 truncate">
                    {service.service_name}
                  </CardTitle>
                  <div className="flex items-center gap-2 mt-1">
                    {getServiceCategoryBadge(service.service_category)}
                    {getStatusBadge(service)}
                  </div>
                </div>
                
                {/* Mobile Action Menu */}
                <div className="flex items-center gap-1 ml-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(service)}
                    className="h-8 w-8 p-0"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleReceipt(service)}
                    className="h-8 w-8 p-0"
                  >
                    <Receipt className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(service)}
                    className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0">
              <div className="space-y-2">
                {/* Customer Info */}
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-600">
                    {service.customers?.name || 'No customer'}
                  </span>
                </div>
                
                {/* Price */}
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-gray-400" />
                  <span className="text-sm font-medium text-gray-900">
                    {formatCurrency(service.service_price)}
                  </span>
                </div>
                
                {/* Date */}
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-600">
                    {new Date(service.date_time).toLocaleDateString()}
                  </span>
                </div>
                
                {/* Worker */}
                {service.workers?.name && (
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">
                      {service.workers.name}
                    </span>
                  </div>
                )}
                
                {/* Notes */}
                {service.notes && (
                  <div className="mt-2 p-2 bg-gray-50 rounded text-sm text-gray-600">
                    {service.notes}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty State */}
      {filteredServices.length === 0 && (
        <div className="text-center py-8">
          <Scissors className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No services found</h3>
          <p className="text-gray-600 mb-4">
            {searchQuery ? 'Try adjusting your search terms' : 'Get started by creating a new service'}
          </p>
          <Button onClick={openDialog} className="bg-primary hover:bg-primary/90">
            <Plus className="mr-2 h-4 w-4" />
            New Service
          </Button>
        </div>
      )}

      {/* Mobile Service Dialog */}
      <MobileServiceDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingService(null);
          resetForm();
        }}
        onSubmit={handleSubmit}
        editingService={editingService}
        customers={customers}
        workers={workers}
        inventoryItems={inventoryItems}
        serviceTemplates={serviceTemplates}
        formData={formData}
        setFormData={setFormData}
        serviceProducts={serviceProducts}
        setServiceProducts={setServiceProducts}
        serviceExpenses={serviceExpenses}
        setServiceExpenses={setServiceExpenses}
        resetForm={resetForm}
      />
    </div>
  );
}

