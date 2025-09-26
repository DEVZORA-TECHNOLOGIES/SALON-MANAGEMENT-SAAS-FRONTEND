import { useState, useEffect } from "react";
import { Plus, Search, Edit, Trash2, Calendar, DollarSign, Users, UserCheck, Mail, Phone, Briefcase, TrendingUp, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatCurrency } from "@/lib/utils";
import { workerValidation, WorkerFormData } from "@/utils/validation";
import { secureFormSubmit, secureInput } from "@/utils/security";

interface Worker {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  salary: number;
  payment_type?: 'monthly' | 'commission' | 'salary_plus_commission';
  commission_rate?: number;
  monthly_salary?: number;
  payment_status: string;
  hire_date: string;
  created_at: string;
  created_by: string;
}

export default function Workers() {
  const isMobile = useIsMobile();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState<WorkerFormData>({
    name: "",
    email: "",
    phone: "",
    role: "",
    salary: 0,
    payment_type: 'monthly',
    commission_rate: 6,
    monthly_salary: 0,
    payment_status: "pending",
    hire_date: "",
  });
  
  const { user, profile } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchWorkers();
  }, []);

  const fetchWorkers = async () => {
    try {
      const { data, error } = await supabase
        .from("workers")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setWorkers(data || []);
    } catch (error) {
      console.error("Error fetching workers:", error);
      toast({
        title: "Error",
        description: "Failed to load workers",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Secure input handler with sanitization
  const handleInputChange = (field: keyof WorkerFormData, value: string | number) => {
    let sanitizedValue = value;
    
    if (typeof value === 'string') {
      switch (field) {
        case 'name':
        case 'role':
          sanitizedValue = secureInput.string(value);
          break;
        case 'email':
          sanitizedValue = secureInput.email(value);
          break;
        case 'phone':
          sanitizedValue = secureInput.phone(value);
          break;
        case 'hire_date':
          sanitizedValue = value; // Date format validation handled by Zod
          break;
        default:
          sanitizedValue = secureInput.string(value);
      }
    } else if (typeof value === 'number') {
      sanitizedValue = secureInput.number(value);
    }
    
    setFormData(prev => ({ ...prev, [field]: sanitizedValue }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      // Use secure form submission wrapper
      await secureFormSubmit(
        workerValidation,
        formData,
        async (validatedData) => {
          if (editingWorker) {
            const { error } = await supabase
              .from("workers")
              .update({
                name: validatedData.name,
                email: validatedData.email || null,
                phone: validatedData.phone || null,
                role: validatedData.role,
                salary: validatedData.salary || 0,
                payment_type: validatedData.payment_type,
                commission_rate: validatedData.commission_rate || 0,
                monthly_salary: validatedData.monthly_salary || 0,
                payment_status: validatedData.payment_status,
                hire_date: validatedData.hire_date,
              })
              .eq("id", editingWorker.id);

            if (error) throw error;
            return { success: true, message: "Worker updated successfully" };
          } else {
            const { error } = await supabase
              .from("workers")
              .insert({
                name: validatedData.name,
                email: validatedData.email || null,
                phone: validatedData.phone || null,
                role: validatedData.role,
                salary: validatedData.salary || 0,
                payment_type: validatedData.payment_type,
                commission_rate: validatedData.commission_rate || 0,
                monthly_salary: validatedData.monthly_salary || 0,
                payment_status: validatedData.payment_status,
                hire_date: validatedData.hire_date,
                created_by: user.id,
              });

            if (error) throw error;
            return { success: true, message: "Worker created successfully" };
          }
        },
        user.id
      );

      toast({ title: "Success", description: editingWorker ? "Worker updated successfully" : "Worker created successfully" });
      setIsDialogOpen(false);
      setEditingWorker(null);
      setFormData({ name: "", email: "", phone: "", role: "", salary: 0, payment_status: "pending", hire_date: "", payment_type: 'monthly', commission_rate: 6, monthly_salary: 0 });
      fetchWorkers();
    } catch (error) {
      console.error("Error saving worker:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to save worker",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this worker?")) return;

    try {
      const { error } = await supabase
        .from("workers")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast({ title: "Success", description: "Worker deleted successfully" });
      fetchWorkers();
    } catch (error) {
      console.error("Error deleting worker:", error);
      toast({
        title: "Error",
        description: "Failed to delete worker",
        variant: "destructive",
      });
    }
  };

  const openDialog = (worker?: Worker) => {
    if (worker) {
      setEditingWorker(worker);
      setFormData({
        name: worker.name,
        email: worker.email || "",
        phone: worker.phone || "",
        role: worker.role,
        salary: worker.salary.toString(),
        payment_type: worker.payment_type || 'monthly',
        commission_rate: worker.commission_rate || 6,
        monthly_salary: worker.monthly_salary || 0,
        payment_status: worker.payment_status,
        hire_date: worker.hire_date,
      });
    } else {
      setEditingWorker(null);
      setFormData({ name: "", email: "", phone: "", role: "", salary: "", payment_status: "pending", hire_date: new Date().toISOString().split('T')[0], payment_type: 'monthly', commission_rate: 6, monthly_salary: 0 });
    }
    setIsDialogOpen(true);
  };

  const filteredWorkers = workers.filter((worker) =>
    worker.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    worker.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (worker.email && worker.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const getRoleBadge = (role: string) => {
    const roleColors: { [key: string]: string } = {
      'stylist': 'bg-primary text-primary-foreground border-primary',
      'colorist': 'bg-accent text-accent-foreground border-accent',
      'receptionist': 'bg-dark-brown text-pure-white border-dark-brown',
      'manager': 'bg-cream text-dark-gray border-cream',
      'assistant': 'bg-medium-gray text-pure-white border-medium-gray',
      'trainee': 'bg-light-gray text-dark-gray border-light-gray',
      'barber': 'bg-light-cream text-dark-gray border-light-cream',
      'therapist': 'bg-off-white text-dark-gray border-off-white',
    };
    
    const colorClass = roleColors[role.toLowerCase()] || 'bg-light-gray text-dark-gray border-light-gray';
    return <Badge className={`${colorClass} hover:opacity-80 transition-opacity`}>{role}</Badge>;
  };

  const getPaymentStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-accent text-accent-foreground border-accent hover:bg-accent/90 transition-colors">✓ Paid</Badge>;
      case 'pending':
        return <Badge className="bg-medium-gray text-pure-white border-medium-gray hover:bg-medium-gray/90 transition-colors">⏳ Pending</Badge>;
      case 'overdue':
        return <Badge className="bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90 transition-colors">⚠ Overdue</Badge>;
      default:
        return <Badge className="bg-light-cream text-dark-gray border-light-cream">{status}</Badge>;
    }
  };



  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  // Mobile layout
  if (isMobile) {
    return (
      <div className="space-y-4 p-4">
        {/* Mobile Header */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Workers Management</h1>
            <p className="text-sm text-gray-600">Manage your salon staff and schedules</p>
          </div>
          <Button onClick={() => openDialog()} className="bg-primary hover:bg-primary/90 w-full">
            <Plus className="h-4 w-4 mr-2" />
            Add Worker
          </Button>
        </div>

        {/* Mobile Search */}
        <Card>
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search workers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Mobile Stats */}
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-primary">Total Workers</span>
              </div>
              <p className="text-2xl font-bold text-primary">{workers.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium text-green-500">Active</span>
              </div>
              <p className="text-2xl font-bold text-green-500">
                {workers.filter(w => w.payment_status === 'paid').length}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Workers List */}
        <div className="space-y-3">
          {filteredWorkers.map((worker) => (
            <Card key={worker.id}>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-lg">{worker.name}</h3>
                      <p className="text-sm text-gray-600">{worker.role}</p>
                    </div>
                    <Badge variant={worker.payment_status === 'paid' ? 'default' : 'secondary'}>
                      {worker.payment_status}
                    </Badge>
                  </div>
                  
                  <div className="space-y-2 text-sm">
                    {worker.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-600">{worker.email}</span>
                      </div>
                    )}
                    {worker.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-600">{worker.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-600">{formatCurrency(worker.salary)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-600">
                        Hired: {new Date(worker.hire_date).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => editWorker(worker)}
                      className="flex-1"
                    >
                      <Edit className="h-4 w-4 mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deleteWorker(worker.id)}
                      className="flex-1 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Mobile Empty State */}
        {filteredWorkers.length === 0 && (
          <Card>
            <CardContent className="p-6 text-center">
              <Users className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No workers found</h3>
              <p className="text-gray-500 mb-4">
                {searchQuery ? 'Try adjusting your search criteria' : "Get started by adding your first worker"}
              </p>
              <Button onClick={() => openDialog()} className="bg-primary hover:bg-primary/90">
                <Plus className="h-4 w-4 mr-2" />
                Add Worker
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6 w-full max-w-full overflow-x-hidden">
      {/* Professional Notice */}
      <div className="bg-gradient-to-r from-light-cream to-cream border border-cream rounded-lg p-4 mb-6">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-primary/10 rounded-full">
            <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-dark-gray mb-1">System Updates & Maintenance</h3>
            <p className="text-sm text-medium-gray leading-relaxed">
              This system is actively maintained and enhanced by <strong>Devzora Technologies</strong>. 
              Future updates will include new features, security improvements, and performance optimizations. 
              For technical support or feature requests, please contact our development team.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Workers Management</h1>
          <p className="text-dark-gray font-medium">Manage your salon staff and their schedules</p>
        </div>
        <Button onClick={() => openDialog()} className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg">
          <Plus className="h-4 w-4 mr-2" />
          Add Worker
        </Button>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-2 border-primary/30 shadow-lg bg-gradient-to-br from-pure-white to-primary/10 hover:shadow-xl hover:border-primary/50 transition-all">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-primary/30 rounded-full">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold text-primary">Total Workers</p>
                <p className="text-3xl font-bold text-primary">{workers.length}</p>
                <p className="text-xs text-dark-gray font-semibold">All staff members</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-accent/30 shadow-lg bg-gradient-to-br from-pure-white to-accent/10 hover:shadow-xl hover:border-accent/50 transition-all">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-accent/30 rounded-full">
                <UserCheck className="h-6 w-6 text-accent" />
              </div>
              <div>
                <p className="text-sm font-semibold text-accent">Active Workers</p>
                <p className="text-3xl font-bold text-accent">{workers.filter(w => w.payment_status !== 'overdue').length}</p>
                <p className="text-xs text-dark-gray font-semibold">Currently working</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-medium-gray/30 shadow-lg bg-gradient-to-br from-pure-white to-medium-gray/10 hover:shadow-xl hover:border-medium-gray/50 transition-all">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-medium-gray/30 rounded-full">
                <DollarSign className="h-6 w-6 text-medium-gray" />
              </div>
              <div>
                <p className="text-sm font-semibold text-medium-gray">Monthly Salary</p>
                <p className="text-3xl font-bold text-medium-gray">
                  {formatCurrency(workers.filter(w => w.payment_type === 'monthly').reduce((sum, w) => sum + w.salary, 0) + 
                    workers.filter(w => w.payment_type === 'salary_plus_commission').reduce((sum, w) => sum + (w.monthly_salary || 0), 0))}
                </p>
                <p className="text-xs text-dark-gray font-semibold">Total monthly cost</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 border-destructive/30 shadow-lg bg-gradient-to-br from-pure-white to-destructive/10 hover:shadow-xl hover:border-destructive/50 transition-all">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-destructive/30 rounded-full">
                <TrendingUp className="h-6 w-6 text-destructive" />
              </div>
              <div>
                <p className="text-sm font-semibold text-destructive">Commission Workers</p>
                <p className="text-3xl font-bold text-destructive">
                  {workers.filter(w => w.payment_type === 'commission' || w.payment_type === 'salary_plus_commission').length}
                </p>
                <p className="text-xs text-dark-gray font-semibold">Performance based</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-2 border-primary/10 shadow-lg bg-gradient-to-br from-pure-white to-primary/5">
        <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20">
          <CardTitle className="text-primary font-bold">Staff Directory</CardTitle>
          <CardDescription className="text-dark-gray font-medium">
            View and manage all salon workers and their information
          </CardDescription>
          <div className="flex items-center space-x-2">
            <Search className="h-4 w-4 text-primary" />
            <Input
              placeholder="Search workers..."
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
                <TableRow className="bg-gradient-to-r from-primary/10 to-accent/10 hover:bg-gradient-to-r hover:from-primary/20 hover:to-accent/20">
                  <TableHead className="text-primary font-bold">Name</TableHead>
                  <TableHead className="text-primary font-bold">Contact</TableHead>
                  <TableHead className="text-primary font-bold">Role</TableHead>
                  <TableHead className="text-primary font-bold">Payment</TableHead>
                  <TableHead className="text-primary font-bold">Earnings</TableHead>
                  <TableHead className="text-primary font-bold">Hire Date</TableHead>
                  <TableHead className="text-primary font-bold text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWorkers.map((worker) => (
                  <TableRow key={worker.id} className="hover:bg-primary/5 border-b border-primary/10 hover:border-b-primary/20 transition-all">
                    <TableCell className="font-semibold text-dark-gray">{worker.name}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {worker.email && (
                          <div className="text-sm text-medium-gray flex items-center gap-2">
                            <Mail className="h-3 w-3 text-primary" />
                            {worker.email}
                          </div>
                        )}
                        {worker.phone && (
                          <div className="text-sm text-dark-gray flex items-center gap-2">
                            <Phone className="h-3 w-3 text-accent" />
                            {worker.phone}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {getRoleBadge(worker.role)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-accent" />
                        <div className="flex flex-col">
                          {worker.payment_type === 'commission' ? (
                            <>
                              <span className="font-semibold text-dark-gray">Commission Based</span>
                              <span className="text-xs text-medium-gray">{worker.commission_rate || 6}% per service</span>
                            </>
                          ) : worker.payment_type === 'salary_plus_commission' ? (
                            <>
                              <span className="font-semibold text-dark-gray">Salary + Commission</span>
                              <span className="text-xs text-medium-gray">
                                {formatCurrency(worker.monthly_salary || 0)} + {worker.commission_rate || 6}% commission
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="font-bold text-accent">{formatCurrency(worker.salary)}</span>
                              <span className="text-xs text-medium-gray">Monthly Salary</span>
                            </>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {worker.payment_type === 'commission' ? (
                          <>
                            <TrendingUp className="h-4 w-4 text-primary" />
                            <div className="flex flex-col">
                              <span className="font-semibold text-dark-gray">Daily Earnings</span>
                              <span className="text-xs text-medium-gray">Based on services performed</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <Calendar className="h-4 w-4 text-accent" />
                            <div className="flex flex-col">
                              <span className="font-semibold text-dark-gray">{formatCurrency(worker.salary)}</span>
                              <span className="text-xs text-medium-gray">Monthly</span>
                            </div>
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-dark-brown" />
                        <span className="text-sm text-dark-gray">{formatDate(worker.hire_date)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDialog(worker)}
                          className="text-primary hover:text-primary/80 hover:bg-primary/10 border border-primary/20"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(worker.id)}
                          className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border border-destructive/20"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredWorkers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-medium-gray">
                      {searchQuery ? "No workers found matching your search." : "No workers found. Add your first worker to get started."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Right Side Panel Overlay */}
      {isDialogOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsDialogOpen(false)}
          />
          
          {/* Right Side Panel */}
          <div className="ml-auto h-full w-full max-w-4xl bg-white shadow-2xl transform transition-transform duration-300 ease-in-out">
            <form onSubmit={handleSubmit} className="h-full flex flex-col">
              {/* Panel Header */}
              <div className="bg-gradient-to-r from-primary/15 to-accent/15 p-6 border-b-2 border-primary/20 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-primary">
                      {editingWorker ? "Edit Worker" : "Add New Worker"}
                    </h2>
                    <p className="text-dark-gray font-medium mt-1">
                      {editingWorker ? "Update worker information" : "Create a new worker profile"}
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
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Basic Information Card */}
                  <div className="bg-gradient-to-br from-pure-white to-primary/5 p-6 rounded-xl border-2 border-primary/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-primary/10 p-2 rounded-lg">
                        <Users className="h-5 w-5 text-primary" />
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
                          placeholder="Enter worker's full name"
                          className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="role" className="text-dark-gray font-semibold">Role/Position *</Label>
                        <Input
                          id="role"
                          value={formData.role}
                          onChange={(e) => handleInputChange('role', e.target.value)}
                          placeholder="e.g., Hair Stylist, Receptionist, Manager"
                          required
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
                    <div className="space-y-4">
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
                      <div className="grid gap-2">
                        <Label htmlFor="phone" className="text-dark-gray font-semibold">Phone Number</Label>
                        <Input
                          id="phone"
                          value={formData.phone}
                          onChange={(e) => handleInputChange('phone', e.target.value)}
                          placeholder="Enter phone number"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Information Card - Full Width */}
                  <div className="lg:col-span-2 bg-gradient-to-br from-pure-white to-medium-gray/5 p-6 rounded-xl border-2 border-medium-gray/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-medium-gray/10 p-2 rounded-lg">
                        <DollarSign className="h-5 w-5 text-medium-gray" />
                      </div>
                      <h3 className="text-lg font-bold text-medium-gray">Payment Information</h3>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div className="grid gap-2">
                          <Label htmlFor="payment_type" className="text-dark-gray font-semibold">Payment Type *</Label>
                          <Select 
                            value={formData.payment_type} 
                            onValueChange={(value: 'monthly' | 'commission' | 'salary_plus_commission') => setFormData({ ...formData, payment_type: value })}
                          >
                            <SelectTrigger className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="monthly">Monthly Salary Only</SelectItem>
                              <SelectItem value="commission">Commission Only (%)</SelectItem>
                              <SelectItem value="salary_plus_commission">Salary + Commission</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        {formData.payment_type === 'monthly' ? (
                          <div className="grid gap-2">
                            <Label htmlFor="salary" className="text-dark-gray font-semibold">Monthly Salary *</Label>
                            <Input
                              id="salary"
                              type="number"
                              value={formData.salary}
                              onChange={(e) => handleInputChange('salary', parseFloat(e.target.value) || 0)}
                              placeholder="0.00"
                              required
                              className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                            />
                          </div>
                        ) : formData.payment_type === 'commission' ? (
                          <div className="grid gap-2">
                            <Label htmlFor="commission_rate" className="text-dark-gray font-semibold">Commission Rate (%)</Label>
                            <Input
                              id="commission_rate"
                              type="number"
                              value={formData.commission_rate}
                              onChange={(e) => handleInputChange('commission_rate', parseFloat(e.target.value) || 0)}
                              placeholder="6.0"
                              min="0"
                              max="100"
                              step="0.1"
                              className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                            />
                            <p className="text-xs text-medium-gray">
                              Worker will earn {formData.commission_rate}% from each service they perform
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <div className="grid gap-2">
                              <Label htmlFor="monthly_salary" className="text-dark-gray font-semibold">Monthly Salary *</Label>
                              <Input
                                id="monthly_salary"
                                type="number"
                                value={formData.monthly_salary}
                                onChange={(e) => handleInputChange('monthly_salary', parseFloat(e.target.value) || 0)}
                                placeholder="0.00"
                                required
                                className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="commission_rate" className="text-dark-gray font-semibold">Commission Rate (%)</Label>
                              <Input
                                id="commission_rate"
                                type="number"
                                value={formData.commission_rate}
                                onChange={(e) => handleInputChange('commission_rate', parseFloat(e.target.value) || 0)}
                                placeholder="6.0"
                                min="0"
                                max="100"
                                step="0.1"
                                className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                              />
                              <p className="text-xs text-medium-gray">
                                Worker will earn {formData.commission_rate}% from each service they perform
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      <div className="space-y-4">
                        <div className="grid gap-2">
                          <Label htmlFor="payment_status" className="text-dark-gray font-semibold">Payment Status</Label>
                          <Select value={formData.payment_status} onValueChange={(value) => setFormData({ ...formData, payment_status: value })}>
                            <SelectTrigger className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="paid">Paid</SelectItem>
                              <SelectItem value="overdue">Overdue</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="hire_date" className="text-dark-gray font-semibold">Hire Date *</Label>
                          <Input
                            id="hire_date"
                            type="date"
                            value={formData.hire_date}
                            onChange={(e) => handleInputChange('hire_date', e.target.value)}
                            required
                            className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                          />
                        </div>
                      </div>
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
                    {editingWorker ? "Update Worker" : "Create Worker"}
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