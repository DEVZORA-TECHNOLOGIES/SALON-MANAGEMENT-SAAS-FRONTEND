import { useState, useEffect } from "react";
import { Plus, Search, Edit, Trash2, History, Calendar, DollarSign, User, Mail, Phone, Scissors, Palette } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  hair_type: string | null;
  style_preference: string | null;
  notes: string | null;
  created_at: string;
  created_by: string;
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

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [serviceHistory, setServiceHistory] = useState<ServiceHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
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
  });
  
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setCustomers(data || []);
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

  const handleCustomerSelect = (customer: Customer) => {
    setSelectedCustomer(customer);
    fetchServiceHistory(customer.id);
    setActiveTab("history");
  };

  // Secure input handler with sanitization
  const handleInputChange = (field: keyof CustomerFormData, value: string) => {
    let sanitizedValue = value;
    
    switch (field) {
      case 'name':
        sanitizedValue = secureInput.string(value);
        break;
      case 'email':
        sanitizedValue = secureInput.email(value);
        break;
      case 'phone':
        sanitizedValue = secureInput.phone(value);
        break;
      default:
        sanitizedValue = secureInput.string(value);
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
      setFormData({ name: "", email: "", phone: "", hair_type: "", style_preference: "", notes: "" });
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

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this customer?")) return;

    try {
      const { error } = await supabase
        .from("customers")
        .delete()
        .eq("id", id);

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
      });
    } else {
      setEditingCustomer(null);
      setFormData({ name: "", email: "", phone: "", hair_type: "", style_preference: "", notes: "" });
    }
    setIsDialogOpen(true);
  };

  const filteredCustomers = customers.filter((customer) =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (customer.email && customer.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (customer.phone && customer.phone.includes(searchQuery))
  );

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
        <TabsList className="grid w-full grid-cols-3 bg-cream p-1 border border-cream">
          <TabsTrigger 
            value="customers" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg data-[state=active]:font-semibold data-[state=inactive]:text-dark-gray data-[state=inactive]:hover:bg-light-cream"
          >
            Customer Directory
          </TabsTrigger>
          <TabsTrigger 
            value="history" 
            disabled={!selectedCustomer}
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg data-[state=active]:font-semibold data-[state=inactive]:text-dark-gray data-[state=inactive]:hover:bg-light-cream disabled:opacity-50"
          >
            Service History
            {selectedCustomer && (
              <span className="ml-2 text-xs text-accent font-medium">
                ({selectedCustomer.name})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger 
            value="products" 
            disabled={!selectedCustomer}
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg data-[state=active]:font-semibold data-[state=inactive]:text-dark-gray data-[state=inactive]:hover:bg-light-cream disabled:opacity-50"
          >
            Product History
            {selectedCustomer && (
              <span className="ml-2 text-xs text-accent font-medium">
                ({selectedCustomer.name})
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
                        <TableCell className="font-semibold text-dark-gray">{customer.name}</TableCell>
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
                                handleDelete(customer.id);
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
      </Tabs>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto border-2 border-primary/20 shadow-2xl">
          <form onSubmit={handleSubmit}>
            <DialogHeader className="bg-gradient-to-r from-primary/10 to-accent/10 p-6 -m-6 mb-6 rounded-t-lg border-b-2 border-primary/20">
              <DialogTitle className="text-primary font-bold">
                {editingCustomer ? "Edit Customer" : "Add New Customer"}
              </DialogTitle>
              <DialogDescription className="text-dark-gray font-medium">
                {editingCustomer ? "Update customer information" : "Create a new customer profile"}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              {/* Basic Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="name" className="text-dark-gray font-medium">Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    required
                    className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="phone" className="text-dark-gray font-medium">Phone</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                  />
                </div>
              </div>

              {/* Contact Information */}
              <div className="grid gap-2">
                <Label htmlFor="email" className="text-dark-gray font-medium">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                />
              </div>

              {/* Hair Profile */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="hair_type" className="text-dark-gray font-medium">Hair Type</Label>
                  <Input
                    id="hair_type"
                    value={formData.hair_type}
                    onChange={(e) => handleInputChange('hair_type', e.target.value)}
                    placeholder="e.g., Curly, Straight, Wavy"
                    className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="style_preference" className="text-dark-gray font-medium">Style Preference</Label>
                  <Input
                    id="style_preference"
                    value={formData.style_preference}
                    onChange={(e) => handleInputChange('style_preference', e.target.value)}
                    placeholder="e.g., Long layers, Bob cut"
                    className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="grid gap-2">
                <Label htmlFor="notes" className="text-dark-gray font-medium">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  placeholder="Additional notes about the customer"
                  rows={3}
                  className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                />
              </div>
            </div>
            <DialogFooter className="bg-primary/10 p-6 -m-6 mt-6 rounded-b-lg border-t-2 border-primary/20 flex flex-col sm:flex-row gap-2 sm:gap-0 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 w-full sm:w-auto">
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg w-full sm:w-auto"
              >
                {editingCustomer ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}