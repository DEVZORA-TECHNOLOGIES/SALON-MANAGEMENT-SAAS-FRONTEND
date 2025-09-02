import { useState, useEffect } from "react";
import { Plus, Search, Edit, Trash2, Calendar, DollarSign, Users, UserCheck, Mail, Phone, Briefcase, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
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
  payment_type?: 'monthly' | 'commission';
  commission_rate?: number;
  payment_status: string;
  hire_date: string;
  created_at: string;
  created_by: string;
}

export default function Workers() {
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
      setFormData({ name: "", email: "", phone: "", role: "", salary: 0, payment_status: "pending", hire_date: "", payment_type: 'monthly', commission_rate: 6 });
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
        payment_status: worker.payment_status,
        hire_date: worker.hire_date,
      });
    } else {
      setEditingWorker(null);
      setFormData({ name: "", email: "", phone: "", role: "", salary: "", payment_status: "pending", hire_date: new Date().toISOString().split('T')[0], payment_type: 'monthly', commission_rate: 6 });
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

  return (
    <div className="container mx-auto p-6 space-y-6">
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
                  {formatCurrency(workers.filter(w => w.payment_type === 'monthly').reduce((sum, w) => sum + w.salary, 0))}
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
                <p className="text-3xl font-bold text-destructive">{workers.filter(w => w.payment_type === 'commission').length}</p>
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

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto border-2 border-primary/20">
          <form onSubmit={handleSubmit}>
            <DialogHeader className="bg-gradient-to-r from-primary/10 to-accent/10 border-b-2 border-primary/20 p-6 -m-6 mb-6 rounded-t-lg">
              <DialogTitle className="text-primary font-bold">
                {editingWorker ? "Edit Worker" : "Add New Worker"}
              </DialogTitle>
              <DialogDescription className="text-dark-gray font-medium">
                {editingWorker ? "Update worker information" : "Create a new worker profile"}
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
                  <Label htmlFor="role" className="text-dark-gray font-medium">Role *</Label>
                  <Input
                    id="role"
                    value={formData.role}
                    onChange={(e) => handleInputChange('role', e.target.value)}
                    placeholder="e.g., Hair Stylist, Receptionist"
                    required
                    className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                  />
                </div>
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

              {/* Payment Information */}
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="payment_type" className="text-dark-gray font-medium">Payment Type *</Label>
                  <Select 
                    value={formData.payment_type} 
                    onValueChange={(value: 'monthly' | 'commission') => setFormData({ ...formData, payment_type: value })}
                  >
                    <SelectTrigger className="border-cream focus:border-primary focus:ring-primary">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Monthly Salary</SelectItem>
                      <SelectItem value="commission">Commission Based (%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {formData.payment_type === 'monthly' ? (
                <div className="grid gap-2">
                  <Label htmlFor="salary" className="text-dark-gray font-medium">Monthly Salary *</Label>
                  <Input
                    id="salary"
                    type="number"
                    value={formData.salary}
                    onChange={(e) => handleInputChange('salary', parseFloat(e.target.value) || 0)}
                    placeholder="0"
                    required
                    className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                  />
                </div>
                ) : (
                  <div className="grid gap-2">
                    <Label htmlFor="commission_rate" className="text-dark-gray font-medium">Commission Rate (%)</Label>
                    <Input
                      id="commission_rate"
                      type="number"
                      value={formData.commission_rate}
                      onChange={(e) => handleInputChange('commission_rate', parseFloat(e.target.value) || 0)}
                      placeholder="6"
                      min="0"
                      max="100"
                      step="0.1"
                      className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                    />
                    <p className="text-xs text-medium-gray">
                      Worker will earn {formData.commission_rate}% from each service they perform
                    </p>
                  </div>
                )}
              </div>
              
              {/* Status and Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="payment_status" className="text-dark-gray font-medium">Payment Status</Label>
                  <Select value={formData.payment_status} onValueChange={(value) => setFormData({ ...formData, payment_status: value })}>
                    <SelectTrigger className="border-cream focus:border-primary focus:ring-primary">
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
                  <Label htmlFor="hire_date" className="text-dark-gray font-medium">Hire Date *</Label>
                  <Input
                    id="hire_date"
                    type="date"
                    value={formData.hire_date}
                    onChange={(e) => handleInputChange('hire_date', e.target.value)}
                    required
                    className="border-2 border-primary/20 focus:border-primary focus:ring-primary"
                  />
                </div>
              </div>
            </div>
            <DialogFooter className="bg-primary/10 p-6 -m-6 mt-6 rounded-b-lg border-t-2 border-primary/20 flex flex-col sm:flex-row gap-2 sm:gap-0 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 w-full sm:w-auto">
                Cancel
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg w-full sm:w-auto">
                {editingWorker ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}