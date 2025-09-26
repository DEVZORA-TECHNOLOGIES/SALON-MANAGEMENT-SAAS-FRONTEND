import React, { useState, useEffect, useCallback } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  Users, 
  BarChart3, 
  Download,
  RefreshCw,
  Search,
  UserCheck,
  Edit,
  Calendar,
  Clock,
  X,
  Filter,
  Eye,
  Scissors,
  ChevronDown
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatCurrency } from '@/lib/utils';

interface Worker {
  id: string;
  name: string;
  role: string;
  salary: number;
  payment_status: string;
  phone?: string;
  email?: string;
  hire_date: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  payment_type?: 'monthly' | 'commission' | 'salary_plus_commission';
  commission_rate?: number;
  monthly_salary?: number;
  commission_earnings?: number;
  current_month_commission?: number;
  total_earnings?: number;
  current_month_earnings?: number;
  services_performed?: number;
}

interface ServiceHistory {
  id: string;
  service_name: string;
  service_price: number;
  customer_name: string;
  commission_amount: number;
  service_date: string;
  status: string;
  service_commission_rate?: number;
  worker_commission_rate?: number;
}

export default function WorkerPayroll() {
  const isMobile = useIsMobile();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterPaymentType, setFilterPaymentType] = useState<string>("all");
  const [isWorkerDetailOpen, setIsWorkerDetailOpen] = useState(false);
  const [workerServiceHistory, setWorkerServiceHistory] = useState<ServiceHistory[]>([]);
  const [isCommissionEditOpen, setIsCommissionEditOpen] = useState(false);
  const [editingCommissionWorker, setEditingCommissionWorker] = useState<Worker | null>(null);
  const [newCommissionRate, setNewCommissionRate] = useState<string>("");
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [monthlyEarnings, setMonthlyEarnings] = useState<{
    totalEarnings: number;
    commissionEarnings: number;
    serviceCount: number;
  }>({ totalEarnings: 0, commissionEarnings: 0, serviceCount: 0 });
  
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchWorkers = useCallback(async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from("workers")
        .select("*")
        .order("name");

      if (error) throw error;
      
      const workersWithEarnings = await Promise.all(
        (data || []).map(async (worker: Worker) => {
          const serviceCount = await getWorkerServiceCount(worker.id);
          return {
            ...worker,
            payment_type: worker.payment_type || 'monthly',
            commission_rate: worker.commission_rate || 0,
            monthly_salary: worker.monthly_salary || 0,
            commission_earnings: worker.commission_earnings || 0,
            current_month_commission: worker.current_month_commission || 0,
            total_earnings: worker.total_earnings || 0,
            current_month_earnings: worker.current_month_earnings || 0,
            services_performed: serviceCount
          };
        })
      );
      
      setWorkers(workersWithEarnings);
    } catch (error) {
      console.error("Error fetching workers:", error);
      toast({
        title: "Error",
        description: "Failed to fetch workers",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const getWorkerServiceCount = async (workerId: string) => {
    try {
      const { data: services, error } = await supabase
        .from("services")
        .select("id")
        .eq("staff_member_id", workerId)
        .eq("status", "completed");

      if (error) throw error;
      return services?.length || 0;
    } catch (error) {
      console.error("Error getting worker service count:", error);
      return 0;
    }
  };

  const calculateWorkerEarnings = async (workerId: string) => {
    try {
      const { data: services, error } = await supabase
        .from("services")
        .select(`
          id,
          service_name,
          service_price,
          created_at,
          status,
          customers!inner(name)
        `)
        .eq("staff_member_id", workerId)
        .eq("status", "completed");

      if (error) throw error;

      if (!services || services.length === 0) {
        return { totalEarnings: 0, currentMonthEarnings: 0, servicesPerformed: 0 };
      }

      const workerCommissionRate = 10; // Default commission rate
      
      const serviceCommissionMap = new Map(); // No service-specific commission rates for now
      
      const totalEarnings = services.reduce((sum, service) => {
        const serviceCommissionRate = serviceCommissionMap.get(service.id) || workerCommissionRate;
        const commission = (service.service_price * serviceCommissionRate) / 100;
        return sum + commission;
      }, 0);

      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const currentMonthEarnings = services.reduce((sum, service) => {
        const serviceDate = new Date(service.created_at);
        if (serviceDate.getMonth() === currentMonth && serviceDate.getFullYear() === currentYear) {
          const serviceCommissionRate = serviceCommissionMap.get(service.id) || workerCommissionRate;
          const commission = (service.service_price * serviceCommissionRate) / 100;
          return sum + commission;
        }
        return sum;
      }, 0);

      return {
        totalEarnings,
        currentMonthEarnings,
        servicesPerformed: services.length
      };
    } catch (error) {
      console.error("Error calculating worker earnings:", error);
      return { totalEarnings: 0, currentMonthEarnings: 0, servicesPerformed: 0 };
    }
  };

  // Generate month options for the last 12 months
  const generateMonthOptions = () => {
    const options = [];
    const currentDate = new Date();
    
    for (let i = 0; i < 12; i++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      const monthYear = date.toISOString().slice(0, 7); // YYYY-MM format
      const displayText = date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long' 
      });
      options.push({ value: monthYear, label: displayText });
    }
    
    return options;
  };

  const fetchWorkerServiceHistory = useCallback(async (workerId: string, monthFilter?: string) => {
    try {
      let query = supabase
        .from("services")
        .select(`
          id,
          service_name,
          service_price,
          created_at,
          status,
          customer_id
        `)
        .eq("staff_member_id", workerId)
        .eq("status", "completed")
        .order("created_at", { ascending: false });

      // Apply month filter if provided and not "all"
      if (monthFilter && monthFilter !== "all") {
        const startDate = new Date(monthFilter + '-01');
        const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);
        query = query
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());
      }

      const { data: services, error } = await query;

      if (error) throw error;

      if (!services) {
        setWorkerServiceHistory([]);
        setMonthlyEarnings({ totalEarnings: 0, commissionEarnings: 0, serviceCount: 0 });
        return;
      }

      const workerCommissionRate = 10; // Default commission rate

      const serviceCommissionMap = new Map(); // No service-specific commission rates for now

      const servicesWithCommission = services.map(service => {
        const serviceCommissionRate = serviceCommissionMap.get(service.id) || workerCommissionRate;
        return {
          id: service.id,
          service_name: service.service_name,
          service_price: service.service_price,
          customer_name: 'Customer', // Simplified for now
          commission_amount: (service.service_price * serviceCommissionRate) / 100,
          service_date: service.created_at,
          status: service.status,
          service_commission_rate: serviceCommissionRate,
          worker_commission_rate: workerCommissionRate
        };
      });

      setWorkerServiceHistory(servicesWithCommission);
      
      // Calculate monthly earnings
      const totalEarnings = servicesWithCommission.reduce((sum, service) => sum + service.service_price, 0);
      const commissionEarnings = servicesWithCommission.reduce((sum, service) => sum + service.commission_amount, 0);
      
      setMonthlyEarnings({
        totalEarnings,
        commissionEarnings,
        serviceCount: servicesWithCommission.length
      });
    } catch (error) {
      console.error("Error fetching worker service history:", error);
      toast({
        title: "Error",
        description: "Failed to fetch worker service history",
        variant: "destructive",
      });
    }
  }, [toast]);

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  useEffect(() => {
    if (selectedWorker) {
      fetchWorkerServiceHistory(selectedWorker.id, selectedMonth);
    }
  }, [selectedWorker, selectedMonth, fetchWorkerServiceHistory]);

  const openWorkerDetail = async (worker: Worker) => {
    setSelectedWorker(worker);
    setSelectedMonth("all"); // Reset month filter when opening worker details
    setIsWorkerDetailOpen(true);
  };

  const closeWorkerDetail = () => {
    setIsWorkerDetailOpen(false);
    setSelectedWorker(null);
  };

  const openCommissionEdit = (worker: Worker) => {
    setEditingCommissionWorker(worker);
    setNewCommissionRate(worker.commission_rate.toString());
    setIsCommissionEditOpen(true);
  };

  const closeCommissionEdit = () => {
    setIsCommissionEditOpen(false);
    setEditingCommissionWorker(null);
    setNewCommissionRate("");
  };

  const updateCommissionRate = async () => {
    if (!editingCommissionWorker || !newCommissionRate) return;
    
    try {
      // Note: commission_rate column may not exist in the database
      // This is a placeholder for when the column is added
      console.log("Commission rate update requested:", parseFloat(newCommissionRate));

      setWorkers(prev => prev.map(worker => 
        worker.id === editingCommissionWorker.id 
          ? { ...worker, commission_rate: parseFloat(newCommissionRate) }
          : worker
      ));

      if (editingCommissionWorker.payment_type === 'commission' || editingCommissionWorker.payment_type === 'salary_plus_commission') {
        const earnings = await calculateWorkerEarnings(editingCommissionWorker.id);
        setWorkers(prev => prev.map(worker => 
          worker.id === editingCommissionWorker.id 
            ? { ...worker, total_earnings: earnings.totalEarnings, current_month_earnings: earnings.currentMonthEarnings }
            : worker
        ));
      }

      toast({
        title: "Success",
        description: `Commission rate updated to ${newCommissionRate}%`,
      });

      closeCommissionEdit();
    } catch (error) {
      console.error("Error updating commission rate:", error);
      toast({
        title: "Error",
        description: "Failed to update commission rate",
        variant: "destructive",
      });
    }
  };

  const getPaymentTypeBadge = (paymentType: string) => {
    if (paymentType === 'commission') {
      return <Badge className="bg-blue-100 text-blue-800 border-blue-200">Commission</Badge>;
    } else if (paymentType === 'salary_plus_commission') {
      return <Badge className="bg-orange-100 text-orange-800 border-orange-200">Salary + Commission</Badge>;
    }
    return <Badge className="bg-green-100 text-green-800 border-green-200">Salary</Badge>;
  };

  const getRoleBadge = (role: string) => {
    const roleColors: { [key: string]: string } = {
      'stylist': 'bg-purple-100 text-purple-800 border-purple-200',
      'barber': 'bg-blue-100 text-blue-800 border-blue-200',
      'assistant': 'bg-orange-100 text-orange-800 border-orange-200',
      'manager': 'bg-red-100 text-red-800 border-red-200',
      'receptionist': 'bg-gray-100 text-gray-800 border-gray-200'
    };
    
    return (
      <Badge className={roleColors[role] || 'bg-gray-100 text-gray-800 border-gray-200'}>
        {role.charAt(0).toUpperCase() + role.slice(1)}
      </Badge>
    );
  };

  const calculateTotalMonthlyEarnings = () => {
    return workers
      .filter(worker => worker.payment_type === 'commission' || worker.payment_type === 'salary_plus_commission')
      .reduce((total, worker) => total + (worker.current_month_commission || worker.current_month_earnings || 0), 0);
  };

  const calculateTotalSalary = () => {
    return workers
      .filter(worker => worker.payment_type === 'monthly' || worker.payment_type === 'salary_plus_commission')
      .reduce((total, worker) => {
        if (worker.payment_type === 'monthly') {
          return total + worker.salary;
        } else if (worker.payment_type === 'salary_plus_commission') {
          return total + (worker.monthly_salary || 0);
        }
        return total;
      }, 0);
  };

  const filteredWorkers = workers.filter(worker => {
    const matchesSearch = worker.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = filterRole === "all" || worker.role === filterRole;
    const matchesPaymentType = filterPaymentType === "all" || worker.payment_type === filterPaymentType;
    
    return matchesSearch && matchesRole && matchesPaymentType;
  });

  const commissionWorkers = filteredWorkers.filter(w => w.payment_type === 'commission' || w.payment_type === 'salary_plus_commission');
  const salaryWorkers = filteredWorkers.filter(w => w.payment_type === 'monthly' || w.payment_type === 'salary_plus_commission');

  const exportPayrollData = () => {
    const data = workers.map(worker => ({
      Name: worker.name,
      Role: worker.role,
      'Payment Type': worker.payment_type,
      'Monthly Salary': worker.payment_type === 'monthly' ? worker.salary : 
                      worker.payment_type === 'salary_plus_commission' ? worker.monthly_salary : 'N/A',
      'Commission Rate': worker.payment_type === 'commission' || worker.payment_type === 'salary_plus_commission' ? 
                        `${worker.commission_rate}%` : 'N/A',
      'Total Earnings': worker.total_earnings || 0,
      'Current Month Earnings': worker.current_month_earnings || 0,
      'Commission Earnings': worker.commission_earnings || 0,
      'Current Month Commission': worker.current_month_commission || 0,
      'Services Performed': worker.services_performed || 0,
      'Hire Date': new Date(worker.hire_date).toLocaleDateString()
    }));

    const csvContent = [
      Object.keys(data[0]).join(','),
      ...data.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worker-payroll-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: "Export Successful",
      description: "Payroll data exported to CSV",
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#FBF7F4] to-[#E5DFD3]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-[#3A2719] border-t-transparent mx-auto mb-4"></div>
          <p className="text-[#3A2719] text-lg font-medium">Loading payroll data...</p>
        </div>
      </div>
    );
  }

  // Mobile layout
  if (isMobile) {
    return (
      <div className="space-y-4 p-4">
        {/* Mobile Header */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary">Worker Payroll</h1>
            <p className="text-sm text-gray-600">Manage worker earnings and commissions</p>
          </div>
          <Button onClick={fetchWorkers} disabled={isLoading} className="w-full">
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Data
          </Button>
        </div>

        {/* Mobile Search and Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search workers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Select value={filterRole} onValueChange={setFilterRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="staff">Staff</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterPaymentType} onValueChange={setFilterPaymentType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Payment Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="commission">Commission</SelectItem>
                    <SelectItem value="salary_plus_commission">Salary + Commission</SelectItem>
                  </SelectContent>
                </Select>
              </div>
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
                <DollarSign className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium text-green-500">Total Payroll</span>
              </div>
              <p className="text-2xl font-bold text-green-500">
                {formatCurrency(workers.reduce((sum, worker) => sum + (worker.monthly_salary || 0), 0))}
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
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-600">
                        Salary: {formatCurrency(worker.monthly_salary || 0)}
                      </span>
                    </div>
                    {worker.commission_rate && (
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-600">
                          Commission: {worker.commission_rate}%
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-600">
                        Payment: {worker.payment_type}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedWorker(worker);
                        setIsWorkerDetailOpen(true);
                      }}
                      className="flex-1"
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      View Details
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {/* Handle edit */}}
                      className="flex-1"
                    >
                      <Edit className="h-4 w-4 mr-1" />
                      Edit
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
                {searchQuery ? 'Try adjusting your search criteria' : "No workers match your filters"}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FBF7F4] to-[#E5DFD3]">
      <div className="container mx-auto p-6 space-y-6 w-full max-w-full overflow-x-hidden">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[#3A2719]">Worker Payroll</h1>
            <p className="text-[#854A1E] mt-2">
              Manage worker earnings, commissions, and salary distributions
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={fetchWorkers} variant="outline" size="sm" className="border-[#DDC3A8] text-[#3A2719] hover:bg-[#DDC3A8]">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            <Button onClick={exportPayrollData} variant="outline" size="sm" className="border-[#DDC3A8] text-[#3A2719] hover:bg-[#DDC3A8]">
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#3A2719]">Total Workers</CardTitle>
              <Users className="h-4 w-4 text-[#854A1E]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#3A2719]">{workers.length}</div>
              <p className="text-xs text-[#854A1E]">Active staff members</p>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#3A2719]">Commission Workers</CardTitle>
              <TrendingUp className="h-4 w-4 text-[#854A1E]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#3A2719]">{commissionWorkers.length}</div>
              <p className="text-xs text-[#854A1E]">Performance-based pay</p>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#3A2719]">Monthly Salary</CardTitle>
              <DollarSign className="h-4 w-4 text-[#854A1E]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#3A2719]">{formatCurrency(calculateTotalSalary())}</div>
              <p className="text-xs text-[#854A1E]">Fixed monthly cost</p>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#3A2719]">Monthly Commissions</CardTitle>
              <BarChart3 className="h-4 w-4 text-[#854A1E]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#3A2719]">{formatCurrency(calculateTotalMonthlyEarnings())}</div>
              <p className="text-xs text-[#854A1E]">This month's total</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
          <CardHeader>
            <CardTitle className="text-[#3A2719]">Filters & Search</CardTitle>
            <CardDescription className="text-[#854A1E]">
              Filter workers by role, payment type, or search by name
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="search" className="text-[#3A2719]">Search Workers</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#854A1E]" />
                  <Input
                    id="search"
                    placeholder="Search by name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 border-[#DDC3A8] focus:border-[#3A2719] focus:ring-[#3A2719]"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-[#3A2719]">Filter by Role</Label>
                <Select value={filterRole} onValueChange={setFilterRole}>
                  <SelectTrigger className="border-[#DDC3A8] focus:border-[#3A2719] focus:ring-[#3A2719]">
                    <SelectValue placeholder="All Roles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="stylist">Stylist</SelectItem>
                    <SelectItem value="barber">Barber</SelectItem>
                    <SelectItem value="assistant">Assistant</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="receptionist">Receptionist</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-[#3A2719]">Payment Type</Label>
                <Select value={filterPaymentType} onValueChange={setFilterPaymentType}>
                  <SelectTrigger className="border-[#DDC3A8] focus:border-[#3A2719] focus:ring-[#3A2719]">
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="monthly">Monthly Salary</SelectItem>
                    <SelectItem value="commission">Commission Based</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-[#3A2719]">View</Label>
                <Select value={activeTab} onValueChange={setActiveTab}>
                  <SelectTrigger className="border-[#DDC3A8] focus:border-[#3A2719] focus:ring-[#3A2719]">
                    <SelectValue placeholder="Select View" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="overview">Overview</SelectItem>
                    <SelectItem value="commission">Commission Workers</SelectItem>
                    <SelectItem value="salary">Salary Workers</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Main Content */}
        <div className="space-y-6">
          {activeTab === "overview" && (
            <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
              <CardHeader>
                <CardTitle className="text-[#3A2719]">All Workers - Earnings Summary</CardTitle>
                <CardDescription className="text-[#854A1E]">
                  Complete overview of all workers and their current earnings status
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-[#DDC3A8]">
                      <TableHead className="text-[#3A2719] font-semibold">Worker</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Role</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Payment Type</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Commission Rate</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Base Amount</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Total Earnings</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">This Month</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Services</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredWorkers.map((worker) => (
                      <TableRow key={worker.id} className="border-[#DDC3A8] hover:bg-[#FDEDDE]/50">
                        <TableCell className="font-medium text-[#3A2719]">{worker.name}</TableCell>
                        <TableCell>{getRoleBadge(worker.role)}</TableCell>
                        <TableCell>{getPaymentTypeBadge(worker.payment_type)}</TableCell>
                        <TableCell>
                          {worker.payment_type === 'monthly' 
                            ? 'N/A'
                            : (
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="border-[#DDC3A8] text-[#3A2719]">{worker.commission_rate}%</Badge>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openCommissionEdit(worker)}
                                  className="h-6 w-6 p-0 hover:bg-[#DDC3A8]"
                                >
                                  <Edit className="h-3 w-3" />
                                </Button>
                              </div>
                            )
                          }
                        </TableCell>
                        <TableCell className="text-[#3A2719]">
                          {worker.payment_type === 'monthly' 
                            ? `${formatCurrency(worker.salary)}/month`
                            : worker.payment_type === 'salary_plus_commission'
                            ? `${formatCurrency(worker.monthly_salary || 0)}/month + commission`
                            : 'Commission based'
                          }
                        </TableCell>
                        <TableCell className="text-[#3A2719] font-medium">
                          {formatCurrency(worker.total_earnings || 0)}
                        </TableCell>
                        <TableCell className="text-[#3A2719] font-medium">
                          {formatCurrency(worker.current_month_earnings || 0)}
                        </TableCell>
                        <TableCell className="text-[#3A2719]">
                          {worker.services_performed || 0}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openWorkerDetail(worker)}
                            className="border-[#DDC3A8] text-[#3A2719] hover:bg-[#DDC3A8]"
                          >
                            <UserCheck className="h-4 w-4 mr-2" />
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {activeTab === "commission" && (
            <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
              <CardHeader>
                <CardTitle className="text-[#3A2719]">Commission-Based Workers</CardTitle>
                <CardDescription className="text-[#854A1E]">
                  Detailed breakdown of commission workers and their earnings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-[#DDC3A8]">
                      <TableHead className="text-[#3A2719] font-semibold">Worker</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Role</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Commission Rate</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Total Earnings</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">This Month</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Services</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Daily Average</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {commissionWorkers.map((worker) => (
                      <TableRow key={worker.id} className="border-[#DDC3A8] hover:bg-[#FDEDDE]/50">
                        <TableCell className="font-medium text-[#3A2719]">{worker.name}</TableCell>
                        <TableCell>{getRoleBadge(worker.role)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="border-[#DDC3A8] text-[#3A2719]">{worker.commission_rate}%</Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openCommissionEdit(worker)}
                              className="h-6 w-6 p-0 hover:bg-[#DDC3A8]"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-[#3A2719] font-medium">
                          {formatCurrency(worker.total_earnings || 0)}
                        </TableCell>
                        <TableCell className="text-[#3A2719] font-medium">
                          {formatCurrency(worker.current_month_earnings || 0)}
                        </TableCell>
                        <TableCell className="text-[#3A2719]">
                          {worker.services_performed || 0}
                        </TableCell>
                        <TableCell className="text-[#3A2719]">
                          {formatCurrency((worker.current_month_earnings || 0) / 30)}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openWorkerDetail(worker)}
                            className="border-[#DDC3A8] text-[#3A2719] hover:bg-[#DDC3A8]"
                          >
                            <UserCheck className="h-4 w-4 mr-2" />
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {activeTab === "salary" && (
            <Card className="bg-white/80 backdrop-blur-sm border-[#DDC3A8] shadow-lg">
              <CardHeader>
                <CardTitle className="text-[#3A2719]">Monthly Salary Workers</CardTitle>
                <CardDescription className="text-[#854A1E]">
                  Fixed salary workers and their monthly compensation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-[#DDC3A8]">
                      <TableHead className="text-[#3A2719] font-semibold">Worker</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Role</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Monthly Salary</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Services Performed</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Hire Date</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Annual Cost</TableHead>
                      <TableHead className="text-[#3A2719] font-semibold">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {salaryWorkers.map((worker) => (
                      <TableRow key={worker.id} className="border-[#DDC3A8] hover:bg-[#FDEDDE]/50">
                        <TableCell className="font-medium text-[#3A2719]">{worker.name}</TableCell>
                        <TableCell>{getRoleBadge(worker.role)}</TableCell>
                        <TableCell className="text-[#3A2719] font-medium">
                          {formatCurrency(worker.salary)}/month
                        </TableCell>
                        <TableCell className="text-[#3A2719]">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{worker.services_performed || 0}</span>
                            <Badge variant="outline" className="text-xs border-[#DDC3A8] text-[#3A2719]">
                              {worker.services_performed === 1 ? 'service' : 'services'}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-[#3A2719]">
                          {new Date(worker.hire_date).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-[#3A2719] font-medium">
                          {formatCurrency(worker.salary * 12)}/year
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openWorkerDetail(worker)}
                            className="border-[#DDC3A8] text-[#3A2719] hover:bg-[#DDC3A8]"
                          >
                            <UserCheck className="h-4 w-4 mr-2" />
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Worker Detail Side Panel */}
        {isWorkerDetailOpen && selectedWorker && (
          <div className="fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-black/50" onClick={closeWorkerDetail} />
            <div className="relative ml-auto h-full w-full max-w-2xl bg-white shadow-xl">
              <div className="flex h-full flex-col">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-[#DDC3A8] p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#3A2719]">
                      <UserCheck className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-[#3A2719]">{selectedWorker.name}</h2>
                      <p className="text-sm text-[#854A1E]">Worker Details & Earnings</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={closeWorkerDetail}
                    className="h-8 w-8 p-0 hover:bg-[#DDC3A8]"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {/* Worker Summary */}
                  <Card className="bg-[#FBF7F4] border-[#DDC3A8]">
                    <CardHeader>
                      <CardTitle className="text-[#3A2719]">Worker Summary</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-[#854A1E]">Role</p>
                          <div className="font-medium">{getRoleBadge(selectedWorker.role)}</div>
                        </div>
                        <div>
                          <p className="text-sm text-[#854A1E]">Payment Type</p>
                          <div className="font-medium">{getPaymentTypeBadge(selectedWorker.payment_type)}</div>
                        </div>
                        <div>
                          <p className="text-sm text-[#854A1E]">
                            {selectedWorker.payment_type === 'monthly' ? 'Monthly Salary' : 
                             selectedWorker.payment_type === 'salary_plus_commission' ? 'Monthly Salary + Commission Rate' :
                             'Commission Rate'}
                          </p>
                          <p className="font-medium text-[#3A2719]">
                            {selectedWorker.payment_type === 'monthly' 
                              ? formatCurrency(selectedWorker.salary)
                              : selectedWorker.payment_type === 'salary_plus_commission'
                              ? `${formatCurrency(selectedWorker.monthly_salary || 0)} + ${selectedWorker.commission_rate}%`
                              : `${selectedWorker.commission_rate}%`
                            }
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-[#854A1E]">Total Services</p>
                          <p className="font-medium text-[#3A2719]">{selectedWorker.services_performed || 0}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Month Filter for Service History */}
                  <Card className="bg-[#FBF7F4] border-[#DDC3A8]">
                    <CardHeader>
                      <CardTitle className="text-[#3A2719]">Service History Filter</CardTitle>
                      <CardDescription className="text-[#854A1E]">
                        Select a specific month to view service history and earnings breakdown
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-4">
                        <div className="flex-1">
                          <Label htmlFor="month-filter" className="text-sm font-medium text-[#3A2719]">
                            Select Month
                          </Label>
                          <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                            <SelectTrigger className="mt-1 border-[#DDC3A8] focus:border-[#3A2719]">
                              <SelectValue placeholder="All months" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All months</SelectItem>
                              {generateMonthOptions().map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-[#854A1E]">Services in selected period</p>
                          <p className="text-lg font-bold text-[#3A2719]">{monthlyEarnings.serviceCount}</p>
                        </div>
                      </div>
                      
                      {/* Monthly Earnings Summary */}
                      {selectedMonth && selectedMonth !== "all" && (
                        <div className="mt-4 p-4 bg-gradient-to-r from-blue-50 to-green-50 rounded-lg border border-blue-200">
                          <h4 className="font-semibold text-[#3A2719] mb-3">
                            Earnings for {generateMonthOptions().find(opt => opt.value === selectedMonth)?.label}
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="text-center">
                              <p className="text-sm text-[#854A1E]">Total Service Value</p>
                              <p className="text-xl font-bold text-[#3A2719]">
                                {formatCurrency(monthlyEarnings.totalEarnings)}
                              </p>
                            </div>
                            <div className="text-center">
                              <p className="text-sm text-[#854A1E]">Commission Earned</p>
                              <p className="text-xl font-bold text-green-600">
                                {formatCurrency(monthlyEarnings.commissionEarnings)}
                              </p>
                            </div>
                            <div className="text-center">
                              <p className="text-sm text-[#854A1E]">Services Performed</p>
                              <p className="text-xl font-bold text-blue-600">
                                {monthlyEarnings.serviceCount}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Detailed Earnings Breakdown for Salary + Commission Workers */}
                  {selectedWorker.payment_type === 'salary_plus_commission' && (
                    <Card className="bg-[#FBF7F4] border-[#DDC3A8]">
                      <CardHeader>
                        <CardTitle className="text-[#3A2719]">Earnings Breakdown</CardTitle>
                        <CardDescription className="text-[#854A1E]">
                          Detailed breakdown of {selectedWorker.name}'s earnings
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-3">
                            <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg border border-green-200">
                              <span className="text-sm text-green-700 font-medium">Fixed Monthly Salary</span>
                              <span className="text-lg font-bold text-green-800">
                                {formatCurrency(selectedWorker.monthly_salary || 0)}
                              </span>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                              <span className="text-sm text-blue-700 font-medium">Commission Earnings</span>
                              <span className="text-lg font-bold text-blue-800">
                                {formatCurrency(selectedWorker.commission_earnings || 0)}
                              </span>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-orange-50 rounded-lg border border-orange-200">
                              <span className="text-sm text-orange-700 font-medium">This Month Commission</span>
                              <span className="text-lg font-bold text-orange-800">
                                {formatCurrency(selectedWorker.current_month_commission || 0)}
                              </span>
                            </div>
                          </div>
                          <div className="space-y-3">
                            <div className="flex justify-between items-center p-3 bg-purple-50 rounded-lg border border-purple-200">
                              <span className="text-sm text-purple-700 font-medium">Total Earnings</span>
                              <span className="text-lg font-bold text-purple-800">
                                {formatCurrency(selectedWorker.total_earnings || 0)}
                              </span>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border border-gray-200">
                              <span className="text-sm text-gray-700 font-medium">Commission Rate</span>
                              <span className="text-lg font-bold text-gray-800">
                                {selectedWorker.commission_rate}%
                              </span>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-indigo-50 rounded-lg border border-indigo-200">
                              <span className="text-sm text-indigo-700 font-medium">Services Performed</span>
                              <span className="text-lg font-bold text-indigo-800">
                                {selectedWorker.services_performed || 0}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                          <p className="text-sm text-yellow-800">
                            <strong>Note:</strong> Total earnings include both fixed monthly salary and commission from services performed.
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Service History */}
                  <Card className="bg-[#FBF7F4] border-[#DDC3A8]">
                    <CardHeader>
                      <CardTitle className="text-[#3A2719]">Service History</CardTitle>
                      <CardDescription className="text-[#854A1E]">
                        {selectedMonth && selectedMonth !== "all"
                          ? `Services performed by ${selectedWorker.name} in ${generateMonthOptions().find(opt => opt.value === selectedMonth)?.label}`
                          : selectedWorker.payment_type === 'commission' 
                          ? `All services performed by ${selectedWorker.name} with commission calculations`
                          : selectedWorker.payment_type === 'salary_plus_commission'
                          ? `All services performed by ${selectedWorker.name} with commission calculations (plus fixed salary)`
                          : `All services performed by ${selectedWorker.name} (Salary worker - no commission)`
                        }
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {workerServiceHistory.length === 0 ? (
                          <div className="text-center py-8 text-[#854A1E]">
                            <Scissors className="h-12 w-12 mx-auto mb-4 text-[#DDC3A8]" />
                            <p>
                              {selectedMonth && selectedMonth !== "all"
                                ? `No services found for ${selectedWorker.name} in ${generateMonthOptions().find(opt => opt.value === selectedMonth)?.label}`
                                : `No services found for ${selectedWorker.name}`
                              }
                            </p>
                          </div>
                        ) : (
                          workerServiceHistory.map((service) => (
                            <div key={service.id} className="border border-[#DDC3A8] rounded-lg p-4 bg-white">
                              <div className="flex justify-between items-start">
                                <div className="space-y-1">
                                  <h4 className="font-medium text-[#3A2719]">{service.service_name}</h4>
                                  <p className="text-sm text-[#854A1E]">Customer: {service.customer_name}</p>
                                  <p className="text-xs text-[#854A1E]">
                                    {new Date(service.service_date).toLocaleDateString()}
                                  </p>
                                </div>
                                <div className="text-right space-y-1">
                                  <p className="font-medium text-[#3A2719]">{formatCurrency(service.service_price)}</p>
                                  {(selectedWorker.payment_type === 'commission' || selectedWorker.payment_type === 'salary_plus_commission') && (
                                    <p className="text-sm text-green-600 font-medium">
                                      +{formatCurrency(service.commission_amount)}
                                    </p>
                                  )}
                                  <Badge className="bg-green-100 text-green-800 border-green-200 text-xs">
                                    {service.status}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Commission Rate Edit Side Panel */}
        {isCommissionEditOpen && editingCommissionWorker && (
          <div className="fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-black/50" onClick={closeCommissionEdit} />
            <div className="relative ml-auto h-full w-full max-w-md bg-white shadow-xl">
              <div className="flex h-full flex-col">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-[#DDC3A8] p-6">
                  <div>
                    <h2 className="text-xl font-semibold text-[#3A2719]">Edit Commission Rate</h2>
                    <p className="text-sm text-[#854A1E]">Update commission rate for {editingCommissionWorker.name}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={closeCommissionEdit}
                    className="h-8 w-8 p-0 hover:bg-[#DDC3A8]"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="commission-rate" className="text-[#3A2719] font-medium">Commission Rate (%)</Label>
                      <Input
                        id="commission-rate"
                        type="number"
                        value={newCommissionRate}
                        onChange={(e) => setNewCommissionRate(e.target.value)}
                        placeholder="Enter commission rate"
                        min="0"
                        max="100"
                        step="0.1"
                        className="border-[#DDC3A8] focus:border-[#3A2719] focus:ring-[#3A2719]"
                      />
                      <p className="text-xs text-[#854A1E]">
                        Worker will earn {newCommissionRate || 0}% from each service they perform
                      </p>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="border-t border-[#DDC3A8] p-6">
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      onClick={closeCommissionEdit}
                      className="flex-1 border-[#DDC3A8] text-[#3A2719] hover:bg-[#DDC3A8]"
                    >
                      Cancel
                    </Button>
                    <Button 
                      onClick={updateCommissionRate}
                      className="flex-1 bg-[#3A2719] hover:bg-[#854A1E] text-white"
                    >
                      Update Rate
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}