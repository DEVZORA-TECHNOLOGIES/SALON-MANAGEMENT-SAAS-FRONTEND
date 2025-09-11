import { useState, useEffect, useCallback, useRef } from "react";
import { Plus, Search, Edit, Trash2, Calendar, Clock, Users, AlertTriangle, CheckCircle, XCircle, Bell, Repeat, X, User, Scissors, DollarSign, FileText, Play, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/lib/utils";
import { AppointmentCalendar } from "@/components/calendar/AppointmentCalendar";
import { TimeSlotSelector } from "@/components/calendar/TimeSlotSelector";
import { StaffSelector } from "@/components/calendar/StaffSelector";
import { detectConflicts, formatConflictMessage } from "@/utils/conflictDetection";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobilePeriodicServicesLayout } from "@/components/mobile/MobilePeriodicServicesLayout";

interface ServiceSession {
  id: string;
  periodic_service_id: string;
  session_number: number;
  scheduled_date: string;
  status: 'pending' | 'completed' | 'missed' | 'cancelled';
  completed_at: string | null;
  notes: string | null;
  created_at: string;
}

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
  // New appointment scheduling fields
  service_duration_minutes?: number;
  appointment_time?: string;
  appointment_datetime?: string;
  assigned_staff_id?: string;
  is_conflict?: boolean;
  conflict_reason?: string;
  // Commission fields
  commission_rate?: number;
  commission_amount?: number;
  // Multi-session fields
  session_interval_months?: number;
  first_appointment_date?: string;
  early_reminder_months?: number;
  final_reminder_days?: number;
  session_dates?: string[];
  // Due reminder fields
  due_reminder_months?: number;
  last_due_reminder_sent?: string | null;
  is_due_reminder_active?: boolean;
  original_due_date?: string | null;
  // Legacy fields
  appointment_date?: string;
  return_period_months?: number;
  customer?: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  };
  workers?: {
    id: string;
    name: string;
    role: string;
    commission_rate?: number;
  };
  sessions?: ServiceSession[];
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

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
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

export default function PeriodicServices() {
  const isMobile = useIsMobile();
  const [periodicServices, setPeriodicServices] = useState<PeriodicService[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sessions, setSessions] = useState<ServiceSession[]>([]);
  const [serviceTemplates, setServiceTemplates] = useState<ServiceTemplate[]>([]);
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);
  const templateDropdownRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<PeriodicService | null>(null);
  const [databaseSetupRequired, setDatabaseSetupRequired] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTab, setSelectedTab] = useState("all");
  const [selectedCustomerForSessions, setSelectedCustomerForSessions] = useState<string>("all");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alertSoundInterval, setAlertSoundInterval] = useState<NodeJS.Timeout | null>(null);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [dueSessions, setDueSessions] = useState<any[]>([]);
  const [dueReminders, setDueReminders] = useState<PeriodicService[]>([]);
  const [countdowns, setCountdowns] = useState<{[key: string]: {timeLeft: string, isActive: boolean}}>({});
  const [countdownInterval, setCountdownInterval] = useState<NodeJS.Timeout | null>(null);
  const [workers, setWorkers] = useState<any[]>([]);
  const [showCalendar, setShowCalendar] = useState(false);
  const [conflictInfo, setConflictInfo] = useState<any>(null);
  const [formData, setFormData] = useState<PeriodicServiceFormData>({
    customer_id: "",
    customer_name: "",
    customer_email: "",
    customer_phone: "",
    service_name: "",
    service_category: "",
    service_price: 0,
    // Multi-session fields
    total_sessions: 4, // Default to 4 sessions
    session_interval_months: 6, // Default to 6 months between sessions
    first_appointment_date: "",
    early_reminder_months: 2, // Early reminder 2 months before
    final_reminder_days: 7, // Final reminder 7 days before
    notes: "",
    // Appointment scheduling fields
    service_duration_minutes: 60,
    appointment_time: "10:00",
    assigned_staff_id: "",
    // Commission fields
    commission_rate: 0,
    // Due reminder fields
    due_reminder_months: 1, // Default to 1 month after due date
  });
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [newCustomerData, setNewCustomerData] = useState({
    name: "",
    email: "",
    phone: "",
  });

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
        service_duration_minutes: template.duration_minutes || 60,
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

  // Debug logging (commented out for production)
  // console.log('Service templates state:', serviceTemplates);
  // console.log('Template search query:', templateSearchQuery);
  // console.log('Filtered service templates:', filteredServiceTemplates);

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

  // Test function to create a sample template (for debugging)
  const createTestTemplate = async () => {
    try {
      const { data, error } = await supabase
        .from('service_templates')
        .insert({
          name: 'Test Haircut',
          category: 'Hair',
          description: 'Test template',
          price: 50,
          duration_minutes: 60,
          is_active: true,
          created_by: user?.id
        })
        .select();
      
      console.log('Test template creation result:', { data, error });
      if (!error) {
        toast({ title: "Success", description: "Test template created" });
        fetchData(); // Refresh data
      } else {
        toast({ title: "Error", description: `Failed to create test template: ${error.message}` });
      }
    } catch (err) {
      console.error('Error creating test template:', err);
      toast({ title: "Error", description: "Failed to create test template" });
    }
  };

  // Fetch data
  const fetchData = useCallback(async () => {
    if (!user) return;

    try {
      setIsLoading(true);

      // Fetch periodic services
      const { data: services, error: servicesError } = await supabase
        .from('periodic_services' as any)
        .select('*')
        .order('created_at', { ascending: false });

      if (servicesError) throw servicesError;

      // Fetch customers
      const { data: customersData, error: customersError } = await supabase
        .from('customers')
        .select('id, name, email, phone')
        .order('name');

      if (customersError) throw customersError;

      // Fetch workers
      const { data: workersData, error: workersError } = await supabase
        .from('workers')
        .select('id, name, role, commission_rate')
        .order('name');

      if (workersError) {
        console.warn('Workers table not found or error fetching workers:', workersError);
        // Don't throw error for workers, just log warning
      }

      // Fetch service templates
      let templatesData = null;
      let templatesError = null;

      // Try to fetch with is_active filter first
      const { data: activeTemplates, error: activeError } = await supabase
        .from('service_templates')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (activeError) {
        console.warn('Error fetching active templates, trying without filter:', activeError);
        
        // If that fails, try without the is_active filter
        const { data: allTemplates, error: allError } = await supabase
          .from('service_templates')
          .select('*')
          .order('name');
        
        templatesData = allTemplates;
        templatesError = allError;
      } else {
        templatesData = activeTemplates;
        templatesError = activeError;
      }

      // console.log('Service templates fetch result:', { templatesData, templatesError });

      if (templatesError) {
        console.warn('Service templates table not found or error fetching templates:', templatesError);
        // Don't throw error for templates, just log warning
      }

      // Fetch sessions
      const { data: sessionsData, error: sessionsError } = await supabase
        .from('sessions' as any)
        .select('*')
        .order('scheduled_date', { ascending: true });

      if (sessionsError) {
        console.warn('Sessions table not found or error fetching sessions:', sessionsError);
        // Don't throw error for sessions, just log warning
      }

      // Combine services with customer and worker data
      const servicesWithRelations = services?.map(service => {
        const customer = customersData?.find(c => c.id === service.customer_id);
        const worker = workersData?.find(w => w.id === service.assigned_staff_id);
        
        return {
          ...service,
          customer,
          workers: worker
        };
      }) || [];

      // Debug: Log periodic services data
      console.log('Periodic services fetched:', services);
      console.log('Workers fetched:', workersData);
      console.log('Services with relations:', servicesWithRelations);
      
      setPeriodicServices((servicesWithRelations as unknown as PeriodicService[]) || []);
      setCustomers(customersData || []);
      setWorkers(workersData || []);
      setServiceTemplates((templatesData as ServiceTemplate[]) || []);
      setSessions((sessionsData as ServiceSession[]) || []);
      
      // Debug logging
      console.log('Fetched workers:', workersData);
      console.log('Workers count:', workersData?.length || 0);
    } catch (error) {
      console.error('Error fetching data:', error);
      
      // Check if it's a table doesn't exist error
      if (error && typeof error === 'object' && 'message' in error) {
        const errorMessage = (error as any).message;
        if (errorMessage.includes('relation "periodic_services" does not exist')) {
          setDatabaseSetupRequired(true);
          toast({
            title: "Database Setup Required",
            description: "Please run the database setup script first. Check SETUP_PERIODIC_SERVICES.md for instructions.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Error",
            description: "Failed to load periodic services data",
            variant: "destructive",
          });
        }
      } else {
        toast({
          title: "Error",
          description: "Failed to load periodic services data",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    fetchData();
  }, [user, fetchData]);

  // Start countdown timer when services are loaded
  useEffect(() => {
    if (periodicServices.length > 0) {
      startCountdownTimer();
    }
    return () => {
      stopCountdownTimer();
    };
  }, [periodicServices]);

  // Ensure countdown updates in real-time
  useEffect(() => {
    const interval = setInterval(() => {
      updateCountdowns();
    }, 1000);

    return () => clearInterval(interval);
  }, [periodicServices]);

  // Check for due sessions when countdowns change
  useEffect(() => {
    if (Object.keys(countdowns).length > 0) {
      checkForDueSessions();
    }
  }, [countdowns]);

  // Cleanup intervals on unmount
  useEffect(() => {
    return () => {
      if (alertSoundInterval) {
        clearInterval(alertSoundInterval);
      }
      if (countdownInterval) {
        clearInterval(countdownInterval);
      }
    };
  }, [alertSoundInterval, countdownInterval]);

  // Calculate next appointment date
  const calculateNextAppointment = (startDate: string, frequency: string, customDays?: number, lastAppointment?: string) => {
    const start = new Date(startDate);
    const last = lastAppointment ? new Date(lastAppointment) : start;
    
    let daysToAdd = 0;
    switch (frequency) {
      case 'weekly':
        daysToAdd = 7;
        break;
      case 'bi-weekly':
        daysToAdd = 14;
        break;
      case 'monthly':
        daysToAdd = 30;
        break;
      case 'custom':
        daysToAdd = customDays || 7;
        break;
    }

    const next = new Date(last);
    next.setDate(next.getDate() + daysToAdd);
    return next.toISOString().split('T')[0];
  };

  // Calculate next appointment for multi-session services
  const calculateNextSessionAppointment = (service: PeriodicService): string => {
    // If we have session_dates, use them to find the next pending session
    if (service.session_dates && Array.isArray(service.session_dates)) {
      // Get completed sessions for this service
      const serviceSessions = sessions.filter(s => s.periodic_service_id === service.id);
      const completedSessionNumbers = serviceSessions
        .filter(s => s.status === 'completed')
        .map(s => s.session_number);
      
      
      // Find the next pending session (not completed)
      for (let i = 0; i < service.session_dates.length; i++) {
        const sessionNumber = i + 1;
        const sessionDate = service.session_dates[i];
        
        // If this session is not completed, it's the next appointment
        if (!completedSessionNumbers.includes(sessionNumber)) {
          return sessionDate;
        }
      }
      
      // If all sessions are completed, return the last session date
      return service.session_dates[service.session_dates.length - 1];
    }
    
    // Fallback to old logic for backward compatibility
    return service.next_appointment || service.start_date;
  };

  // Calculate total sessions based on duration and frequency per period
  const calculateTotalSessions = (durationType: string, durationValue: number, frequencyPerPeriod: number) => {
    if (durationType === 'weeks') {
      return durationValue * frequencyPerPeriod;
    } else if (durationType === 'months') {
      return durationValue * frequencyPerPeriod;
    }
    return 0;
  };

  // Calculate end date based on start date and duration
  const calculateEndDate = (startDate: string, durationType: string, durationValue: number) => {
    const start = new Date(startDate);
    const end = new Date(start);
    
    if (durationType === 'weeks') {
      end.setDate(start.getDate() + (durationValue * 7));
    } else if (durationType === 'months') {
      end.setMonth(start.getMonth() + durationValue);
    }
    
    return end.toISOString().split('T')[0];
  };

  // Generate all sessions for a periodic service
  const generateSessions = (service: PeriodicService): ServiceSession[] => {
    // First, check if we have real sessions data for this service
    const existingSessions = sessions.filter(s => s.periodic_service_id === service.id);
    
    if (existingSessions.length > 0) {
      // Return existing sessions from database
      return existingSessions.map(session => ({
        id: session.id,
        periodic_service_id: session.periodic_service_id,
        session_number: session.session_number,
        scheduled_date: session.scheduled_date,
        status: session.status as 'pending' | 'completed' | 'missed' | 'cancelled',
        completed_at: session.completed_at,
        notes: session.notes,
        created_at: session.created_at,
      }));
    }
    
    // If no existing sessions, generate them based on service details
    const generatedSessions: ServiceSession[] = [];
    
    // Use new multi-session logic if session_dates is available
    if (service.session_dates && Array.isArray(service.session_dates)) {
      service.session_dates.forEach((sessionDate: string, index: number) => {
        generatedSessions.push({
          id: `session-${service.id}-${index + 1}`,
          periodic_service_id: service.id,
          session_number: index + 1,
          scheduled_date: sessionDate,
          status: 'pending',
          completed_at: null,
          notes: null,
          created_at: new Date().toISOString(),
        });
      });
    } else {
      // Fallback to old logic for backward compatibility
    const startDate = new Date(service.start_date);
    const endDate = new Date(service.end_date);
    
    // Calculate interval between sessions based on frequency
    let intervalDays = 7; // Default weekly
    if (service.frequency === 'bi-weekly') {
      intervalDays = 14;
    } else if (service.frequency === 'monthly') {
      intervalDays = 30;
    } else if (service.frequency === 'custom' && service.custom_frequency_days) {
      intervalDays = service.custom_frequency_days;
    }
    
    let currentDate = new Date(startDate);
    let sessionNumber = 1;
    
    while (currentDate <= endDate && sessionNumber <= service.total_sessions) {
      generatedSessions.push({
        id: `session-${service.id}-${sessionNumber}`,
        periodic_service_id: service.id,
        session_number: sessionNumber,
        scheduled_date: currentDate.toISOString().split('T')[0],
        status: 'pending',
        completed_at: null,
        notes: null,
        created_at: new Date().toISOString(),
      });
      
      currentDate.setDate(currentDate.getDate() + intervalDays);
      sessionNumber++;
      }
    }
    
    return generatedSessions;
  };

  // Handle form input changes
  const handleInputChange = (field: keyof PeriodicServiceFormData, value: string | number) => {
    setFormData(prev => {
      const updatedData = { ...prev, [field]: value };
      
      // Auto-calculate next appointment date when return period changes
      if (field === 'return_period_months' && updatedData.appointment_date) {
        const appointmentDate = new Date(updatedData.appointment_date);
        const nextAppointmentDate = new Date(appointmentDate);
        nextAppointmentDate.setMonth(nextAppointmentDate.getMonth() + (value as number));
        // This is just for display - the actual calculation happens in the summary
      }
      
      // Auto-set commission rate when staff member is selected
      if (field === 'assigned_staff_id' && value && value !== 'none') {
        const selectedWorker = workers.find(worker => worker.id === value);
        if (selectedWorker) {
          updatedData.commission_rate = selectedWorker.commission_rate ?? 0;
        }
      }
      
      return updatedData;
    });
  };

  // Handle number input changes (allows empty values)
  const handleNumberInputChange = (field: keyof PeriodicServiceFormData, value: string) => {
    const numericValue = value === '' ? 0 : parseFloat(value) || 0;
    handleInputChange(field, numericValue);
  };

  // Handle integer input changes (allows empty values)
  const handleIntegerInputChange = (field: keyof PeriodicServiceFormData, value: string) => {
    const intValue = value === '' ? 0 : parseInt(value) || 0;
    handleInputChange(field, intValue);
  };

  // Check for conflicts before saving
  const checkForConflicts = (formData: PeriodicServiceFormData) => {
    if (!formData.appointment_date || !formData.appointment_time || !formData.service_duration_minutes) {
      return null;
    }

    const appointmentDateTime = new Date(`${formData.appointment_date}T${formData.appointment_time}`);
    
    const newAppointment = {
      id: editingService?.id || 'new',
      appointment_datetime: appointmentDateTime.toISOString(),
      service_duration_minutes: formData.service_duration_minutes,
      assigned_staff_id: formData.assigned_staff_id === "none" ? undefined : formData.assigned_staff_id || undefined,
      customer_id: formData.customer_id,
      service_name: formData.service_name
    };

    const existingAppointments = periodicServices
      .filter(service => service.appointment_datetime)
      .map(service => ({
        id: service.id,
        appointment_datetime: service.appointment_datetime!,
        service_duration_minutes: service.service_duration_minutes || 60,
        assigned_staff_id: service.assigned_staff_id,
        customer_id: service.customer_id,
        service_name: service.service_name
      }));

    return detectConflicts(newAppointment, existingAppointments);
  };

  // Handle form submission (internal version for mobile)
  const handleSubmitInternal = async (formData: PeriodicServiceFormData) => {
    if (!user || isSubmitting) return;

    setIsSubmitting(true);
    try {
      
      // Check for conflicts
      const conflicts = checkForConflicts(formData);
      if (conflicts?.hasConflict) {
        setConflictInfo(conflicts);
        toast({
          title: "Conflict Detected",
          description: formatConflictMessage(conflicts),
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }
      
      // Validate required fields
      if (!formData.service_name || !formData.service_category || !formData.first_appointment_date || !formData.service_price || formData.service_price <= 0 || !formData.total_sessions || formData.total_sessions <= 0 || !formData.session_interval_months || formData.session_interval_months <= 0) {
        toast({
          title: "Validation Error",
          description: "Please fill in all required fields (Service Name, Category, Service Price, First Appointment Date, Total Sessions, Session Interval)",
          variant: "destructive",
        });
        return;
      }

      // Validate first appointment date
      const appointmentDate = new Date(formData.first_appointment_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (appointmentDate < today) {
        toast({
          title: "Validation Error",
          description: "First appointment date cannot be in the past",
          variant: "destructive",
        });
        return;
      }

      // Validate session counts and intervals
      if (formData.total_sessions < 1 || formData.total_sessions > 12) {
        toast({
          title: "Validation Error",
          description: "Total sessions must be between 1 and 12",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      if (formData.session_interval_months < 1 || formData.session_interval_months > 24) {
        toast({
          title: "Validation Error",
          description: "Session interval must be between 1 and 24 months",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      // Handle customer creation/selection
      let customerId = formData.customer_id;
      
      if (isNewCustomer) {
        // Use formData for mobile, newCustomerData for web
        const customerName = formData.customer_name || newCustomerData.name;
        const customerEmail = formData.customer_email || newCustomerData.email;
        const customerPhone = formData.customer_phone || newCustomerData.phone;
        
        if (!customerName) {
          toast({
            title: "Validation Error",
            description: "Please enter customer name",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }

        // Create new customer
        const { data: newCustomer, error: customerError } = await supabase
          .from('customers')
          .insert([{
            name: customerName,
            email: customerEmail || null,
            phone: customerPhone || null,
            created_by: user.id,
          }])
          .select()
          .single();

        if (customerError) throw customerError;
        customerId = newCustomer.id;
      } else if (!customerId) {
        toast({
          title: "Validation Error",
          description: "Please select a customer",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      // Calculate all session dates - fix timezone issue
      const sessionDates = [];
      // Parse date in local timezone to avoid UTC offset issues
      const [year, month, day] = formData.first_appointment_date.split('-').map(Number);
      const firstDate = new Date(year, month - 1, day); // month is 0-indexed
      
      for (let i = 0; i < formData.total_sessions; i++) {
        const sessionDate = new Date(firstDate);
        sessionDate.setMonth(sessionDate.getMonth() + (i * formData.session_interval_months));
        // Format as YYYY-MM-DD in local timezone
        const year = sessionDate.getFullYear();
        const month = String(sessionDate.getMonth() + 1).padStart(2, '0');
        const day = String(sessionDate.getDate()).padStart(2, '0');
        sessionDates.push(`${year}-${month}-${day}`);
      }

      // Calculate next appointment (first session)
      const nextAppointment = sessionDates[0];
      const lastAppointment = sessionDates[sessionDates.length - 1];

      // Calculate appointment datetime for first session - fix timezone issue
      const appointmentDateTime = formData.first_appointment_date && formData.appointment_time 
        ? (() => {
            // Parse date and time in local timezone
            const [year, month, day] = formData.first_appointment_date.split('-').map(Number);
            const [hours, minutes] = formData.appointment_time.split(':').map(Number);
            const localDate = new Date(year, month - 1, day, hours, minutes);
            return localDate.toISOString();
          })()
        : null;

      const serviceData = {
        customer_id: customerId,
        service_name: formData.service_name,
        service_category: formData.service_category,
        service_price: formData.service_price,
        // Multi-session fields
        total_sessions: formData.total_sessions,
        session_interval_months: formData.session_interval_months,
        first_appointment_date: formData.first_appointment_date,
        early_reminder_months: formData.early_reminder_months,
        final_reminder_days: formData.final_reminder_days,
        due_reminder_months: formData.due_reminder_months,
        notes: formData.notes,
        // Appointment scheduling fields
        service_duration_minutes: formData.service_duration_minutes,
        appointment_time: formData.appointment_time,
        appointment_datetime: appointmentDateTime,
        assigned_staff_id: formData.assigned_staff_id === "none" ? null : formData.assigned_staff_id || null,
        // Commission fields
        commission_rate: formData.commission_rate,
        commission_amount: (() => {
          const assignedWorker = workers.find(worker => worker.id === formData.assigned_staff_id);
          const workerCommissionRate = assignedWorker?.commission_rate ?? 0;
          const commissionRate = formData.commission_rate ?? workerCommissionRate;
          return (formData.service_price * commissionRate) / 100;
        })(),
        // Legacy fields for compatibility
        frequency: 'custom',
        custom_frequency_days: formData.session_interval_months * 30,
        start_date: formData.first_appointment_date,
        end_date: lastAppointment,
        next_appointment: nextAppointment,
        completed_sessions: editingService?.completed_sessions ?? 0,
        status: editingService?.status ?? 'active',
        created_by: user?.id ?? '',
        is_conflict: false,
        conflict_reason: null,
        // Session dates for tracking
        session_dates: sessionDates,
      };
      
      // Debug logging
      console.log('Form data before save:', formData);
      console.log('Service data being saved:', serviceData);
      console.log('Service status:', serviceData.status);
      console.log('Assigned staff ID:', formData.assigned_staff_id);
      console.log('Final assigned_staff_id:', serviceData.assigned_staff_id);
      console.log('editingService state:', editingService);
      console.log('editingService is truthy:', !!editingService);
      console.log('editingService.id:', editingService?.id);
      console.log('editingService keys:', editingService ? Object.keys(editingService) : 'null');

      if (editingService && editingService.id) {
        console.log('Updating service with ID:', editingService.id);
        console.log('Update data:', serviceData);
        
        const { error } = await supabase
          .from('periodic_services' as any)
          .update(serviceData)
          .eq('id', editingService.id);

        if (error) {
          console.error('Update error:', error);
          throw error;
        }

        // Update sessions for the edited service to avoid duplicates
        await updateSessionsForService(editingService.id, sessionDates);

        console.log('Service updated successfully');
        toast({
          title: "Success",
          description: "Periodic service updated successfully",
        });
      } else {
        console.log('Creating NEW service - editingService is null or has no ID');
        const { data: insertedData, error } = await supabase
          .from('periodic_services' as any)
          .insert([serviceData])
          .select()
          .single();

        if (error) throw error;

        // Create sessions for the new periodic service
        await createSessionsForService(insertedData);

        toast({
          title: "Success",
          description: "Periodic service created successfully",
        });
      }

      setIsDialogOpen(false);
      setEditingService(null);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error saving periodic service:', error);
      toast({
        title: "Error",
        description: "Failed to save periodic service",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle form submission (web version with event)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSubmitInternal(formData);
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      customer_id: "",
      customer_name: "",
      customer_email: "",
      customer_phone: "",
      service_name: "",
      service_category: "",
      service_price: 0,
      // Multi-session fields
      total_sessions: 4,
      session_interval_months: 6,
      first_appointment_date: "",
      early_reminder_months: 2,
      final_reminder_days: 7,
      due_reminder_months: 1,
      notes: "",
      // Appointment scheduling fields
      service_duration_minutes: 60,
      appointment_time: "10:00",
      assigned_staff_id: "none",
      // Commission fields
      commission_rate: 0,
    });
    setCustomerSearchQuery("");
    setIsNewCustomer(false);
    setNewCustomerData({ name: "", email: "", phone: "" });
    setConflictInfo(null);
    setSelectedTemplateId("");
    setTemplateSearchQuery("");
    setShowTemplateDropdown(false);
  };

  // Open dialog for editing
  const openDialog = (service?: PeriodicService) => {
    console.log('openDialog called with service:', service);
    console.log('Current editingService state:', editingService);
    
    if (service) {
      console.log('Opening dialog for service:', service);
      console.log('Service ID:', service.id);
      console.log('Service appointment_time:', service.appointment_time);
      console.log('Service service_duration_minutes:', service.service_duration_minutes);
      console.log('Service assigned_staff_id:', service.assigned_staff_id);
      
      setEditingService(service);
      setFormData({
        customer_id: service.customer_id,
        service_name: service.service_name,
        service_category: service.service_category,
        service_price: service.service_price,
        // Multi-session fields
        total_sessions: service.total_sessions || 4,
        session_interval_months: service.session_interval_months || 6,
        first_appointment_date: service.first_appointment_date || service.start_date,
        early_reminder_months: service.early_reminder_months || 2,
        final_reminder_days: service.final_reminder_days || 7,
        due_reminder_months: service.due_reminder_months || 1,
        notes: service.notes || "",
        // Appointment scheduling fields
        service_duration_minutes: service.service_duration_minutes || 60,
        appointment_time: service.appointment_time || "10:00",
        assigned_staff_id: service.assigned_staff_id || "none",
        // Commission fields
        commission_rate: service.commission_rate ?? 0,
      });
      setCustomerSearchQuery(service.customer?.name || "");
    } else {
      console.log('Opening dialog for NEW service - setting editingService to null');
      setEditingService(null);
      resetForm();
    }
    setIsDialogOpen(true);
  };

  // Edit periodic service
  const editService = (service: PeriodicService) => {
    openDialog(service);
  };

  // Delete periodic service
  const deleteService = async (id: string) => {
    if (!confirm('Are you sure you want to delete this periodic service?')) return;

    try {
      const { error } = await supabase
        .from('periodic_services' as any)
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Periodic service deleted successfully",
      });

      fetchData();
    } catch (error) {
      console.error('Error deleting periodic service:', error);
      toast({
        title: "Error",
        description: "Failed to delete periodic service",
        variant: "destructive",
      });
    }
  };

  // Pause/Resume periodic service
  const pauseResumeService = async (service: PeriodicService) => {
    if (!user) return;
    
    try {
      const newStatus = service.status === 'active' ? 'paused' : 'active';
      
      const { error } = await supabase
        .from('periodic_services' as any)
        .update({ status: newStatus })
        .eq('id', service.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Service ${newStatus === 'active' ? 'resumed' : 'paused'} successfully`,
      });

      fetchData();
    } catch (error) {
      console.error('Error updating service status:', error);
      toast({
        title: "Error",
        description: "Failed to update service status",
        variant: "destructive",
      });
    }
  };

  // Complete periodic service
  const completeService = async (service: PeriodicService) => {
    if (!user) return;
    
    try {
      const { error } = await supabase
        .from('periodic_services' as any)
        .update({ status: 'completed' })
        .eq('id', service.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Service marked as completed",
      });

      fetchData();
    } catch (error) {
      console.error('Error completing service:', error);
      toast({
        title: "Error",
        description: "Failed to complete service",
        variant: "destructive",
      });
    }
  };

  // Cancel periodic service
  const cancelService = async (service: PeriodicService) => {
    if (!user) return;
    
    try {
      const { error } = await supabase
        .from('periodic_services' as any)
        .update({ status: 'cancelled' })
        .eq('id', service.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Service cancelled successfully",
      });

      fetchData();
    } catch (error) {
      console.error('Error cancelling service:', error);
      toast({
        title: "Error",
        description: "Failed to cancel service",
        variant: "destructive",
      });
    }
  };

  // Mark session as completed
  const markSessionCompleted = async (service: PeriodicService) => {
    // Calculate real session counts from database
    const serviceSessions = sessions.filter(s => s.periodic_service_id === service.id);
    const realCompletedSessions = serviceSessions.filter(s => s.status === 'completed').length;
    const totalSessions = serviceSessions.length > 0 ? serviceSessions.length : service.total_sessions;
    const newCompletedSessions = realCompletedSessions + 1;
    const isFullyCompleted = newCompletedSessions >= totalSessions;
    
    const confirmMessage = isFullyCompleted 
      ? `This will complete the final session (${newCompletedSessions}/${totalSessions}) and mark the service as completed. This will charge ${formatCurrency(service.service_price)} for this session. Continue?`
      : `Mark session ${newCompletedSessions}/${totalSessions} as completed? This will charge ${formatCurrency(service.service_price)} for this session.`;
    
    if (!confirm(confirmMessage)) return;

    try {
      // Calculate next appointment using the new multi-session logic
      const nextAppointment = calculateNextSessionAppointment(service);

      const updateData: any = {
        completed_sessions: newCompletedSessions,
        next_appointment: nextAppointment,
        last_appointment: service.next_appointment,
      };

      // If all sessions are completed, mark as completed
      if (isFullyCompleted) {
        updateData.status = 'completed';
      }

      // Update the periodic service
      const { error: serviceError } = await supabase
        .from('periodic_services' as any)
        .update(updateData)
        .eq('id', service.id);

      if (serviceError) throw serviceError;

      // Create a service record for this session in daily reports
      const sessionServiceData = {
        customer_id: service.customer_id,
        service_name: `${service.service_name} - Session ${newCompletedSessions}/${totalSessions}`,
        service_category: service.service_category,
        service_price: service.service_price,
        staff_member_id: service.assigned_staff_id || service.workers?.id || null, // Use assigned staff or fallback to service worker
        status: 'completed',
        date_time: new Date().toISOString(),
        notes: `Periodic service session ${newCompletedSessions} of ${totalSessions} - ${service.notes || ''}`,
        commission_rate: service.commission_rate || service.workers?.commission_rate || 0,
        created_by: user?.id,
        payment_type: 'cash', // Default to cash, can be updated later
        payment_status: 'completed',
        payment_date: new Date().toISOString(),
        payment_amount: service.service_price,
      };

      console.log('Creating session service record:', {
        serviceName: sessionServiceData.service_name,
        customerId: sessionServiceData.customer_id,
        staffMemberId: sessionServiceData.staff_member_id,
        commissionRate: sessionServiceData.commission_rate,
        servicePrice: sessionServiceData.service_price,
        dateTime: sessionServiceData.date_time
      });

      // Check if customer exists and has proper relationship
      const { data: customerCheck, error: customerError } = await supabase
        .from('customers' as any)
        .select('id, name')
        .eq('id', sessionServiceData.customer_id)
        .single();
        
      if (customerError) {
        console.error('❌ Customer check failed:', customerError);
      } else {
        console.log('✅ Customer verified:', customerCheck);
      }

      const { error: sessionServiceError } = await supabase
        .from('services' as any)
        .insert([sessionServiceData]);

      if (sessionServiceError) {
        console.error('Error creating service record for session:', sessionServiceError);
        // Don't throw error, just log warning - the session completion is more important
      } else {
        console.log(`✅ Service record created for session ${newCompletedSessions}: ${formatCurrency(service.service_price)}`);
        console.log('Session service data:', sessionServiceData);
        
        // Verify the service was created by querying it
        const { data: verifyService, error: verifyError } = await supabase
          .from('services' as any)
          .select('id, service_name, service_price, date_time, status, staff_member_id, customer_id')
          .eq('service_name', sessionServiceData.service_name)
          .eq('created_by', user?.id)
          .order('created_at', { ascending: false })
          .limit(1);
          
        if (verifyError) {
          console.warn('Error verifying session service creation:', verifyError);
        } else {
          console.log('✅ Session service verified in database:', verifyService);
          
          // Test if this service would appear in daily reports
          const today = new Date();
          const startOfDay = new Date(today);
          startOfDay.setHours(0, 0, 0, 0);
          const endOfDay = new Date(today);
          endOfDay.setHours(23, 59, 59, 999);
          
          const { data: dailyReportTest, error: dailyReportError } = await supabase
            .from('services' as any)
            .select(`
              id,
              service_name,
              service_price,
              payment_type,
              commission_rate,
              date_time,
              customers!inner(name),
              workers(name, commission_rate)
            `)
            .eq('id', verifyService?.[0]?.id)
            .gte('date_time', startOfDay.toISOString())
            .lte('date_time', endOfDay.toISOString())
            .eq('status', 'completed');
            
          if (dailyReportError) {
            console.error('❌ Daily report query test failed:', dailyReportError);
          } else {
            console.log('✅ Daily report query test result:', dailyReportTest);
          }
        }
      }

      // Create a payment record for this session
      const paymentData = {
        customer_id: service.customer_id,
        amount: service.service_price,
        payment_type: 'session_payment',
        payment_method: 'cash', // Default to cash, can be updated later
        description: `Session ${newCompletedSessions} payment for ${service.service_name}`,
        service_id: service.id,
        session_number: newCompletedSessions,
        created_by: user?.id,
        created_at: new Date().toISOString(),
      };

      const { error: paymentError } = await supabase
        .from('payments' as any)
        .insert([paymentData]);

      if (paymentError) {
        console.warn('Error creating payment record:', paymentError);
        // Don't throw error, just log warning - the session completion is more important
      } else {
        console.log(`Payment record created for session ${newCompletedSessions}: ${formatCurrency(service.service_price)}`);
      }

      // Create or update the individual session record
      const existingSession = sessions.find(s => 
        s.periodic_service_id === service.id && 
        s.session_number === newCompletedSessions
      );

      if (existingSession) {
        // Update existing session
        const { error: sessionUpdateError } = await supabase
          .from('sessions' as any)
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingSession.id);

        if (sessionUpdateError) {
          console.warn('Error updating session record:', sessionUpdateError);
        } else {
          console.log(`Session ${newCompletedSessions} record updated in database`);
        }
      } else {
        // Create new session record
        const sessionData = {
          periodic_service_id: service.id,
          session_number: newCompletedSessions,
          scheduled_date: service.session_dates?.[newCompletedSessions - 1] || new Date().toISOString().split('T')[0],
          status: 'completed',
          completed_at: new Date().toISOString(),
          notes: `Completed via main button - Session ${newCompletedSessions} of ${totalSessions}`,
          created_by: user?.id,
        };

        const { error: sessionInsertError } = await supabase
          .from('sessions' as any)
          .insert([sessionData]);

        if (sessionInsertError) {
          console.warn('Error creating session record:', sessionInsertError);
        } else {
          console.log(`Session ${newCompletedSessions} record created in database`);
        }
      }

      // Refresh sessions data first to get latest session statuses
      const { data: updatedSessions, error: sessionsError } = await supabase
        .from('sessions' as any)
        .select('*')
        .eq('created_by', user.id);

      if (!sessionsError && updatedSessions) {
        setSessions(updatedSessions as ServiceSession[]);
        console.log('Sessions data refreshed:', updatedSessions.length, 'sessions');
      }

      // Sync periodic service completed_sessions count with real session data
      await syncPeriodicServiceCounts();

      // Play success sound
      playSound('success');

      toast({
        title: "Success",
        description: isFullyCompleted 
          ? `All sessions completed! Service marked as completed. Session ${newCompletedSessions} recorded in daily reports with payment of ${formatCurrency(service.service_price)}.` 
          : `Session ${newCompletedSessions} completed and recorded in daily reports. Payment of ${formatCurrency(service.service_price)} recorded.`,
      });

      fetchData();
    } catch (error) {
      console.error('Error updating session:', error);
      toast({
        title: "Error",
        description: "Failed to update session",
        variant: "destructive",
      });
    }
  };

  // Create sessions for a periodic service
  const createSessionsForService = async (service: any) => {
    if (!user) return;

    try {
      // Use the new multi-session logic with session_dates array
      if (service.session_dates && Array.isArray(service.session_dates)) {
        const sessionsToCreate = service.session_dates.map((sessionDate: string, index: number) => ({
          periodic_service_id: service.id,
          session_number: index + 1,
          scheduled_date: sessionDate,
          status: 'pending',
          completed_at: null,
          notes: null,
          created_by: user.id,
        }));

        console.log('Creating sessions for service:', {
          serviceId: service.id,
          totalSessions: service.total_sessions,
          sessionDates: service.session_dates,
          sessionsToCreate: sessionsToCreate.length
        });

        if (sessionsToCreate.length > 0) {
          const { error } = await supabase
            .from('sessions' as any)
            .insert(sessionsToCreate);

          if (error) {
            console.warn('Error creating sessions:', error);
            // Don't throw error, just log warning
          } else {
            console.log(`Successfully created ${sessionsToCreate.length} sessions for service ${service.id}`);
          }
        }
      } else {
        // Fallback to old logic for backward compatibility
        console.warn('No session_dates found, using fallback logic');
      const startDate = new Date(service.start_date);
      const endDate = new Date(service.end_date);
      
      let intervalDays = 7; // Default weekly
      if (service.frequency === 'bi-weekly') {
        intervalDays = 14;
      } else if (service.frequency === 'monthly') {
        intervalDays = 30;
      } else if (service.frequency === 'custom' && service.custom_frequency_days) {
        intervalDays = service.custom_frequency_days;
      }
      
      const sessionsToCreate = [];
      let currentDate = new Date(startDate);
      let sessionNumber = 1;
      
      while (currentDate <= endDate && sessionNumber <= service.total_sessions) {
        sessionsToCreate.push({
          periodic_service_id: service.id,
          session_number: sessionNumber,
          scheduled_date: currentDate.toISOString().split('T')[0],
          status: 'pending',
          completed_at: null,
          notes: null,
          created_by: user.id,
        });
        
        currentDate.setDate(currentDate.getDate() + intervalDays);
        sessionNumber++;
      }

      if (sessionsToCreate.length > 0) {
        const { error } = await supabase
          .from('sessions' as any)
          .insert(sessionsToCreate);

        if (error) {
          console.warn('Error creating sessions:', error);
          // Don't throw error, just log warning
          }
        }
      }
    } catch (error) {
      console.warn('Error creating sessions for service:', error);
      // Don't throw error, just log warning
    }
  };

  // Update sessions for an existing service (used when editing)
  const updateSessionsForService = async (serviceId: string, newSessionDates: string[]) => {
    if (!user) return;

    try {
      console.log('Updating sessions for service:', serviceId, 'with dates:', newSessionDates);
      
      // First, delete all existing sessions for this service
      const { error: deleteError } = await supabase
        .from('sessions' as any)
        .delete()
        .eq('periodic_service_id', serviceId);

      if (deleteError) {
        console.error('Error deleting existing sessions:', deleteError);
        throw deleteError;
      }

      // Then create new sessions with the updated dates
      const sessionsToCreate = newSessionDates.map((sessionDate, index) => ({
        periodic_service_id: serviceId,
        session_number: index + 1,
        scheduled_date: sessionDate,
        status: 'pending',
        completed_at: null,
        notes: null,
        created_by: user.id,
      }));

      if (sessionsToCreate.length > 0) {
        const { error: insertError } = await supabase
          .from('sessions' as any)
          .insert(sessionsToCreate);

        if (insertError) {
          console.error('Error creating new sessions:', insertError);
          throw insertError;
        }

        console.log('Successfully updated sessions for service:', serviceId);
      }
    } catch (error) {
      console.error('Error updating sessions for service:', error);
      throw error;
    }
  };

  // Sync periodic service completed_sessions counts with real session data
  const syncPeriodicServiceCounts = async () => {
    if (!user) return;

    try {
      // Get all periodic services with their data
      const { data: services, error: servicesError } = await supabase
        .from('periodic_services' as any)
        .select('id, session_dates, total_sessions')
        .eq('created_by', user.id);

      if (servicesError) throw servicesError;

      // Update each service's completed_sessions count and next_appointment
      for (const service of services || []) {
        const serviceSessions = sessions.filter(s => s.periodic_service_id === service.id);
        const completedCount = serviceSessions.filter(s => s.status === 'completed').length;
        
        // Calculate next appointment
        const nextAppointment = calculateNextSessionAppointment(service as PeriodicService);
        
        const updateData: any = {
          completed_sessions: completedCount,
          next_appointment: nextAppointment,
        };

        // If all sessions are completed, mark as completed
        if (completedCount >= (service.total_sessions || 4)) {
          updateData.status = 'completed';
        }

        await supabase
          .from('periodic_services' as any)
          .update(updateData)
          .eq('id', service.id);
          
        console.log(`Synced service ${service.id}: ${completedCount} completed, next appointment: ${nextAppointment}`);
      }
    } catch (error) {
      console.warn('Error syncing periodic service counts:', error);
      // Don't throw error, just log warning
    }
  };

  // Handle customer click to filter sessions
  const handleCustomerClick = (customerId: string) => {
    setSelectedCustomerForSessions(customerId);
    setSelectedTab("sessions");
  };

  // Calculate time remaining until next session
  const calculateTimeRemaining = (nextAppointment: string): {timeLeft: string, isActive: boolean} => {
    const now = new Date();
    const nextDate = new Date(nextAppointment);
    const timeDiff = nextDate.getTime() - now.getTime();
    
    if (timeDiff <= 0) {
      return { timeLeft: "Due Now", isActive: true };
    }
    
    const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
    
    let timeLeft = "";
    if (days > 0) {
      timeLeft = `${days}d ${hours}h ${minutes}m`;
    } else if (hours > 0) {
      timeLeft = `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      timeLeft = `${minutes}m ${seconds}s`;
    } else {
      timeLeft = `${seconds}s`;
    }
    
    return { timeLeft, isActive: timeDiff <= 0 };
  };

  // Update all countdowns
  const updateCountdowns = () => {
    const newCountdowns: {[key: string]: {timeLeft: string, isActive: boolean}} = {};
    
    periodicServices.forEach(service => {
      if (service.status === 'active') {
        const nextAppointment = calculateNextSessionAppointment(service);
        const countdown = calculateTimeRemaining(nextAppointment);
        newCountdowns[service.id] = countdown;
      }
    });
    
    setCountdowns(newCountdowns);
  };

  // Start countdown timer
  const startCountdownTimer = () => {
    if (countdownInterval) return; // Already running
    
    // Update immediately
    updateCountdowns();
    
    // Set up interval to update every second
    const interval = setInterval(() => {
      updateCountdowns();
    }, 1000);
    
    setCountdownInterval(interval);
  };

  // Stop countdown timer
  const stopCountdownTimer = () => {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      setCountdownInterval(null);
    }
  };

  // Play alert bell sound repeatedly
  const playAlertBell = () => {
    try {
      const audio = new Audio('/assets/sounds/alert-bell-sound.wav');
      audio.volume = 0.7;
      audio.currentTime = 0;
      audio.play().catch(error => {
        console.warn('Could not play alert bell sound:', error);
      });
    } catch (error) {
      console.warn('Error playing alert bell sound:', error);
    }
  };

  // Start alert bell sound loop
  const startAlertBell = () => {
    if (alertSoundInterval) return; // Already playing
    
    // Play immediately
    playAlertBell();
    
    // Set up interval to play every 3 seconds
    const interval = setInterval(() => {
      playAlertBell();
    }, 3000);
    
    setAlertSoundInterval(interval);
  };

  // Stop alert bell sound loop
  const stopAlertBell = () => {
    if (alertSoundInterval) {
      clearInterval(alertSoundInterval);
      setAlertSoundInterval(null);
    }
  };

  // Check for due sessions and start alert if needed
  const checkForDueSessions = () => {
    const today = new Date();
    const dueSessionsList: any[] = [];
    
    periodicServices.forEach(service => {
      if (service.status === 'active') {
        const countdown = countdowns[service.id];
        
        // Check if session is due now or overdue
        if (countdown && countdown.isActive) {
          const serviceSessions = sessions.filter(s => s.periodic_service_id === service.id);
          const pendingSessions = serviceSessions.filter(s => s.status === 'pending');
          
          // Find the session that should be happening now or is overdue
          const dueSession = pendingSessions.find(session => {
            const sessionDate = new Date(session.scheduled_date);
            const sessionTimeDiff = sessionDate.getTime() - today.getTime();
            return sessionTimeDiff <= 0;
          });
          
          if (dueSession) {
            const timeOverdue = Math.abs(new Date(service.next_appointment).getTime() - today.getTime());
            const daysOverdue = Math.floor(timeOverdue / (1000 * 60 * 60 * 24));
            const hoursOverdue = Math.floor((timeOverdue % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutesOverdue = Math.floor((timeOverdue % (1000 * 60 * 60)) / (1000 * 60));
            
            dueSessionsList.push({
              ...dueSession,
              service: service,
              customer: service.customer,
              daysOverdue: daysOverdue,
              hoursOverdue: hoursOverdue,
              minutesOverdue: minutesOverdue,
              timeOverdue: countdown.timeLeft
            });
          }
        }
      }
    });
    
    setDueSessions(dueSessionsList);
    
    // Check for due reminders
    const dueReminderServices = checkForDueReminders();
    setDueReminders(dueReminderServices);
    
    // Start alert if there are due sessions or due reminders
    if (dueSessionsList.length > 0 || dueReminderServices.length > 0) {
      setShowAlertModal(true);
      startAlertBell();
    } else {
      stopAlertBell();
      setShowAlertModal(false);
    }
  };

  // Check for due reminders (services overdue by specified months)
  const checkForDueReminders = () => {
    const today = new Date();
    const dueReminderServices: PeriodicService[] = [];
    
    periodicServices.forEach(service => {
      if (service.status === 'active' && service.next_appointment) {
        const dueDate = new Date(service.next_appointment);
        const reminderMonths = service.due_reminder_months || 1;
        const reminderDate = new Date(dueDate);
        reminderDate.setMonth(reminderDate.getMonth() + reminderMonths);
        
        // Check if today is past the reminder date and service is not already in reminder state
        if (today >= reminderDate && !service.is_due_reminder_active) {
          dueReminderServices.push(service);
        }
      }
    });
    
    return dueReminderServices;
  };

  // Play sound effect
  const playSound = (soundType: 'success' | 'delete') => {
    try {
      let soundFile = '';
      if (soundType === 'success') {
        soundFile = '/assets/sounds/success-beep-2.wav';
      } else if (soundType === 'delete') {
        soundFile = '/assets/sounds/deleting-sound.wav';
      }
      
      
      // Create new audio element each time to ensure fresh start
      const audio = new Audio();
      audio.src = soundFile;
      audio.volume = 0.8;
      audio.preload = 'auto';
      audio.currentTime = 0; // Force start from beginning
      
      // Add event listeners for debugging
      audio.addEventListener('error', (e) => console.error('Sound error:', e));
      
      // Set up automatic stop after 2 seconds (shorter duration)
      const stopTimer = setTimeout(() => {
        if (!audio.paused) {
          audio.pause();
          audio.currentTime = 0;
        }
      }, 2000);
      
      // Clear timer when sound ends naturally
      audio.addEventListener('ended', () => {
        clearTimeout(stopTimer);
      });
      
      // Force load and play from start
      audio.load(); // Reload the audio source
      audio.currentTime = 0; // Ensure start from beginning
      
      // Try to play the sound
      const playPromise = audio.play();
      
      if (playPromise !== undefined) {
        playPromise.then(() => {
        }).catch(error => {
          console.warn(`Could not play ${soundType} sound:`, error);
          clearTimeout(stopTimer); // Clear timer if play fails
          
          // Try alternative approach with different audio element
          try {
            const audio2 = new Audio(soundFile);
            audio2.volume = 0.8;
            audio2.currentTime = 0;
            audio2.load();
            audio2.play();
            
            // Set up timer for fallback audio too
            setTimeout(() => {
              if (!audio2.paused) {
                audio2.pause();
                audio2.currentTime = 0;
              }
            }, 2000);
          } catch (fallbackError) {
            console.warn('Fallback sound play also failed:', fallbackError);
          }
        });
      }
    } catch (error) {
      console.warn(`Error loading ${soundType} sound:`, error);
    }
  };

  // Update session status
  const updateSessionStatus = async (sessionId: string, status: 'completed' | 'missed' | 'cancelled', notes?: string) => {
    try {
      if (!user) return;

      // Check if this is a generated session ID (starts with 'session-')
      if (sessionId.startsWith('session-')) {
        // This is a generated session, we need to create it in the database first
        const serviceId = sessionId.split('-')[1];
        const sessionNumber = parseInt(sessionId.split('-')[2]);
        
        // Find the service to get session details
        const service = periodicServices.find(s => s.id === serviceId);
        if (!service) {
          throw new Error('Service not found');
        }

        // Calculate the scheduled date for this session
        const startDate = new Date(service.start_date);
        let intervalDays = 7;
        if (service.frequency === 'bi-weekly') {
          intervalDays = 14;
        } else if (service.frequency === 'monthly') {
          intervalDays = 30;
        } else if (service.frequency === 'custom' && service.custom_frequency_days) {
          intervalDays = service.custom_frequency_days;
        }

        const scheduledDate = new Date(startDate);
        scheduledDate.setDate(scheduledDate.getDate() + (intervalDays * (sessionNumber - 1)));

        // Create the session in the database
        const { error: insertError } = await supabase
          .from('sessions' as any)
          .insert([{
            periodic_service_id: serviceId,
            session_number: sessionNumber,
            scheduled_date: scheduledDate.toISOString().split('T')[0],
            status: status,
            completed_at: status === 'completed' ? new Date().toISOString() : null,
            notes: notes || null,
            created_by: user.id,
          }]);

        if (insertError) throw insertError;
      } else {
        // This is an existing session in the database, update it
        const updateData: any = {
          status: status,
          updated_at: new Date().toISOString(),
        };

        if (status === 'completed') {
          updateData.completed_at = new Date().toISOString();
        } else {
          updateData.completed_at = null;
        }

        if (notes !== undefined) {
          updateData.notes = notes;
        }

        const { error: updateError } = await supabase
          .from('sessions' as any)
          .update(updateData)
          .eq('id', sessionId);

        if (updateError) throw updateError;
      }

      // Play appropriate sound effect
      if (status === 'completed') {
        playSound('success');
      } else if (status === 'missed') {
        playSound('delete');
      }

      toast({
        title: "Success",
        description: `Session marked as ${status}`,
      });

      // If completing a session, also create service record for daily reports
      if (status === 'completed') {
        // Find the service for this session
        let service: PeriodicService | undefined;
        
        if (sessionId.startsWith('session-')) {
          const serviceId = sessionId.split('-')[1];
          service = periodicServices.find(s => s.id === serviceId);
        } else {
          const session = sessions.find(s => s.id === sessionId);
          if (session) {
            service = periodicServices.find(s => s.id === session.periodic_service_id);
          }
        }

        if (service) {
          // Calculate session numbers
          const serviceSessions = sessions.filter(s => s.periodic_service_id === service.id);
          const completedSessions = serviceSessions.filter(s => s.status === 'completed').length;
          const totalSessions = service.total_sessions || 4;
          const newCompletedSessions = completedSessions + 1;

          // Create a service record for this session in daily reports
          const sessionServiceData = {
            customer_id: service.customer_id,
            service_name: `${service.service_name} - Session ${newCompletedSessions}/${totalSessions}`,
            service_category: service.service_category,
            service_price: service.service_price,
            staff_member_id: service.assigned_staff_id || service.workers?.id || null,
            status: 'completed',
            date_time: new Date().toISOString(),
            notes: `Periodic service session ${newCompletedSessions} of ${totalSessions} - ${service.notes || ''}`,
            commission_rate: service.commission_rate || service.workers?.commission_rate || 0,
            created_by: user?.id,
            payment_type: 'cash',
            payment_status: 'completed',
            payment_date: new Date().toISOString(),
            payment_amount: service.service_price,
          };

          console.log('Creating session service record from individual session completion:', sessionServiceData);

          // Create the service record
          const { data: newService, error: serviceInsertError } = await supabase
            .from('services' as any)
            .insert([sessionServiceData])
            .select()
            .single();

          if (serviceInsertError) {
            console.error('Service creation failed:', serviceInsertError);
            // Don't throw error, just log warning
          } else {
            console.log('Session service created successfully:', newService);
          }

          // Create payment record
          const paymentData = {
            customer_id: service.customer_id,
            amount: service.service_price,
            payment_type: 'session_payment',
            payment_method: 'cash',
            description: `Session ${newCompletedSessions} payment for ${service.service_name}`,
            service_id: service.id,
            session_number: newCompletedSessions,
            created_by: user?.id,
            created_at: new Date().toISOString(),
          };

          const { error: paymentError } = await supabase
            .from('payments' as any)
            .insert([paymentData]);

          if (paymentError) {
            console.error('Payment creation failed:', paymentError);
            // Don't throw error, just log warning
          } else {
            console.log('Payment record created successfully');
          }

          // Update the periodic service's next appointment
          const nextAppointment = calculateNextSessionAppointment(service);
          const isFullyCompleted = newCompletedSessions >= totalSessions;

          const updateData: any = {
            next_appointment: nextAppointment,
            last_appointment: service.next_appointment,
          };

          if (isFullyCompleted) {
            updateData.status = 'completed';
          }

          const { error: serviceError } = await supabase
            .from('periodic_services' as any)
            .update(updateData)
            .eq('id', service.id);

          if (serviceError) {
            console.error('Error updating periodic service:', serviceError);
          }
        }
      }

      // Refresh sessions data first to get latest session statuses
      const { data: updatedSessions, error: sessionsError } = await supabase
        .from('sessions' as any)
        .select('*')
        .eq('created_by', user.id);

      if (!sessionsError && updatedSessions) {
        setSessions(updatedSessions as ServiceSession[]);
        console.log('Sessions data refreshed:', updatedSessions.length, 'sessions');
      }

      // Sync periodic service completed_sessions count with real session data
      await syncPeriodicServiceCounts();

      // Refresh data to show updated status
      fetchData();
    } catch (error) {
      console.error('Error updating session status:', error);
      toast({
        title: "Error",
        description: "Failed to update session status",
        variant: "destructive",
      });
    }
  };

  // Pause/Resume periodic service
  const toggleServiceStatus = async (service: PeriodicService) => {
    try {
      const newStatus = service.status === 'active' ? 'paused' : 'active';
      
      console.log('Updating service status:', {
        serviceId: service.id,
        currentStatus: service.status,
        newStatus: newStatus,
        serviceName: service.service_name
      });
      
      const { data, error } = await supabase
        .from('periodic_services' as any)
        .update({ status: newStatus })
        .eq('id', service.id)
        .select();

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      console.log('Update successful:', data);

      toast({
        title: "Success",
        description: `Service ${newStatus === 'paused' ? 'paused' : 'resumed'} successfully`,
      });

      fetchData();
    } catch (error) {
      console.error('Error updating service status:', error);
      toast({
        title: "Error",
        description: `Failed to update service status: ${error.message || 'Unknown error'}`,
        variant: "destructive",
      });
    }
  };

  // Filter services based on selected tab
  const filteredServices = periodicServices.filter(service => {
    const matchesSearch = service.service_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         service.customer?.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    switch (selectedTab) {
      case 'active': {
        return service.status === 'active' && matchesSearch;
      }
      case 'upcoming': {
        const nextAppointment = calculateNextSessionAppointment(service);
        const nextDate = new Date(nextAppointment);
        const today = new Date();
        const daysUntil = Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return service.status === 'active' && daysUntil <= service.reminder_days_before && matchesSearch;
      }
      case 'completed': {
        return service.status === 'completed' && matchesSearch;
      }
      case 'paused': {
        return service.status === 'paused' && matchesSearch;
      }
      default: {
        return matchesSearch;
      }
    }
  });

  // Get status badge color
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'paused':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'completed':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Mobile layout
  if (isMobile) {
    return (
      <MobilePeriodicServicesLayout
        periodicServices={periodicServices}
        filteredServices={periodicServices.filter(service => 
          service.service_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          service.customer?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          service.service_category.toLowerCase().includes(searchQuery.toLowerCase())
        )}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        openDialog={openDialog}
        handleEdit={editService}
        handleDelete={(service) => deleteService(service.id)}
        handlePauseResume={pauseResumeService}
        handleComplete={completeService}
        handleCancel={cancelService}
        fetchData={fetchData}
        getStatusBadge={(service) => (
          <Badge variant={service.status === 'active' ? 'default' : 'secondary'}>
            {service.status}
          </Badge>
        )}
        getFrequencyBadge={(frequency) => (
          <Badge variant="outline" className="text-xs">
            {frequency}
          </Badge>
        )}
        totalRevenue={periodicServices.reduce((total, service) => total + service.service_price, 0)}
        activeServices={periodicServices.filter(s => s.status === 'active').length}
        completedServices={periodicServices.filter(s => s.status === 'completed').length}
        totalServices={periodicServices.length}
        isDialogOpen={isDialogOpen}
        setIsDialogOpen={setIsDialogOpen}
        editingService={editingService}
        setEditingService={setEditingService}
        formData={formData}
        setFormData={setFormData}
        resetForm={resetForm}
        handleSubmit={handleSubmitInternal}
        customers={customers}
        serviceTemplates={serviceTemplates}
        workers={workers}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">Periodic Services</h1>
          <p className="text-dark-gray mt-1">
            Manage recurring services with automatic scheduling and reminders
          </p>
        </div>
        <div className="flex gap-3">
          <Button 
            onClick={() => setShowCalendar(!showCalendar)} 
            variant={showCalendar ? "default" : "outline"}
            className={`
              shadow-lg transition-all duration-200
              ${showCalendar 
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white border-0' 
                : 'bg-white border-2 border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300'
              }
            `}
          >
            <Calendar className="h-4 w-4 mr-2" />
            {showCalendar ? 'Hide Calendar' : 'Show Calendar'}
          </Button>
          <Button 
            onClick={() => openDialog()} 
            className="bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground shadow-lg border-0 transition-all duration-200"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Periodic Service
          </Button>
        </div>
      </div>


      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-primary">Total Services</p>
                <p className="text-2xl font-bold text-primary">{periodicServices.length}</p>
              </div>
              <Repeat className="h-8 w-8 text-primary/60" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-700">Active Services</p>
                <p className="text-2xl font-bold text-green-800">
                  {periodicServices.filter(s => s.status === 'active').length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-yellow-700">Upcoming</p>
                <p className="text-2xl font-bold text-yellow-800">
                  {periodicServices.filter(s => {
                    const nextAppointment = calculateNextSessionAppointment(s);
                    const nextDate = new Date(nextAppointment);
                    const today = new Date();
                    const daysUntil = Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                    return s.status === 'active' && daysUntil <= s.reminder_days_before;
                  }).length}
                </p>
              </div>
              <Bell className="h-8 w-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-700">Completed Sessions</p>
                <p className="text-2xl font-bold text-blue-800">
                  {sessions.filter(s => s.status === 'completed').length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Calendar View */}
      {showCalendar && (
        <AppointmentCalendar
          services={periodicServices}
          sessions={sessions}
          onServiceClick={(service) => {
            setEditingService(service);
            setIsDialogOpen(true);
          }}
          onDateClick={(date) => {
            setFormData(prev => ({
              ...prev,
              first_appointment_date: date.toISOString().split('T')[0]
            }));
            setIsDialogOpen(true);
          }}
        />
      )}

      {/* Search and Filters */}
      <Card className="bg-gradient-to-r from-pure-white to-primary/5 border-primary/10">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-medium-gray h-4 w-4" />
                <Input
                  placeholder="Search services or customers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 border-2 border-primary/20 focus:border-primary focus:ring-primary"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={selectedTab} onValueChange={setSelectedTab} className="w-full">
        <TabsList className="grid w-full grid-cols-6 bg-gradient-to-r from-primary/10 to-accent/10 border-2 border-primary/20 shadow-lg">
          <TabsTrigger 
            value="all" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold"
          >
            All Services
          </TabsTrigger>
          <TabsTrigger 
            value="active" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold"
          >
            Active
          </TabsTrigger>
          <TabsTrigger 
            value="upcoming" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold"
          >
            Upcoming
          </TabsTrigger>
          <TabsTrigger 
            value="completed" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold"
          >
            Completed
          </TabsTrigger>
          <TabsTrigger 
            value="paused" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold"
          >
            Paused
          </TabsTrigger>
          <TabsTrigger 
            value="sessions" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold"
          >
            Sessions
          </TabsTrigger>
        </TabsList>

        <TabsContent value={selectedTab} className="mt-6">
          <Card className="bg-gradient-to-br from-pure-white to-primary/5 border-primary/10 shadow-lg">
            <CardContent className="p-0">
              {databaseSetupRequired ? (
                <div className="text-center py-12">
                  <AlertTriangle className="h-12 w-12 text-yellow-600 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">Database Setup Required</h3>
                  <p className="text-medium-gray mb-4 max-w-md mx-auto">
                    The periodic services database table needs to be created first. Please follow the setup instructions.
                  </p>
                  <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4 max-w-md mx-auto">
                    <p className="text-sm text-yellow-800 font-medium mb-2">Setup Instructions:</p>
                    <ol className="text-xs text-yellow-700 text-left space-y-1">
                      <li>1. Go to your Supabase dashboard</li>
                      <li>2. Navigate to SQL Editor</li>
                      <li>3. Run the script from create-periodic-services-table.sql</li>
                      <li>4. Refresh this page</li>
                    </ol>
                  </div>
                  <Button 
                    onClick={() => {
                      setDatabaseSetupRequired(false);
                      fetchData();
                    }} 
                    className="bg-primary hover:bg-primary/90 mt-4"
                  >
                    <Repeat className="h-4 w-4 mr-2" />
                    Retry After Setup
                  </Button>
                </div>
              ) : isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                    <p className="text-medium-gray mt-2">Loading periodic services...</p>
                  </div>
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="text-center py-12">
                  <Repeat className="h-12 w-12 text-medium-gray mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">No periodic services found</h3>
                  <p className="text-medium-gray mb-4">
                    {searchQuery ? "Try adjusting your search criteria" : "Get started by creating your first periodic service"}
                  </p>
                  {!searchQuery && (
                    <Button onClick={() => openDialog()} className="bg-primary hover:bg-primary/90">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Periodic Service
                    </Button>
                  )}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-primary/5 border-primary/20">
                      <TableHead className="text-primary font-semibold">Customer</TableHead>
                      <TableHead className="text-primary font-semibold">Service</TableHead>
                      <TableHead className="text-primary font-semibold">Price</TableHead>
                      <TableHead className="text-primary font-semibold">Commission</TableHead>
                      <TableHead className="text-primary font-semibold">Frequency</TableHead>
                      <TableHead className="text-primary font-semibold">Progress</TableHead>
                      <TableHead className="text-primary font-semibold">Next Appointment</TableHead>
                      <TableHead className="text-primary font-semibold">Status</TableHead>
                      <TableHead className="text-primary font-semibold">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredServices.map((service) => {
                      // Calculate real progress based on actual session data
                      const serviceSessions = sessions.filter(s => s.periodic_service_id === service.id);
                      const completedSessions = serviceSessions.filter(s => s.status === 'completed').length;
                      const totalSessions = serviceSessions.length > 0 ? serviceSessions.length : service.total_sessions;
                      const progressPercentage = totalSessions > 0 
                        ? (completedSessions / totalSessions) * 100 
                        : 0;
                      const nextAppointment = calculateNextSessionAppointment(service);
                      const nextDate = new Date(nextAppointment);
                      const today = new Date();
                      const daysUntil = Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                      const isUpcoming = daysUntil <= service.reminder_days_before && service.status === 'active';

                      return (
                        <TableRow 
                          key={service.id} 
                          className={`hover:bg-primary/5 transition-colors duration-150 ${
                            isUpcoming ? 'bg-yellow-50 border-yellow-200' : ''
                          }`}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-primary" />
                              <div>
                                <button
                                  onClick={() => handleCustomerClick(service.customer_id)}
                                  className="font-medium text-primary hover:text-primary/80 hover:underline transition-colors duration-150 text-left"
                                  title="View sessions for this customer"
                                >
                                  {service.customer?.name || 
                                   customers.find(c => c.id === service.customer_id)?.name || 
                                   'Unknown Customer'}
                                </button>
                                {(service.customer?.phone || customers.find(c => c.id === service.customer_id)?.phone) && (
                                  <p className="text-xs text-medium-gray">
                                    {service.customer?.phone || customers.find(c => c.id === service.customer_id)?.phone}
                                  </p>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-medium text-dark-gray">{service.service_name}</p>
                                {service.is_due_reminder_active && (
                                  <div className="flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium">
                                    <Bell className="h-3 w-3 animate-pulse" />
                                    Overdue
                                  </div>
                                )}
                              </div>
                              <p className="text-sm text-medium-gray">{service.service_category}</p>
                              {service.is_due_reminder_active && service.original_due_date && (
                                <p className="text-xs text-orange-600">
                                  Due: {new Date(service.original_due_date).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <DollarSign className="h-4 w-4 text-accent" />
                              <span className="font-bold text-accent">{formatCurrency(service.service_price)}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <TrendingUp className="h-4 w-4 text-green-600" />
                              <div className="text-sm">
                                <div className="font-medium text-green-600">
                                  {(() => {
                                    // Use the workers relationship data directly
                                    const workerCommissionRate = service.workers?.commission_rate ?? 0;
                                    const commissionRate = service.commission_rate ?? workerCommissionRate;
                                    const commissionAmount = (service.service_price * commissionRate) / 100;
                                    
                                    
                                    return formatCurrency(commissionAmount);
                                  })()}
                                </div>
                                <div className="text-gray-500">
                                  {(() => {
                                    const workerCommissionRate = service.workers?.commission_rate ?? 0;
                                    const commissionRate = service.commission_rate ?? workerCommissionRate;
                                    return `(${commissionRate}%)`;
                                  })()}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Repeat className="h-4 w-4 text-accent" />
                              <span className="text-sm font-medium text-dark-gray">
                                {service.frequency === 'custom' 
                                  ? `Every ${service.custom_frequency_days} days`
                                  : service.frequency.charAt(0).toUpperCase() + service.frequency.slice(1)
                                }
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-medium-gray">
                                  {completedSessions}/{totalSessions}
                                </span>
                                <span className="text-primary font-semibold">
                                  {Math.round(progressPercentage)}%
                                </span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-primary h-2 rounded-full transition-all duration-300"
                                  style={{ width: `${progressPercentage}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4 text-medium-gray" />
                              <div>
                                <p className="text-sm font-medium text-dark-gray">
                                  {new Date(calculateNextSessionAppointment(service)).toLocaleDateString()}
                                </p>
                                {countdowns[service.id] && (
                                  <div className={`text-xs font-semibold ${
                                    countdowns[service.id].isActive 
                                      ? 'text-red-600 animate-pulse' 
                                      : 'text-primary'
                                  }`}>
                                    {countdowns[service.id].isActive ? (
                                      <span className="flex items-center gap-1">
                                        <Bell className="h-3 w-3" />
                                        {countdowns[service.id].timeLeft}
                                      </span>
                                    ) : (
                                      countdowns[service.id].timeLeft
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={getStatusBadgeColor(service.status)}>
                              {service.status.charAt(0).toUpperCase() + service.status.slice(1)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleCustomerClick(service.customer_id)}
                                className="text-accent border-accent/30 hover:bg-accent/10"
                                title="View sessions for this customer"
                              >
                                <Calendar className="h-4 w-4" />
                              </Button>
                              {service.status === 'active' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => markSessionCompleted(service)}
                                  className="text-green-600 border-green-300 hover:bg-green-50"
                                  title="Mark session as completed"
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                              )}
                              {(service.status === 'active' || service.status === 'paused') && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => toggleServiceStatus(service)}
                                  className={service.status === 'active' 
                                    ? "text-yellow-600 border-yellow-300 hover:bg-yellow-50" 
                                    : "text-blue-600 border-blue-300 hover:bg-blue-50"
                                  }
                                  title={service.status === 'active' ? "Pause service" : "Resume service"}
                                >
                                  {service.status === 'active' ? (
                                    <Clock className="h-4 w-4" />
                                  ) : (
                                    <Play className="h-4 w-4" />
                                  )}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openDialog(service)}
                                className="text-primary border-primary/20 hover:bg-primary/10"
                                title="Edit service"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => deleteService(service.id)}
                                className="text-red-600 border-red-300 hover:bg-red-50"
                                title="Delete service"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Sessions Tab Content */}
        <TabsContent value="sessions" className="mt-6">
          <Card className="bg-gradient-to-br from-pure-white to-primary/5 border-primary/10 shadow-lg">
            <CardHeader>
              <CardTitle className="text-primary flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Session Tracking
              </CardTitle>
              <CardDescription>
                Track individual sessions for each periodic service
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Customer Filter for Sessions */}
              <div className="mb-6">
                <div className="flex items-center gap-4">
                  <Label htmlFor="customer-filter" className="text-sm font-medium text-primary">
                    Filter by Customer:
                  </Label>
                  <Select value={selectedCustomerForSessions} onValueChange={setSelectedCustomerForSessions}>
                    <SelectTrigger className="w-64 border-2 border-primary/20 focus:border-primary">
                      <SelectValue placeholder="Select a customer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Customers</SelectItem>
                      {customers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedCustomerForSessions !== "all" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCustomerForSessions("all")}
                      className="text-medium-gray hover:text-primary"
                    >
                      <X className="h-4 w-4 mr-1" />
                      Clear Filter
                    </Button>
                  )}
                </div>
              </div>
              {periodicServices.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="h-12 w-12 text-medium-gray mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-dark-gray mb-2">No periodic services found</h3>
                  <p className="text-medium-gray mb-4">
                    Create a periodic service to start tracking sessions
                  </p>
                  <Button onClick={() => openDialog()} className="bg-primary hover:bg-primary/90">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Periodic Service
                  </Button>
                </div>
              ) : (
                (() => {
                const filteredServices = periodicServices.filter(service => 
                  selectedCustomerForSessions === "all" || 
                  service.customer_id === selectedCustomerForSessions
                );

                if (filteredServices.length === 0 && selectedCustomerForSessions !== "all") {
                  const selectedCustomer = customers.find(c => c.id === selectedCustomerForSessions);
                  return (
                    <div className="text-center py-12">
                      <User className="h-12 w-12 text-medium-gray mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-dark-gray mb-2">
                        No periodic services found for {selectedCustomer?.name}
                      </h3>
                      <p className="text-medium-gray mb-4">
                        This customer doesn't have any periodic services yet
                      </p>
                      <Button 
                        onClick={() => setSelectedCustomerForSessions("all")}
                        variant="outline"
                        className="border-primary/30 text-primary hover:bg-primary/10"
                      >
                        View All Customers
                      </Button>
                    </div>
                  );
                }

                return (
                  <div className="space-y-6">
                    {filteredServices.map((service) => {
                    const sessions = generateSessions(service);
                    const completedSessions = sessions.filter(s => s.status === 'completed').length;
                    const missedSessions = sessions.filter(s => s.status === 'missed').length;
                    const pendingSessions = sessions.filter(s => s.status === 'pending').length;

                    return (
                      <Card key={service.id} className="border-primary/20">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <CardTitle className="text-lg text-primary">
                                  {service.customer?.name} - {service.service_name}
                                </CardTitle>
                                {service.is_due_reminder_active && (
                                  <div className="flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium">
                                    <Bell className="h-3 w-3 animate-pulse" />
                                    Overdue
                                  </div>
                                )}
                              </div>
                              <CardDescription>
                                {service.frequency === 'custom' 
                                  ? `Every ${service.custom_frequency_days} days`
                                  : service.frequency.charAt(0).toUpperCase() + service.frequency.slice(1)
                                } • {service.total_sessions} total sessions
                              </CardDescription>
                              {service.is_due_reminder_active && service.original_due_date && (
                                <p className="text-xs text-orange-600 mt-1">
                                  Due: {new Date(service.original_due_date).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Badge className="bg-green-100 text-green-800 border-green-200">
                                {completedSessions} Completed
                              </Badge>
                              <Badge className="bg-red-100 text-red-800 border-red-200">
                                {missedSessions} Missed
                              </Badge>
                              <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
                                {pendingSessions} Pending
                              </Badge>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            {sessions.map((session) => (
                              <div 
                                key={session.id}
                                className={`flex items-center justify-between p-3 rounded-lg border-2 transition-all duration-200 ${
                                  session.status === 'completed' 
                                    ? 'bg-green-50 border-green-200' 
                                    : session.status === 'missed'
                                    ? 'bg-red-50 border-red-200'
                                    : 'bg-yellow-50 border-yellow-200'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className={`w-3 h-3 rounded-full ${
                                    session.status === 'completed' 
                                      ? 'bg-green-500' 
                                      : session.status === 'missed'
                                      ? 'bg-red-500'
                                      : 'bg-yellow-500'
                                  }`} />
                                  <div>
                                    <p className="font-medium text-dark-gray">
                                      Session {session.session_number}
                                    </p>
                                    <p className="text-sm text-medium-gray">
                                      {new Date(session.scheduled_date).toLocaleDateString()}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge className={
                                    session.status === 'completed' 
                                      ? 'bg-green-100 text-green-800 border-green-200' 
                                      : session.status === 'missed'
                                      ? 'bg-red-100 text-red-800 border-red-200'
                                      : 'bg-yellow-100 text-yellow-800 border-yellow-200'
                                  }>
                                    {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                                  </Badge>
                                  {session.status === 'pending' && (
                                    <div className="flex gap-1">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => updateSessionStatus(session.id, 'completed')}
                                        className="text-green-600 border-green-300 hover:bg-green-50 h-8 px-2"
                                        title="Mark as completed"
                                      >
                                        <CheckCircle className="h-3 w-3" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => updateSessionStatus(session.id, 'missed')}
                                        className="text-red-600 border-red-300 hover:bg-red-50 h-8 px-2"
                                        title="Mark as missed"
                                      >
                                        <XCircle className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                  </div>
                );
                })()
              )}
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
                      {editingService ? "Edit Periodic Service" : "Add Periodic Service"}
                    </h2>
                    <p className="text-dark-gray font-medium mt-1">
                      {editingService ? "Update periodic service information" : "Create a new recurring service"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsDialogOpen(false);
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
                  {/* Customer Selection Card */}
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
                          <div className="relative">
                            <Input
                              placeholder="Search customers by name or email..."
                              value={customerSearchQuery}
                              onChange={(e) => {
                                setCustomerSearchQuery(e.target.value);
                                // Clear selected customer when user types
                                if (formData.customer_id) {
                                  setFormData(prev => ({ ...prev, customer_id: "" }));
                                }
                              }}
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11 pr-8"
                            />
                            {customerSearchQuery && !formData.customer_id && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setCustomerSearchQuery("")}
                                className="absolute right-1 top-1/2 transform -translate-y-1/2 text-medium-gray hover:text-dark-gray h-6 w-6 p-0"
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            )}
                            
                            {customerSearchQuery && !formData.customer_id && (
                              <div className="absolute z-50 w-full mt-1 bg-pure-white border-2 border-primary/20 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                {(() => {
                                  const filteredCustomers = customers.filter(customer => 
                                    customer.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                                    (customer.email && customer.email.toLowerCase().includes(customerSearchQuery.toLowerCase()))
                                  );
                                  
                                  if (filteredCustomers.length === 0) {
                                    return (
                                      <div className="px-4 py-3 text-center text-medium-gray">
                                        No customers found matching "{customerSearchQuery}"
                                      </div>
                                    );
                                  }
                                  
                                  return filteredCustomers.map((customer) => (
                                    <div
                                      key={customer.id}
                                      onClick={() => {
                                        setFormData(prev => ({ ...prev, customer_id: customer.id }));
                                        setCustomerSearchQuery(customer.name);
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
                                  ));
                                })()}
                              </div>
                            )}
                            
                            {formData.customer_id && (
                              <div className="mt-2 p-3 bg-primary/10 border-2 border-primary/20 rounded-lg flex items-center justify-between">
                                <p className="text-sm text-dark-gray">
                                  <span className="font-semibold">Selected:</span> {
                                    customers.find(c => c.id === formData.customer_id)?.name || 'Unknown Customer'
                                  }
                                </p>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setFormData(prev => ({ ...prev, customer_id: "" }));
                                    setCustomerSearchQuery("");
                                  }}
                                  className="text-primary hover:text-primary/80 hover:bg-primary/10 h-6 w-6 p-0"
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="grid gap-2">
                            <Label htmlFor="new_customer_name" className="text-dark-gray font-semibold">Customer Name *</Label>
                            <Input
                              id="new_customer_name"
                              value={newCustomerData.name}
                              onChange={(e) => setNewCustomerData({ ...newCustomerData, name: e.target.value })}
                              placeholder="Enter customer name"
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                            />
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor="new_customer_email" className="text-dark-gray font-semibold">Email</Label>
                            <Input
                              id="new_customer_email"
                              type="email"
                              value={newCustomerData.email}
                              onChange={(e) => setNewCustomerData({ ...newCustomerData, email: e.target.value })}
                              placeholder="Enter email address"
                              className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                            />
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor="new_customer_phone" className="text-dark-gray font-semibold">Phone</Label>
                            <Input
                              id="new_customer_phone"
                              value={newCustomerData.phone}
                              onChange={(e) => setNewCustomerData({ ...newCustomerData, phone: e.target.value })}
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
                      {/* Service Template Selection */}
                      <div className="grid gap-2">
                        <Label htmlFor="service_template" className="text-dark-gray font-semibold">Select Service Template (Optional)</Label>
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
                                      service_duration_minutes: 60,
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
                        <p className="text-xs text-gray-500">
                          Type to search and select a template to auto-fill service details, or enter manually below
                        </p>
                      </div>
                      
                      <div className="grid gap-2">
                        <Label htmlFor="service_name" className="text-dark-gray font-semibold">Service Name *</Label>
                        <Input
                          id="service_name"
                          value={formData.service_name}
                          onChange={(e) => handleInputChange('service_name', e.target.value)}
                          required
                          placeholder="Enter service name"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="service_category" className="text-dark-gray font-semibold">Service Category *</Label>
                        <Input
                          id="service_category"
                          value={formData.service_category}
                          onChange={(e) => handleInputChange('service_category', e.target.value)}
                          required
                          placeholder="e.g., Hair Treatment, Facial, Massage"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="service_price" className="text-dark-gray font-semibold">Service Price *</Label>
                        <Input
                          id="service_price"
                          type="number"
                          step="0.01"
                          value={formData.service_price || ''}
                          onChange={(e) => handleNumberInputChange('service_price', e.target.value)}
                          required
                          placeholder="0.00"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                      </div>
                      
                      <div className="grid gap-2">
                        <Label htmlFor="commission_rate" className="text-dark-gray font-semibold">Commission Rate (%)</Label>
                        <Input
                          id="commission_rate"
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          value={formData.commission_rate ?? ''}
                          onChange={(e) => handleNumberInputChange('commission_rate', e.target.value)}
                          placeholder="0.00"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                        <p className="text-xs text-gray-500">
                          Commission amount: {(() => {
                            // Find the worker's commission rate from the workers array
                            const assignedWorker = workers.find(worker => worker.id === formData.assigned_staff_id);
                            const workerCommissionRate = assignedWorker?.commission_rate ?? 0;
                            const commissionRate = formData.commission_rate ?? workerCommissionRate;
                            return formatCurrency((formData.service_price * commissionRate) / 100);
                          })()}
                        </p>
                      </div>
                      
                      {/* Appointment Scheduling Fields */}
                      <div className="grid gap-2">
                        <Label htmlFor="service_duration" className="text-dark-gray font-semibold">Service Duration (minutes) *</Label>
                        <Input
                          id="service_duration"
                          type="number"
                          min="15"
                          step="15"
                          value={formData.service_duration_minutes || ''}
                          onChange={(e) => handleIntegerInputChange('service_duration_minutes', e.target.value)}
                          required
                          placeholder="60"
                          className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11"
                        />
                      </div>
                      
                      <TimeSlotSelector
                        value={formData.appointment_time}
                        onChange={(time) => handleInputChange('appointment_time', time)}
                        label="Appointment Time *"
                      />
                      
                      <StaffSelector
                        value={formData.assigned_staff_id}
                        onChange={(staffId) => handleInputChange('assigned_staff_id', staffId)}
                        staff={workers}
                        label="Assigned Staff"
                      />
                      
                      {conflictInfo?.hasConflict && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                          <div className="flex items-center gap-2 text-red-800">
                            <AlertTriangle className="h-4 w-4" />
                            <span className="font-medium">Conflict Detected</span>
                          </div>
                          <p className="text-red-700 text-sm mt-1">
                            {formatConflictMessage(conflictInfo)}
                          </p>
                        </div>
                      )}
                      
                      {editingService && (
                        <div className="grid gap-2">
                          <Label htmlFor="service_status" className="text-dark-gray font-semibold">Service Status</Label>
                          <Select 
                            value={editingService.status} 
                            onValueChange={(value: 'active' | 'paused' | 'completed' | 'cancelled') => {
                              // Update the editing service status directly
                              setEditingService({ ...editingService, status: value });
                            }}
                          >
                            <SelectTrigger className="border-2 border-accent/20 focus:border-accent focus:ring-accent h-11">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="paused">Paused</SelectItem>
                              <SelectItem value="completed">Completed</SelectItem>
                              <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Multi-Session Card */}
                  <div className="bg-gradient-to-br from-pure-white to-medium-gray/5 p-6 rounded-xl border-2 border-medium-gray/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-medium-gray/10 p-2 rounded-lg">
                        <Calendar className="h-5 w-5 text-medium-gray" />
                      </div>
                      <h3 className="text-lg font-bold text-medium-gray">Multi-Session Service</h3>
                    </div>
                    <div className="space-y-4">
                      {/* Total Sessions */}
                        <div className="grid gap-2">
                        <Label htmlFor="total_sessions" className="text-dark-gray font-semibold">Total Sessions *</Label>
                          <Input
                          id="total_sessions"
                            type="number"
                            min="1"
                          max="12"
                          value={formData.total_sessions || ''}
                          onChange={(e) => handleIntegerInputChange('total_sessions', e.target.value)}
                            placeholder="4"
                            className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                          />
                                                  <p className="text-xs text-medium-gray">
                          Number of sessions for this service package (e.g., 4 sessions)
                        </p>
                      </div>

                      {/* Session Interval */}
                      <div className="grid gap-2">
                        <Label htmlFor="session_interval_months" className="text-dark-gray font-semibold">Interval Between Sessions (Months) *</Label>
                        <Input
                          id="session_interval_months"
                          type="number"
                          min="1"
                          max="24"
                          value={formData.session_interval_months || ''}
                          onChange={(e) => handleIntegerInputChange('session_interval_months', e.target.value)}
                          placeholder="6"
                          className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                        />
                        <p className="text-xs text-medium-gray">
                          How many months between each session (e.g., 6 months)
                        </p>
                      </div>

                      {/* First Appointment Date */}
                      <div className="grid gap-2">
                        <Label htmlFor="first_appointment_date" className="text-dark-gray font-semibold">First Appointment Date *</Label>
                        <Input
                          id="first_appointment_date"
                          type="date"
                          value={formData.first_appointment_date}
                          onChange={(e) => handleInputChange('first_appointment_date', e.target.value)}
                          className="border-2 border-medium-gray/20 focus:border-medium-gray focus:ring-medium-gray h-11"
                        />
                        <p className="text-xs text-medium-gray">
                          Date of the first session
                        </p>
                      </div>

                      {/* Session Schedule Preview */}
                      {formData.first_appointment_date && formData.total_sessions && formData.session_interval_months && (
                        <div className="mt-4 p-4 bg-gradient-to-r from-primary/10 to-accent/10 border-2 border-primary/20 rounded-lg">
                          <h4 className="font-semibold text-primary mb-2">Session Schedule</h4>
                          <div className="text-sm text-dark-gray space-y-1">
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

                  {/* Dual Alert System Card */}
                  <div className="lg:col-span-2 bg-gradient-to-br from-pure-white to-primary/5 p-6 rounded-xl border-2 border-primary/10 shadow-lg">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="bg-primary/10 p-2 rounded-lg">
                        <Bell className="h-5 w-5 text-primary" />
                      </div>
                      <h3 className="text-lg font-bold text-primary">Dual Alert System</h3>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div className="grid gap-2">
                          <Label htmlFor="early_reminder_months" className="text-dark-gray font-semibold">Early Reminder (Months Before) *</Label>
                          <Input
                            id="early_reminder_months"
                            type="number"
                            min="1"
                            max="12"
                            value={formData.early_reminder_months || ''}
                            onChange={(e) => handleIntegerInputChange('early_reminder_months', e.target.value)}
                            placeholder="2"
                            className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                          />
                          <p className="text-xs text-medium-gray">
                            First alert: How many months before each session (e.g., 2 months)
                          </p>
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="final_reminder_days" className="text-dark-gray font-semibold">Final Reminder (Days Before) *</Label>
                          <Input
                            id="final_reminder_days"
                            type="number"
                            min="1"
                            max="30"
                            value={formData.final_reminder_days || ''}
                            onChange={(e) => handleIntegerInputChange('final_reminder_days', e.target.value)}
                            placeholder="7"
                            className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                          />
                          <p className="text-xs text-medium-gray">
                            Second alert: How many days before each session (e.g., 7 days)
                          </p>
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="due_reminder_months" className="text-dark-gray font-semibold">Due Reminder (Months After) *</Label>
                          <Input
                            id="due_reminder_months"
                            type="number"
                            min="1"
                            max="12"
                            value={formData.due_reminder_months || ''}
                            onChange={(e) => handleIntegerInputChange('due_reminder_months', e.target.value)}
                            placeholder="1"
                            className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
                          />
                          <p className="text-xs text-medium-gray">
                            Overdue alert: How many months after due date to trigger reminder (e.g., 1 month)
                          </p>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <div className="grid gap-2">
                          <Label htmlFor="notes" className="text-dark-gray font-semibold">Notes</Label>
                          <Input
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => handleInputChange('notes', e.target.value)}
                            placeholder="Additional notes about this periodic service"
                            className="border-2 border-primary/20 focus:border-primary focus:ring-primary h-11"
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
                    onClick={() => {
                      setIsDialogOpen(false);
                      setEditingService(null);
                      resetForm();
                    }} 
                    className="border-2 border-primary/20 text-primary hover:bg-primary/10 hover:border-primary/30 w-full sm:w-auto"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold w-full sm:w-auto shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        {editingService ? "Updating..." : "Creating..."}
                      </>
                    ) : (
                      editingService ? "Update Periodic Service" : "Create Periodic Service"
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Alert Modal for Due Sessions */}
      {showAlertModal && (dueSessions.length > 0 || dueReminders.length > 0) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 p-6 border-2 border-red-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <Bell className="h-6 w-6 text-red-600 animate-pulse" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-red-800">Service Alerts!</h3>
                <p className="text-sm text-red-600">
                  {dueSessions.length > 0 && dueReminders.length > 0 
                    ? `You have ${dueSessions.length} due sessions and ${dueReminders.length} overdue reminders`
                    : dueSessions.length > 0 
                    ? `You have ${dueSessions.length} due/overdue sessions`
                    : `You have ${dueReminders.length} overdue service reminders`
                  }
                </p>
              </div>
            </div>
            
            <div className="space-y-3 mb-6">
              {/* Due Sessions */}
              {dueSessions.map((session, index) => (
                <div key={`session-${index}`} className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-red-800">
                        {session.customer?.name} - {session.service?.service_name}
                      </p>
                      <p className="text-sm text-red-600">
                        Session {session.session_number} - {new Date(session.scheduled_date).toLocaleDateString()}
                      </p>
                      <div className="text-xs text-red-500 font-semibold">
                        {session.daysOverdue > 0 ? (
                          <span className="flex items-center gap-1">
                            <Bell className="h-3 w-3 animate-pulse" />
                            {session.daysOverdue > 0 && `${session.daysOverdue}d `}
                            {session.hoursOverdue > 0 && `${session.hoursOverdue}h `}
                            {session.minutesOverdue > 0 && `${session.minutesOverdue}m `}
                            overdue
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Bell className="h-3 w-3 animate-pulse" />
                            Due Now
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          updateSessionStatus(session.id, 'completed');
                          checkForDueSessions(); // Recheck after update
                        }}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        <CheckCircle className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          updateSessionStatus(session.id, 'missed');
                          checkForDueSessions(); // Recheck after update
                        }}
                        className="bg-red-600 hover:bg-red-700 text-white"
                      >
                        <XCircle className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Due Reminders */}
              {dueReminders.map((service, index) => {
                const dueDate = new Date(service.next_appointment);
                const reminderMonths = service.due_reminder_months || 1;
                const reminderDate = new Date(dueDate);
                reminderDate.setMonth(reminderDate.getMonth() + reminderMonths);
                const today = new Date();
                const monthsOverdue = Math.floor((today.getTime() - reminderDate.getTime()) / (1000 * 60 * 60 * 24 * 30));
                
                return (
                  <div key={`reminder-${index}`} className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-orange-800">
                          {service.customer?.name} - {service.service_name}
                        </p>
                        <p className="text-sm text-orange-600">
                          Service overdue by {monthsOverdue} month{monthsOverdue !== 1 ? 's' : ''}
                        </p>
                        <p className="text-xs text-orange-500">
                          Due: {dueDate.toLocaleDateString()} | Reminder after: {reminderMonths} month{reminderMonths !== 1 ? 's' : ''}
                        </p>
                        <div className="text-xs text-orange-500 font-semibold">
                          <span className="flex items-center gap-1">
                            <Bell className="h-3 w-3 animate-pulse" />
                            Overdue Reminder
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            // Mark reminder as acknowledged
                            // This would update the service to mark the reminder as handled
                            checkForDueSessions(); // Recheck after update
                          }}
                          className="bg-orange-600 hover:bg-orange-700 text-white"
                        >
                          <CheckCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  stopAlertBell();
                  setShowAlertModal(false);
                }}
                className="bg-gray-600 hover:bg-gray-700 text-white"
              >
                Dismiss Alert
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
