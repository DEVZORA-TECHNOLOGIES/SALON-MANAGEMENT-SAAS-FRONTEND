import { supabase } from "@/integrations/supabase/client";

export interface WorkerEarnings {
  worker_id: string;
  service_price: number;
  commission_rate: number;
  commission_amount: number;
  service_date: string;
  // New fields for salary + commission
  monthly_salary?: number;
  commission_earnings?: number;
  current_month_commission?: number;
}

/**
 * Calculate and update worker earnings when a service is completed
 * This function should be called from the Services page when a service is added/updated
 */
export const updateWorkerEarnings = async (
  workerId: string,
  servicePrice: number,
  serviceDate: string = new Date().toISOString(),
  commissionRate?: number
) => {
  try {
    // Get worker details to check payment type and commission rate
    const { data: worker, error: workerError } = await supabase
      .from("workers")
      .select("payment_type, commission_rate, total_earnings, current_month_earnings, services_performed, monthly_salary, commission_earnings, current_month_commission")
      .eq("id", workerId)
      .single();

    if (workerError) throw workerError;

    // Only calculate earnings for commission-based or salary+commission workers
    if (worker.payment_type === 'monthly') {
      return { success: true, message: "Worker is on monthly salary only - no commission calculated" };
    }

    const finalCommissionRate = commissionRate || worker.commission_rate || 6;
    const commissionAmount = (servicePrice * finalCommissionRate) / 100;

    // Calculate new totals
    const newTotalEarnings = (worker.total_earnings || 0) + commissionAmount;
    const newServicesPerformed = (worker.services_performed || 0) + 1;

    // Check if service is in current month
    const serviceDateObj = new Date(serviceDate);
    const currentDate = new Date();
    const isCurrentMonth = serviceDateObj.getMonth() === currentDate.getMonth() &&
                          serviceDateObj.getFullYear() === currentDate.getFullYear();

    let newCurrentMonthEarnings = worker.current_month_earnings || 0;
    let newCommissionEarnings = worker.commission_earnings || 0;
    let newCurrentMonthCommission = worker.current_month_commission || 0;

    if (isCurrentMonth) {
      newCurrentMonthEarnings += commissionAmount;
      newCurrentMonthCommission += commissionAmount;
    }
    
    // Always update commission earnings (separate from total earnings for salary+commission workers)
    newCommissionEarnings += commissionAmount;

    // Prepare update data based on payment type
    let updateData: any = {
      total_earnings: newTotalEarnings,
      current_month_earnings: newCurrentMonthEarnings,
      services_performed: newServicesPerformed,
      commission_earnings: newCommissionEarnings,
      current_month_commission: newCurrentMonthCommission
    };

    // For salary+commission workers, total_earnings includes both salary and commission
    // For commission-only workers, total_earnings is just commission
    if (worker.payment_type === 'salary_plus_commission') {
      // For salary+commission workers, total_earnings should include the monthly salary
      const monthlySalary = worker.monthly_salary || 0;
      updateData.total_earnings = monthlySalary + newCommissionEarnings;
    }

    // Update worker with new earnings
    const { error: updateError } = await supabase
      .from("workers")
      .update(updateData)
      .eq("id", workerId);

    if (updateError) throw updateError;

    const paymentTypeMessage = worker.payment_type === 'salary_plus_commission' 
      ? 'Salary + Commission' 
      : 'Commission Only';

    return {
      success: true,
      message: `${paymentTypeMessage} - Commission calculated: ${commissionAmount.toFixed(2)} (${finalCommissionRate}% of ${servicePrice})`,
      data: {
        commissionAmount,
        newTotalEarnings,
        newCurrentMonthEarnings,
        newServicesPerformed,
        newCommissionEarnings,
        newCurrentMonthCommission,
        paymentType: worker.payment_type
      }
    };

  } catch (error) {
    console.error("Error updating worker earnings:", error);
    return {
      success: false,
      message: "Failed to update worker earnings",
      error
    };
  }
};

/**
 * Recalculate all worker earnings from services
 * This is useful for maintenance or when earnings get out of sync
 */
export const recalculateAllWorkerEarnings = async () => {
  try {
    // Get all commission-based and salary+commission workers
    const { data: workers, error: workersError } = await supabase
      .from("workers")
      .select("id, payment_type, commission_rate, monthly_salary")
      .in("payment_type", ["commission", "salary_plus_commission"]);

    if (workersError) throw workersError;

    const results = [];

    for (const worker of workers) {
      // Get all services for this worker
      const { data: services, error: servicesError } = await supabase
        .from("services")
        .select("service_price, created_at")
        .eq("staff_member_id", worker.id);

      if (servicesError) {
        results.push({ workerId: worker.id, success: false, error: servicesError });
        continue;
      }

      if (services && services.length > 0) {
        const commissionEarnings = services.reduce((sum, service) => {
          const commission = (service.service_price * (worker.commission_rate || 6)) / 100;
          return sum + commission;
        }, 0);

        // Calculate current month commission earnings
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        const currentMonthCommission = services.reduce((sum, service) => {
          const serviceDate = new Date(service.created_at);
          if (serviceDate.getMonth() === currentMonth && serviceDate.getFullYear() === currentYear) {
            const commission = (service.service_price * (worker.commission_rate || 6)) / 100;
            return sum + commission;
          }
          return sum;
        }, 0);

        // Calculate total earnings based on payment type
        let totalEarnings = commissionEarnings;
        let currentMonthEarnings = currentMonthCommission;
        
        if (worker.payment_type === 'salary_plus_commission') {
          const monthlySalary = worker.monthly_salary || 0;
          totalEarnings = monthlySalary + commissionEarnings;
          currentMonthEarnings = currentMonthCommission; // Current month only shows commission
        }

        // Update worker
        const { error: updateError } = await supabase
          .from("workers")
          .update({
            total_earnings: totalEarnings,
            current_month_earnings: currentMonthEarnings,
            services_performed: services.length,
            commission_earnings: commissionEarnings,
            current_month_commission: currentMonthCommission
          })
          .eq("id", worker.id);

        if (updateError) {
          results.push({ workerId: worker.id, success: false, error: updateError });
        } else {
          results.push({
            workerId: worker.id,
            success: true,
            totalEarnings,
            currentMonthEarnings,
            servicesPerformed: services.length,
            commissionEarnings,
            currentMonthCommission,
            paymentType: worker.payment_type
          });
        }
      }
    }

    return { success: true, results };

  } catch (error) {
    console.error("Error recalculating all worker earnings:", error);
    return { success: false, error };
  }
};
