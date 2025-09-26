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
  Calendar, 
  Users, 
  Clock, 
  Repeat, 
  CheckCircle,
  AlertTriangle,
  Play,
  Pause,
  XCircle,
  Bell,
  TrendingUp,
  DollarSign,
  Scissors
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { MobilePeriodicServiceDialog } from './MobilePeriodicServiceDialog';

interface PeriodicService {
  id: string;
  customer_id: string;
  service_name: string;
  service_category: string;
  service_price: number;
  frequency: 'weekly' | 'bi-weekly' | 'monthly' | 'custom';
  custom_frequency_days?: number;
  start_date: string;
  end_date: string;
  reminder_days_before: number;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  total_sessions: number;
  completed_sessions: number;
  next_appointment: string;
  last_appointment: string | null;
  notes: string | null;
  created_at: string;
  created_by: string;
  customers?: { name: string; email: string; phone: string } | null;
}

interface MobilePeriodicServicesLayoutProps {
  // Periodic services data
  periodicServices: PeriodicService[];
  filteredServices: PeriodicService[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // Handlers
  openDialog: (service?: PeriodicService) => void;
  handleEdit: (service: PeriodicService) => void;
  handleDelete: (service: PeriodicService) => void;
  handlePauseResume: (service: PeriodicService) => void;
  handleComplete: (service: PeriodicService) => void;
  handleCancel: (service: PeriodicService) => void;
  fetchData: () => void;
  
  // Status functions
  getStatusBadge: (service: PeriodicService) => React.ReactNode;
  getFrequencyBadge: (frequency: string) => React.ReactNode;
  
  // Stats
  totalRevenue: number;
  activeServices: number;
  completedServices: number;
  totalServices: number;
  
  // Dialog state
  isDialogOpen: boolean;
  setIsDialogOpen: (open: boolean) => void;
  editingService: PeriodicService | null;
  setEditingService: (service: PeriodicService | null) => void;
  formData: any;
  setFormData: (data: any) => void;
  resetForm: () => void;
  handleSubmit: (data: any) => Promise<void>;
  
  // Data for dialog
  customers: any[];
  serviceTemplates: any[];
  workers: any[];
}

export function MobilePeriodicServicesLayout({
  periodicServices,
  filteredServices,
  searchQuery,
  setSearchQuery,
  openDialog,
  handleEdit,
  handleDelete,
  handlePauseResume,
  handleComplete,
  handleCancel,
  fetchData,
  getStatusBadge,
  getFrequencyBadge,
  totalRevenue,
  activeServices,
  completedServices,
  totalServices,
  isDialogOpen,
  setIsDialogOpen,
  editingService,
  setEditingService,
  formData,
  setFormData,
  resetForm,
  handleSubmit,
  customers,
  serviceTemplates,
  workers
}: MobilePeriodicServicesLayoutProps) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null; // This component is only for mobile
  }

  return (
    <div className="space-y-4 p-4 w-full max-w-full overflow-x-hidden">
      {/* Mobile Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">Periodic Services</h1>
          <p className="text-sm text-gray-600">Manage recurring services</p>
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
            <Play className="h-4 w-4 text-blue-600" />
            <span className="text-xs font-medium text-gray-600">Active</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {activeServices}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-gray-600">Completed</span>
          </div>
          <div className="text-lg font-bold text-gray-900">
            {completedServices}
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-purple-600" />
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
          placeholder="Search periodic services..."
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
                    {getFrequencyBadge(service.frequency)}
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
                  
                  {service.status === 'active' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePauseResume(service)}
                      className="h-8 w-8 p-0 text-yellow-600"
                    >
                      <Pause className="h-4 w-4" />
                    </Button>
                  ) : service.status === 'paused' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePauseResume(service)}
                      className="h-8 w-8 p-0 text-green-600"
                    >
                      <Play className="h-4 w-4" />
                    </Button>
                  ) : null}
                  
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
                
                {/* Next Appointment */}
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-600">
                    Next: {new Date(service.next_appointment).toLocaleDateString()}
                  </span>
                </div>
                
                {/* Progress */}
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-600">
                    {service.completed_sessions}/{service.total_sessions} sessions
                  </span>
                </div>
                
                {/* Frequency */}
                <div className="flex items-center gap-2">
                  <Repeat className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-600 capitalize">
                    {service.frequency}
                    {service.custom_frequency_days && ` (${service.custom_frequency_days} days)`}
                  </span>
                </div>
                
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
          <Repeat className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No periodic services found</h3>
          <p className="text-gray-600 mb-4">
            {searchQuery ? 'Try adjusting your search terms' : 'Get started by creating a new periodic service'}
          </p>
          <Button onClick={openDialog} className="bg-primary hover:bg-primary/90">
            <Plus className="mr-2 h-4 w-4" />
            New Periodic Service
          </Button>
        </div>
      )}

      {/* Mobile Periodic Service Dialog */}
      <MobilePeriodicServiceDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingService(null);
          resetForm();
        }}
        onSubmit={handleSubmit}
        editingService={editingService}
        customers={customers}
        serviceTemplates={serviceTemplates}
        workers={workers}
        formData={formData}
        setFormData={setFormData}
        resetForm={resetForm}
      />
    </div>
  );
}
