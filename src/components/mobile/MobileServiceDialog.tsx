import React, { useState, useEffect, useRef } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
  X,
  Minus
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { ExtendedServiceFormData, ServiceProduct, ServiceExpenseFormData } from '@/utils/validation';

interface MobileServiceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ExtendedServiceFormData, serviceProducts: ServiceProduct[], serviceExpenses: ServiceExpenseFormData[]) => Promise<void>;
  editingService?: any;
  customers: any[];
  workers: any[];
  inventoryItems: any[];
  serviceTemplates: any[];
  formData: ExtendedServiceFormData;
  setFormData: (data: ExtendedServiceFormData) => void;
  serviceProducts: ServiceProduct[];
  setServiceProducts: (products: ServiceProduct[]) => void;
  serviceExpenses: ServiceExpenseFormData[];
  setServiceExpenses: (expenses: ServiceExpenseFormData[]) => void;
  resetForm: () => void;
}

export function MobileServiceDialog({
  isOpen,
  onClose,
  onSubmit,
  editingService,
  customers,
  workers,
  inventoryItems,
  serviceTemplates,
  formData,
  setFormData,
  serviceProducts,
  setServiceProducts,
  serviceExpenses,
  setServiceExpenses,
  resetForm
}: MobileServiceDialogProps) {
  const isMobile = useIsMobile();
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const templateDropdownRef = useRef<HTMLDivElement>(null);

  const totalSteps = 6;

  // Filter service templates based on search
  const filteredServiceTemplates = serviceTemplates.filter(template =>
    template.name.toLowerCase().includes(templateSearchQuery.toLowerCase()) ||
    template.category.toLowerCase().includes(templateSearchQuery.toLowerCase())
  );

  // Handle service template selection
  const handleServiceTemplateSelect = (templateId: string) => {
    const template = serviceTemplates.find(t => t.id === templateId);
    if (template) {
      setSelectedTemplateId(templateId);
      setTemplateSearchQuery(template.name);
      setFormData({
        ...formData,
        service_name: template.name,
        service_category: template.category,
        service_price: template.price,
        payment_amount: template.price,
        commission_rate: template.commission_rate || 0
      });
      setShowTemplateDropdown(false);
    }
  };

  // Handle input changes
  const handleInputChange = (field: keyof ExtendedServiceFormData, value: any) => {
    setFormData({ ...formData, [field]: value });
  };

  // Add service product
  const addServiceProduct = () => {
    setServiceProducts([...serviceProducts, {
      inventory_item_id: '',
      quantity: 1,
      price_per_unit: 0,
      total_price: 0
    }]);
  };

  // Update service product
  const updateServiceProduct = (index: number, field: keyof ServiceProduct, value: any) => {
    const updated = [...serviceProducts];
    updated[index] = { ...updated[index], [field]: value };
    
    if (field === 'quantity' || field === 'price_per_unit') {
      updated[index].total_price = updated[index].quantity * updated[index].price_per_unit;
    }
    
    setServiceProducts(updated);
  };

  // Remove service product
  const removeServiceProduct = (index: number) => {
    setServiceProducts(serviceProducts.filter((_, i) => i !== index));
  };

  // Add expense
  const addExpense = () => {
    setServiceExpenses([...serviceExpenses, {
      expense_name: '',
      amount: 0,
      expense_date: new Date().toISOString().split('T')[0],
      category: '',
      expense_description: ''
    }]);
  };

  // Update expense
  const updateExpense = (index: number, field: keyof ServiceExpenseFormData, value: any) => {
    const updated = [...serviceExpenses];
    updated[index] = { ...updated[index], [field]: value };
    setServiceExpenses(updated);
  };

  // Remove expense
  const removeExpense = (index: number) => {
    setServiceExpenses(serviceExpenses.filter((_, i) => i !== index));
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await onSubmit(formData, serviceProducts, serviceExpenses);
      onClose();
      resetForm();
      setCurrentStep(1);
    } catch (error) {
      console.error('Error submitting service:', error);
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
    if (editingService && isOpen) {
      console.log('Mobile Dialog - Editing Service:', editingService);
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
      const matchingTemplate = serviceTemplates.find(t => t.name === editingService.service_name);
      if (matchingTemplate) {
        setSelectedTemplateId(matchingTemplate.id);
        setTemplateSearchQuery(matchingTemplate.name);
      } else {
        setTemplateSearchQuery(editingService.service_name || "");
      }
    }
  }, [editingService, isOpen, serviceTemplates]);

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
                {editingService ? "Edit Service" : "Add New Service"}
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
                        value={formData.customer_name}
                        onChange={(e) => handleInputChange('customer_name', e.target.value)}
                        placeholder="Enter customer name"
                        required
                      />
                    </div>
                    <div>
                      <Label>Customer Email</Label>
                      <Input
                        type="email"
                        value={formData.customer_email}
                        onChange={(e) => handleInputChange('customer_email', e.target.value)}
                        placeholder="Enter email address"
                      />
                    </div>
                    <div>
                      <Label>Customer Phone</Label>
                      <Input
                        value={formData.customer_phone}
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
                                payment_amount: 0,
                                commission_rate: 0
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
                      placeholder="e.g., Haircut, Coloring, Styling"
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
                </div>
              </div>
            )}

            {/* Step 3: Staff & Scheduling */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Calendar className="h-5 w-5 text-medium-gray" />
                  <h3 className="text-lg font-bold text-medium-gray">Staff & Scheduling</h3>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <Label>Staff Member</Label>
                    <Select
                      value={formData.staff_member_id}
                      onValueChange={(value) => {
                        const selectedWorker = workers.find(worker => worker.id === value);
                        setFormData(prev => ({
                          ...prev,
                          staff_member_id: value,
                          commission_rate: selectedWorker?.commission_rate || 0
                        }));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select staff member (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        {workers.map((worker) => (
                          <SelectItem key={worker.id} value={worker.id}>
                            {worker.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>Status *</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(value) => setFormData({ ...formData, status: value as "pending" | "completed" | "cancelled" })}
                      required
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>Date & Time *</Label>
                    <Input
                      type="datetime-local"
                      value={formData.date_time}
                      onChange={(e) => handleInputChange('date_time', e.target.value)}
                      required
                    />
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
                      placeholder="Leave empty for worker default"
                    />
                    {formData.commission_rate > 0 && (
                      <div className="mt-1 flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-green-600" />
                        <span className="text-sm font-medium text-green-600">
                          +{formatCurrency((formData.service_price * formData.commission_rate) / 100)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Payment Information */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <DollarSign className="h-5 w-5 text-accent" />
                  <h3 className="text-lg font-bold text-accent">Payment Information</h3>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <Label>Payment Type *</Label>
                    <Select
                      value={formData.payment_type}
                      onValueChange={(value) => handleInputChange('payment_type', value)}
                      required
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select payment method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">💵 Cash</SelectItem>
                        <SelectItem value="card">💳 Card</SelectItem>
                        <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                        <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                        <SelectItem value="credit">📋 Credit</SelectItem>
                        <SelectItem value="other">❓ Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>Amount Paid</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.payment_amount}
                      onChange={(e) => handleInputChange('payment_amount', parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                    />
                    <p className="text-xs text-gray-500 mt-1">Leave empty to use service price</p>
                  </div>
                  
                  <div>
                    <Label>Payment Reference</Label>
                    <Input
                      value={formData.payment_reference}
                      onChange={(e) => handleInputChange('payment_reference', e.target.value)}
                      placeholder="Transaction ID, receipt number, etc."
                    />
                    <p className="text-xs text-gray-500 mt-1">Optional: Reference number for tracking payment</p>
                  </div>
                  
                  <div>
                    <Label>External Worker Payment</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.external_worker_payment}
                      onChange={(e) => handleInputChange('external_worker_payment', parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                    />
                    <p className="text-xs text-gray-500 mt-1">Amount paid to external worker</p>
                  </div>
                  
                  <div>
                    <Label>External Worker Name</Label>
                    <Input
                      value={formData.external_worker_name}
                      onChange={(e) => handleInputChange('external_worker_name', e.target.value)}
                      placeholder="Enter external worker name"
                    />
                  </div>
                  
                  <div>
                    <Label>External Worker Phone</Label>
                    <Input
                      value={formData.external_worker_phone}
                      onChange={(e) => handleInputChange('external_worker_phone', e.target.value)}
                      placeholder="Enter phone number"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Inventory & Expenses */}
            {currentStep === 5 && (
              <div className="space-y-6">
                {/* Inventory Items */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-primary" />
                      <h3 className="text-lg font-bold text-primary">Inventory Items</h3>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addServiceProduct}
                      disabled={inventoryItems.length === 0}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Item
                    </Button>
                  </div>
                  
                  {inventoryItems.length === 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <p className="text-sm text-amber-700">
                        ⚠️ No inventory items available. Please add items in the Inventory tab first.
                      </p>
                    </div>
                  )}
                  
                  {serviceProducts.length > 0 && (
                    <div className="space-y-2">
                      {serviceProducts.map((product, index) => (
                        <div key={index} className="p-3 bg-gray-50 border rounded-lg">
                          <div className="grid grid-cols-2 gap-2 mb-2">
                            <div>
                              <Label className="text-xs">Item</Label>
                              <Select
                                value={product.inventory_item_id}
                                onValueChange={(value) => {
                                  const selectedItem = inventoryItems.find(item => item.id === value);
                                  if (selectedItem) {
                                    updateServiceProduct(index, 'inventory_item_id', value);
                                    updateServiceProduct(index, 'price_per_unit', selectedItem.unit_price);
                                  }
                                }}
                              >
                                <SelectTrigger className="h-8">
                                  <SelectValue placeholder="Select item" />
                                </SelectTrigger>
                                <SelectContent>
                                  {inventoryItems.map((item) => (
                                    <SelectItem key={item.id} value={item.id}>
                                      {item.name} - {formatCurrency(item.unit_price)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="flex gap-1">
                              <div className="flex-1">
                                <Label className="text-xs">Qty</Label>
                                <Input
                                  type="number"
                                  min="1"
                                  value={product.quantity}
                                  onChange={(e) => updateServiceProduct(index, 'quantity', parseInt(e.target.value) || 1)}
                                  className="h-8"
                                />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeServiceProduct(index)}
                                className="h-8 w-8 p-0 text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <div className="text-sm text-gray-600">
                            Total: {formatCurrency(product.quantity * product.price_per_unit)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Service Expenses */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-medium-gray" />
                      <h3 className="text-lg font-bold text-medium-gray">Service Expenses</h3>
                    </div>
                    <Button
                      type="button"
                      onClick={addExpense}
                      size="sm"
                      className="bg-medium-gray hover:bg-medium-gray/90 text-white"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Expense
                    </Button>
                  </div>
                  
                  {serviceExpenses.length > 0 && (
                    <div className="space-y-2">
                      {serviceExpenses.map((expense, index) => (
                        <div key={index} className="p-3 bg-gray-50 border rounded-lg">
                          <div className="grid grid-cols-2 gap-2 mb-2">
                            <div>
                              <Label className="text-xs">Expense Name</Label>
                              <Input
                                value={expense.expense_name}
                                onChange={(e) => updateExpense(index, 'expense_name', e.target.value)}
                                placeholder="Expense name"
                                className="h-8"
                              />
                            </div>
                            <div>
                              <Label className="text-xs">Amount</Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={expense.amount}
                                onChange={(e) => updateExpense(index, 'amount', parseFloat(e.target.value) || 0)}
                                placeholder="0.00"
                                className="h-8"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <Label className="text-xs">Date</Label>
                              <Input
                                type="date"
                                value={expense.expense_date}
                                onChange={(e) => updateExpense(index, 'expense_date', e.target.value)}
                                className="h-8"
                              />
                            </div>
                            <div className="flex gap-1">
                              <div className="flex-1">
                                <Label className="text-xs">Category</Label>
                                <Input
                                  value={expense.category || ''}
                                  onChange={(e) => updateExpense(index, 'category', e.target.value)}
                                  placeholder="Category"
                                  className="h-8"
                                />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeExpense(index)}
                                className="h-8 w-8 p-0 text-red-600"
                              >
                                <Minus className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 6: Notes */}
            {currentStep === 6 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="h-5 w-5 text-accent" />
                  <h3 className="text-lg font-bold text-accent">Additional Notes</h3>
                </div>
                
                <div>
                  <Label>Service Notes</Label>
                  <Textarea
                    value={formData.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                    placeholder="Add any additional notes about the service, customer preferences, or special requirements..."
                    rows={6}
                    className="resize-none"
                  />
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
                className="flex-1 h-12"
              >
                Previous
              </Button>
            )}
            
            {currentStep < totalSteps ? (
              <Button
                type="button"
                onClick={() => setCurrentStep(currentStep + 1)}
                className="flex-1 bg-primary hover:bg-primary/90 h-12"
              >
                Next
              </Button>
            ) : (
              <Button
                type="submit"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex-1 bg-primary hover:bg-primary/90 h-12"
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
