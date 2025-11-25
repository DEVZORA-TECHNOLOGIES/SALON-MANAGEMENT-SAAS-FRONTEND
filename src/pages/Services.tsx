import { useState, useEffect, useCallback, useRef } from "react";
import { Plus, Search, Edit, Trash2, Receipt, Calendar, Users, Scissors, DollarSign, Clock, UserCheck, TrendingUp, RefreshCw, Package, FileText, Minus, BarChart3, CheckCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ReceiptDialog } from "@/components/services/ReceiptDialog";
import { InventoryAvailabilityCheck } from "@/components/services/InventoryAvailabilityCheck";
import { MultiPaymentComponent, PaymentMethod } from "@/components/services/MultiPaymentComponent";
import { updateWorkerEarnings } from "@/utils/workerEarnings";
import { formatCurrency } from "@/lib/utils";
import { extendedServiceValidation, ExtendedServiceFormData, serviceExpenseValidation, ServiceExpenseFormData } from "@/utils/validation";
import { secureFormSubmit, secureInput } from "@/utils/security";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileServicesLayout } from "@/components/mobile/MobileServicesLayout";
import { sendClientNotificationEmail, getMarketingTeamEmail } from "@/utils/clientNotification";
import { sendClientFollowUpEmail as sendBackendEmail } from "@/utils/emailServer";

interface Service {
  id: string;
  customer_id: string;
  service_name: string;
  service_category: string;
  service_price: number;
  staff_member_id: string | null;
  status: string;
  date_time: string;
  notes: string | null;
  created_by: string;
  created_at: string;
  commission_rate?: number | null;
  payment_type?: string;
  payment_reference?: string | null;
  payment_status?: string;
  payment_date?: string | null;
  payment_amount?: number | null;
  external_worker_payment?: number | null;
  external_worker_name?: string | null;
  external_worker_phone?: string | null;
  net_amount?: number | null;
  customers?: { name: string; email: string; phone: string } | null;
  workers?: { name: string } | null;
}

interface ServiceExpense {
  id: string;
  service_id: string;
  expense_name: string;
  expense_description: string | null;
  amount: number;
  expense_date: string;
  category: string | null;
  created_at: string;
  updated_at: string;
  created_by: string;
}

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

interface Worker {
  id: string;
  name: string;
  commission_rate?: number;
}

interface InventoryItem {
  id: string;
  name: string;
  current_stock: number;
  min_stock_level: number;
  max_stock_level: number;
  unit_price: number;
  expiry_date: string | null;
  supplier: string | null;
  barcode: string | null;
  category_id: string | null;
  created_at: string;
  created_by: string;
}

interface ServiceProduct {
  inventory_item_id: string;
  quantity: number;
  price_per_unit: number;
  total_price: number;
}

interface ServiceTemplate {
  id: string;
  name: string;
  category: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  is_active: boolean;
}

export default function Services() {
  const isMobile = useIsMobile();
  const [services, setServices] = useState<Service[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [serviceTemplates, setServiceTemplates] = useState<ServiceTemplate[]>([]);
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);
  const templateDropdownRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [isInventoryCheckOpen, setIsInventoryCheckOpen] = useState(false);
  const [pendingServiceCompletion, setPendingServiceCompletion] = useState<Service | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  
  const [formData, setFormData] = useState<ExtendedServiceFormData>({
    customer_id: "",
    customer_name: "",
    customer_email: "",
    customer_phone: "",
    service_name: "",
    service_category: "",
    service_price: 0,
    staff_member_id: "",
    status: "pending",
    date_time: new Date().toISOString().slice(0, 16),
    notes: "",
    commission_rate: 0,
    payment_type: "cash",
    payment_reference: "",
    payment_amount: 0,
    external_worker_payment: 0,
    external_worker_name: "",
    external_worker_phone: "",
  });

  const [serviceProducts, setServiceProducts] = useState<ServiceProduct[]>([]);
  const [serviceExpenses, setServiceExpenses] = useState<ServiceExpense[]>([]);
  const [servicePayments, setServicePayments] = useState<PaymentMethod[]>([]);
  const [useMultiplePayments, setUseMultiplePayments] = useState(false);
  const [allServiceExpenses, setAllServiceExpenses] = useState<ServiceExpense[]>([]);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("services");
  const [expenseFilterMonth, setExpenseFilterMonth] = useState("all");
  const [expenseSortBy, setExpenseSortBy] = useState("date"); // date, service, amount, customer
  
  const { user } = useAuth();
  const { toast } = useToast();

  // Handle service template selection
  const handleServiceTemplateSelect = (templateId: string) => {
    setSelectedTemplateId(templateId);
    setShowTemplateDropdown(false);
    const template = serviceTemplates.find(t => t.id === templateId);
    if (template) {
      setFormData(prev => ({
        ...prev,
        service_name: template.name,
        service_category: template.category,
        service_price: template.price,
        payment_amount: template.price, // Set payment amount to service price by default
        commission_rate: 0 // Reset commission rate when template is selected
      }));
    }
  };

  // Filter service templates based on search query
  const filteredServiceTemplates = templateSearchQuery.trim() === '' 
    ? serviceTemplates 
    : serviceTemplates.filter(template =>
        template.name.toLowerCase().includes(templateSearchQuery.toLowerCase()) ||
        template.category.toLowerCase().includes(templateSearchQuery.toLowerCase())
      );

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (templateDropdownRef.current && !templateDropdownRef.current.contains(event.target as Node)) {
        setShowTemplateDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Secure input handler with sanitization
  const handleInputChange = (field: keyof ExtendedServiceFormData, value: string | number) => {
    let sanitizedValue = value;
    
    if (typeof value === 'string') {
      switch (field) {
        case 'customer_name':
        case 'service_name':
        case 'service_category':
          sanitizedValue = secureInput.string(value);
          break;
        case 'customer_email':
          sanitizedValue = secureInput.email(value);
          break;
        case 'customer_phone':
          sanitizedValue = secureInput.phone(value);
          break;
        case 'date_time':
        case 'notes':
          sanitizedValue = value; // These are handled by specific validation
          break;
        default:
          sanitizedValue = secureInput.string(value);
      }
    } else if (typeof value === 'number') {
      sanitizedValue = value; // Numbers don't need sanitization
    }
    
    setFormData(prev => ({ ...prev, [field]: sanitizedValue }));
  };

  const fetchData = useCallback(async () => {
    try {
      const [servicesResponse, customersResponse, workersResponse, inventoryResponse, templatesResponse] = await Promise.all([
        supabase
          .from("services")
          .select(`
            *,
            customers:customer_id (name, email, phone),
            workers:staff_member_id (name, commission_rate)
          `)
          .order("date_time", { ascending: false, nullsLast: true }) //main order
          .order("created_at", { ascending: false }), // tie-breaker
        supabase.from("customers").select("*").order("name"),
        supabase.from("workers").select("*").order("name"),
        supabase.from("inventory_items").select("*").order("name"),
        supabase.from("service_templates").select("*").eq("is_active", true).order("name")
      ]);

      if (servicesResponse.error) throw servicesResponse.error;
      if (customersResponse.error) throw customersResponse.error;
      if (workersResponse.error) throw workersResponse.error;
      if (inventoryResponse.error) throw inventoryResponse.error;
      if (templatesResponse.error) throw templatesResponse.error;

      // Debug: Log service data to check commission rates
      console.log('Services data:', servicesResponse.data);
      console.log('Workers data:', workersResponse.data);

      // Transform the services data to match our interface
      const transformedServices = (servicesResponse.data || []).map(service => ({
        ...service,
        customers: service.customers && typeof service.customers === 'object' && !('error' in (service.customers as object)) ? service.customers : null,
        workers: service.workers && typeof service.workers === 'object' && !('error' in (service.workers as object)) ? service.workers : null
      }));
      setServices(transformedServices);
      setCustomers(customersResponse.data || []);
      setWorkers(workersResponse.data || []);
      setServiceTemplates(templatesResponse.data || []);
      
      // Handle inventory data with better error handling
      if (inventoryResponse.data && inventoryResponse.data.length > 0) {
        setInventoryItems(inventoryResponse.data);
        console.log('Fetched inventory items:', inventoryResponse.data);
      } else {
        console.warn('No inventory items found or inventory_items table is empty');
        setInventoryItems([]);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);



  const handleSubmitInternal = async (formData: ExtendedServiceFormData, serviceProducts: ServiceProduct[], serviceExpenses: ServiceExpenseFormData[]) => {
    if (!user) return;

    console.log('Form submission - Service products:', serviceProducts);
    console.log('Form submission - Form data:', formData);

    // Validate service products - only validate products that have a inventory_item_id selected
    const productsToValidate = serviceProducts.filter(sp => sp.inventory_item_id);
    const invalidProducts = productsToValidate.filter(sp => 
      sp.quantity <= 0 || sp.price_per_unit <= 0
    );
    
    // Check if there are products with no inventory_item_id selected
    const productsWithoutSelection = serviceProducts.filter(sp => !sp.inventory_item_id);
    if (productsWithoutSelection.length > 0) {
      toast({
        title: "Product Selection Error",
        description: "Please select a product for all product rows before submitting.",
        variant: "destructive",
      });
      return;
    }
    
    if (invalidProducts.length > 0) {
      console.log('Invalid products:', invalidProducts);
      console.log('All service products:', serviceProducts);
      
      const errorDetails = invalidProducts.map((sp, index) => {
        if (!sp.inventory_item_id) return `Product ${index + 1}: No product selected`;
        if (sp.quantity <= 0) return `Product ${index + 1}: Invalid quantity (${sp.quantity})`;
        return `Product ${index + 1}: Unknown error`;
      }).join(', ');
      
      toast({
        title: "Product Validation Error",
        description: errorDetails,
        variant: "destructive",
      });
      return;
    }

    // Additional validation for required fields
    if (!formData.customer_id && !formData.customer_name.trim()) {
      toast({
        title: "Validation Error",
        description: "Please select a customer or enter customer details.",
        variant: "destructive",
      });
      return;
    }

    if (!formData.service_name.trim() || !formData.service_category.trim() || !formData.service_price) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required service fields.",
        variant: "destructive",
      });
      return;
    }

    try {
      let customerId = formData.customer_id;

      // Create new customer if needed
      if (isNewCustomer && formData.customer_name.trim()) {
        const { data: newCustomer, error: customerError } = await supabase
          .from("customers")
          .insert({
            name: formData.customer_name,
            email: formData.customer_email || null,
            phone: formData.customer_phone || null,
            created_by: user.id,
          })
          .select()
          .single();

        if (customerError) throw customerError;
        customerId = newCustomer.id;
        
        // Refresh customers list
        const { data: updatedCustomers } = await supabase
          .from("customers")
          .select("id, name, email, phone")
          .order("name");
        setCustomers(updatedCustomers || []);
      }

      // Calculate total payment amount from multiple payments
      const totalPaymentAmount = servicePayments.length > 0 
        ? servicePayments.reduce((sum, payment) => sum + payment.amount, 0)
        : formData.payment_amount || formData.service_price;

      const serviceData = {
        customer_id: customerId,
        service_name: formData.service_name,
        service_category: formData.service_category,
        service_price: formData.service_price,
        staff_member_id: formData.staff_member_id || null,
        status: formData.status,
        date_time: formData.date_time,
        notes: formData.notes || null,
        commission_rate: formData.commission_rate ?? null,
        payment_type: servicePayments.length > 0 ? 'multiple' : formData.payment_type,
        payment_reference: formData.payment_reference || null,
        payment_amount: totalPaymentAmount,
        payment_status: formData.status === 'completed' ? 'completed' : 'pending',
        payment_date: formData.status === 'completed' ? new Date().toISOString() : null,
        external_worker_payment: formData.external_worker_payment || 0,
        external_worker_name: formData.external_worker_name || null,
        external_worker_phone: formData.external_worker_phone || null,
        created_by: user.id,
      };

      if (editingService) {
        const { error } = await supabase
          .from("services")
          .update(serviceData)
          .eq("id", editingService.id);

        if (error) throw error;

        // Update service products for existing service
        if (serviceProducts.length > 0) {
          // First, delete existing service products
          const { error: deleteError } = await supabase
            .from("service_products")
            .delete()
            .eq("service_id", editingService.id);

          if (deleteError) throw deleteError;

          // Then insert new service products
          const serviceProductsData = serviceProducts.map(sp => ({
            service_id: editingService.id,
            product_id: sp.inventory_item_id,
            quantity: sp.quantity,
            price_per_unit: sp.price_per_unit,
            total_price: sp.total_price || sp.quantity * sp.price_per_unit,
          }));

          const { error: productsError } = await supabase
            .from("service_products")
            .insert(serviceProductsData);

          if (productsError) throw productsError;
        } else {
          // If no products, delete all existing service products
          const { error: deleteError } = await supabase
            .from("service_products")
            .delete()
            .eq("service_id", editingService.id);

          if (deleteError) throw deleteError;
        }

        // Update service expenses for existing service
        // Since expenses are now deleted immediately when removed, we only need to save new/updated expenses
        if (serviceExpenses.length > 0) {
          await saveServiceExpenses(editingService.id);
        }

        // Update service payments
        if (servicePayments.length > 0) {
          // First, delete existing service payments
          const { error: deletePaymentsError } = await supabase
            .from("service_payments" as any)
            .delete()
            .eq("service_id", editingService.id);

          if (deletePaymentsError) throw deletePaymentsError;

          // Then insert new service payments
          const servicePaymentsData = servicePayments.map(payment => ({
            service_id: editingService.id,
            payment_method: payment.method,
            amount: payment.amount,
            created_by: user.id,
          }));

          const { error: paymentsError } = await supabase
            .from("service_payments" as any)
            .insert(servicePaymentsData);

          if (paymentsError) throw paymentsError;
        }

        toast({ title: "Success", description: "Service updated successfully" });
        
        // Send email notification if service status was changed to completed
        if (formData.status === 'completed' && editingService?.status !== 'completed') {
          try {
            // Get customer details
            const customer = customers.find(c => c.id === serviceData.customer_id);
            if (customer) {
              console.log('🔔 Service status changed to completed - sending email notification...');
              
              const clientDetails = {
                name: customer.name,
                phone: customer.phone || null,
                email: customer.email || null,
                serviceName: formData.service_name,
                serviceCategory: formData.service_category,
                servicePrice: formData.service_price,
                serviceDate: formData.date_time
              };

              const emailResult = await sendBackendEmail(clientDetails);
              
              if (emailResult.success) {
                console.log('✅ Email sent for status change to completed');
              } else {
                console.warn('⚠️ Email notification failed for status change:', emailResult.message);
              }
            }
          } catch (emailError) {
            console.error('Error sending email for status change:', emailError);
          }
        }
      } else {
        const { data: newService, error } = await supabase
          .from("services")
          .insert(serviceData)
          .select()
          .single();

        if (error) throw error;

        // Add service products
        if (serviceProducts.length > 0) {
          const serviceProductsData = serviceProducts.map(sp => ({
            service_id: newService.id,
            product_id: sp.inventory_item_id,
            quantity: sp.quantity,
            price_per_unit: sp.price_per_unit,
            total_price: sp.total_price || sp.quantity * sp.price_per_unit,
          }));

          const { error: productsError } = await supabase
            .from("service_products")
            .insert(serviceProductsData);

          if (productsError) throw productsError;
        }

        // Add service expenses
        if (serviceExpenses.length > 0) {
          await saveServiceExpenses(newService.id);
        }

        // Add service payments
        if (servicePayments.length > 0) {
          const servicePaymentsData = servicePayments.map(payment => ({
            service_id: newService.id,
            payment_method: payment.method,
            amount: payment.amount,
            created_by: user.id,
          }));

          const { error: paymentsError } = await supabase
            .from("service_payments" as any)
            .insert(servicePaymentsData);

          if (paymentsError) throw paymentsError;
        }

        toast({ title: "Success", description: "Service created successfully" });
        
        // Send email notification if service is completed when created
        if (formData.status === 'completed') {
          try {
            // Get customer details
            const customer = customers.find(c => c.id === newService.customer_id);
            if (customer) {
              console.log('🔔 Service created with completed status - sending email notification...');
              
              const clientDetails = {
                name: customer.name,
                phone: customer.phone || null,
                email: customer.email || null,
                serviceName: formData.service_name,
                serviceCategory: formData.service_category,
                servicePrice: formData.service_price,
                serviceDate: formData.date_time
              };

              const emailResult = await sendBackendEmail(clientDetails);
              
              if (emailResult.success) {
                console.log('✅ Email sent for newly created completed service');
              } else {
                console.warn('⚠️ Email notification failed for new service:', emailResult.message);
              }
            }
          } catch (emailError) {
            console.error('Error sending email for new service:', emailError);
          }
        }
        
        // Calculate worker earnings if staff member is assigned and service is completed
        if (formData.staff_member_id && formData.status === 'completed') {
          try {
            // Calculate net amount for commission (service price - external worker payment)
            const netAmount = formData.service_price - (formData.external_worker_payment || 0);
            
            const result = await updateWorkerEarnings(
              formData.staff_member_id,
              netAmount,
              formData.date_time,
              formData.commission_rate
            );
            
            if (result.success) {
              console.log("Worker earnings updated:", result.message);
            } else {
              console.warn("Failed to update worker earnings:", result.message);
            }
          } catch (earningsError) {
            console.error("Error updating worker earnings:", earningsError);
          }
        }
      }

      setIsDialogOpen(false);
      setEditingService(null);
      setFormData({
        customer_id: "",
        customer_name: "",
        customer_email: "",
        customer_phone: "",
        service_name: "",
        service_category: "",
        service_price: 0,
        staff_member_id: "",
        status: "pending",
        date_time: new Date().toISOString().slice(0, 16),
        notes: "",
        commission_rate: 0,
        payment_type: "cash",
        payment_reference: "",
        payment_amount: 0,
        external_worker_payment: 0,
        external_worker_name: "",
        external_worker_phone: "",
      });
      setServiceProducts([]);
      
      // Refresh services data
      await fetchData();
      
      // Trigger a custom event to notify other components that inventory-related data has changed
      window.dispatchEvent(new CustomEvent('inventory-data-changed', {
        detail: {
          type: 'service_updated',
          serviceId: editingService?.id || 'new',
          hasInventoryProducts: serviceProducts.length > 0
        }
      }));
      
      // Additional refresh to ensure all data is current
      setTimeout(() => {
        fetchData();
      }, 500);
    } catch (error) {
      console.error("Error saving service:", error);
      toast({
        title: "Error",
        description: "Failed to save service",
        variant: "destructive",
      });
    }
  };

  // Wrapper function for form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSubmitInternal(formData, serviceProducts, serviceExpenses);
  };

  const handleEdit = async (service: Service) => {
    await openDialog(service);
  };

  const handleReceipt = (service: Service) => {
    setSelectedService(service);
    setIsReceiptOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this service?")) return;

    try {
      const { error } = await supabase
        .from("services")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast({ title: "Success", description: "Service deleted successfully" });
      fetchData();
    } catch (error) {
      console.error("Error deleting service:", error);
      toast({
        title: "Error",
        description: "Failed to delete service",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      customer_id: "",
      customer_name: "",
      customer_email: "",
      customer_phone: "",
      service_name: "",
      service_category: "",
      service_price: 0,
      staff_member_id: "",
      status: "pending",
      date_time: new Date().toISOString().slice(0, 16),
      notes: "",
      commission_rate: 0,
      payment_type: "cash",
      payment_reference: "",
      payment_amount: 0,
      external_worker_payment: 0,
      external_worker_name: "",
      external_worker_phone: "",
    });
    setServiceProducts([]);
    setServiceExpenses([]);
    setServicePayments([]);
    setUseMultiplePayments(false);
    setIsNewCustomer(false);
    setSelectedTemplateId("");
    setTemplateSearchQuery("");
    setShowTemplateDropdown(false);
  };

  // Service Expense Functions
  const addExpense = () => {
    const newExpense: ServiceExpenseFormData = {
      expense_name: "",
      expense_description: "",
      amount: 0,
      expense_date: new Date().toISOString().split('T')[0],
      category: "",
    };
    setServiceExpenses([...serviceExpenses, newExpense as ServiceExpense]);
  };

  const removeExpense = async (index: number) => {
    const expenseToRemove = serviceExpenses[index];
    
    // If this is an existing expense (has an ID), delete it from the database immediately
    if (expenseToRemove.id && editingService) {
      try {
        const { error } = await (supabase as any)
          .from("service_expenses")
          .delete()
          .eq("id", expenseToRemove.id);

        if (error) throw error;

        // Refresh the expense overview to reflect the deletion
        await fetchAllServiceExpenses();
        
        toast({
          title: "Success",
          description: "Expense removed successfully",
        });
      } catch (error) {
        console.error("Error deleting expense:", error);
        toast({
          title: "Error",
          description: "Failed to remove expense",
          variant: "destructive",
        });
        return; // Don't remove from local state if database deletion failed
      }
    }
    
    // Remove from local state
    setServiceExpenses(serviceExpenses.filter((_, i) => i !== index));
  };

  const updateExpense = (index: number, field: keyof ServiceExpenseFormData, value: string | number) => {
    const updatedExpenses = [...serviceExpenses];
    updatedExpenses[index] = {
      ...updatedExpenses[index],
      [field]: value,
    };
    setServiceExpenses(updatedExpenses);
  };

  const saveServiceExpenses = async (serviceId: string) => {
    if (serviceExpenses.length === 0) return;

    try {
      for (const expense of serviceExpenses) {
        if (expense.id) {
          // Update existing expense
          const { error: updateError } = await (supabase as any)
            .from("service_expenses")
            .update({
              expense_name: expense.expense_name,
              expense_description: expense.expense_description || null,
              amount: expense.amount,
              expense_date: expense.expense_date,
              category: expense.category || null,
            })
            .eq("id", expense.id);

          if (updateError) throw updateError;
        } else {
          // Insert new expense
          const { error: insertError } = await (supabase as any)
            .from("service_expenses")
            .insert({
              service_id: serviceId,
              expense_name: expense.expense_name,
              expense_description: expense.expense_description || null,
              amount: expense.amount,
              expense_date: expense.expense_date,
              category: expense.category || null,
              created_by: user?.id,
            });

          if (insertError) throw insertError;
        }
      }
    } catch (error) {
      console.error("Error saving service expenses:", error);
      throw error;
    }
  };

  const fetchServiceExpenses = async (serviceId: string) => {
    try {
      const { data, error } = await (supabase as any)
        .from("service_expenses")
        .select("*")
        .eq("service_id", serviceId)
        .order("expense_date", { ascending: false });

      if (error) throw error;
      setServiceExpenses((data as ServiceExpense[]) || []);
    } catch (error) {
      console.error("Error fetching service expenses:", error);
    }
  };

  const fetchAllServiceExpenses = useCallback(async () => {
    try {
      const { data, error } = await (supabase as any)
        .from("service_expenses")
        .select(`
          *,
          services!inner (
            id,
            service_name,
            customer_id,
            customers (name, email, phone)
          )
        `)
        .order("expense_date", { ascending: false });

      if (error) throw error;
      setAllServiceExpenses((data as ServiceExpense[]) || []);
    } catch (error) {
      console.error("Error fetching all service expenses:", error);
      setAllServiceExpenses([]);
    }
  }, []);

  const openDialog = async (service?: Service) => {
    if (service) {
      setEditingService(service);
      setFormData({
        customer_id: service.customer_id,
        customer_name: service.customers?.name || "",
        customer_email: service.customers?.email || "",
        customer_phone: service.customers?.phone || "",
        service_name: service.service_name,
        service_category: service.service_category,
        service_price: service.service_price,
        staff_member_id: service.staff_member_id || "",
        status: service.status as "pending" | "completed" | "cancelled",
        date_time: (() => {
          if (!service.date_time) return new Date().toISOString().slice(0, 16);
          const date = new Date(service.date_time);
          return isNaN(date.getTime()) ? new Date().toISOString().slice(0, 16) : date.toISOString().slice(0, 16);
        })(),
        notes: service.notes || "",
        commission_rate: service.commission_rate || 0,
        payment_type: service.payment_type || "cash",
        payment_reference: service.payment_reference || "",
        payment_amount: service.payment_amount || service.service_price,
        external_worker_payment: service.external_worker_payment || 0,
        external_worker_name: service.external_worker_name || "",
        external_worker_phone: service.external_worker_phone || "",
      });
      
      // Check if this service uses multiple payments
      if (service.payment_type === 'multiple') {
        setUseMultiplePayments(true);
        // Fetch existing service payments
        try {
          const { data: existingPayments, error } = await supabase
            .from('service_payments' as any)
            .select('payment_method, amount')
            .eq('service_id', service.id);

          if (!error && existingPayments) {
            const payments: PaymentMethod[] = existingPayments.map((payment, index) => ({
              id: `${service.id}-${index}`,
              method: payment.payment_method,
              amount: payment.amount
            }));
            setServicePayments(payments);
          }
        } catch (error) {
          console.error('Error fetching service payments:', error);
          setServicePayments([]);
        }
      } else {
        setUseMultiplePayments(false);
        setServicePayments([]);
      }
      
      // Fetch existing service products and expenses only if service has a valid ID
      if (service.id) {
        try {
          const [productsResponse, expensesResponse] = await Promise.all([
            supabase
              .from("service_products")
              .select(`
                *,
                inventory_items (name, unit_price)
              `)
              .eq("service_id", service.id),
            supabase
              .from("service_expenses")
              .select("*")
              .eq("service_id", service.id)
              .order("expense_date", { ascending: false })
          ]);

        if (productsResponse.error) {
          console.error("Error fetching service products:", productsResponse.error);
          setServiceProducts([]);
        } else {
          // Transform the data to match our ServiceProduct interface
          const transformedProducts = (productsResponse.data || []).map(sp => ({
            inventory_item_id: (sp as any).inventory_item_id || (sp as any).product_id,
            quantity: sp.quantity,
            price_per_unit: sp.price_per_unit,
            total_price: sp.total_price || 0,
          }));
          setServiceProducts(transformedProducts);
        }

        if (expensesResponse.error) {
          console.error("Error fetching service expenses:", expensesResponse.error);
          // Don't clear expenses on error, keep existing ones
          toast({
            title: "Warning",
            description: "Could not load expenses for this service",
            variant: "destructive",
          });
          } else {
            setServiceExpenses((expensesResponse.data as ServiceExpense[]) || []);
          }
        } catch (error) {
          console.error("Error fetching service data:", error);
          // Only clear products on error, keep expenses
          setServiceProducts([]);
          toast({
            title: "Error",
            description: "Could not load service data",
            variant: "destructive",
          });
        }
      } else {
        // If service doesn't have an ID, clear products and expenses
        setServiceProducts([]);
        setServiceExpenses([]);
      }
    } else {
      setEditingService(null);
      setFormData({
        customer_id: "",
        customer_name: "",
        customer_email: "",
        customer_phone: "",
        service_name: "",
        service_category: "",
        service_price: 0,
        staff_member_id: "",
        status: "pending",
        date_time: new Date().toISOString().slice(0, 16),
        notes: "",
        commission_rate: 0,
        payment_type: "cash",
        payment_reference: "",
        payment_amount: 0,
        external_worker_payment: 0,
        external_worker_name: "",
        external_worker_phone: "",
      });
      setServiceProducts([]);
      setServiceExpenses([]);
      setServicePayments([]);
      setUseMultiplePayments(false);
    }
    
    // Set template selection if editing and service matches a template
    if (service) {
      const matchingTemplate = serviceTemplates.find(t => t.name === service.service_name);
      if (matchingTemplate) {
        setSelectedTemplateId(matchingTemplate.id);
        setTemplateSearchQuery(matchingTemplate.name);
      } else {
        setSelectedTemplateId("");
        setTemplateSearchQuery("");
      }
    } else {
      setSelectedTemplateId("");
      setTemplateSearchQuery("");
    }
    
    setShowTemplateDropdown(false);
    setIsDialogOpen(true);
  };

  const openReceipt = (service: Service) => {
    setSelectedService(service);
    setIsReceiptOpen(true);
  };

  const handleServiceCompletion = async (service: Service) => {
    try {
      // First, check if this specific service has inventory items
      const { data: serviceProductsData, error: fetchError } = await supabase
        .from('service_products')
        .select('*')
        .eq('service_id', service.id);

      if (fetchError) {
        console.error('Error fetching service products:', fetchError);
        toast({
          title: "❌ Error",
          description: "Failed to check service inventory. Please try again.",
          variant: "destructive",
        });
        return;
      }

      // Check if service has inventory items
      if (serviceProductsData && serviceProductsData.length > 0) {
        // Open inventory availability check
        setPendingServiceCompletion(service);
        setIsInventoryCheckOpen(true);
      } else {
        // No inventory items, complete service directly
        await completeService(service);
      }
    } catch (error) {
      console.error('Error in handleServiceCompletion:', error);
      toast({
        title: "❌ Error",
        description: "Failed to process service completion. Please try again.",
        variant: "destructive",
      });
    }
  };

  const completeService = async (service: Service) => {
    try {
      // Show loading state
      toast({
        title: "Processing...",
        description: "Completing service and updating inventory...",
      });

      console.log('Attempting to complete service:', service.id);

      // First, verify the service exists and get current status
      const { data: currentService, error: fetchError } = await supabase
        .from("services")
        .select("status, created_by")
        .eq("id", service.id)
        .single();

      if (fetchError) {
        console.error('Error fetching current service:', fetchError);
        throw new Error('Service not found or access denied');
      }

      if (currentService.status === 'completed') {
        toast({
          title: "⚠️ Already Completed",
          description: "This service is already completed.",
          variant: "default",
        });
        return;
      }

      console.log('Current service status:', currentService.status);

      // Update service status to completed
      const { error: updateError } = await supabase
        .from("services")
        .update({ status: "completed" })
        .eq("id", service.id);

      if (updateError) {
        console.error('Error updating service status:', updateError);
        throw updateError;
      }

      console.log('Service status updated successfully');

      // Update worker earnings if staff member is assigned
      if (service.staff_member_id) {
        try {
          // Calculate net amount for commission (service price - external worker payment)
          const netAmount = service.service_price - (service.external_worker_payment || 0);
          await updateWorkerEarnings(service.staff_member_id, netAmount, service.date_time, service.commission_rate);
          console.log('Worker earnings updated');
        } catch (earningsError) {
          console.warn('Warning: Failed to update worker earnings:', earningsError);
          // Don't fail the service completion for earnings update failure
        }
      }

      // Send client notification email with WhatsApp link
      console.log('🔔 Checking if email notification should be sent...');
      console.log('Service customer data:', service.customers);
      
      if (!service.customers) {
        console.warn('⚠️ No customer data found for service. Email notification skipped.');
      } else {
        console.log('✅ Customer data found, proceeding with email notification...');
        try {
          const marketingEmail = getMarketingTeamEmail();
          console.log('📧 Marketing team email:', marketingEmail ? 'Configured' : 'NOT configured');
          
          if (marketingEmail) {
            toast({
              title: 'Sending notification...',
              description: 'Preparing follow-up email...',
            });

            const clientDetails = {
              name: service.customers.name,
              phone: service.customers.phone || null,
              email: service.customers.email || null,
              serviceName: service.service_name,
              serviceCategory: service.service_category,
              servicePrice: service.service_price,
              serviceDate: service.date_time
            };

            console.log('📤 Sending follow-up email for client:', {
              customer: clientDetails.name,
              service: clientDetails.serviceName,
              hasPhone: !!clientDetails.phone,
              hasEmail: !!clientDetails.email
            });

            // Use the backend-style email sending (similar to reference implementation)
            const emailResult = await sendBackendEmail(clientDetails);

            if (emailResult.success) {
              toast({
                title: 'Follow-up sent',
                description: `Email sent to marketing team for ${clientDetails.name}`,
              });
              console.log('✅ Follow-up email sent successfully');
            } else {
              toast({
                title: 'Email send failed',
                description: emailResult.message || 'Could not send email',
                variant: 'destructive',
              });
              console.error('❌ Failed to send follow-up email:', emailResult.message);
            }
          } else {
            toast({
              title: 'Marketing email not set',
              description: 'Add VITE_MARKETING_TEAM_EMAIL to .env.local and restart the server.',
              variant: 'destructive',
            });
            console.error('❌ Marketing team email not configured.');
            console.error('Create .env.local in project root with: VITE_MARKETING_TEAM_EMAIL=hammyckluz@gmail.com');
            console.error('Current getEnvVar(\'VITE_MARKETING_TEAM_EMAIL\'):', getMarketingTeamEmail());
          }
        } catch (emailError) {
          toast({
            title: 'Notification error',
            description: emailError instanceof Error ? emailError.message : 'Unknown error',
            variant: 'destructive',
          });
          console.error('❌ Error sending client notification email:', emailError);
          // Don't fail the service completion for email notification failure
        }
      }

      // Success message with details
      toast({
        title: "✅ Service Completed Successfully",
        description: `"${service.service_name}" has been completed and inventory has been updated.`,
        className: "bg-accent/20 border-accent/30 text-foreground",
      });

      console.log('Service completed successfully');

      // Refresh ALL data to show updated inventory levels
      await fetchData(); // This will refresh both services and inventory items

      // Additional refresh to ensure all data is up to date
      setTimeout(() => {
        fetchData();
      }, 1000);

    } catch (error) {
      console.error("Error completing service:", error);
      
      // Professional error handling with specific messages
      let errorMessage = "Failed to complete service";
      const errorTitle = "❌ Service Completion Failed";
      
      if (error && typeof error === 'object' && 'message' in error) {
        const errorObj = error as { message: string };
        console.log('Error message:', errorObj.message);
        
        if (errorObj.message.includes("inventory issues")) {
          errorMessage = "Inventory check failed. Please verify stock levels and try again.";
        } else if (errorObj.message.includes("stock levels")) {
          errorMessage = "Insufficient inventory stock. Please restock items before completing.";
        } else if (errorObj.message.includes("Failed to deduct")) {
          errorMessage = "Inventory deduction failed. Please check stock availability.";
        } else if (errorObj.message.includes("Service not found")) {
          errorMessage = "Service not found or access denied. Please refresh and try again.";
        } else if (errorObj.message.includes("access denied")) {
          errorMessage = "Access denied. Please check your permissions.";
        } else {
          errorMessage = `Error: ${errorObj.message}`;
        }
      }
      
      toast({
        title: errorTitle,
        description: errorMessage,
        variant: "destructive",
        className: "bg-destructive/10 border-destructive/20 text-destructive",
      });
    }
  };

  const onInventoryAvailabilityConfirmed = async () => {
    if (pendingServiceCompletion) {
      console.log('Inventory availability confirmed, completing service:', pendingServiceCompletion.id);
      try {
        await completeService(pendingServiceCompletion);
        setIsInventoryCheckOpen(false);
        setPendingServiceCompletion(null);
      } catch (error) {
        console.error('Error in onInventoryAvailabilityConfirmed:', error);
        toast({
          title: "❌ Error",
          description: "Failed to complete service after inventory confirmation.",
          variant: "destructive",
        });
      }
    }
  };

  const addServiceProduct = () => {
    const newProduct = { inventory_item_id: "", quantity: 1, price_per_unit: 0, total_price: 0 };
    console.log('Adding new service product:', newProduct);
    setServiceProducts([...serviceProducts, newProduct]);
  };



  const updateServiceProduct = (index: number, field: keyof ServiceProduct, value: string | number) => {
    const updated = [...serviceProducts];
    updated[index] = { ...updated[index], [field]: value };
    
    // Auto-calculate total_price when quantity or price_per_unit changes
    if (field === 'quantity' || field === 'price_per_unit') {
      updated[index].total_price = updated[index].quantity * updated[index].price_per_unit;
    }
    
    setServiceProducts(updated);
  };

  const removeServiceProduct = (index: number) => {
    setServiceProducts(serviceProducts.filter((_, i) => i !== index));
  };



  const filteredServices = services.filter((service) =>
    service.service_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    service.customers?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    service.service_category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusBadge = (service: Service) => {
    const status = service.status;
    switch (status) {
      case 'completed':
        return <Badge className="bg-accent text-accent-foreground border-accent hover:bg-accent/90 transition-colors">✓ Completed</Badge>;
      case 'pending':
        return (
          <div className="flex items-center gap-2">
            <Badge className="bg-medium-gray text-pure-white border-medium-gray">⏳ Pending</Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleServiceCompletion(service)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs px-2 py-1 h-6 transition-colors"
            >
              ✓ Complete
            </Button>
          </div>
        );
      case 'cancelled':
        return <Badge className="bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90 transition-colors">✗ Cancelled</Badge>;
      case 'in_progress':
        return (
          <div className="flex items-center gap-2">
            <Badge className="bg-light-gray text-dark-gray border-light-gray">🔄 In Progress</Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleServiceCompletion(service)}
              className="bg-dark-brown hover:bg-dark-brown/90 text-pure-white text-xs px-2 py-1 h-6 transition-colors"
            >
              ✓ Complete
            </Button>
          </div>
        );
      default:
        return <Badge className="bg-light-cream text-dark-gray border-light-cream">{status}</Badge>;
    }
  };

  const getServiceCategoryBadge = (category: string) => {
    const categoryColors: { [key: string]: string } = {
      'haircut': 'bg-primary text-primary-foreground border-primary',
      'coloring': 'bg-accent text-accent-foreground border-accent',
      'styling': 'bg-dark-brown text-pure-white border-dark-brown',
      'treatment': 'bg-cream text-dark-gray border-cream',
      'extensions': 'bg-medium-gray text-pure-white border-medium-gray',
      'consultation': 'bg-light-gray text-dark-gray border-light-gray',
      'massage': 'bg-light-cream text-dark-gray border-light-cream',
      'facial': 'bg-off-white text-dark-gray border-off-white',
    };
    
    const colorClass = categoryColors[category.toLowerCase()] || 'bg-light-gray text-dark-gray border-light-gray';
    return <Badge className={`${colorClass} hover:opacity-80 transition-opacity`}>{category}</Badge>;
  };



  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Filter and sort expenses
  const getFilteredAndSortedExpenses = () => {
    let filtered = allServiceExpenses;

    // Filter by month if selected (and not "all")
    if (expenseFilterMonth && expenseFilterMonth !== "all") {
      filtered = filtered.filter(expense => {
        const expenseDate = new Date(expense.expense_date);
        const expenseMonth = `${expenseDate.getFullYear()}-${String(expenseDate.getMonth() + 1).padStart(2, '0')}`;
        return expenseMonth === expenseFilterMonth;
      });
    }

    // Sort expenses
    filtered.sort((a, b) => {
      switch (expenseSortBy) {
        case 'date':
          return new Date(b.expense_date).getTime() - new Date(a.expense_date).getTime();
        case 'service':
          const serviceA = (a as any).services?.service_name || '';
          const serviceB = (b as any).services?.service_name || '';
          return serviceA.localeCompare(serviceB);
        case 'amount':
          return b.amount - a.amount;
        case 'customer':
          const customerA = (a as any).services?.customers?.name || '';
          const customerB = (b as any).services?.customers?.name || '';
          return customerA.localeCompare(customerB);
        default:
          return 0;
      }
    });

    return filtered;
  };

  // Get available months for filtering
  const getAvailableMonths = () => {
    const months = new Set<string>();
    allServiceExpenses.forEach(expense => {
      const expenseDate = new Date(expense.expense_date);
      const monthKey = `${expenseDate.getFullYear()}-${String(expenseDate.getMonth() + 1).padStart(2, '0')}`;
      months.add(monthKey);
    });
    return Array.from(months).sort().reverse();
  };

  // Format month for display
  const formatMonthDisplay = (monthKey: string) => {
    const [year, month] = monthKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
  };

  useEffect(() => {
    fetchData();
    fetchAllServiceExpenses();

    // Set up real-time subscriptions for automatic updates
    const servicesSubscription = supabase
      .channel('services_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'services'
        },
        (payload) => {
          console.log('Services table changed:', payload);
          // Refresh services data when changes occur
          fetchData();
          fetchAllServiceExpenses();
        }
      )
      .subscribe();

    const inventorySubscription = supabase
      .channel('inventory_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_items'
        },
        (payload) => {
          console.log('Inventory items table changed:', payload);
          // Refresh inventory data when changes occur
          fetchData();
        }
      )
      .subscribe();

    const serviceProductsSubscription = supabase
      .channel('service_products_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_products'
        },
        (payload) => {
          console.log('Service products table changed:', payload);
          // Refresh both services and inventory when service products change
          fetchData();
        }
      )
      .subscribe();

    const inventoryTransactionsSubscription = supabase
      .channel('inventory_transactions_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_transactions'
        },
        (payload) => {
          console.log('Inventory transactions table changed:', payload);
          // Refresh inventory data when transactions occur
          fetchData();
        }
      )
      .subscribe();

    // Listen for custom events from other pages that indicate inventory data changes
    const handleInventoryDataChanged = (event: CustomEvent) => {
      console.log('Services page - inventory data change detected:', event.detail);
      // Refresh services data when inventory changes
      fetchData();
    };

    window.addEventListener('inventory-data-changed', handleInventoryDataChanged as EventListener);

    // Cleanup subscriptions and event listeners on unmount
    return () => {
      servicesSubscription.unsubscribe();
      inventorySubscription.unsubscribe();
      serviceProductsSubscription.unsubscribe();
      inventoryTransactionsSubscription.unsubscribe();
      window.removeEventListener('inventory-data-changed', handleInventoryDataChanged as EventListener);
    };
  }, [fetchData, fetchAllServiceExpenses]);

  // Calculate stats for mobile layout
  const totalRevenue = services.reduce((total, service) => total + service.service_price, 0);
  const completedServices = services.filter(service => service.status === 'completed').length;
  const pendingServices = services.filter(service => service.status === 'pending').length;
  const totalServices = services.length;

  // Mobile layout
  if (isMobile) {
    return (
      <MobileServicesLayout
        services={services}
        filteredServices={filteredServices}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        openDialog={openDialog}
        handleEdit={handleEdit}
        handleDelete={handleDelete}
        handleServiceCompletion={handleServiceCompletion}
        handleReceipt={handleReceipt}
        fetchData={fetchData}
        getStatusBadge={getStatusBadge}
        getServiceCategoryBadge={getServiceCategoryBadge}
        totalRevenue={totalRevenue}
        completedServices={completedServices}
        pendingServices={pendingServices}
        totalServices={totalServices}
        isDialogOpen={isDialogOpen}
        setIsDialogOpen={setIsDialogOpen}
        editingService={editingService}
        setEditingService={setEditingService}
        formData={formData}
        setFormData={setFormData}
        serviceProducts={serviceProducts}
        setServiceProducts={setServiceProducts}
        serviceExpenses={serviceExpenses}
        setServiceExpenses={setServiceExpenses}
        resetForm={resetForm}
        handleSubmit={handleSubmitInternal}
        customers={customers}
        workers={workers}
        inventoryItems={inventoryItems}
        serviceTemplates={serviceTemplates}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">
            Services
          </h1>
          <p className="text-medium-gray">Manage salon services and appointments</p>
        </div>
        <div className="flex gap-3">
          <Button 
            onClick={() => {
              fetchData();
              fetchAllServiceExpenses();
              toast({
                title: "🔄 Refreshed",
                description: "Data refreshed successfully",
              });
            }}
            variant="outline"
            className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button 
            onClick={() => openDialog()}
            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-200"
          >
            <Plus className="mr-2 h-4 w-4" />
            New Service
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 bg-gradient-to-r from-primary/10 to-accent/10 border-2 border-primary/20">
          <TabsTrigger 
            value="services" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <Scissors className="mr-2 h-4 w-4" />
            Services
          </TabsTrigger>
          <TabsTrigger 
            value="expenses" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all duration-200"
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            Expenses Overview
          </TabsTrigger>
        </TabsList>

        <TabsContent value="services" className="space-y-6">

      <Card className="border-2 border-primary/10 shadow-lg bg-gradient-to-br from-pure-white to-primary/5">
        <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
          <CardTitle className="text-primary font-bold">Service Directory</CardTitle>
          <CardDescription className="text-dark-gray font-medium">
            View and manage all salon services and appointments
          </CardDescription>
          <div className="flex items-center space-x-2">
            <Search className="h-4 w-4 text-primary" />
            <Input
              placeholder="Search services..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="max-w-sm border-2 border-primary/20 focus:border-primary focus:ring-primary"
            />
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-gradient-to-r from-primary/10 to-accent/10 hover:bg-gradient-to-r hover:from-primary/20 hover:to-accent/20 transition-colors">
                  <TableHead className="text-primary font-bold">Customer</TableHead>
                  <TableHead className="text-primary font-bold">Service</TableHead>
                  <TableHead className="text-primary font-bold">Category</TableHead>
                  <TableHead className="text-primary font-bold">Staff</TableHead>
                  <TableHead className="text-primary font-bold">Status</TableHead>
                  <TableHead className="text-primary font-bold">Date & Time</TableHead>
                  <TableHead className="text-primary font-bold">Price</TableHead>
                  <TableHead className="text-primary font-bold">Payment</TableHead>
                  <TableHead className="text-primary font-bold">Commission Rate</TableHead>
                  <TableHead className="text-primary font-bold text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredServices.map((service) => (
                  <TableRow key={service.id} className="hover:bg-primary/5 transition-colors duration-200 border-b border-primary/10">
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-semibold text-dark-gray">{service.customers?.name || 'Unknown'}</div>
                        {service.customers?.email && (
                          <div className="text-sm text-medium-gray">{service.customers.email}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-dark-gray">{service.service_name}</TableCell>
                    <TableCell>
                      {getServiceCategoryBadge(service.service_category)}
                    </TableCell>
                    <TableCell>
                      {service.workers ? (
                        <div className="flex items-center gap-2">
                          <UserCheck className="h-4 w-4 text-primary" />
                          <span className="text-sm text-dark-gray font-medium">{service.workers.name}</span>
                        </div>
                      ) : (
                        <span className="text-medium-gray">-</span>
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(service)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-accent" />
                        <span className="text-sm text-dark-gray font-medium">{formatDate(service.date_time)}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-4 w-4 text-accent" />
                          <span className="font-bold text-accent">{formatCurrency(service.service_price)}</span>
                        </div>
                        {service.external_worker_payment && service.external_worker_payment > 0 && (
                          <div className="flex flex-col gap-1 text-xs">
                            <div className="flex items-center gap-1 text-orange-600">
                              <Users className="h-3 w-3" />
                              <span>External: {formatCurrency(service.external_worker_payment)}</span>
                            </div>
                            <div className="flex items-center gap-1 text-green-600 font-medium">
                              <TrendingUp className="h-3 w-3" />
                              <span>Net: {formatCurrency(service.service_price - service.external_worker_payment)}</span>
                            </div>
                            {service.external_worker_name && (
                              <div className="text-gray-500 truncate" title={service.external_worker_name}>
                                {service.external_worker_name}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {service.payment_type === 'multiple' ? (
                          <div className="space-y-1">
                            <Badge variant="outline" className="text-xs bg-blue-100 text-blue-800">
                              🔄 Multiple Payments
                            </Badge>
                            <div className="text-xs text-gray-600">
                              Total: {formatCurrency(service.payment_amount || service.service_price)}
                            </div>
                          </div>
                        ) : (
                          <>
                            <Badge variant="outline" className="text-xs">
                              {service.payment_type === 'cash' ? '💵 Cash' :
                               service.payment_type === 'card' ? '💳 Card' :
                               service.payment_type === 'mobile_money' ? '📱 Mobile Money' :
                               service.payment_type === 'bank_transfer' ? '🏦 Bank Transfer' :
                               service.payment_type === 'credit' ? '📋 Credit' :
                               service.payment_type === 'other' ? '❓ Other' :
                               '💵 Cash'}
                            </Badge>
                            {service.payment_reference && (
                              <span className="text-xs text-gray-500 truncate" title={service.payment_reference}>
                                {service.payment_reference}
                              </span>
                            )}
                            {service.payment_amount && service.payment_amount !== service.service_price && (
                              <span className="text-xs text-green-600 font-medium">
                                Paid: {formatCurrency(service.payment_amount)}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-green-600" />
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-green-600">
                            {service.commission_rate ? `${service.commission_rate}%` : `${service.workers?.commission_rate || 0}%`}
                          </span>
                          <span className="text-xs text-green-600 font-medium">
                            +                            {(() => {
                              const commissionRate = service.commission_rate ?? (service.workers?.commission_rate || 0);
                              const netAmount = service.service_price - (service.external_worker_payment || 0);
                              const commissionAmount = (netAmount * commissionRate) / 100;
                              console.log('Commission calculation:', {
                                serviceId: service.id,
                                servicePrice: service.service_price,
                                externalWorkerPayment: service.external_worker_payment || 0,
                                netAmount: netAmount,
                                serviceCommissionRate: service.commission_rate,
                                workerCommissionRate: service.workers?.commission_rate,
                                finalCommissionRate: commissionRate,
                                commissionAmount
                              });
                              return formatCurrency(commissionAmount);
                            })()}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openReceipt(service)}
                          className="text-accent hover:text-accent/80 hover:bg-accent/10 border border-accent/20"
                        >
                          <Receipt className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDialog(service)}
                          className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(service.id)}
                          className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border border-destructive/20"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredServices.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-medium-gray">
                      <div className="flex flex-col items-center gap-2">
                        <Scissors className="h-12 w-12 text-light-gray" />
                        <p>No services found</p>
                        <p className="text-sm">Start by creating your first service</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="expenses" className="space-y-6">
          {/* Customer Expenses Overview */}
          <Card className="border-2 border-primary/10 shadow-lg bg-gradient-to-br from-pure-white to-primary/5">
            <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-primary font-bold">Customer Expenses Overview</CardTitle>
                  <CardDescription className="text-dark-gray font-medium">
                    View expenses associated with services for budget management
                  </CardDescription>
                </div>
                <Button
                  onClick={() => {
                    fetchAllServiceExpenses();
                    toast({
                      title: "🔄 Refreshed",
                      description: "Expenses data refreshed successfully",
                    });
                  }}
                  variant="outline"
                  size="sm"
                  className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </Button>
              </div>
              
              {/* Filter and Sort Controls */}
              <div className="flex flex-wrap gap-4 mt-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="month-filter" className="text-sm font-medium text-dark-gray">
                    Filter by Month:
                  </Label>
                  <Select value={expenseFilterMonth} onValueChange={setExpenseFilterMonth}>
                    <SelectTrigger className="w-48 border-2 border-primary/20 focus:border-primary">
                      <SelectValue placeholder="All months" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All months</SelectItem>
                      {getAvailableMonths().map((monthKey) => (
                        <SelectItem key={monthKey} value={monthKey}>
                          {formatMonthDisplay(monthKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center gap-2">
                  <Label htmlFor="sort-by" className="text-sm font-medium text-dark-gray">
                    Sort by:
                  </Label>
                  <Select value={expenseSortBy} onValueChange={setExpenseSortBy}>
                    <SelectTrigger className="w-40 border-2 border-primary/20 focus:border-primary">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="date">Date (Newest)</SelectItem>
                      <SelectItem value="service">Service Name</SelectItem>
                      <SelectItem value="amount">Amount (Highest)</SelectItem>
                      <SelectItem value="customer">Customer Name</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {expenseFilterMonth && expenseFilterMonth !== "all" && (
                  <Button
                    onClick={() => setExpenseFilterMonth("all")}
                    variant="outline"
                    size="sm"
                    className="border-2 border-medium-gray/20 text-medium-gray hover:bg-medium-gray/10"
                  >
                    Clear Filter
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-4">
                {(() => {
                  const filteredExpenses = getFilteredAndSortedExpenses();
                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-gradient-to-r from-accent/10 to-accent/20 p-4 rounded-lg border border-accent/20">
                          <div className="flex items-center gap-2">
                            <DollarSign className="h-5 w-5 text-accent" />
                            <span className="font-semibold text-dark-gray">
                              {expenseFilterMonth && expenseFilterMonth !== "all" ? 'Filtered' : 'Total'} Service Expenses
                            </span>
                          </div>
                          <div className="text-2xl font-bold text-accent mt-2">
                            {formatCurrency(filteredExpenses.reduce((total, expense) => total + expense.amount, 0))}
                          </div>
                        </div>
                        <div className="bg-gradient-to-r from-primary/10 to-primary/20 p-4 rounded-lg border border-primary/20">
                          <div className="flex items-center gap-2">
                            <Users className="h-5 w-5 text-primary" />
                            <span className="font-semibold text-dark-gray">
                              {expenseFilterMonth && expenseFilterMonth !== "all" ? 'Filtered' : 'Total'} Customers
                            </span>
                          </div>
                          <div className="text-2xl font-bold text-primary mt-2">
                            {new Set(filteredExpenses.map(e => (e as any).services?.customer_id).filter(Boolean)).size}
                          </div>
                        </div>
                        <div className="bg-gradient-to-r from-medium-gray/10 to-medium-gray/20 p-4 rounded-lg border border-medium-gray/20">
                          <div className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-medium-gray" />
                            <span className="font-semibold text-dark-gray">
                              {expenseFilterMonth && expenseFilterMonth !== "all" ? 'Filtered' : 'Total'} Records
                            </span>
                          </div>
                          <div className="text-2xl font-bold text-medium-gray mt-2">
                            {filteredExpenses.length}
                          </div>
                        </div>
                      </div>
                      
                      <div className="mt-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-lg font-semibold text-dark-gray">
                            {expenseFilterMonth && expenseFilterMonth !== "all" ? `Expenses for ${formatMonthDisplay(expenseFilterMonth)}` : 'All Service Expenses'}
                          </h3>
                          <div className="text-sm text-medium-gray">
                            Showing {filteredExpenses.length} of {allServiceExpenses.length} expenses
                          </div>
                        </div>
                        
                        {filteredExpenses.length > 0 ? (
                          <div className="space-y-2 max-h-96 overflow-y-auto">
                            {filteredExpenses.map((expense) => (
                              <div key={expense.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors">
                                <div className="flex items-center gap-3">
                                  <div className="w-2 h-2 bg-accent rounded-full"></div>
                                  <div>
                                    <div className="font-medium text-dark-gray">
                                      {(expense as any).services?.customers?.name || 'Unknown Customer'}
                                    </div>
                                    <div className="text-sm text-medium-gray">
                                      {expense.expense_name} - {(expense as any).services?.service_name}
                                    </div>
                                    {expense.category && (
                                      <div className="text-xs text-medium-gray mt-1">
                                        Category: {expense.category}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="font-semibold text-accent">{formatCurrency(expense.amount)}</div>
                                  <div className="text-sm text-medium-gray">{formatDate(expense.expense_date)}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-8 text-medium-gray">
                            {expenseFilterMonth && expenseFilterMonth !== "all"
                              ? `No expenses found for ${formatMonthDisplay(expenseFilterMonth)}`
                              : 'No expenses recorded yet'
                            }
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Right Side Panel Overlay */}
      {isDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => {
              setIsDialogOpen(false);
              setServiceProducts([]);
              setServiceExpenses([]);
              setServicePayments([]);
              setEditingService(null);
              resetForm();
            }}
          />
          
          {/* Right Side Panel */}
          <div className="ml-auto h-full w-full max-w-4xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out">
            <form onSubmit={handleSubmit} className="h-full flex flex-col">
              {/* Panel Header */}
              <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-6 border-b-2 border-primary/20 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-primary">
                {editingService ? "Edit Service" : "Add New Service"}
                    </h2>
                    <p className="text-dark-gray font-medium mt-1">
                {editingService ? "Update service information" : "Create a new service for your salon"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsDialogOpen(false);
                      setServiceProducts([]);
                      setServiceExpenses([]);
                      setServicePayments([]);
                      setEditingService(null);
                      resetForm();
                    }}
                    className="h-8 w-8 p-0 hover:bg-primary/10 text-primary hover:text-primary/80"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Panel Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Customer Selection Card - Full Width */}
                  <div className="lg:col-span-2 bg-gradient-to-br from-pure-white to-primary/5 p-6 rounded-xl border-2 border-primary/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-primary/10 p-2 rounded-lg">
                        <Users className="h-5 w-5 text-primary" />
                      </div>
                      <h3 className="text-lg font-bold text-primary">Customer Selection</h3>
                    </div>
                    <div className="space-y-4">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={isNewCustomer ? "default" : "outline"}
                    size="sm"
                    onClick={() => setIsNewCustomer(false)}
                          className={!isNewCustomer ? "bg-primary text-primary-foreground" : "border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"}
                  >
                    Existing Customer
                  </Button>
                  <Button
                    type="button"
                    variant={isNewCustomer ? "default" : "outline"}
                    size="sm"
                    onClick={() => setIsNewCustomer(true)}
                          className={isNewCustomer ? "bg-primary text-primary-foreground" : "border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"}
                  >
                    New Customer
                  </Button>
              </div>

              {!isNewCustomer ? (
                <div className="grid gap-2">
                          <Label htmlFor="customer_id" className="text-dark-gray font-semibold">Select Customer *</Label>
                  
                  {/* Searchable Customer Dropdown */}
                  <div className="relative">
                    <Input
                      placeholder="Search customers by name or email..."
                      value={customerSearchQuery}
                      onChange={(e) => setCustomerSearchQuery(e.target.value)}
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                    />
                    
                    {/* Dropdown Results - Only show when searching and no customer selected */}
                    {customerSearchQuery && !formData.customer_id && (
                              <div className="absolute z-50 w-full mt-1 bg-pure-white border-2 border-primary/20 rounded-lg shadow-lg max-h-60 overflow-y-auto">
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
                                setCustomerSearchQuery(customer.name); // Show selected customer name
                              }}
                                      className="px-4 py-3 hover:bg-primary/10 cursor-pointer border-b border-primary/10 last:border-b-0 transition-colors duration-150"
                            >
                              <div className="flex flex-col">
                                        <span className="font-semibold text-dark-gray">{customer.name}</span>
                                {customer.email && (
                                          <span className="text-xs text-medium-gray">{customer.email}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        
                        {/* No Results Message */}
                        {customers.filter(customer => 
                          customer.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                          (customer.email && customer.email.toLowerCase().includes(customerSearchQuery.toLowerCase()))
                        ).length === 0 && (
                                  <div className="px-4 py-3 text-medium-gray text-center">
                            No customers found matching "{customerSearchQuery}"
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Selected Customer Display */}
                    {formData.customer_id && (
                              <div className="mt-2 p-3 bg-primary/10 border-2 border-primary/20 rounded-lg">
                                <p className="text-sm text-dark-gray">
                                  <span className="font-semibold">Selected:</span> {
                            customers.find(c => c.id === formData.customer_id)?.name || 'Unknown Customer'
                          }
                        </p>
                      </div>
                    )}
                    
                    {/* Search Results Count - Only show when searching and no customer selected */}
                    {customerSearchQuery && !formData.customer_id && (
                              <p className="text-xs text-medium-gray mt-1">
                        {customers.filter(customer => 
                          customer.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                          (customer.email && customer.email.toLowerCase().includes(customerSearchQuery.toLowerCase()))
                        ).length} customer(s) found
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="grid gap-2">
                            <Label htmlFor="customer_name" className="text-dark-gray font-semibold">Customer Name *</Label>
                    <Input
                      id="customer_name"
                      value={formData.customer_name}
                      onChange={(e) => handleInputChange('customer_name', e.target.value)}
                      required
                              placeholder="Enter customer name"
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                    />
                  </div>
                  <div className="grid gap-2">
                            <Label htmlFor="customer_email" className="text-dark-gray font-semibold">Customer Email</Label>
                    <Input
                      id="customer_email"
                      type="email"
                      value={formData.customer_email}
                      onChange={(e) => handleInputChange('customer_email', e.target.value)}
                              placeholder="Enter email address"
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                    />
                  </div>
                          <div className="grid gap-2 md:col-span-2">
                            <Label htmlFor="customer_phone" className="text-dark-gray font-semibold">Customer Phone</Label>
                    <Input
                      id="customer_phone"
                      value={formData.customer_phone}
                      onChange={(e) => handleInputChange('customer_phone', e.target.value)}
                              placeholder="Enter phone number"
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                    />
                  </div>
                </div>
              )}
                    </div>
                  </div>

                  {/* Service Details Card */}
                  <div className="bg-gradient-to-br from-pure-white to-accent/5 p-6 rounded-xl border-2 border-accent/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-accent/10 p-2 rounded-lg">
                        <Scissors className="h-5 w-5 text-accent" />
                      </div>
                      <h3 className="text-lg font-bold text-accent">Service Details</h3>
                    </div>
                    <div className="space-y-4">
              <div className="grid gap-2">
                        <Label htmlFor="service_template" className="text-dark-gray font-semibold">Select Service *</Label>
                        <div className="space-y-2">
                          <div className="relative" ref={templateDropdownRef}>
                            <Input
                              placeholder="Search service templates..."
                              value={templateSearchQuery}
                              onChange={(e) => {
                                setTemplateSearchQuery(e.target.value);
                                setShowTemplateDropdown(true);
                              }}
                              onFocus={() => setShowTemplateDropdown(true)}
                              className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                              required
                            />
                            
                            {/* Custom Dropdown */}
                            {showTemplateDropdown && (
                              <div className="absolute z-50 w-full mt-1 bg-white border-2 border-accent/20 rounded-lg shadow-lg max-h-60 overflow-y-auto">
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
                                      className="p-3 hover:bg-accent/10 cursor-pointer border-b border-gray-100 last:border-b-0 transition-colors"
                                    >
                                      <div className="flex items-center justify-between">
                                        <div className="flex flex-col">
                                          <span className="font-medium text-gray-900">{template.name}</span>
                                          <span className="text-sm text-gray-500">{template.category}</span>
                                          {template.description && (
                                            <span className="text-xs text-gray-400 mt-1">{template.description}</span>
                                          )}
                                        </div>
                                        <div className="flex flex-col items-end">
                                          <span className="font-semibold text-accent">{formatCurrency(template.price)}</span>
                                          <span className="text-xs text-gray-400">{template.duration_minutes} min</span>
                                        </div>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                          
                          {/* Selected Template Display */}
                          {selectedTemplateId && (
                            <div className="p-3 bg-green-50 border-2 border-green-200 rounded-lg">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <CheckCircle className="h-4 w-4 text-green-600" />
                                  <span className="font-medium text-green-800">Selected Template:</span>
                                </div>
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
                              <div className="mt-2 text-sm text-green-700">
                                {serviceTemplates.find(t => t.id === selectedTemplateId)?.name} - 
                                {serviceTemplates.find(t => t.id === selectedTemplateId)?.category} - 
                                {formatCurrency(serviceTemplates.find(t => t.id === selectedTemplateId)?.price || 0)}
                              </div>
                            </div>
                          )}
                        </div>
                {serviceTemplates.length === 0 && (
                  <p className="text-sm text-gray-500">
                    No service templates available. <a href="/service-templates" className="text-primary hover:underline">Create service templates first</a>.
                  </p>
                )}
              </div>
              <div className="grid gap-2">
                        <Label htmlFor="service_category" className="text-dark-gray font-semibold">Category *</Label>
                <Input
                  id="service_category"
                  value={formData.service_category}
                  onChange={(e) => handleInputChange('service_category', e.target.value)}
                  required
                  placeholder="e.g., Haircut, Coloring, Styling"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                />
              </div>
              <div className="grid gap-2">
                        <Label htmlFor="service_price" className="text-dark-gray font-semibold">Price *</Label>
                <Input
                  id="service_price"
                  type="number"
                  step="0.01"
                  value={formData.service_price}
                  onChange={(e) => handleInputChange('service_price', parseFloat(e.target.value) || 0)}
                  required
                          placeholder="0.00"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                />
              </div>
              
              {/* External Worker Payment Section */}
              <div className="border-t border-primary/20 pt-4 mt-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Users className="h-4 w-4 text-primary" />
                  </div>
                  <h4 className="text-lg font-bold text-primary">External Worker Payment</h4>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="external_worker_payment" className="text-dark-gray font-semibold">External Worker Payment</Label>
                    <Input
                      id="external_worker_payment"
                      type="number"
                      step="0.01"
                      value={formData.external_worker_payment}
                      onChange={(e) => handleInputChange('external_worker_payment', parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                    />
                    <p className="text-xs text-gray-500">
                      Amount paid to external worker (commission will be calculated on net amount)
                    </p>
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="external_worker_name" className="text-dark-gray font-semibold">External Worker Name</Label>
                    <Input
                      id="external_worker_name"
                      value={formData.external_worker_name}
                      onChange={(e) => handleInputChange('external_worker_name', e.target.value)}
                      placeholder="Enter external worker name"
                      className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                    />
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="external_worker_phone" className="text-dark-gray font-semibold">External Worker Phone</Label>
                    <Input
                      id="external_worker_phone"
                      value={formData.external_worker_phone}
                      onChange={(e) => handleInputChange('external_worker_phone', e.target.value)}
                      placeholder="Enter phone number"
                      className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                    />
                  </div>
                  
                  <div className="grid gap-2">
                    <Label className="text-dark-gray font-semibold">Net Amount for Commission</Label>
                    <div className="flex items-center gap-2 p-3 bg-green-50 border-2 border-green-200 rounded-lg">
                      <DollarSign className="h-4 w-4 text-green-600" />
                      <span className="font-bold text-green-600">
                        {formatCurrency(formData.service_price - (formData.external_worker_payment || 0))}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">
                      Commission will be calculated on this amount
                    </p>
                  </div>
                </div>
              </div>
              
              {/* Payment Information Section */}
              <div className="border-t border-accent/20 pt-4 mt-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-2 bg-accent/10 rounded-lg">
                    <DollarSign className="h-4 w-4 text-accent" />
                  </div>
                  <h4 className="text-lg font-bold text-accent">Payment Information</h4>
                </div>
                
                {/* Payment Mode Toggle */}
                <div className="flex items-center gap-4 mb-4">
                  <Label className="text-dark-gray font-semibold">Payment Mode:</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={!useMultiplePayments ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setUseMultiplePayments(false);
                        setServicePayments([]);
                      }}
                    >
                      Single Payment
                    </Button>
                    <Button
                      type="button"
                      variant={useMultiplePayments ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setUseMultiplePayments(true);
                        // If switching to multiple payments and we have a single payment, convert it
                        if (formData.payment_type && formData.payment_amount > 0) {
                          setServicePayments([{
                            id: Date.now().toString(),
                            method: formData.payment_type,
                            amount: formData.payment_amount
                          }]);
                        }
                      }}
                    >
                      Multiple Payments
                    </Button>
                  </div>
                </div>

                {/* Single Payment Method */}
                {!useMultiplePayments && (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="payment_type" className="text-dark-gray font-semibold">Payment Method</Label>
                      <Select
                        value={formData.payment_type}
                        onValueChange={(value) => handleInputChange('payment_type', value)}
                      >
                        <SelectTrigger className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11">
                          <SelectValue placeholder="Select payment method" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">💵 Cash</SelectItem>
                          <SelectItem value="card">💳 Card</SelectItem>
                          <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                          <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                          <SelectItem value="credit">💳 Credit</SelectItem>
                          <SelectItem value="other">❓ Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="payment_amount" className="text-dark-gray font-semibold">Payment Amount (UGX)</Label>
                      <Input
                        id="payment_amount"
                        type="number"
                        step="0.01"
                        value={formData.payment_amount || formData.service_price}
                        onChange={(e) => handleInputChange('payment_amount', parseFloat(e.target.value) || 0)}
                        placeholder="Enter payment amount"
                        className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                      />
                      <p className="text-xs text-gray-500">Service price: {formatCurrency(formData.service_price)}</p>
                    </div>
                  </div>
                )}

                {/* Multiple Payment Methods */}
                {useMultiplePayments && (
                  <MultiPaymentComponent
                    payments={servicePayments}
                    onPaymentsChange={setServicePayments}
                    totalServicePrice={formData.service_price}
                  />
                )}
                
                <div className="grid gap-2 mt-4">
                  <Label htmlFor="payment_reference" className="text-dark-gray font-semibold">Payment Reference</Label>
                  <Input
                    id="payment_reference"
                    value={formData.payment_reference}
                    onChange={(e) => handleInputChange('payment_reference', e.target.value)}
                    placeholder="Transaction ID, receipt number, etc."
                    className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                  />
                  <p className="text-xs text-gray-500">Optional: Reference number for tracking payment</p>
                </div>
              </div>
                <div className="grid gap-2">
                        <Label htmlFor="commission_rate" className="text-dark-gray font-semibold">Commission Rate (%)</Label>
                  <Input
                    id="commission_rate"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={formData.commission_rate}
                    onChange={(e) => handleInputChange('commission_rate', parseFloat(e.target.value) || 0)}
                    placeholder="Leave empty for worker default"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                  />
                        <p className="text-xs text-medium-gray">
                    Custom commission rate for this service. If empty, uses worker's default rate.
                  </p>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-medium text-green-600">
                      +{formatCurrency(((formData.service_price - (formData.external_worker_payment || 0)) * (formData.commission_rate ?? 0)) / 100)}
                    </span>
                  </div>
                      </div>
                </div>
              </div>

                  {/* Service Scheduling Card */}
                  <div className="bg-gradient-to-br from-pure-white to-medium-gray/5 p-6 rounded-xl border-2 border-medium-gray/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-medium-gray/10 p-2 rounded-lg">
                        <Calendar className="h-5 w-5 text-medium-gray" />
                      </div>
                      <h3 className="text-lg font-bold text-medium-gray">Service Scheduling</h3>
                    </div>
                    <div className="space-y-4">
                <div className="grid gap-2">
                        <Label htmlFor="staff_member_id" className="text-dark-gray font-semibold">Staff Member</Label>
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
                          <SelectTrigger className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11">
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
                <div className="grid gap-2">
                        <Label htmlFor="status" className="text-dark-gray font-semibold">Status *</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value as "pending" | "completed" | "cancelled" })}
                    required
                  >
                          <SelectTrigger className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11">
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
              <div className="grid gap-2">
                        <Label htmlFor="date_time" className="text-dark-gray font-semibold">Date & Time *</Label>
                <Input
                  id="date_time"
                  type="datetime-local"
                  value={formData.date_time}
                  onChange={(e) => handleInputChange('date_time', e.target.value)}
                  required
                          className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                />
                      </div>
              </div>
              </div>

                  {/* Inventory Items Card - Full Width */}
                  <div className="lg:col-span-2 bg-gradient-to-br from-pure-white to-primary/5 p-6 rounded-xl border-2 border-primary/10 shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-lg">
                          <Package className="h-5 w-5 text-primary" />
                        </div>
                        <h3 className="text-lg font-bold text-primary">Inventory Items Used</h3>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addServiceProduct}
                    disabled={inventoryItems.length === 0}
                        className="text-primary border-primary/20 hover:bg-primary/10 hover:border-primary/30 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Inventory Item
                  </Button>
                </div>
                    {inventoryItems.length === 0 && (
                      <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4">
                        <p className="text-sm text-amber-700">
                          ⚠️ No inventory items available. Please add items in the Inventory tab first.
                        </p>
                      </div>
                    )}
                
                {serviceProducts.length > 0 && (
                  <div className="space-y-3">
                    {/* Table Headers */}
                        <div className="grid grid-cols-12 gap-3 p-3 bg-primary/5 rounded-lg border border-primary/20">
                          <div className="col-span-4 font-semibold text-dark-gray">Inventory Item</div>
                          <div className="col-span-2 font-semibold text-dark-gray">Quantity</div>
                          <div className="col-span-2 font-semibold text-dark-gray">Price</div>
                          <div className="col-span-2 font-semibold text-dark-gray">Total</div>
                          <div className="col-span-2 font-semibold text-dark-gray">Actions</div>
                    </div>
                                         {serviceProducts.map((product, index) => (
                       <div key={index} className={`grid grid-cols-12 gap-3 p-3 rounded-lg border ${
                         !product.inventory_item_id ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'
                       }`}>
                        <div className="col-span-4">
                          <Select
                            value={product.inventory_item_id}
                                                         onValueChange={(value) => {
                               console.log('Inventory item selected:', value);
                               const selectedItem = inventoryItems.find(item => item.id === value);
                               console.log('Selected inventory item:', selectedItem);
                               
                               if (selectedItem) {
                                 console.log('Setting price:', selectedItem.unit_price);
                                 
                                 // Update both inventory_item_id and price_per_unit atomically
                                 const updated = [...serviceProducts];
                                 updated[index] = {
                                   ...updated[index],
                                   inventory_item_id: value,
                                   price_per_unit: selectedItem.unit_price,
                                   total_price: selectedItem.unit_price * updated[index].quantity
                                 };
                                 setServiceProducts(updated);
                               } else {
                                 // Just update the inventory_item_id if no item found
                                 updateServiceProduct(index, 'inventory_item_id', value);
                               }
                             }}
                          >
                                <SelectTrigger className="border-primary/20 focus:border-primary focus:ring-primary">
                              <SelectValue placeholder="Select inventory item" />
                            </SelectTrigger>
                            <SelectContent>
                              {inventoryItems.length > 0 ? (
                                inventoryItems.map((item) => (
                                  <SelectItem key={item.id} value={item.id}>
                                    {item.name} - {formatCurrency(item.unit_price)} (Stock: {item.current_stock})
                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem value="" disabled>
                                  No inventory items available
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            min="1"
                            value={product.quantity}
                            onChange={(e) => updateServiceProduct(index, 'quantity', parseInt(e.target.value) || 1)}
                            placeholder="Qty"
                                className="border-primary/20 focus:border-primary focus:ring-primary"
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            step="0.01"
                            value={product.price_per_unit}
                            onChange={(e) => updateServiceProduct(index, 'price_per_unit', parseFloat(e.target.value) || 0)}
                            placeholder="Price"
                                className="border-primary/20 focus:border-primary focus:ring-primary"
                          />
                        </div>
                        <div className="col-span-2 flex items-center">
                              <span className="text-sm font-medium text-dark-gray">
                             {formatCurrency(product.quantity * product.price_per_unit)}
                           </span>
                        </div>
                        <div className="col-span-2 flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeServiceProduct(index)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    
                                        <div className="flex justify-end">
                      <div className="text-right">
                            <div className="text-sm text-medium-gray">Total Inventory Items:</div>
                            <div className="text-lg font-semibold text-primary">
                          {formatCurrency(serviceProducts.reduce((total, product) => total + (product.quantity * product.price_per_unit), 0))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Service Expenses Section */}
              <div className="lg:col-span-2 bg-gradient-to-br from-pure-white to-medium-gray/5 p-6 rounded-xl border-2 border-medium-gray/10 shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="bg-medium-gray/10 p-2 rounded-lg">
                      <DollarSign className="h-5 w-5 text-medium-gray" />
                    </div>
                    <h3 className="text-lg font-bold text-medium-gray">Service Expenses</h3>
                  </div>
                  <Button
                    type="button"
                    onClick={addExpense}
                    className="bg-medium-gray hover:bg-medium-gray/90 text-white"
                    size="sm"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Expense
                  </Button>
                </div>
                
                <p className="text-sm text-dark-gray mb-4">
                  Track expenses associated with this service for budget management. These expenses are not included in the customer's bill.
                </p>

                {serviceExpenses.length > 0 && (
                  <div className="space-y-3">
                    {/* Table Headers */}
                    <div className="grid grid-cols-12 gap-3 p-3 bg-medium-gray/5 rounded-lg border border-medium-gray/20">
                      <div className="col-span-3 font-semibold text-dark-gray">Expense Name</div>
                      <div className="col-span-2 font-semibold text-dark-gray">Amount</div>
                      <div className="col-span-2 font-semibold text-dark-gray">Date</div>
                      <div className="col-span-2 font-semibold text-dark-gray">Category</div>
                      <div className="col-span-2 font-semibold text-dark-gray">Description</div>
                      <div className="col-span-1 font-semibold text-dark-gray">Actions</div>
                    </div>

                    {serviceExpenses.map((expense, index) => (
                      <div key={index} className="grid grid-cols-12 gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                        <div className="col-span-3">
                          <Input
                            value={expense.expense_name}
                            onChange={(e) => updateExpense(index, 'expense_name', e.target.value)}
                            placeholder="Expense name"
                            className="border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray"
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={expense.amount}
                            onChange={(e) => updateExpense(index, 'amount', parseFloat(e.target.value) || 0)}
                            placeholder="0.00"
                            className="border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray"
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="date"
                            value={expense.expense_date}
                            onChange={(e) => updateExpense(index, 'expense_date', e.target.value)}
                            className="border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray"
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            value={expense.category || ''}
                            onChange={(e) => updateExpense(index, 'category', e.target.value)}
                            placeholder="Category"
                            className="border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray"
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            value={expense.expense_description || ''}
                            onChange={(e) => updateExpense(index, 'expense_description', e.target.value)}
                            placeholder="Description"
                            className="border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray"
                          />
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeExpense(index)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    
                    <div className="flex justify-end">
                      <div className="text-right">
                        <div className="text-sm text-medium-gray">Total Expenses:</div>
                        <div className="text-lg font-semibold text-medium-gray">
                          {formatCurrency(serviceExpenses.reduce((total, expense) => total + expense.amount, 0))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

                  {/* Notes Card - Full Width */}
                  <div className="lg:col-span-2 bg-gradient-to-br from-pure-white to-accent/5 p-6 rounded-xl border-2 border-accent/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-accent/10 p-2 rounded-lg">
                        <FileText className="h-5 w-5 text-accent" />
                      </div>
                      <h3 className="text-lg font-bold text-accent">Additional Notes</h3>
                    </div>
              <div className="grid gap-2">
                      <Label htmlFor="notes" className="text-dark-gray font-semibold">Service Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                        placeholder="Add any additional notes about the service, customer preferences, or special requirements..."
                        rows={4}
                        className="border-2 border-accent/20 focus:border-accent focus:ring-accent resize-none"
                />
              </div>
            </div>
                </div>
              </div>

              {/* Panel Footer */}
              <div className="bg-gradient-to-r from-primary/10 to-accent/10 p-6 border-t-2 border-primary/20 shadow-lg">
                <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                setIsDialogOpen(false);
                setServiceProducts([]);
                setServiceExpenses([]);
                setServicePayments([]);
                setEditingService(null);
                resetForm();
                    }} 
                    className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 w-full sm:w-auto"
                  >
                Cancel
              </Button>
              <Button 
                type="submit" 
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold w-full sm:w-auto shadow-lg hover:shadow-xl transition-all duration-200"
              >
                    {editingService ? "Update Service" : "Create Service"}
              </Button>
                </div>
              </div>
          </form>
          </div>
        </div>
      )}

      {/* Receipt Dialog */}
      <ReceiptDialog
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        service={selectedService}
      />

      {/* Inventory Availability Check Modal */}
      {isInventoryCheckOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsInventoryCheckOpen(false)}
          />
          
          {/* Modal Content */}
          <div className="relative bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto mx-4">
          {pendingServiceCompletion && (
            <InventoryAvailabilityCheck
              serviceId={pendingServiceCompletion.id}
              onAvailabilityConfirmed={onInventoryAvailabilityConfirmed}
              onCancel={() => {
                setIsInventoryCheckOpen(false);
                setPendingServiceCompletion(null);
              }}
            />
          )}
          </div>
        </div>
      )}
    </div>
  );
}
