import { useState, useEffect, useCallback, useRef } from "react";
import { Plus, Search, Edit, Trash2, Calendar, Clock, User, AlertTriangle, CheckCircle, XCircle, Scissors, DollarSign } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/lib/utils";
import { AppointmentsCalendar } from "@/components/calendar/AppointmentsCalendar";
import { useTomorrowAppointmentsCount } from "@/hooks/useTomorrowAppointmentsCount";

interface Appointment {
  id: string;
  customer_id: string;
  worker_id: string | null;
  service_name: string;
  service_category: string | null;
  service_price: number;
  appointment_date: string;
  appointment_time: string;
  appointment_datetime: string;
  duration_minutes: number;
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no-show';
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer?: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  };
  workers?: {
    id: string;
    name: string;
    role: string;
  };
}

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
}

interface Worker {
  id: string;
  name: string;
  role: string;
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

interface AppointmentFormData {
  customer_id: string;
  worker_id: string;
  service_template_id: string;
  service_name: string;
  service_category: string;
  service_price: number;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no-show';
  notes: string;
}

export default function Appointments() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [serviceTemplates, setServiceTemplates] = useState<ServiceTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCalendar, setShowCalendar] = useState(true);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [serviceSearchQuery, setServiceSearchQuery] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [showServiceDropdown, setShowServiceDropdown] = useState(false);
  const [calendarTargetDate, setCalendarTargetDate] = useState<Date | null>(null);
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const serviceDropdownRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState<AppointmentFormData>({
    customer_id: "",
    worker_id: "none",
    service_template_id: "",
    service_name: "",
    service_category: "",
    service_price: 0,
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: "10:00",
    duration_minutes: 60,
    status: 'scheduled',
    notes: "",
  });

  const { user } = useAuth();
  const { toast } = useToast();
  const { count: tomorrowCount, isLoading: isLoadingTomorrow } = useTomorrowAppointmentsCount();
  
  // Debug logging
  useEffect(() => {
    console.log('📅 Tomorrow Appointments Count:', tomorrowCount, 'Loading:', isLoadingTomorrow);
  }, [tomorrowCount, isLoadingTomorrow]);

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      
      const [appointmentsResponse, customersResponse, workersResponse, templatesResponse] = await Promise.all([
        supabase
          .from("appointments")
          .select(`
            *,
            customer:customers(id, name, phone, email),
            workers(id, name, role)
          `)
          .order("appointment_datetime", { ascending: true }),
        supabase.from("customers").select("*").order("name"),
        supabase.from("workers").select("*").order("name"),
        supabase.from("service_templates").select("*").eq("is_active", true).order("name"),
      ]);

      if (appointmentsResponse.error) throw appointmentsResponse.error;
      if (customersResponse.error) throw customersResponse.error;
      if (workersResponse.error) throw workersResponse.error;
      if (templatesResponse.error) throw templatesResponse.error;

      // Transform appointments to match our interface
      const transformedAppointments: Appointment[] = (appointmentsResponse.data || []).map((apt: any) => ({
        ...apt,
        customer: apt.customer,
        workers: apt.workers,
      }));

      setAppointments(transformedAppointments);
      setCustomers(customersResponse.data || []);
      setWorkers(workersResponse.data || []);
      setServiceTemplates(templatesResponse.data || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load appointments",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle click outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (customerDropdownRef.current && !customerDropdownRef.current.contains(event.target as Node)) {
        setShowCustomerDropdown(false);
      }
      if (serviceDropdownRef.current && !serviceDropdownRef.current.contains(event.target as Node)) {
        setShowServiceDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Open dialog for new appointment
  const openDialog = (date?: Date) => {
    const appointmentDate = date || new Date();
    setFormData({
      customer_id: "",
      worker_id: "none",
      service_template_id: "",
      service_name: "",
      service_category: "",
      service_price: 0,
      appointment_date: appointmentDate.toISOString().split('T')[0],
      appointment_time: "10:00",
      duration_minutes: 60,
      status: 'scheduled',
      notes: "",
    });
    setCustomerSearchQuery("");
    setServiceSearchQuery("");
    setShowCustomerDropdown(false);
    setShowServiceDropdown(false);
    setEditingAppointment(null);
    setIsDialogOpen(true);
  };

  // Open dialog for editing appointment
  const openEditDialog = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    // Try to find matching service template
    const matchingTemplate = serviceTemplates.find(
      t => t.name === appointment.service_name && t.category === appointment.service_category
    );
    
    setFormData({
      customer_id: appointment.customer_id,
      worker_id: appointment.worker_id || "none",
      service_template_id: matchingTemplate?.id || "",
      service_name: appointment.service_name,
      service_category: appointment.service_category || "",
      service_price: appointment.service_price,
      appointment_date: appointment.appointment_date,
      appointment_time: appointment.appointment_time,
      duration_minutes: appointment.duration_minutes,
      status: appointment.status,
      notes: appointment.notes || "",
    });
    setCustomerSearchQuery("");
    setServiceSearchQuery("");
    setShowCustomerDropdown(false);
    setShowServiceDropdown(false);
    setIsDialogOpen(true);
  };

  // Handle service template selection
  const handleServiceTemplateSelect = (templateId: string) => {
    const template = serviceTemplates.find(t => t.id === templateId);
    if (template) {
      setFormData(prev => ({
        ...prev,
        service_template_id: templateId,
        service_name: template.name,
        service_category: template.category,
        service_price: template.price,
        duration_minutes: template.duration_minutes || 60,
      }));
    }
  };

  // Filter customers based on search query
  const filteredCustomers = customerSearchQuery.trim() === '' 
    ? customers 
    : customers.filter(customer =>
        customer.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
        customer.phone?.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
        customer.email?.toLowerCase().includes(customerSearchQuery.toLowerCase())
      );

  // Filter service templates based on search query
  const filteredServiceTemplates = serviceSearchQuery.trim() === '' 
    ? serviceTemplates 
    : serviceTemplates.filter(template =>
        template.name.toLowerCase().includes(serviceSearchQuery.toLowerCase()) ||
        template.category.toLowerCase().includes(serviceSearchQuery.toLowerCase())
      );

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      // Combine date and time into datetime
      const appointmentDateTime = new Date(`${formData.appointment_date}T${formData.appointment_time}`);
      
      const appointmentData = {
        customer_id: formData.customer_id,
        worker_id: formData.worker_id === "none" || formData.worker_id === "" ? null : formData.worker_id,
        service_name: formData.service_name,
        service_category: formData.service_category || null,
        service_price: formData.service_price,
        appointment_date: formData.appointment_date,
        appointment_time: formData.appointment_time,
        appointment_datetime: appointmentDateTime.toISOString(),
        duration_minutes: formData.duration_minutes,
        status: formData.status,
        notes: formData.notes || null,
        created_by: user.id,
      };

      if (editingAppointment) {
        // Update existing appointment
        const { error } = await supabase
          .from("appointments")
          .update(appointmentData)
          .eq("id", editingAppointment.id);

        if (error) throw error;

        toast({
          title: "Success",
          description: "Appointment updated successfully",
        });
      } else {
        // Create new appointment
        const { error } = await supabase
          .from("appointments")
          .insert(appointmentData);

        if (error) throw error;

        toast({
          title: "Success",
          description: "Appointment created successfully",
        });
      }

      setIsDialogOpen(false);
      setEditingAppointment(null);
      await fetchData();
    } catch (error) {
      console.error("Error saving appointment:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save appointment",
        variant: "destructive",
      });
    }
  };

  // Handle delete
  const handleDelete = async (appointment: Appointment) => {
    if (!confirm(`Are you sure you want to delete the appointment for ${appointment.customer?.name || 'this customer'}?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from("appointments")
        .delete()
        .eq("id", appointment.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Appointment deleted successfully",
      });

      await fetchData();
    } catch (error) {
      console.error("Error deleting appointment:", error);
      toast({
        title: "Error",
        description: "Failed to delete appointment",
        variant: "destructive",
      });
    }
  };

  // Filter appointments
  const filteredAppointments = appointments.filter((apt) => {
    const matchesSearch = 
      apt.service_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      apt.customer?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      apt.workers?.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesSearch;
  });

  // Get status badge color
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'scheduled':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'completed':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'no-show':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Format time
  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes, 0);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">
            Appointments
          </h1>
          <p className="text-dark-gray font-medium">Manage client appointments and schedule</p>
        </div>
        <div className="flex items-center gap-3">
          {!isLoadingTomorrow && (
            <Badge 
              onClick={() => {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                setCalendarTargetDate(tomorrow);
                setShowCalendar(true);
              }}
              className={`${
                tomorrowCount > 0
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 border-2 border-orange-300 hover:border-orange-400'
                  : 'bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 border-2 border-blue-300 hover:border-blue-400'
              } text-white text-sm px-4 py-2 font-bold shadow-lg transition-all duration-300 hover:scale-110 cursor-pointer animate-pulse`}
            >
              <Calendar className="mr-2 h-4 w-4" />
              <span className="text-[11px] opacity-90 mr-1">Tomorrow:</span>
              <span className="text-base font-bold">{tomorrowCount || 0}</span>
            </Badge>
          )}
          <Button 
            onClick={() => openDialog()}
            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg"
          >
            <Plus className="mr-2 h-4 w-4" />
            New Appointment
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <Card className="bg-gradient-to-r from-pure-white to-primary/5 border-primary/10">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-medium-gray h-4 w-4" />
                <Input
                  placeholder="Search appointments by service, customer, or worker..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 border-2 border-primary/20 focus:border-primary focus:ring-primary"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={showCalendar ? "default" : "outline"}
                onClick={() => setShowCalendar(true)}
              >
                <Calendar className="mr-2 h-4 w-4" />
                Calendar
              </Button>
              <Button
                variant={!showCalendar ? "default" : "outline"}
                onClick={() => setShowCalendar(false)}
              >
                <Scissors className="mr-2 h-4 w-4" />
                List
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calendar View */}
      {showCalendar && (
        <AppointmentsCalendar
          appointments={appointments}
          onAppointmentClick={(appointment) => openEditDialog(appointment)}
          onDateClick={(date) => openDialog(date)}
          targetDate={calendarTargetDate}
        />
      )}

      {/* List View */}
      {!showCalendar && (
        <Card className="border-2 border-primary/20 shadow-xl bg-gradient-to-br from-pure-white to-primary/8">
          <CardHeader className="bg-gradient-to-r from-primary/15 to-accent/15 border-b-2 border-primary/30 shadow-md">
            <CardTitle className="text-primary font-bold text-2xl flex items-center gap-3">
              <Scissors className="h-6 w-6" />
              Appointments List
            </CardTitle>
            <CardDescription className="text-dark-gray font-semibold text-base">
              View and manage all appointments
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-gradient-to-r from-primary/10 to-accent/10 hover:bg-gradient-to-r hover:from-primary/20 hover:to-accent/20">
                    <TableHead className="text-primary font-bold">Date & Time</TableHead>
                    <TableHead className="text-primary font-bold">Customer</TableHead>
                    <TableHead className="text-primary font-bold">Service</TableHead>
                    <TableHead className="text-primary font-bold">Worker</TableHead>
                    <TableHead className="text-primary font-bold">Price</TableHead>
                    <TableHead className="text-primary font-bold">Status</TableHead>
                    <TableHead className="text-primary font-bold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAppointments.map((appointment) => (
                    <TableRow key={appointment.id} className="hover:bg-primary/5 border-b border-primary/10 hover:border-b-primary/20 transition-all">
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-primary" />
                            <span className="font-semibold text-dark-gray">
                              {new Date(appointment.appointment_date).toLocaleDateString('en-US', {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-medium-gray">
                            <Clock className="h-3 w-3" />
                            {formatTime(appointment.appointment_time)}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-dark-gray">{appointment.customer?.name || 'Unknown'}</div>
                        {appointment.customer?.phone && (
                          <div className="text-sm text-medium-gray">{appointment.customer.phone}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-dark-gray">{appointment.service_name}</div>
                        {appointment.service_category && (
                          <div className="text-sm text-medium-gray">{appointment.service_category}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        {appointment.workers?.name ? (
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-primary" />
                            <span className="font-medium text-dark-gray">{appointment.workers.name}</span>
                          </div>
                        ) : (
                          <span className="text-medium-gray italic">Not assigned</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-4 w-4 text-accent" />
                          <span className="font-bold text-accent">{formatCurrency(appointment.service_price)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusBadgeColor(appointment.status)}>
                          {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(appointment)}
                            className="text-medium-gray hover:text-medium-gray/80 hover:bg-medium-gray/10 border border-medium-gray/20"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(appointment)}
                            className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border border-destructive/20"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredAppointments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-medium-gray">
                        <div className="flex flex-col items-center gap-2">
                          <Calendar className="h-12 w-12 text-light-gray" />
                          <p>No appointments found</p>
                          <p className="text-sm">Start by creating your first appointment</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Appointment Side Panel */}
      <Sheet open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/50">
          <SheetHeader className="pb-6 border-b border-primary/20 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Calendar className="h-6 w-6 text-primary" />
              </div>
              <div>
                <SheetTitle className="text-2xl font-bold text-primary">
                  {editingAppointment ? "Edit Appointment" : "New Appointment"}
                </SheetTitle>
                <SheetDescription className="text-base mt-1 text-medium-gray">
                  {editingAppointment ? "Update appointment details" : "Create a new appointment for a customer"}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-6">
              {/* Customer Selection */}
              <div className="space-y-2">
                <Label htmlFor="customer_id">Customer *</Label>
                <div className="relative" ref={customerDropdownRef}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-medium-gray h-4 w-4 z-10" />
                    <Input
                      placeholder="Search customers by name, phone, or email..."
                      value={customerSearchQuery || customers.find(c => c.id === formData.customer_id)?.name || ""}
                      onChange={(e) => {
                        setCustomerSearchQuery(e.target.value);
                        setShowCustomerDropdown(true);
                        if (!e.target.value) {
                          setFormData(prev => ({ ...prev, customer_id: "" }));
                        }
                      }}
                      onFocus={() => {
                        setShowCustomerDropdown(true);
                        if (!formData.customer_id) {
                          setCustomerSearchQuery("");
                        }
                      }}
                      className="pl-10 border-2 border-primary/20 focus:border-primary focus:ring-primary"
                      required
                    />
                  </div>
                  
                  {/* Real-time Dropdown Results */}
                  {showCustomerDropdown && (customerSearchQuery || !formData.customer_id) && (
                    <div className="absolute z-50 w-full mt-1 bg-pure-white border-2 border-primary/20 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {(() => {
                        const filtered = filteredCustomers;
                        
                        if (filtered.length === 0 && customerSearchQuery) {
                          return (
                            <div className="px-4 py-3 text-center text-medium-gray">
                              No customers found matching "{customerSearchQuery}"
                            </div>
                          );
                        }
                        
                        if (filtered.length === 0 && !customerSearchQuery) {
                          return (
                            <div className="px-4 py-3 text-center text-medium-gray">
                              Start typing to search customers...
                            </div>
                          );
                        }
                        
                        return filtered.map((customer) => (
                          <div
                            key={customer.id}
                            onClick={() => {
                              setFormData(prev => ({ ...prev, customer_id: customer.id }));
                              setCustomerSearchQuery(customer.name);
                              setShowCustomerDropdown(false);
                            }}
                            className="px-4 py-3 hover:bg-primary/10 cursor-pointer border-b border-primary/10 last:border-b-0 transition-colors duration-150"
                          >
                            <div className="flex flex-col">
                              <span className="font-semibold text-dark-gray">{customer.name}</span>
                              {customer.phone && (
                                <span className="text-xs text-medium-gray">{customer.phone}</span>
                              )}
                              {customer.email && (
                                <span className="text-xs text-medium-gray">{customer.email}</span>
                              )}
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  )}
                </div>
              </div>

              {/* Service Selection from Templates */}
              <div className="space-y-2">
                <Label htmlFor="service_template_id">Service Template *</Label>
                <div className="relative" ref={serviceDropdownRef}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-medium-gray h-4 w-4 z-10" />
                    <Input
                      placeholder="Search services by name or category..."
                      value={serviceSearchQuery || serviceTemplates.find(t => t.id === formData.service_template_id)?.name || ""}
                      onChange={(e) => {
                        setServiceSearchQuery(e.target.value);
                        setShowServiceDropdown(true);
                        if (!e.target.value) {
                          setFormData(prev => ({
                            ...prev,
                            service_template_id: "",
                            service_name: "",
                            service_category: "",
                            service_price: 0,
                            duration_minutes: 60,
                          }));
                        }
                      }}
                      onFocus={() => {
                        setShowServiceDropdown(true);
                        if (!formData.service_template_id) {
                          setServiceSearchQuery("");
                        }
                      }}
                      className="pl-10 border-2 border-primary/20 focus:border-primary focus:ring-primary"
                      required
                    />
                  </div>
                  
                  {/* Real-time Dropdown Results */}
                  {showServiceDropdown && (serviceSearchQuery || !formData.service_template_id) && (
                    <div className="absolute z-50 w-full mt-1 bg-pure-white border-2 border-primary/20 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {(() => {
                        const filtered = filteredServiceTemplates;
                        
                        if (filtered.length === 0 && serviceSearchQuery) {
                          return (
                            <div className="px-4 py-3 text-center text-medium-gray">
                              No services found matching "{serviceSearchQuery}"
                            </div>
                          );
                        }
                        
                        if (filtered.length === 0 && !serviceSearchQuery) {
                          return (
                            <div className="px-4 py-3 text-center text-medium-gray">
                              Start typing to search services...
                            </div>
                          );
                        }
                        
                        return filtered.map((template) => (
                          <div
                            key={template.id}
                            onClick={() => {
                              handleServiceTemplateSelect(template.id);
                              setServiceSearchQuery(template.name);
                              setShowServiceDropdown(false);
                            }}
                            className="px-4 py-3 hover:bg-primary/10 cursor-pointer border-b border-primary/10 last:border-b-0 transition-colors duration-150"
                          >
                            <div className="flex flex-col">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-dark-gray">{template.name}</span>
                                <span className="text-sm font-bold text-accent">{formatCurrency(template.price)}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-xs text-medium-gray bg-primary/10 px-2 py-0.5 rounded">{template.category}</span>
                                <span className="text-xs text-medium-gray">
                                  <Clock className="inline h-3 w-3 mr-1" />
                                  {template.duration_minutes} min
                                </span>
                              </div>
                              {template.description && (
                                <span className="text-xs text-medium-gray mt-1 line-clamp-1">{template.description}</span>
                              )}
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  )}
                </div>
              </div>

              {/* Service Details (Auto-filled from template, but can be edited) */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="service_name">Service Name *</Label>
                  <Input
                    id="service_name"
                    value={formData.service_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, service_name: e.target.value }))}
                    required
                    readOnly={!!formData.service_template_id}
                    className={formData.service_template_id ? "bg-gray-50" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="service_category">Category</Label>
                  <Input
                    id="service_category"
                    value={formData.service_category}
                    onChange={(e) => setFormData(prev => ({ ...prev, service_category: e.target.value }))}
                    placeholder="e.g., Haircut, Styling"
                    readOnly={!!formData.service_template_id}
                    className={formData.service_template_id ? "bg-gray-50" : ""}
                  />
                </div>
              </div>

              {/* Date and Time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="appointment_date">Date *</Label>
                  <Input
                    id="appointment_date"
                    type="date"
                    value={formData.appointment_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, appointment_date: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="appointment_time">Time *</Label>
                  <Input
                    id="appointment_time"
                    type="time"
                    value={formData.appointment_time}
                    onChange={(e) => setFormData(prev => ({ ...prev, appointment_time: e.target.value }))}
                    required
                  />
                </div>
              </div>

              {/* Worker and Duration */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="worker_id">Assigned Worker</Label>
                  <Select
                    value={formData.worker_id}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, worker_id: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a worker (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {workers.map((worker) => (
                        <SelectItem key={worker.id} value={worker.id}>
                          {worker.name} ({worker.role})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="duration_minutes">Duration (minutes) *</Label>
                  <Input
                    id="duration_minutes"
                    type="number"
                    min="1"
                    value={formData.duration_minutes}
                    onChange={(e) => setFormData(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) || 60 }))}
                    required
                    readOnly={!!formData.service_template_id}
                    className={formData.service_template_id ? "bg-gray-50" : ""}
                  />
                </div>
              </div>

              {/* Price and Status */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="service_price">Service Price *</Label>
                  <Input
                    id="service_price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.service_price}
                    onChange={(e) => setFormData(prev => ({ ...prev, service_price: parseFloat(e.target.value) || 0 }))}
                    required
                    readOnly={!!formData.service_template_id}
                    className={formData.service_template_id ? "bg-gray-50" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status *</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, status: value as AppointmentFormData['status'] }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="scheduled">Scheduled</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                      <SelectItem value="no-show">No Show</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Additional notes about the appointment..."
                  rows={3}
                />
              </div>
            </div>
            <SheetFooter className="mt-8 pt-6 border-t border-primary/20">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button type="submit" className="w-full sm:w-auto bg-primary hover:bg-primary/90 shadow-lg">
                {editingAppointment ? "Update Appointment" : "Create Appointment"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

