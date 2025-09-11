import { useState, useEffect, useCallback } from "react";
import { Plus, Search, Edit, Trash2, History, Calendar, DollarSign, User, Mail, Phone, Scissors, Palette, Star, TrendingUp, Crown, BarChart3, PieChart } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { X } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { CustomerProductHistory } from "@/components/services/CustomerProductHistory";
import { formatCurrency } from "@/lib/utils";
import { customerValidation, CustomerFormData } from "@/utils/validation";
import { secureFormSubmit, secureInput } from "@/utils/security";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileCustomersLayout } from "@/components/mobile/MobileCustomersLayout";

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

interface ServiceHistory {
  id: string;
  service_name: string;
  service_category: string;
  service_price: number;
  status: string;
  date_time: string;
  notes: string | null;
  staff_member?: {
    name: string;
  } | null;
  created_at: string;
}

interface MonthlySpending {
  month: string;
  year: number;
  total: number;
  services: ServiceHistory[];
  serviceCount: number;
}

export default function Customers() {
  const isMobile = useIsMobile();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [serviceHistory, setServiceHistory] = useState<ServiceHistory[]>([]);
  const [monthlySpending, setMonthlySpending] = useState<MonthlySpending[]>([]);
  const [frequentCustomers, setFrequentCustomers] = useState<Customer[]>([]);
  const [vipCustomers, setVipCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isSpendingLoading, setIsSpendingLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("customers");
  const [formData, setFormData] = useState<CustomerFormData>({
    name: "",
    email: "",
    phone: "",
    hair_type: "",
    style_preference: "",
    notes: "",
    is_vip: false,
  });
  
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchCustomers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      // Ensure is_vip field exists for all customers
      const customersWithVip = (data || []).map(customer => ({
        ...customer,
        is_vip: (customer as { is_vip?: boolean }).is_vip || false,
        total_spent: 0,
        service_count: 0
      } as Customer));
      
      setCustomers(customersWithVip);
      
      // Fetch service data to categorize customers
      await categorizeCustomers(customersWithVip);
    } catch (error) {
      console.error("Error fetching customers:", error);
      toast({
        title: "Error",
        description: "Failed to load customers",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const categorizeCustomers = async (customersData: Customer[]) => {
    try {
      // Fetch all services with customer data
      const { data: servicesData, error } = await supabase
        .from("services")
        .select(`
          customer_id,
          service_price,
          date_time,
          status
        `)
        .eq("status", "completed");

      if (error) throw error;

      // Calculate customer statistics
      const customerStats = new Map();
      
      servicesData?.forEach(service => {
        const customerId = service.customer_id;
        if (!customerStats.has(customerId)) {
          customerStats.set(customerId, {
            totalSpent: 0,
            visitCount: 0,
            lastVisit: null
          });
        }
        
        const stats = customerStats.get(customerId);
        stats.totalSpent += service.service_price;
        stats.visitCount += 1;
        
        const serviceDate = new Date(service.date_time);
        if (!stats.lastVisit || serviceDate > stats.lastVisit) {
          stats.lastVisit = serviceDate;
        }
      });

      // Categorize customers
      const frequent: Customer[] = [];
      const vip: Customer[] = [];
      
      customersData.forEach(customer => {
        const stats = customerStats.get(customer.id);
        
        // VIP: Manually selected VIP customers (ministers, honourables, etc.)
        if (customer.is_vip) {
          vip.push(customer);
        }
        // Frequent: Regular visitors (5+ visits in last 6 months) - but not VIPs
        else if (stats && stats.visitCount >= 5) {
          const sixMonthsAgo = new Date();
          sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
          
          if (stats.lastVisit && stats.lastVisit >= sixMonthsAgo) {
            frequent.push(customer);
          }
        }
      });

      setFrequentCustomers(frequent);
      setVipCustomers(vip);
    } catch (error) {
      console.error("Error categorizing customers:", error);
    }
  };

  const fetchServiceHistory = async (customerId: string) => {
    setIsHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from("services")
        .select(`
          id,
          service_name,
          service_category,
          service_price,
          status,
          date_time,
          notes,
          created_at
        `)
        .eq("customer_id", customerId)
        .order("date_time", { ascending: false });

      if (error) throw error;
      setServiceHistory(data || []);
    } catch (error) {
      console.error("Error fetching service history:", error);
      toast({
        title: "Error",
        description: "Failed to load service history",
        variant: "destructive",
      });
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const calculateMonthlySpending = (services: ServiceHistory[]): MonthlySpending[] => {
    const monthlyData: { [key: string]: MonthlySpending } = {};

    services.forEach(service => {
      const date = new Date(service.date_time);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthName = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = {
          month: monthName,
          year: date.getFullYear(),
          total: 0,
          services: [],
          serviceCount: 0
        };
      }

      monthlyData[monthKey].total += service.service_price;
      monthlyData[monthKey].services.push(service);
      monthlyData[monthKey].serviceCount += 1;
    });

    return Object.values(monthlyData).sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return b.month.localeCompare(a.month);
    });
  };

  const fetchSpendingAnalytics = async (customerId: string) => {
    setIsSpendingLoading(true);
    try {
      const { data, error } = await supabase
        .from("services")
        .select(`
          id,
          service_name,
          service_category,
          service_price,
          status,
          date_time,
          notes,
          created_at
        `)
        .eq("customer_id", customerId)
        .eq("status", "completed")
        .order("date_time", { ascending: false });

      if (error) throw error;

      const monthlyData = calculateMonthlySpending(data || []);
      setMonthlySpending(monthlyData);
    } catch (error) {
      console.error("Error fetching spending analytics:", error);
      toast({
        title: "Error",
        description: "Failed to fetch spending analytics",
        variant: "destructive",
      });
    } finally {
      setIsSpendingLoading(false);
    }
  };

  const handleCustomerSelect = (customer: Customer) => {
    setSelectedCustomer(customer);
    fetchServiceHistory(customer.id);
    fetchSpendingAnalytics(customer.id);
    setActiveTab("history");
  };

  // Secure input handler with sanitization
  const handleInputChange = (field: keyof CustomerFormData, value: string | boolean) => {
    // Handle boolean values (like is_vip checkbox)
    if (typeof value === 'boolean') {
      setFormData(prev => ({ ...prev, [field]: value }));
      return;
    }
    
    // Handle string values with sanitization
    let sanitizedValue = value as string;
    
    switch (field) {
      case 'name':
        sanitizedValue = secureInput.string(value as string);
        break;
      case 'email':
        sanitizedValue = secureInput.email(value as string);
        break;
      case 'phone':
        sanitizedValue = secureInput.phone(value as string);
        break;
      default:
        sanitizedValue = secureInput.string(value as string);
    }
    
    setFormData(prev => ({ ...prev, [field]: sanitizedValue }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      // Use secure form submission wrapper
      await secureFormSubmit(
        customerValidation,
        formData,
        async (validatedData) => {
          if (editingCustomer) {
            const { error } = await supabase
              .from("customers")
              .update({
                name: validatedData.name,
                email: validatedData.email || null,
                phone: validatedData.phone || null,
                hair_type: validatedData.hair_type || null,
                style_preference: validatedData.style_preference || null,
                notes: validatedData.notes || null,
                is_vip: validatedData.is_vip || false,
              })
              .eq("id", editingCustomer.id);

            if (error) throw error;
            return { success: true, message: "Customer updated successfully" };
          } else {
            const { error } = await supabase
              .from("customers")
              .insert({
                name: validatedData.name,
                email: validatedData.email || null,
                phone: validatedData.phone || null,
                hair_type: validatedData.hair_type || null,
                style_preference: validatedData.style_preference || null,
                notes: validatedData.notes || null,
                is_vip: validatedData.is_vip || false,
                created_by: user.id,
              });

            if (error) throw error;
            return { success: true, message: "Customer created successfully" };
          }
        },
        user.id
      );

      toast({ title: "Success", description: editingCustomer ? "Customer updated successfully" : "Customer created successfully" });
      setIsDialogOpen(false);
      setEditingCustomer(null);
      setFormData({ name: "", email: "", phone: "", hair_type: "", style_preference: "", notes: "", is_vip: false });
      fetchCustomers();
    } catch (error) {
      console.error("Error saving customer:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to save customer",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (customer: Customer) => {
    setSelectedCustomer(customer);
    setFormData({
      name: customer.name,
      email: customer.email || "",
      phone: customer.phone || "",
      hair_type: customer.hair_type || "",
      style_preference: customer.style_preference || "",
      notes: customer.notes || "",
      is_vip: customer.is_vip,
    });
    setIsDialogOpen(true);
  };

  const handleViewHistory = (customer: Customer) => {
    setSelectedCustomer(customer);
    // This will be implemented when the history dialog is opened
    console.log('View history for customer:', customer.name);
  };

  const handleDelete = async (customer: Customer) => {
    if (!confirm("Are you sure you want to delete this customer?")) return;

    try {
      const { error } = await supabase
        .from("customers")
        .delete()
        .eq("id", customer.id);

      if (error) throw error;
      toast({ title: "Success", description: "Customer deleted successfully" });
      fetchCustomers();
    } catch (error) {
      console.error("Error deleting customer:", error);
      toast({
        title: "Error",
        description: "Failed to delete customer",
        variant: "destructive",
      });
    }
  };

  const openDialog = (customer?: Customer) => {
    if (customer) {
      setEditingCustomer(customer);
      setFormData({
        name: customer.name,
        email: customer.email || "",
        phone: customer.phone || "",
        hair_type: customer.hair_type || "",
        style_preference: customer.style_preference || "",
        notes: customer.notes || "",
        is_vip: customer.is_vip || false,
      });
    } else {
      setEditingCustomer(null);
      setFormData({ name: "", email: "", phone: "", hair_type: "", style_preference: "", notes: "", is_vip: false });
    }
    setIsDialogOpen(true);
  };

  const filteredCustomers = customers.filter((customer) =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (customer.email && customer.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (customer.phone && customer.phone.includes(searchQuery))
  );

  // Calculate stats for mobile layout
  const totalRevenue = customers.reduce((total, customer) => total + (customer.total_spent || 0), 0);
  const averageSpending = customers.length > 0 ? totalRevenue / customers.length : 0;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-accent text-accent-foreground border-accent hover:bg-accent/90 transition-colors">✓ Completed</Badge>;
      case 'pending':
        return <Badge className="bg-medium-gray text-pure-white border-medium-gray hover:bg-medium-gray/90 transition-colors">⏳ Pending</Badge>;
      case 'cancelled':
        return <Badge className="bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90 transition-colors">✗ Cancelled</Badge>;
      default:
        return <Badge className="bg-light-cream text-dark-gray border-light-cream">{status}</Badge>;
    }
  };

  const getHairTypeBadge = (hairType: string) => {
    const hairTypeColors: { [key: string]: string } = {
      'curly': 'bg-primary text-primary-foreground border-primary',
      'straight': 'bg-accent text-accent-foreground border-accent',
      'wavy': 'bg-dark-brown text-pure-white border-dark-brown',
      'coily': 'bg-cream text-dark-gray border-cream',
      'textured': 'bg-medium-gray text-pure-white border-medium-gray',
      'fine': 'bg-light-gray text-dark-gray border-light-gray',
      'thick': 'bg-light-cream text-dark-gray border-light-cream',
      'thin': 'bg-off-white text-dark-gray border-off-white',
    };
    
    const colorClass = hairTypeColors[hairType.toLowerCase()] || 'bg-light-gray text-dark-gray border-light-gray';
    return <Badge className={`${colorClass} hover:opacity-80 transition-opacity`}>{hairType}</Badge>;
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

  // Mobile layout
  if (isMobile) {
    return (
      <MobileCustomersLayout
        customers={customers}
        filteredCustomers={filteredCustomers}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        openDialog={openDialog}
        handleEdit={handleEdit}
        handleDelete={handleDelete}
        handleViewHistory={handleViewHistory}
        totalCustomers={customers.length}
        vipCustomers={vipCustomers.length}
        totalRevenue={totalRevenue}
        averageSpending={averageSpending}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">
            Customers
          </h1>
          <p className="text-medium-gray">Manage your salon customers and view their service history</p>
        </div>
        <Button 
          onClick={() => openDialog()}
          className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-200"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Customer
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex w-full bg-gradient-to-r from-cream to-light-cream p-2 border-2 border-cream/50 shadow-lg rounded-lg overflow-x-auto">
          <TabsTrigger 
            value="customers" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent whitespace-nowrap flex-shrink-0"
          >
            <User className="mr-2 h-4 w-4" />
            <span className="font-semibold">All Customers</span>
          </TabsTrigger>
          <TabsTrigger 
            value="frequent" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent whitespace-nowrap flex-shrink-0"
          >
            <TrendingUp className="mr-2 h-4 w-4" />
            <span className="font-semibold">Frequent</span>
          </TabsTrigger>
          <TabsTrigger 
            value="vip" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent whitespace-nowrap flex-shrink-0"
          >
            <Crown className="mr-2 h-4 w-4" />
            <span className="font-semibold">VIP</span>
          </TabsTrigger>
          <TabsTrigger 
            value="history" 
            disabled={!selectedCustomer}
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent disabled:opacity-50 whitespace-nowrap flex-shrink-0 min-w-fit"
          >
            <History className="mr-2 h-4 w-4" />
            <span className="font-semibold">History</span>
            {selectedCustomer && (
              <span className="ml-1 text-xs max-w-[120px] truncate" title={selectedCustomer.name}>
                ({selectedCustomer.name.length > 15 ? selectedCustomer.name.substring(0, 15) + '...' : selectedCustomer.name})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger 
            value="products" 
            disabled={!selectedCustomer}
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent disabled:opacity-50 whitespace-nowrap flex-shrink-0 min-w-fit"
          >
            <Scissors className="mr-2 h-4 w-4" />
            <span className="font-semibold">Products</span>
            {selectedCustomer && (
              <span className="ml-1 text-xs max-w-[120px] truncate" title={selectedCustomer.name}>
                ({selectedCustomer.name.length > 15 ? selectedCustomer.name.substring(0, 15) + '...' : selectedCustomer.name})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger 
            value="spending" 
            disabled={!selectedCustomer}
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xl data-[state=active]:border-2 data-[state=active]:border-primary/30 font-bold text-dark-gray hover:bg-primary/10 hover:text-primary transition-all duration-200 rounded-md border-2 border-transparent disabled:opacity-50 whitespace-nowrap flex-shrink-0"
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            <span className="font-semibold">Spending</span>
            {selectedCustomer && (
              <span className="ml-1 text-xs max-w-[120px] truncate" title={selectedCustomer.name}>
                ({selectedCustomer.name.length > 15 ? selectedCustomer.name.substring(0, 15) + '...' : selectedCustomer.name})
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="customers" className="mt-6">
          <Card className="border-2 border-primary/10 shadow-lg bg-gradient-to-br from-pure-white to-primary/5">
            <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
              <CardTitle className="text-primary font-bold">Customer Directory</CardTitle>
              <CardDescription className="text-dark-gray font-medium">
                View and manage all your customers. Click on a customer to view their service history.
              </CardDescription>
              <div className="flex items-center space-x-2">
                <Search className="h-4 w-4 text-primary" />
                <Input
                  placeholder="Search customers..."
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
                      <TableHead className="text-primary font-bold">Name</TableHead>
                      <TableHead className="text-primary font-bold">Contact</TableHead>
                      <TableHead className="text-primary font-bold">Hair Type</TableHead>
                      <TableHead className="text-primary font-bold">Style Preference</TableHead>
                      <TableHead className="text-primary font-bold">Member Since</TableHead>
                      <TableHead className="text-primary font-bold text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCustomers.map((customer) => (
                      <TableRow 
                        key={customer.id} 
                        className="cursor-pointer hover:bg-primary/5 transition-all duration-200 border-b border-primary/10 hover:border-b-primary/20"
                        onClick={() => handleCustomerSelect(customer)}
                      >
                        <TableCell className="font-semibold text-dark-gray">
                          <div className="flex items-center gap-2">
                            <span>{customer.name}</span>
                            {customer.is_vip && (
                              <Badge className="bg-medium-gray/20 text-medium-gray border-medium-gray/30 text-xs">
                                <Crown className="h-3 w-3 mr-1" />
                                VIP
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {customer.email && (
                              <div className="text-sm text-medium-gray flex items-center gap-2">
                                <Mail className="h-3 w-3 text-primary" />
                                {customer.email}
                              </div>
                            )}
                            {customer.phone && (
                              <div className="text-sm text-dark-gray flex items-center gap-2">
                                <Phone className="h-3 w-3 text-accent" />
                                {customer.phone}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {customer.hair_type ? (
                            getHairTypeBadge(customer.hair_type)
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {customer.style_preference ? (
                            <div className="flex items-center gap-2">
                              <Scissors className="h-3 w-3 text-accent" />
                              <span className="text-sm text-dark-gray font-medium">{customer.style_preference}</span>
                            </div>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-dark-gray bg-primary/10 px-2 py-1 rounded-full border border-primary/20">
                            {new Date(customer.created_at).toLocaleDateString()}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDialog(customer);
                              }}
                              className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(customer);
                              }}
                              className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border border-destructive/20"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredCustomers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-medium-gray">
                          <div className="flex flex-col items-center gap-2">
                            <User className="h-12 w-12 text-light-gray" />
                            <p>No customers found</p>
                            <p className="text-sm">Start by adding your first customer</p>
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

        <TabsContent value="frequent" className="mt-6">
          <Card className="border-2 border-accent/20 shadow-xl bg-gradient-to-br from-pure-white to-accent/8">
            <CardHeader className="bg-gradient-to-r from-accent/15 to-cream/15 border-b-2 border-accent/30 shadow-md">
              <CardTitle className="text-accent font-bold text-2xl flex items-center gap-3">
                <TrendingUp className="h-6 w-6" />
                Frequent Customers
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                Customers with 5+ visits in the last 6 months
              </CardDescription>
              <div className="flex items-center gap-4 mt-4">
                <div className="bg-accent/15 px-4 py-2 rounded-lg border-2 border-accent/25">
                  <span className="font-bold text-accent">Total: {frequentCustomers.length} customers</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent"></div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-accent/15 to-cream/15 hover:bg-gradient-to-r hover:from-accent/25 hover:to-cream/25 border-b-2 border-accent/30">
                      <TableHead className="text-accent font-bold text-base">Customer</TableHead>
                      <TableHead className="text-accent font-bold text-base">Contact</TableHead>
                      <TableHead className="text-accent font-bold text-base">Hair Type</TableHead>
                      <TableHead className="text-accent font-bold text-base">Style Preference</TableHead>
                      <TableHead className="text-accent font-bold text-base">Member Since</TableHead>
                      <TableHead className="text-accent font-bold text-base text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {frequentCustomers.map((customer) => (
                      <TableRow key={customer.id} className="hover:bg-accent/5 border-b border-accent/10 hover:border-b-accent/20 transition-all">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="bg-accent/10 p-2 rounded-full">
                              <TrendingUp className="h-4 w-4 text-accent" />
                            </div>
                            <div>
                              <div className="font-semibold text-dark-gray">{customer.name}</div>
                              <Badge className="bg-accent/20 text-accent border-accent/30">Frequent</Badge>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {customer.email && (
                              <div className="flex items-center gap-2 text-sm text-medium-gray">
                                <Mail className="h-3 w-3" />
                                {customer.email}
                              </div>
                            )}
                            {customer.phone && (
                              <div className="flex items-center gap-2 text-sm text-medium-gray">
                                <Phone className="h-3 w-3" />
                                {customer.phone}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {customer.hair_type ? (
                            <Badge variant="outline" className="border-accent/30 text-accent">
                              {customer.hair_type}
                            </Badge>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {customer.style_preference ? (
                            <Badge variant="outline" className="border-accent/30 text-accent">
                              {customer.style_preference}
                            </Badge>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-primary" />
                            <span className="text-sm text-dark-gray">{new Date(customer.created_at).toLocaleDateString()}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedCustomer(customer);
                                fetchServiceHistory(customer.id);
                                fetchSpendingAnalytics(customer.id);
                                setActiveTab("history");
                              }}
                              className="text-accent hover:text-accent/80 hover:bg-accent/10 border border-accent/20 hover:border-accent/30"
                            >
                              <History className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingCustomer(customer);
                                setFormData({
                                  name: customer.name,
                                  email: customer.email || "",
                                  phone: customer.phone || "",
                                  hair_type: customer.hair_type || "",
                                  style_preference: customer.style_preference || "",
                                  notes: customer.notes || "",
                                  is_vip: customer.is_vip || false,
                                });
                                setIsDialogOpen(true);
                              }}
                              className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20 hover:border-primary/30"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {frequentCustomers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-medium-gray">
                          <div className="flex flex-col items-center gap-2">
                            <TrendingUp className="h-12 w-12 text-light-gray" />
                            <p>No frequent customers found</p>
                            <p className="text-sm">Customers with 5+ visits will appear here</p>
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

        <TabsContent value="vip" className="mt-6">
          <Card className="border-2 border-medium-gray/20 shadow-xl bg-gradient-to-br from-pure-white to-medium-gray/8">
            <CardHeader className="bg-gradient-to-r from-medium-gray/15 to-cream/15 border-b-2 border-medium-gray/30 shadow-md">
              <CardTitle className="text-medium-gray font-bold text-2xl flex items-center gap-3">
                <Crown className="h-6 w-6" />
                VIP Customers
              </CardTitle>
              <CardDescription className="text-dark-gray font-semibold text-base">
                High-value customers with premium spending patterns
              </CardDescription>
              <div className="flex items-center gap-4 mt-4">
                <div className="bg-medium-gray/15 px-4 py-2 rounded-lg border-2 border-medium-gray/25">
                  <span className="font-bold text-medium-gray">Total: {vipCustomers.length} customers</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medium-gray"></div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-medium-gray/15 to-cream/15 hover:bg-gradient-to-r hover:from-medium-gray/25 hover:to-cream/25 border-b-2 border-medium-gray/30">
                      <TableHead className="text-medium-gray font-bold text-base">Customer</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Contact</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Hair Type</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Style Preference</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base">Member Since</TableHead>
                      <TableHead className="text-medium-gray font-bold text-base text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vipCustomers.map((customer) => (
                      <TableRow key={customer.id} className="hover:bg-medium-gray/5 border-b border-medium-gray/10 hover:border-b-medium-gray/20 transition-all">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="bg-medium-gray/10 p-2 rounded-full">
                              <Crown className="h-4 w-4 text-medium-gray" />
                            </div>
                            <div>
                              <div className="font-semibold text-dark-gray">{customer.name}</div>
                              <Badge className="bg-medium-gray/20 text-medium-gray border-medium-gray/30">VIP</Badge>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {customer.email && (
                              <div className="flex items-center gap-2 text-sm text-medium-gray">
                                <Mail className="h-3 w-3" />
                                {customer.email}
                              </div>
                            )}
                            {customer.phone && (
                              <div className="flex items-center gap-2 text-sm text-medium-gray">
                                <Phone className="h-3 w-3" />
                                {customer.phone}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {customer.hair_type ? (
                            <Badge variant="outline" className="border-medium-gray/30 text-medium-gray">
                              {customer.hair_type}
                            </Badge>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {customer.style_preference ? (
                            <Badge variant="outline" className="border-medium-gray/30 text-medium-gray">
                              {customer.style_preference}
                            </Badge>
                          ) : (
                            <span className="text-medium-gray">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-primary" />
                            <span className="text-sm text-dark-gray">{new Date(customer.created_at).toLocaleDateString()}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedCustomer(customer);
                                fetchServiceHistory(customer.id);
                                fetchSpendingAnalytics(customer.id);
                                setActiveTab("history");
                              }}
                              className="text-medium-gray hover:text-medium-gray/80 hover:bg-medium-gray/10 border border-medium-gray/20 hover:border-medium-gray/30"
                            >
                              <History className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingCustomer(customer);
                                setFormData({
                                  name: customer.name,
                                  email: customer.email || "",
                                  phone: customer.phone || "",
                                  hair_type: customer.hair_type || "",
                                  style_preference: customer.style_preference || "",
                                  notes: customer.notes || "",
                                  is_vip: customer.is_vip || false,
                                });
                                setIsDialogOpen(true);
                              }}
                              className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20 hover:border-primary/30"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {vipCustomers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-medium-gray">
                          <div className="flex flex-col items-center gap-2">
                            <Crown className="h-12 w-12 text-light-gray" />
                            <p>No VIP customers found</p>
                            <p className="text-sm">High-value customers will appear here</p>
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

        <TabsContent value="history" className="mt-6">
          {selectedCustomer && (
            <div className="space-y-6">
              <Card className="border-2 border-accent/10 shadow-lg bg-gradient-to-br from-pure-white to-accent/5">
                <CardHeader className="bg-gradient-to-r from-accent/10 to-cream/10 border-b-2 border-accent/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-accent font-bold">
                        <History className="h-5 w-5 text-accent" />
                        Service History - {selectedCustomer.name}
                      </CardTitle>
                      <CardDescription className="text-dark-gray font-medium">
                        Complete service history and preferences for this customer
                      </CardDescription>
                    </div>
                    <Button 
                      variant="outline" 
                      onClick={() => setActiveTab("customers")}
                      className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30"
                    >
                      Back to Customers
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid gap-6 md:grid-cols-3">
                    <div className="space-y-3 p-4 bg-primary/10 rounded-lg border-2 border-primary/20">
                      <div className="text-sm font-semibold text-dark-gray flex items-center gap-2">
                        <Mail className="h-4 w-4 text-primary" />
                        Contact Information
                      </div>
                      <div className="space-y-2">
                        {selectedCustomer.email && (
                          <div className="text-sm text-medium-gray">{selectedCustomer.email}</div>
                        )}
                        {selectedCustomer.phone && (
                          <div className="text-sm text-medium-gray">{selectedCustomer.phone}</div>
                        )}
                      </div>
                    </div>
                    <div className="space-y-3 p-4 bg-accent/10 rounded-lg border-2 border-accent/20">
                      <div className="text-sm font-semibold text-dark-gray flex items-center gap-2">
                        <Palette className="h-4 w-4 text-accent" />
                        Hair Profile
                      </div>
                      <div className="space-y-2">
                        {selectedCustomer.hair_type && (
                          <div className="text-sm text-medium-gray">{selectedCustomer.hair_type}</div>
                        )}
                        {selectedCustomer.style_preference && (
                          <div className="text-sm text-medium-gray">{selectedCustomer.style_preference}</div>
                        )}
                      </div>
                    </div>
                    <div className="space-y-3 p-4 bg-cream/20 rounded-lg border-2 border-cream/30">
                      <div className="text-sm font-semibold text-dark-gray flex items-center gap-2">
                        <Scissors className="h-4 w-4 text-dark-brown" />
                        Notes
                      </div>
                      <div className="text-sm text-medium-gray">
                        {selectedCustomer.notes || "No notes available"}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-2 border-cream/20 shadow-lg bg-gradient-to-br from-pure-white to-cream/10">
                <CardHeader className="bg-gradient-to-r from-cream/10 to-light-cream/10 border-b-2 border-cream/20">
                  <CardTitle className="text-dark-gray font-bold">Service Records</CardTitle>
                  <CardDescription className="text-dark-gray font-medium">
                    All services performed for this customer
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  {isHistoryLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    </div>
                  ) : serviceHistory.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gradient-to-r from-cream/10 to-light-cream/10 hover:bg-gradient-to-r hover:from-cream/20 hover:to-light-cream/20 transition-colors">
                          <TableHead className="text-dark-gray font-bold">Date & Time</TableHead>
                          <TableHead className="text-dark-gray font-bold">Service</TableHead>
                          <TableHead className="text-dark-gray font-bold">Category</TableHead>
                          <TableHead className="text-dark-gray font-bold">Staff Member</TableHead>
                          <TableHead className="text-dark-gray font-bold">Status</TableHead>
                          <TableHead className="text-dark-gray font-bold">Amount</TableHead>
                          <TableHead className="text-dark-gray font-bold">Notes</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {serviceHistory.map((service) => (
                          <TableRow key={service.id} className="hover:bg-cream/10 transition-colors duration-200 border-b border-cream/10">
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Calendar className="h-4 w-4 text-primary" />
                                <span className="text-sm text-dark-gray font-medium">{formatDate(service.date_time)}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-semibold text-dark-gray">{service.service_name}</TableCell>
                            <TableCell>
                              {getServiceCategoryBadge(service.service_category)}
                            </TableCell>
                            <TableCell>
                              {service.staff_member ? (
                                <div className="flex items-center gap-2">
                                  <User className="h-4 w-4 text-accent" />
                                  <span className="text-sm text-dark-gray font-medium">{service.staff_member.name}</span>
                                </div>
                              ) : (
                                <span className="text-medium-gray">-</span>
                              )}
                            </TableCell>
                            <TableCell>{getStatusBadge(service.status)}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <DollarSign className="h-4 w-4 text-accent" />
                                <span className="font-bold text-accent">{formatCurrency(service.service_price)}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {service.notes ? (
                                <span className="text-sm text-medium-gray bg-cream/20 px-2 py-1 rounded border border-cream/30">{service.notes}</span>
                              ) : (
                                <span className="text-medium-gray">-</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="text-center py-12 text-medium-gray">
                      <History className="h-16 w-16 mx-auto mb-4 text-light-gray" />
                      <p className="text-lg font-medium text-dark-gray">No service history found</p>
                      <p className="text-sm text-medium-gray">Services will appear here once they are recorded</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="products" className="mt-6">
          {selectedCustomer && (
            <CustomerProductHistory
              customerId={selectedCustomer.id}
              customerName={selectedCustomer.name}
            />
          )}
        </TabsContent>

        <TabsContent value="spending" className="mt-6">
          {selectedCustomer && (
            <Card className="border-2 border-accent/10 shadow-lg bg-gradient-to-br from-pure-white to-accent/5">
              <CardHeader className="bg-gradient-to-r from-accent/10 to-primary/10 border-b-2 border-accent/20">
                <CardTitle className="flex items-center text-2xl text-accent">
                  <BarChart3 className="mr-3 h-6 w-6" />
                  Spending Analytics - {selectedCustomer.name}
                </CardTitle>
                <CardDescription className="text-dark-gray">
                  Monthly spending breakdown and service history
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {isSpendingLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent"></div>
                  </div>
                ) : monthlySpending.length > 0 ? (
                  <div className="space-y-6">
                    {/* Summary Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Card className="bg-gradient-to-br from-accent/5 to-accent/10 border-accent/20">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-accent">Total Spent</p>
                              <p className="text-2xl font-bold text-accent">
                                {formatCurrency(monthlySpending.reduce((sum, month) => sum + month.total, 0))}
                              </p>
                            </div>
                            <DollarSign className="h-8 w-8 text-accent/60" />
                          </div>
                        </CardContent>
                      </Card>
                      <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-primary">Total Services</p>
                              <p className="text-2xl font-bold text-primary">
                                {monthlySpending.reduce((sum, month) => sum + month.serviceCount, 0)}
                              </p>
                            </div>
                            <Scissors className="h-8 w-8 text-primary/60" />
                          </div>
                        </CardContent>
                      </Card>
                      <Card className="bg-gradient-to-br from-medium-gray/5 to-medium-gray/10 border-medium-gray/20">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-medium-gray">Active Months</p>
                              <p className="text-2xl font-bold text-medium-gray">
                                {monthlySpending.length}
                              </p>
                            </div>
                            <Calendar className="h-8 w-8 text-medium-gray/60" />
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Monthly Breakdown */}
                    <div className="space-y-4">
                      <h3 className="text-xl font-bold text-dark-gray flex items-center">
                        <PieChart className="mr-2 h-5 w-5 text-accent" />
                        Monthly Spending Breakdown
                      </h3>
                      {monthlySpending.map((month, index) => (
                        <Card key={index} className="border-2 border-accent/10 hover:border-accent/20 transition-colors">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-3">
                              <div>
                                <h4 className="text-lg font-semibold text-accent">{month.month}</h4>
                                <p className="text-sm text-dark-gray">
                                  {month.serviceCount} service{month.serviceCount !== 1 ? 's' : ''} completed
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-2xl font-bold text-accent">
                                  {formatCurrency(month.total)}
                                </p>
                                <p className="text-sm text-dark-gray">
                                  Avg: {formatCurrency(month.total / month.serviceCount)}
                                </p>
                              </div>
                            </div>
                            
                            {/* Services in this month */}
                            <div className="space-y-2">
                              {month.services.map((service) => (
                                <div key={service.id} className="flex items-center justify-between p-2 bg-cream/30 rounded-lg">
                                  <div className="flex items-center space-x-3">
                                    <Calendar className="h-4 w-4 text-primary" />
                                    <span className="text-sm font-medium text-dark-gray">
                                      {new Date(service.date_time).toLocaleDateString()}
                                    </span>
                                    <span className="text-sm text-dark-gray">
                                      {service.service_name}
                                    </span>
                                  </div>
                                  <span className="text-sm font-semibold text-accent">
                                    {formatCurrency(service.service_price)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <BarChart3 className="mx-auto h-12 w-12 text-accent/40 mb-4" />
                    <h3 className="text-lg font-semibold text-dark-gray mb-2">No Spending Data</h3>
                    <p className="text-dark-gray">
                      This customer hasn't completed any services yet.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Right Side Panel Overlay */}
      {isDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsDialogOpen(false)}
          />
          
          {/* Right Side Panel */}
          <div className="ml-auto h-full w-full max-w-2xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out">
            <form onSubmit={handleSubmit} className="h-full flex flex-col">
              {/* Panel Header */}
              <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-6 border-b-2 border-primary/20 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-primary">
                {editingCustomer ? "Edit Customer" : "Add New Customer"}
                    </h2>
                    <p className="text-dark-gray font-medium mt-1">
                {editingCustomer ? "Update customer information" : "Create a new customer profile"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsDialogOpen(false)}
                    className="h-8 w-8 p-0 hover:bg-primary/10 text-primary hover:text-primary/80"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Panel Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="grid gap-8">
                  {/* Main Grid Layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    
                    {/* Left Column */}
                    <div className="space-y-6">
                      {/* Basic Information Card */}
                      <div className="bg-gradient-to-br from-pure-white to-primary/5 p-6 rounded-xl border-2 border-primary/10 shadow-lg">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="bg-primary/10 p-2 rounded-lg">
                            <User className="h-5 w-5 text-primary" />
                          </div>
                          <h3 className="text-lg font-bold text-primary">Basic Information</h3>
                        </div>
                        <div className="space-y-4">
                <div className="grid gap-2">
                            <Label htmlFor="name" className="text-dark-gray font-semibold">Full Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    required
                              placeholder="Enter customer's full name"
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                  />
                </div>
                <div className="grid gap-2">
                            <Label htmlFor="phone" className="text-dark-gray font-semibold">Phone Number</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                              placeholder="Enter phone number"
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                  />
                          </div>
                </div>
              </div>

                      {/* Contact Information Card */}
                      <div className="bg-gradient-to-br from-pure-white to-accent/5 p-6 rounded-xl border-2 border-accent/10 shadow-lg">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="bg-accent/10 p-2 rounded-lg">
                            <Mail className="h-5 w-5 text-accent" />
                          </div>
                          <h3 className="text-lg font-bold text-accent">Contact Information</h3>
                        </div>
              <div className="grid gap-2">
                          <Label htmlFor="email" className="text-dark-gray font-semibold">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                            placeholder="Enter email address"
                            className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                />
                        </div>
                      </div>
              </div>

                    {/* Right Column */}
                    <div className="space-y-6">
                      {/* Hair Profile Card */}
                      <div className="bg-gradient-to-br from-pure-white to-medium-gray/5 p-6 rounded-xl border-2 border-medium-gray/10 shadow-lg">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="bg-medium-gray/10 p-2 rounded-lg">
                            <Scissors className="h-5 w-5 text-medium-gray" />
                          </div>
                          <h3 className="text-lg font-bold text-medium-gray">Hair Profile</h3>
                        </div>
                        <div className="space-y-4">
                <div className="grid gap-2">
                            <Label htmlFor="hair_type" className="text-dark-gray font-semibold">Hair Type</Label>
                  <Input
                    id="hair_type"
                    value={formData.hair_type}
                    onChange={(e) => handleInputChange('hair_type', e.target.value)}
                    placeholder="e.g., Curly, Straight, Wavy"
                              className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                  />
                </div>
                <div className="grid gap-2">
                            <Label htmlFor="style_preference" className="text-dark-gray font-semibold">Style Preference</Label>
                  <Input
                    id="style_preference"
                    value={formData.style_preference}
                    onChange={(e) => handleInputChange('style_preference', e.target.value)}
                    placeholder="e.g., Long layers, Bob cut"
                              className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                  />
                          </div>
                </div>
              </div>

                      {/* VIP Status Card */}
                      <div className="bg-gradient-to-br from-pure-white to-accent/5 p-6 rounded-xl border-2 border-accent/10 shadow-lg">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="bg-accent/10 p-2 rounded-lg">
                            <Crown className="h-5 w-5 text-accent" />
                          </div>
                          <h3 className="text-lg font-bold text-accent">Customer Status</h3>
                        </div>
                        <div className="flex items-center space-x-3 p-4 bg-gradient-to-r from-accent/5 to-accent/10 rounded-lg border border-accent/20">
                          <input
                            type="checkbox"
                            id="is_vip"
                            checked={formData.is_vip}
                            onChange={(e) => handleInputChange('is_vip', e.target.checked)}
                            className="h-5 w-5 text-accent focus:ring-accent border-accent/30 rounded"
                          />
                          <Label htmlFor="is_vip" className="text-dark-gray font-semibold flex items-center gap-2 cursor-pointer">
                            <Crown className="h-4 w-4 text-accent" />
                            <span>VIP Customer (Ministers, Honourables, etc.)</span>
                          </Label>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Full Width Notes Section */}
                  <div className="bg-gradient-to-br from-pure-white to-primary/5 p-6 rounded-xl border-2 border-primary/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-primary/10 p-2 rounded-lg">
                        <Calendar className="h-5 w-5 text-primary" />
                      </div>
                      <h3 className="text-lg font-bold text-primary">Additional Notes</h3>
                    </div>
              <div className="grid gap-2">
                      <Label htmlFor="notes" className="text-dark-gray font-semibold">Customer Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                        placeholder="Add any additional notes about the customer, preferences, or special requirements..."
                        rows={4}
                        className="border-2 border-primary/20 focus:border-primary focus:ring-primary resize-none"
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
                    onClick={() => setIsDialogOpen(false)} 
                    className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 w-full sm:w-auto"
                  >
                Cancel
              </Button>
              <Button 
                type="submit" 
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold w-full sm:w-auto shadow-lg hover:shadow-xl transition-all duration-200"
              >
                    {editingCustomer ? "Update Customer" : "Create Customer"}
              </Button>
                </div>
              </div>
          </form>
          </div>
        </div>
      )}
    </div>
  );
}