import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  CalendarIcon, 
  Plus, 
  DollarSign, 
  Users, 
  TrendingUp, 
  CreditCard, 
  Smartphone, 
  Banknote, 
  Receipt,
  Gift,
  Filter,
  Search,
  Trash2,
  Edit
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

interface Tip {
  id: string;
  service_id: string;
  worker_id: string;
  worker_name?: string;
  customer_name: string;
  service_name: string;
  tip_amount: number;
  payment_method: string;
  tip_date: string;
  notes?: string;
  created_at: string;
}

interface Service {
  id: string;
  service_name: string;
  service_price: number;
  date_time: string;
  customer_name: string;
  worker_name: string;
}

const TipsManagement: React.FC = () => {
  const [tips, setTips] = useState<Tip[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [workers, setWorkers] = useState<Array<{id: string, name: string}>>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [filterWorker, setFilterWorker] = useState<string>("all");
  const [filterPaymentMethod, setFilterPaymentMethod] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddTipOpen, setIsAddTipOpen] = useState(false);
  const [isEditTipOpen, setIsEditTipOpen] = useState(false);
  const [editingTip, setEditingTip] = useState<Tip | null>(null);
  const [selectedService, setSelectedService] = useState<string>("");
  const [selectedWorker, setSelectedWorker] = useState<string>("");
  const [tipAmount, setTipAmount] = useState<string>("");
  const [tipPaymentMethod, setTipPaymentMethod] = useState<string>("cash");
  const [tipNotes, setTipNotes] = useState<string>("");

  const { user } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Fetch tips for selected date
  const fetchTips = useCallback(async (date: Date) => {
    if (!user) return;

    setLoading(true);
    try {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);

      console.log('Fetching tips for date:', {
        date: date.toISOString().split('T')[0],
        startOfDay: startOfDay.toISOString().split('T')[0],
        endOfDay: endOfDay.toISOString().split('T')[0]
      });

      const { data: tipsData, error } = await supabase
        .from('tips' as any)
        .select(`
          *,
          workers(name)
        `)
        .gte('tip_date', startOfDay.toISOString().split('T')[0])
        .lte('tip_date', endOfDay.toISOString().split('T')[0])
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Supabase fetch error:', error);
        throw error;
      }

      console.log('Raw tips data from database:', tipsData);

      // Map the data to include worker names
      const formattedTips = (tipsData as any)?.map((tip: any) => ({
        ...tip,
        worker_name: tip.workers?.name || 'Unknown Worker'
      })) || [];

      console.log('Formatted tips data:', formattedTips);
      setTips(formattedTips);
    } catch (error) {
      console.error('Error fetching tips:', error);
      toast({
        title: "Error",
        description: "Failed to fetch tips data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  // Fetch recent services for tip recording
  const fetchRecentServices = useCallback(async () => {
    if (!user) return;

    try {
      // Get today's date range
      const today = new Date();
      const startOfDay = new Date(today);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(today);
      endOfDay.setHours(23, 59, 59, 999);

      const { data: servicesData, error } = await supabase
        .from('services')
        .select(`
          id,
          service_name,
          service_price,
          date_time,
          customer_id,
          staff_member_id
        `)
        .eq('status', 'completed')
        .gte('date_time', startOfDay.toISOString())
        .lte('date_time', endOfDay.toISOString())
        .order('date_time', { ascending: false });

      if (error) throw error;

      // Fetch customer and worker names separately
      const customerIds = [...new Set(servicesData?.map(s => s.customer_id).filter(Boolean) || [])];
      const workerIds = [...new Set(servicesData?.map(s => s.staff_member_id).filter(Boolean) || [])];

      const { data: customers } = await supabase
        .from('customers')
        .select('id, name')
        .in('id', customerIds);

      const { data: workers } = await supabase
        .from('workers')
        .select('id, name')
        .in('id', workerIds);

      const customerMap = new Map(customers?.map(c => [c.id, c.name]) || []);
      const workerMap = new Map(workers?.map(w => [w.id, w.name]) || []);

      const formattedServices = servicesData?.map(service => ({
        id: service.id,
        service_name: service.service_name,
        service_price: service.service_price,
        date_time: service.date_time,
        customer_name: customerMap.get(service.customer_id) || 'Unknown Customer',
        worker_name: workerMap.get(service.staff_member_id) || 'Unknown Worker'
      })) || [];

      setServices(formattedServices);
    } catch (error) {
      console.error('Error fetching services:', error);
      toast({
        title: "Error",
        description: "Failed to fetch services data",
        variant: "destructive",
      });
    }
  }, [user, toast]);

  // Fetch workers for tip recording
  const fetchWorkers = useCallback(async () => {
    if (!user) return;

    try {
      const { data: workersData, error } = await supabase
        .from('workers')
        .select('id, name')
        .order('name');

      if (error) throw error;

      setWorkers(workersData || []);
    } catch (error) {
      console.error('Error fetching workers:', error);
      toast({
        title: "Error",
        description: "Failed to fetch workers data",
        variant: "destructive",
      });
    }
  }, [user, toast]);

  // Add new tip
  const handleAddTip = async () => {
    if (!user || !selectedService || !tipAmount || !selectedWorker) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    // Validate tip amount
    const amount = parseFloat(tipAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid tip amount greater than 0",
        variant: "destructive",
      });
      return;
    }

    // Prevent double submission
    if (loading) {
      return;
    }

    setLoading(true);

    try {
      // Get the selected service details to extract customer name and service name
      const selectedServiceData = services.find(s => s.id === selectedService);
      
      if (!selectedServiceData) {
        toast({
          title: "Error",
          description: "Selected service not found",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Check for existing tips for this service to prevent duplicates
      const { data: existingTips, error: checkError } = await supabase
        .from('tips' as any)
        .select('id')
        .eq('service_id', selectedService)
        .eq('created_by', user.id);

      if (checkError) {
        console.error('Error checking for existing tips:', checkError);
        // Continue anyway - we'll let the database handle duplicates if needed
      }

      if (existingTips && existingTips.length > 0) {
        toast({
          title: "Warning",
          description: "A tip already exists for this service. Edit the existing tip instead.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Get the service date for tip_date, or use today's date
      const serviceDate = selectedServiceData.date_time 
        ? new Date(selectedServiceData.date_time).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];

      const { data: insertedTip, error } = await supabase
        .from('tips' as any)
        .insert({
          service_id: selectedService,
          worker_id: selectedWorker,
          customer_name: selectedServiceData.customer_name,
          service_name: selectedServiceData.service_name,
          tip_amount: amount,
          tip_date: serviceDate,
          payment_method: tipPaymentMethod,
          notes: tipNotes || null,
          created_by: user.id
        } as any)
        .select()
        .single();

      if (error) throw error;

      console.log('Tip inserted successfully:', insertedTip);

      toast({
        title: "Success",
        description: "Tip recorded successfully",
      });

      // Reset form
      setSelectedService("");
      setSelectedWorker("");
      setTipAmount("");
      setTipPaymentMethod("cash");
      setTipNotes("");
      setIsAddTipOpen(false);

      // Refresh tips
      await fetchTips(selectedDate);
    } catch (error) {
      console.error('Error adding tip:', error);
      toast({
        title: "Error",
        description: `Failed to record tip: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Verify tip update was successful
  const verifyTipUpdate = async (tipId: string) => {
    try {
      const { data, error } = await supabase
        .from('tips' as any)
        .select('*')
        .eq('id', tipId)
        .single();

      if (error) {
        console.error('Error verifying tip update:', error);
        return null;
      }

      console.log('Verified tip data:', data);
      return data;
    } catch (error) {
      console.error('Error verifying tip update:', error);
      return null;
    }
  };

  // Edit tip
  const handleEditTip = async () => {
    if (!user || !editingTip || !tipAmount || !selectedWorker) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    // Validate tip amount
    const amount = parseFloat(tipAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid tip amount greater than 0",
        variant: "destructive",
      });
      return;
    }

    try {
      console.log('Updating tip:', {
        tipId: editingTip.id,
        originalAmount: editingTip.tip_amount,
        newAmount: amount,
        originalWorker: editingTip.worker_id,
        newWorker: selectedWorker,
        originalPaymentMethod: editingTip.payment_method,
        newPaymentMethod: tipPaymentMethod,
        originalNotes: editingTip.notes,
        newNotes: tipNotes
      });

      const updateData = {
        worker_id: selectedWorker,
        tip_amount: amount,
        payment_method: tipPaymentMethod,
        notes: tipNotes || null,
        updated_at: new Date().toISOString()
      };

      console.log('Sending update request:', {
        table: 'tips',
        updateData,
        tipId: editingTip.id,
        userId: user.id
      });

      const { data, error } = await supabase
        .from('tips' as any)
        .update(updateData as any)
        .eq('id', editingTip.id)
        .select(); // Return the updated data

      if (error) {
        console.error('Supabase update error:', error);
        console.error('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        throw error;
      }

      console.log('Tip update successful:', data);
      console.log('Update response details:', {
        dataLength: data?.length,
        data: data
      });

      // Verify the update was successful
      if (!data || data.length === 0) {
        console.log('No data returned from update, trying alternative approach...');
        
        // Try updating without select first
        const { error: updateError } = await supabase
          .from('tips' as any)
          .update(updateData as any)
          .eq('id', editingTip.id);

        if (updateError) {
          console.error('Alternative update also failed:', updateError);
          throw new Error(`Update failed: ${updateError.message}`);
        }

        // Then fetch the updated data
        const verifiedTip = await verifyTipUpdate(editingTip.id);
        if (!verifiedTip) {
          throw new Error('Update completed but could not verify the changes');
        }
        
        console.log('Tip update verified via alternative method:', verifiedTip);
      } else {
        const updatedTip = data[0];
        console.log('Updated tip data:', updatedTip);

        // Double-check by fetching the tip again
        const verifiedTip = await verifyTipUpdate(editingTip.id);
        if (verifiedTip) {
          console.log('Tip update verified:', verifiedTip);
        }
      }

      toast({
        title: "Success",
        description: `Tip updated successfully! Amount: ${formatCurrency(amount)}`,
      });

      // Reset form and close dialog
      setEditingTip(null);
      setSelectedWorker("");
      setTipAmount("");
      setTipPaymentMethod("cash");
      setTipNotes("");
      setIsEditTipOpen(false);

      // Refresh tips to show updated data
      await fetchTips(selectedDate);
      
    } catch (error) {
      console.error('Error updating tip:', error);
      toast({
        title: "Error",
        description: `Failed to update tip: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: "destructive",
      });
    }
  };

  // Open edit dialog
  const openEditDialog = (tip: Tip) => {
    setEditingTip(tip);
    setSelectedWorker(tip.worker_id);
    setTipAmount(tip.tip_amount.toString());
    setTipPaymentMethod(tip.payment_method);
    setTipNotes(tip.notes || "");
    setIsEditTipOpen(true);
  };

  // Delete tip
  const handleDeleteTip = async (tipId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('tips' as any)
        .delete()
        .eq('id', tipId)
        .eq('created_by', user.id); // Ensure user can only delete their own tips

      if (error) throw error;

      toast({
        title: "Success",
        description: "Tip deleted successfully",
      });

      // Refresh tips
      fetchTips(selectedDate);
    } catch (error) {
      console.error('Error deleting tip:', error);
      toast({
        title: "Error",
        description: "Failed to delete tip",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchTips(selectedDate);
    fetchRecentServices();
    fetchWorkers();
  }, [selectedDate, user]);

  // Filter tips based on selected filters
  const filteredTips = tips.filter(tip => {
    if (filterWorker !== "all" && tip.worker_id !== filterWorker) return false;
    if (filterPaymentMethod !== "all" && tip.payment_method !== filterPaymentMethod) return false;
    if (searchTerm && !tip.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) && 
        !tip.service_name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  // Get unique workers for filter
  const uniqueWorkers = Array.from(new Set(tips.map(tip => tip.worker_id)));

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: 'UGX',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Get payment method icon
  const getPaymentIcon = (method: string) => {
    switch (method) {
      case 'cash': return '💵';
      case 'card': return '💳';
      case 'mobile_money': return '📱';
      case 'bank_transfer': return '🏦';
      case 'other': return '❓';
      default: return '💰';
    }
  };

  // Calculate summary stats
  // Ensure tip_amount is treated as a number to avoid string concatenation issues
  const totalTips = filteredTips.reduce((sum, tip) => {
    const amount = typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0;
    return sum + amount;
  }, 0);
  const tipsCount = filteredTips.length;
  const averageTip = tipsCount > 0 ? totalTips / tipsCount : 0;

  // Payment method breakdown
  const paymentBreakdown = filteredTips.reduce((acc, tip) => {
    const paymentMethod = tip.payment_method || 'cash';
    const amount = typeof tip.tip_amount === 'string' ? parseFloat(tip.tip_amount) : Number(tip.tip_amount) || 0;
    acc[paymentMethod] = (acc[paymentMethod] || 0) + amount;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">Tips Management</h1>
          <p className="text-medium-gray">Track and manage worker tips from customers</p>
        </div>
        <Dialog open={isAddTipOpen} onOpenChange={setIsAddTipOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Add Tip
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Record New Tip</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Select Service</Label>
                <Select value={selectedService} onValueChange={setSelectedService}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a service" />
                  </SelectTrigger>
                  <SelectContent>
                    {services.map(service => (
                      <SelectItem key={service.id} value={service.id}>
                        <div className="flex flex-col">
                          <span className="font-medium">{service.service_name}</span>
                          <span className="text-sm text-gray-600">Customer: {service.customer_name}</span>
                          <span className="text-sm text-blue-600 font-medium">Worker: {service.worker_name}</span>
                          <span className="text-xs text-gray-500">{format(new Date(service.date_time), 'HH:mm')}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Select Worker</Label>
                <Select value={selectedWorker} onValueChange={setSelectedWorker}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a worker" />
                  </SelectTrigger>
                  <SelectContent>
                    {workers.map(worker => (
                      <SelectItem key={worker.id} value={worker.id}>
                        {worker.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Tip Amount (UGX)</Label>
                <Input
                  type="number"
                  placeholder="Enter tip amount"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={tipPaymentMethod} onValueChange={setTipPaymentMethod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">💵 Cash</SelectItem>
                    <SelectItem value="card">💳 Card</SelectItem>
                    <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                    <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                    <SelectItem value="other">❓ Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Notes (Optional)</Label>
                <Textarea
                  placeholder="Add any notes about the tip..."
                  value={tipNotes}
                  onChange={(e) => setTipNotes(e.target.value)}
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleAddTip} className="flex-1" disabled={loading}>
                  {loading ? "Recording..." : "Record Tip"}
                </Button>
                <Button variant="outline" onClick={() => setIsAddTipOpen(false)} disabled={loading}>
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Tip Dialog */}
        <Dialog open={isEditTipOpen} onOpenChange={setIsEditTipOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Tip</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Service & Customer</Label>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="font-medium">{editingTip?.service_name}</p>
                  <p className="text-sm text-gray-600">Customer: {editingTip?.customer_name}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Select Worker</Label>
                <Select value={selectedWorker} onValueChange={setSelectedWorker}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a worker" />
                  </SelectTrigger>
                  <SelectContent>
                    {workers.map(worker => (
                      <SelectItem key={worker.id} value={worker.id}>
                        {worker.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Tip Amount (UGX)</Label>
                <Input
                  type="number"
                  placeholder="Enter tip amount"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={tipPaymentMethod} onValueChange={setTipPaymentMethod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">💵 Cash</SelectItem>
                    <SelectItem value="card">💳 Card</SelectItem>
                    <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                    <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                    <SelectItem value="other">❓ Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Notes (Optional)</Label>
                <Textarea
                  placeholder="Add any notes about the tip..."
                  value={tipNotes}
                  onChange={(e) => setTipNotes(e.target.value)}
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleEditTip} className="flex-1">
                  Update Tip
                </Button>
                <Button variant="outline" onClick={() => setIsEditTipOpen(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-accent" />
            Filters & Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Select Date</Label>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !selectedDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      if (date) {
                        setSelectedDate(date);
                        setDatePickerOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search customers or services..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Filter by Payment Method</Label>
              <Select value={filterPaymentMethod} onValueChange={setFilterPaymentMethod}>
                <SelectTrigger>
                  <SelectValue placeholder="All Payment Methods" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Payment Methods</SelectItem>
                  <SelectItem value="cash">💵 Cash</SelectItem>
                  <SelectItem value="card">💳 Card</SelectItem>
                  <SelectItem value="mobile_money">📱 Mobile Money</SelectItem>
                  <SelectItem value="bank_transfer">🏦 Bank Transfer</SelectItem>
                  <SelectItem value="other">❓ Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Quick Date Selection</Label>
              <Select value={selectedDate.toISOString().split('T')[0]} onValueChange={(value) => {
                if (value === 'today') {
                  setSelectedDate(new Date());
                } else if (value === 'yesterday') {
                  const yesterday = new Date();
                  yesterday.setDate(yesterday.getDate() - 1);
                  setSelectedDate(yesterday);
                }
              }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="yesterday">Yesterday</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      {filteredTips.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-sm text-medium-gray">Total Tips</p>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(totalTips)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-sm text-medium-gray">Tips Count</p>
                  <p className="text-2xl font-bold text-blue-600">{tipsCount}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-purple-600" />
                <div>
                  <p className="text-sm text-medium-gray">Average Tip</p>
                  <p className="text-2xl font-bold text-purple-600">{formatCurrency(averageTip)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Payment Method Breakdown */}
      {Object.keys(paymentBreakdown).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-accent" />
              Tips by Payment Method
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {Object.entries(paymentBreakdown).map(([method, amount]) => (
                <div key={method} className="text-center p-3 bg-primary/5 rounded-lg">
                  <div className="text-2xl mb-1">{getPaymentIcon(method)}</div>
                  <p className="text-sm text-medium-gray capitalize">{method.replace('_', ' ')}</p>
                  <p className="font-bold text-primary">{formatCurrency(amount)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tips Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-accent" />
            Tips for {format(selectedDate, "PPP")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent mx-auto"></div>
            </div>
          ) : filteredTips.length === 0 ? (
            <div className="text-center py-8">
              <Gift className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Tips Found</h3>
              <p className="text-gray-500">No tips recorded for the selected date and filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Worker</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment Method</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTips.map((tip) => (
                    <TableRow key={tip.id}>
                      <TableCell className="font-medium">{tip.customer_name}</TableCell>
                      <TableCell>{tip.service_name}</TableCell>
                      <TableCell>{tip.worker_name || 'Unknown Worker'}</TableCell>
                      <TableCell className="font-bold text-green-600">
                        {formatCurrency(tip.tip_amount)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1">
                          {getPaymentIcon(tip.payment_method)}
                          {tip.payment_method.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>{format(new Date(tip.tip_date), 'MMM dd, yyyy')}</TableCell>
                      <TableCell>{tip.notes || '-'}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDialog(tip)}
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (window.confirm('Are you sure you want to delete this tip? This action cannot be undone.')) {
                                handleDeleteTip(tip.id);
                              }
                            }}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TipsManagement;
