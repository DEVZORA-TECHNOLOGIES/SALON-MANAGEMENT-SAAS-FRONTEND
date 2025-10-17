import { supabase } from "@/integrations/supabase/client";

export interface CustomerExportData {
  customer_id: string;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  service_id: string;
  service_name: string;
  service_price: number;
  service_date: string;
  service_time: string;
  worker_name: string;
  payment_method: string;
  payment_amount: number;
  hair_type: string | null;
  style_preference: string | null;
  customer_notes: string | null;
  visit_number: number;
  total_visits: number;
  last_visit_date: string | null;
  customer_since: string;
}

export interface CSVExportOptions {
  date: Date;
  includePhoneNumbers: boolean;
  includeEmailAddresses: boolean;
  includeCustomerNotes: boolean;
  includeServiceHistory: boolean;
  format: 'csv' | 'excel';
}

/**
 * Generate professional CSV data for daily customer export
 */
export const generateDailyCustomerCSV = async (
  date: Date,
  options: Partial<CSVExportOptions> = {}
): Promise<string> => {
  const {
    includePhoneNumbers = true,
    includeEmailAddresses = true,
    includeCustomerNotes = true,
    includeServiceHistory = true
  } = options;

  try {
    // Create date boundaries
    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();
    
    const startOfDay = new Date(year, month, day, 0, 0, 0, 0);
    const endOfDay = new Date(year, month, day, 23, 59, 59, 999);

    console.log('Generating CSV for date:', date.toISOString().split('T')[0]);

    // Fetch services with customer and worker data
    const { data: services, error: servicesError } = await supabase
      .from('services')
      .select(`
        id,
        service_name,
        service_price,
        payment_type,
        payment_amount,
        date_time,
        customer_id,
        staff_member_id,
        customers!inner(
          id,
          name,
          phone,
          email,
          hair_type,
          style_preference,
          notes,
          created_at
        ),
        workers(name)
      `)
      .gte('date_time', startOfDay.toISOString())
      .lte('date_time', endOfDay.toISOString())
      .eq('status', 'completed')
      .order('date_time');

    if (servicesError) {
      console.error('Error fetching services:', servicesError);
      throw new Error(`Failed to fetch services: ${servicesError.message}`);
    }

    if (!services || services.length === 0) {
      console.log('No services found for the selected date');
      return generateEmptyCSV(date);
    }

    console.log(`Found ${services.length} services for CSV export`);

    // Get customer visit history for each customer
    const customerIds = [...new Set(services.map(s => s.customer_id))];
    const customerVisitHistory = await getCustomerVisitHistory(customerIds);

    // Process services into export data
    const exportData: CustomerExportData[] = services.map((service, index) => {
      const customer = service.customers;
      const worker = service.workers;
      const visitHistory = customerVisitHistory.get(service.customer_id) || { totalVisits: 1, visitNumber: 1, lastVisit: null };

      return {
        customer_id: service.customer_id,
        customer_name: customer.name,
        customer_phone: includePhoneNumbers ? customer.phone : null,
        customer_email: includeEmailAddresses ? customer.email : null,
        service_id: service.id,
        service_name: service.service_name,
        service_price: service.service_price,
        service_date: new Date(service.date_time).toLocaleDateString('en-US'),
        service_time: new Date(service.date_time).toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit' 
        }),
        worker_name: worker?.name || 'Unknown Worker',
        payment_method: service.payment_type || 'cash',
        payment_amount: service.payment_amount || service.service_price,
        hair_type: includeCustomerNotes ? customer.hair_type : null,
        style_preference: includeCustomerNotes ? customer.style_preference : null,
        customer_notes: includeCustomerNotes ? customer.notes : null,
        visit_number: visitHistory.visitNumber,
        total_visits: visitHistory.totalVisits,
        last_visit_date: visitHistory.lastVisit,
        customer_since: new Date(customer.created_at).toLocaleDateString('en-US')
      };
    });

    // Generate CSV content
    return generateCSVContent(exportData, date, options);

  } catch (error) {
    console.error('Error generating CSV:', error);
    throw new Error(`Failed to generate CSV: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

/**
 * Get customer visit history for all customers
 */
const getCustomerVisitHistory = async (customerIds: string[]) => {
  const visitHistory = new Map();

  try {
    for (const customerId of customerIds) {
      const { data: customerServices, error } = await supabase
        .from('services')
        .select('date_time')
        .eq('customer_id', customerId)
        .eq('status', 'completed')
        .order('date_time', { ascending: false });

      if (!error && customerServices) {
        const totalVisits = customerServices.length;
        const lastVisit = totalVisits > 1 ? customerServices[1].date_time : null;
        
        visitHistory.set(customerId, {
          totalVisits,
          visitNumber: totalVisits,
          lastVisit: lastVisit ? new Date(lastVisit).toLocaleDateString('en-US') : null
        });
      }
    }
  } catch (error) {
    console.error('Error fetching customer visit history:', error);
  }

  return visitHistory;
};

/**
 * Generate CSV content with professional formatting
 */
const generateCSVContent = (
  data: CustomerExportData[], 
  date: Date, 
  options: Partial<CSVExportOptions> = {}
): string => {
  const salonName = "Life Care Salon Uganda";
  const reportDate = date.toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  // CSV Headers
  const headers = [
    'Customer ID',
    'Customer Name',
    'Phone Number',
    'Email Address',
    'Service ID',
    'Service Name',
    'Service Price (UGX)',
    'Service Date',
    'Service Time',
    'Staff Member',
    'Payment Method',
    'Amount Paid (UGX)',
    'Hair Type',
    'Style Preference',
    'Customer Notes',
    'Visit Number',
    'Total Visits',
    'Last Visit Date',
    'Customer Since'
  ];

  // Filter headers based on options
  const filteredHeaders = headers.filter((header, index) => {
    if (header === 'Phone Number' && !options.includePhoneNumbers) return false;
    if (header === 'Email Address' && !options.includeEmailAddresses) return false;
    if (['Hair Type', 'Style Preference', 'Customer Notes'].includes(header) && !options.includeCustomerNotes) return false;
    return true;
  });

  // Generate CSV content
  let csvContent = '';
  
  // Add header comment
  csvContent += `# ${salonName} - Daily Customer Report\n`;
  csvContent += `# Report Date: ${reportDate}\n`;
  csvContent += `# Generated: ${new Date().toLocaleString('en-US')}\n`;
  csvContent += `# Total Customers: ${data.length}\n`;
  csvContent += `# Total Revenue: UGX ${data.reduce((sum, item) => sum + item.service_price, 0).toLocaleString()}\n`;
  csvContent += `#\n`;
  
  // Add headers
  csvContent += filteredHeaders.join(',') + '\n';
  
  // Add data rows
  data.forEach(item => {
    const row = [
      item.customer_id,
      `"${item.customer_name}"`,
      options.includePhoneNumbers ? `"${item.customer_phone || 'N/A'}"` : '',
      options.includeEmailAddresses ? `"${item.customer_email || 'N/A'}"` : '',
      item.service_id,
      `"${item.service_name}"`,
      item.service_price.toLocaleString(),
      item.service_date,
      item.service_time,
      `"${item.worker_name}"`,
      item.payment_method,
      item.payment_amount.toLocaleString(),
      options.includeCustomerNotes ? `"${item.hair_type || 'N/A'}"` : '',
      options.includeCustomerNotes ? `"${item.style_preference || 'N/A'}"` : '',
      options.includeCustomerNotes ? `"${item.customer_notes || 'N/A'}"` : '',
      item.visit_number,
      item.total_visits,
      item.last_visit_date || 'N/A',
      item.customer_since
    ].filter((_, index) => {
      const header = headers[index];
      if (header === 'Phone Number' && !options.includePhoneNumbers) return false;
      if (header === 'Email Address' && !options.includeEmailAddresses) return false;
      if (['Hair Type', 'Style Preference', 'Customer Notes'].includes(header) && !options.includeCustomerNotes) return false;
      return true;
    });
    
    csvContent += row.join(',') + '\n';
  });

  return csvContent;
};

/**
 * Generate empty CSV for days with no services
 */
const generateEmptyCSV = (date: Date): string => {
  const salonName = "Life Care Salon Uganda";
  const reportDate = date.toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  return `# ${salonName} - Daily Customer Report
# Report Date: ${reportDate}
# Generated: ${new Date().toLocaleString('en-US')}
# Total Customers: 0
# Total Revenue: UGX 0
#
Customer ID,Customer Name,Phone Number,Email Address,Service ID,Service Name,Service Price (UGX),Service Date,Service Time,Staff Member,Payment Method,Amount Paid (UGX),Hair Type,Style Preference,Customer Notes,Visit Number,Total Visits,Last Visit Date,Customer Since
# No services found for this date`;
};

/**
 * Download CSV file
 */
export const downloadCSV = (csvContent: string, filename: string) => {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

/**
 * Generate filename for CSV export
 */
export const generateCSVFilename = (date: Date): string => {
  const dateStr = date.toISOString().split('T')[0];
  return `LifeCareSalon_Customers_${dateStr}.csv`;
};
