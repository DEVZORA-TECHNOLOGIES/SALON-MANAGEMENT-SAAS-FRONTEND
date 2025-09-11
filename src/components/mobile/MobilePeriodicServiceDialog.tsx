import React, { useState, useEffect, useRef } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
  Scissors,
  X,
  FileText
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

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

interface PeriodicServiceFormData {
  customer_id: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  service_name: string;
  service_category: string;
  service_price: number;
  // Multi-session fields
  total_sessions: number; // Total number of sessions (e.g., 4)
  session_interval_months: number; // Interval between sessions (e.g., 6 months)
  first_appointment_date: string; // Date of first session
  early_reminder_months: number; // Early reminder (e.g., 2 months before)
  final_reminder_days: number; // Final reminder (e.g., 7 days before)
  notes: string;
  // Appointment scheduling fields
  service_duration_minutes: number;
  appointment_time: string;
  assigned_staff_id: string;
  // Commission fields
  commission_rate: number;
  // Due reminder fields
  due_reminder_months: number; // Number of months after due date to trigger reminder
}

interface MobilePeriodicServiceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: PeriodicServiceFormData) => Promise<void>;
  editingService?: PeriodicService | null;
  customers: any[];
  serviceTemplates: any[];
  workers: any[];
  formData: PeriodicServiceFormData;
  setFormData: (data: PeriodicServiceFormData) => void;
  resetForm: () => void;
}

export function MobilePeriodicServiceDialog({
  isOpen,
  onClose,
  onSubmit,
  editingService,
  customers,
  serviceTemplates,
  workers,
  formData,
  setFormData,
  resetForm
}: MobilePeriodicServiceDialogProps) {
  const isMobile = useIsMobile();
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const templateDropdownRef = useRef<HTMLDivElement>(null);

  const totalSteps = 4;

  // Filter service templates based on search
  const filteredServiceTemplates = (serviceTemplates || []).filter(template =>
    template.name.toLowerCase().includes(templateSearchQuery.toLowerCase()) ||
    template.category.toLowerCase().includes(templateSearchQuery.toLowerCase())
  );

  // Handle service template selection
  const handleServiceTemplateSelect = (templateId: string) => {
    const template = (serviceTemplates || []).find(t => t.id === templateId);
    if (template) {
      setSelectedTemplateId(templateId);
      setTemplateSearchQuery(template.name);
      setFormData({
        ...formData,
        service_name: template.name,
        service_category: template.category,
        service_price: template.price,
        service_duration_minutes: template.duration_minutes
      });
      setShowTemplateDropdown(false);
    }
  };

  // Handle input changes
  const handleInputChange = (field: keyof PeriodicServiceFormData, value: any) => {
    setFormData(prev => {
      const updatedData = { ...prev, [field]: value };
      
      // Auto-set commission rate when staff member is selected
      if (field === 'assigned_staff_id' && value && value !== 'none') {
        const selectedWorker = (workers || []).find(worker => worker.id === value);
        if (selectedWorker) {
          updatedData.commission_rate = selectedWorker.commission_rate ?? 0;
        }
      }
      
      return updatedData;
    });
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await onSubmit(formData);
      onClose();
      resetForm();
      setCurrentStep(1);
    } catch (error) {
      console.error('Error submitting periodic service:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle final step submission
  const handleFinalSubmit = async () => {
    setIsSubmitting(true);
    
    try {
      await onSubmit(formData);
      onClose();
      resetForm();
      setCurrentStep(1);
    } catch (error) {
      console.error('Error submitting periodic service:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (templateDropdownRef.current && !templateDropdownRef.current.contains(event.target as Node)) {
        setShowTemplateDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset form when dialog opens/closes
  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(1);
      setIsNewCustomer(false);
      setCustomerSearchQuery("");
      setTemplateSearchQuery("");
      setSelectedTemplateId("");
      setShowTemplateDropdown(false);
    }
  }, [isOpen]);

  // Initialize form data when editing service
  useEffect(() => {
    console.log('Mobile Dialog - useEffect triggered');
    console.log('Mobile Dialog - editingService:', editingService);
    console.log('Mobile Dialog - isOpen:', isOpen);
    
    if (editingService && isOpen) {
      console.log('Mobile Dialog - Editing Periodic Service:', editingService);
      console.log('Mobile Dialog - Service ID:', editingService.id);
      console.log('Mobile Dialog - Form Data:', formData);
      
      // Set customer search query to show selected customer name
      if (editingService.customers?.name) {
        setCustomerSearchQuery(editingService.customers.name);
        setIsNewCustomer(false);
      } else if (editingService.customer_name) {
        setCustomerSearchQuery("");
        setIsNewCustomer(true);
      }

      // Set template search query if service matches a template
      const matchingTemplate = serviceTemplates?.find(t => t.name === editingService.service_name);
      if (matchingTemplate) {
        setSelectedTemplateId(matchingTemplate.id);
        setTemplateSearchQuery(matchingTemplate.name);
      } else {
        setTemplateSearchQuery(editingService.service_name || "");
      }

      // Set commission rate to worker's rate if not already set
      if (editingService.assigned_staff_id && !editingService.commission_rate) {
        const assignedWorker = (workers || []).find(worker => worker.id === editingService.assigned_staff_id);
        if (assignedWorker) {
          setFormData(prev => ({
            ...prev,
            commission_rate: assignedWorker.commission_rate ?? 0
          }));
        }
      }
    } else if (isOpen && !editingService) {
      console.log('Mobile Dialog - Opening for NEW service, resetting form');
      // Reset form for new service
      setFormData({
        customer_id: "",
        customer_name: "",
        customer_email: "",
        customer_phone: "",
        service_name: "",
        service_category: "",
        service_price: 0,
        total_sessions: 4,
        session_interval_months: 6,
        first_appointment_date: "",
        early_reminder_months: 2,
        final_reminder_days: 7,
        due_reminder_months: 1,
        notes: "",
        service_duration_minutes: 60,
        appointment_time: "10:00",
        assigned_staff_id: "",
        commission_rate: 0,
      });
      setCustomerSearchQuery("");
      setIsNewCustomer(false);
      setCurrentStep(1);
    }
  }, [editingService, isOpen, serviceTemplates, workers]);

  if (!isMobile || !isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center">
      <div className="bg-white w-full h-[85vh] sm:h-[80vh] sm:max-w-md rounded-t-2xl sm:rounded-2xl flex flex-col mb-20 sm:mb-0">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-4 border-b-2 border-primary/20">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-primary">
                {editingService ? "Edit Periodic Service" : "Add Periodic Service"}
              </h2>
              <p className="text-sm text-gray-600">
                Step {currentStep} of {totalSteps}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          {/* Progress Bar */}
          <div className="mt-3 w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-primary h-2 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-6">
            {/* Step 1: Customer Selection */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Users className="h-5 w-5 text-primary" />
                  <h3 className="text-lg font-bold text-primary">Customer Selection</h3>
                </div>
                
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={isNewCustomer ? "outline" : "default"}
                    size="sm"
                    onClick={() => setIsNewCustomer(false)}
                    className="flex-1"
                  >
                    Existing Customer
                  </Button>
                  <Button
                    type="button"
                    variant={isNewCustomer ? "default" : "outline"}
                    size="sm"
                    onClick={() => setIsNewCustomer(true)}
                    className="flex-1"
                  >
                    New Customer
                  </Button>
                </div>

                {!isNewCustomer ? (
                  <div className="space-y-2">
                    <Label>Select Customer *</Label>
                    <div className="relative">
                      <Input
                        placeholder="Search customers..."
                        value={customerSearchQuery}
                        onChange={(e) => setCustomerSearchQuery(e.target.value)}
                      />
                      {customerSearchQuery && !formData.customer_id && (
                        <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-40 overflow-y-auto">
                          {customers
                            .filter(customer => 
                              customer.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                              (customer.email && customer.email.toLowerCase().includes(customerSearchQuery.toLowerCase()))
                            )
                            .map((customer) => (
                              <div
                                key={customer.id}
                                onClick={() => {
                                  setFormData({ ...formData, customer_id: customer.id });
                                  setCustomerSearchQuery(customer.name);
                                }}
                                className="px-3 py-2 hover:bg-primary/10 cursor-pointer border-b last:border-b-0"
                              >
                                <div className="font-medium">{customer.name}</div>
                                {customer.email && (
                                  <div className="text-xs text-gray-500">{customer.email}</div>
                                )}
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                    
                    {formData.customer_id && (
                      <div className="p-2 bg-primary/10 border rounded-lg">
                        <p className="text-sm">
                          <span className="font-semibold">Selected:</span> {
                            customers.find(c => c.id === formData.customer_id)?.name || 'Unknown Customer'
                          }
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <Label>Customer Name *</Label>
                      <Input
                        value={formData.customer_name || ''}
                        onChange={(e) => handleInputChange('customer_name', e.target.value)}
                        placeholder="Enter customer name"
                        required
                      />
                    </div>
                    <div>
                      <Label>Customer Email</Label>
                      <Input
                        type="email"
                        value={formData.customer_email || ''}
                        onChange={(e) => handleInputChange('customer_email', e.target.value)}
                        placeholder="Enter email address"
                      />
                    </div>
                    <div>
                      <Label>Customer Phone</Label>
                      <Input
                        value={formData.customer_phone || ''}
                        onChange={(e) => handleInputChange('customer_phone', e.target.value)}
                        placeholder="Enter phone number"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Service Details */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Scissors className="h-5 w-5 text-accent" />
                  <h3 className="text-lg font-bold text-accent">Service Details</h3>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <Label>Select Service *</Label>
                    <div className="relative" ref={templateDropdownRef}>
                      <Input
                        placeholder="Search service templates..."
                        value={templateSearchQuery}
                        onChange={(e) => {
                          setTemplateSearchQuery(e.target.value);
                          setShowTemplateDropdown(true);
                        }}
                        onFocus={() => setShowTemplateDropdown(true)}
                        required
                      />
                      
                      {showTemplateDropdown && (
                        <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-40 overflow-y-auto">
                          {filteredServiceTemplates.length === 0 ? (
                            <div className="p-3 text-sm text-gray-500 text-center">
                              {serviceTemplates.length === 0 
                                ? "No service templates available" 
                                : `No templates match "${templateSearchQuery}"`
                              }
                            </div>
                          ) : (
                            filteredServiceTemplates.map((template) => (
                              <div
                                key={template.id}
                                onClick={() => handleServiceTemplateSelect(template.id)}
                                className="p-3 hover:bg-accent/10 cursor-pointer border-b last:border-b-0"
                              >
                                <div className="flex justify-between items-center">
                                  <div>
                                    <div className="font-medium">{template.name}</div>
                                    <div className="text-sm text-gray-500">{template.category}</div>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-semibold text-accent">{formatCurrency(template.price)}</div>
                                    <div className="text-xs text-gray-400">{template.duration_minutes} min</div>
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                    
                    {selectedTemplateId && (
                      <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium text-green-800">Selected Template</span>
                          <Button
                            type="button"
                            onClick={() => {
                              setSelectedTemplateId("");
                              setTemplateSearchQuery("");
                              setFormData(prev => ({
                                ...prev,
                                service_name: "",
                                service_category: "",
                                service_price: 0,
                                service_duration_minutes: 60
                              }));
                            }}
                            size="sm"
                            variant="outline"
                            className="text-xs h-6"
                          >
                            Clear
                          </Button>
                        </div>
                        <div className="mt-1 text-sm text-green-700">
                          {serviceTemplates.find(t => t.id === selectedTemplateId)?.name} - 
                          {formatCurrency(serviceTemplates.find(t => t.id === selectedTemplateId)?.price || 0)}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <Label>Category *</Label>
                    <Input
                      value={formData.service_category}
                      onChange={(e) => handleInputChange('service_category', e.target.value)}
                      placeholder="e.g., Hair, Nails, Facial"
                      required
                    />
                  </div>
                  
                  <div>
                    <Label>Price *</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.service_price}
                      onChange={(e) => handleInputChange('service_price', parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      required
                    />
                  </div>
                  
                  <div>
                    <Label>Duration (minutes) *</Label>
                    <Input
                      type="number"
                      value={formData.service_duration_minutes}
                      onChange={(e) => handleInputChange('service_duration_minutes', parseInt(e.target.value) || 60)}
                      placeholder="60"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Multi-Session Service */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Calendar className="h-5 w-5 text-medium-gray" />
                  <h3 className="text-lg font-bold text-medium-gray">Multi-Session Service</h3>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <Label>Total Sessions *</Label>
                    <Input
                      type="number"
                      min="1"
                      max="12"
                      value={formData.total_sessions}
                      onChange={(e) => handleInputChange('total_sessions', parseInt(e.target.value) || 0)}
                      placeholder="4"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Number of sessions for this service package (e.g., 4 sessions)
                    </p>
                  </div>
                  
                  <div>
                    <Label>Interval Between Sessions (Months) *</Label>
                    <Input
                      type="number"
                      min="1"
                      max="24"
                      value={formData.session_interval_months}
                      onChange={(e) => handleInputChange('session_interval_months', parseInt(e.target.value) || 0)}
                      placeholder="6"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      How many months between each session (e.g., 6 months)
                    </p>
                  </div>
                  
                  <div>
                    <Label>First Appointment Date *</Label>
                    <Input
                      type="date"
                      value={formData.first_appointment_date}
                      onChange={(e) => handleInputChange('first_appointment_date', e.target.value)}
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Date of the first session
                    </p>
                  </div>
                  
                  <div>
                    <Label>Appointment Time *</Label>
                    <Input
                      type="time"
                      value={formData.appointment_time}
                      onChange={(e) => handleInputChange('appointment_time', e.target.value)}
                      required
                    />
                  </div>
                  
                  <div>
                    <Label>Service Duration (minutes) *</Label>
                    <Input
                      type="number"
                      min="15"
                      step="15"
                      value={formData.service_duration_minutes}
                      onChange={(e) => handleInputChange('service_duration_minutes', parseInt(e.target.value) || 60)}
                      placeholder="60"
                      required
                    />
                  </div>
                  
                  <div>
                    <Label>Assigned Staff</Label>
                    <Select
                      value={formData.assigned_staff_id || "none"}
                      onValueChange={(value) => handleInputChange('assigned_staff_id', value === "none" ? "" : value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select staff member" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No staff assigned</SelectItem>
                        {workers && workers.length > 0 ? workers.map((worker) => (
                          <SelectItem key={worker.id} value={worker.id}>
                            {worker.name}
                          </SelectItem>
                        )) : (
                          <SelectItem value="no-workers" disabled>
                            No staff members available
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Session Schedule Preview */}
                  {formData.first_appointment_date && formData.total_sessions && formData.session_interval_months && (
                    <div className="mt-4 p-4 bg-gradient-to-r from-primary/10 to-accent/10 border-2 border-primary/20 rounded-lg">
                      <h4 className="font-semibold text-primary mb-2">Session Schedule</h4>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p><span className="font-medium">Total Sessions:</span> {formData.total_sessions}</p>
                        <p><span className="font-medium">Interval:</span> {formData.session_interval_months} month{formData.session_interval_months > 1 ? 's' : ''}</p>
                        <div className="mt-2">
                          <p className="font-medium mb-1">Session Dates:</p>
                          {(() => {
                            const sessionDates = [];
                            const firstDate = new Date(formData.first_appointment_date);
                            for (let i = 0; i < formData.total_sessions; i++) {
                              const sessionDate = new Date(firstDate);
                              sessionDate.setMonth(sessionDate.getMonth() + (i * formData.session_interval_months));
                              sessionDates.push(sessionDate.toLocaleDateString());
                            }
                            return sessionDates.map((date, index) => (
                              <p key={index} className="text-xs">Session {index + 1}: {date}</p>
                            ));
                          })()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 4: Dual Alert System & Notes */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Bell className="h-5 w-5 text-primary" />
                  <h3 className="text-lg font-bold text-primary">Dual Alert System</h3>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <Label>Early Reminder (Months Before) *</Label>
                    <Input
                      type="number"
                      min="1"
                      max="12"
                      value={formData.early_reminder_months}
                      onChange={(e) => handleInputChange('early_reminder_months', parseInt(e.target.value) || 0)}
                      placeholder="2"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      First alert: How many months before each session (e.g., 2 months)
                    </p>
                  </div>
                  
                  <div>
                    <Label>Final Reminder (Days Before) *</Label>
                    <Input
                      type="number"
                      min="1"
                      max="30"
                      value={formData.final_reminder_days}
                      onChange={(e) => handleInputChange('final_reminder_days', parseInt(e.target.value) || 0)}
                      placeholder="7"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Second alert: How many days before each session (e.g., 7 days)
                    </p>
                  </div>
                  
                  <div>
                    <Label>Due Reminder (Months After) *</Label>
                    <Input
                      type="number"
                      min="1"
                      max="12"
                      value={formData.due_reminder_months}
                      onChange={(e) => handleInputChange('due_reminder_months', parseInt(e.target.value) || 0)}
                      placeholder="1"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Overdue alert: How many months after due date to trigger reminder (e.g., 1 month)
                    </p>
                  </div>
                  
                  <div>
                    <Label>Commission Rate (%)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={formData.commission_rate}
                      onChange={(e) => handleInputChange('commission_rate', parseFloat(e.target.value) || 0)}
                      placeholder="e.g., 10"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Commission amount: {(() => {
                        // Find the worker's commission rate from the workers array
                        const assignedWorker = (workers || []).find(worker => worker.id === formData.assigned_staff_id);
                        const workerCommissionRate = assignedWorker?.commission_rate ?? 0;
                        const commissionRate = formData.commission_rate ?? workerCommissionRate;
                        return formatCurrency((formData.service_price * commissionRate) / 100);
                      })()}
                    </p>
                    {formData.assigned_staff_id && formData.assigned_staff_id !== 'none' && (() => {
                      const assignedWorker = (workers || []).find(w => w.id === formData.assigned_staff_id);
                      const workerRate = assignedWorker?.commission_rate ?? 0;
                      const isUsingWorkerRate = formData.commission_rate === workerRate;
                      
                      return (
                        <div className="mt-1">
                          <p className={`text-xs ${isUsingWorkerRate ? 'text-green-600' : 'text-blue-600'}`}>
                            {isUsingWorkerRate ? '✓ Using worker\'s default rate' : 'Worker\'s default rate'}: {workerRate}%
                          </p>
                          {!isUsingWorkerRate && (
                            <p className="text-xs text-gray-500">
                              Custom rate: {formData.commission_rate}%
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  
                  <div>
                    <Label>Service Notes</Label>
                    <Textarea
                      value={formData.notes}
                      onChange={(e) => handleInputChange('notes', e.target.value)}
                      placeholder="Additional notes about this periodic service, special requirements, or customer preferences..."
                      rows={4}
                      className="resize-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="bg-gradient-to-r from-primary/10 to-accent/10 p-4 border-t mt-auto">
          <div className="flex gap-2">
            {currentStep > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(currentStep - 1)}
                className="flex-1"
              >
                Previous
              </Button>
            )}
            
            {currentStep < totalSteps ? (
              <Button
                type="button"
                onClick={() => setCurrentStep(currentStep + 1)}
                className="flex-1 bg-primary hover:bg-primary/90"
              >
                Next
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isSubmitting}
                className="flex-1 bg-primary hover:bg-primary/90"
              >
                {isSubmitting ? "Saving..." : editingService ? "Update Service" : "Create Service"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
