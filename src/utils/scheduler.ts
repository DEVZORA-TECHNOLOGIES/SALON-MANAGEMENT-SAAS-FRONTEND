import { generateAndSendDailyCSV } from './whatsappIntegration';

export interface ScheduledJobConfig {
  whatsappPhoneNumber: string;
  scheduleTime: string; // Format: "HH:MM" (24-hour format)
  timezone: string;
  enabled: boolean;
}

export interface ScheduledJob {
  id: string;
  name: string;
  config: ScheduledJobConfig;
  lastRun: Date | null;
  nextRun: Date | null;
  status: 'active' | 'paused' | 'error';
  errorMessage?: string;
}

/**
 * Daily CSV Generation Scheduler
 * This handles automatic daily generation and WhatsApp delivery
 */
export class DailyCSVScheduler {
  private jobs: Map<string, ScheduledJob> = new Map();
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor() {
    this.startScheduler();
  }

  /**
   * Add a new scheduled job
   */
  addJob(job: ScheduledJob): void {
    this.jobs.set(job.id, job);
    this.scheduleNextRun(job.id);
    console.log(`Added scheduled job: ${job.name}`);
  }

  /**
   * Remove a scheduled job
   */
  removeJob(jobId: string): void {
    this.jobs.delete(jobId);
    console.log(`Removed scheduled job: ${jobId}`);
  }

  /**
   * Update job configuration
   */
  updateJob(jobId: string, config: Partial<ScheduledJobConfig>): void {
    const job = this.jobs.get(jobId);
    if (job) {
      job.config = { ...job.config, ...config };
      this.scheduleNextRun(jobId);
      console.log(`Updated scheduled job: ${job.name}`);
    }
  }

  /**
   * Start the scheduler
   */
  startScheduler(): void {
    if (this.isRunning) return;

    this.isRunning = true;
    this.intervalId = setInterval(() => {
      this.checkAndRunJobs();
    }, 60000); // Check every minute

    console.log('Daily CSV Scheduler started');
  }

  /**
   * Stop the scheduler
   */
  stopScheduler(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('Daily CSV Scheduler stopped');
  }

  /**
   * Check and run jobs that are due
   */
  private async checkAndRunJobs(): Promise<void> {
    const now = new Date();
    
    for (const [jobId, job] of this.jobs) {
      if (!job.config.enabled || job.status === 'paused') continue;
      
      if (job.nextRun && now >= job.nextRun) {
        await this.runJob(jobId);
      }
    }
  }

  /**
   * Run a specific job
   */
  private async runJob(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) return;

    try {
      console.log(`Running scheduled job: ${job.name}`);
      
      // Generate and send CSV for yesterday (since we run in the morning)
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      const result = await generateAndSendDailyCSV(
        yesterday,
        { phoneNumber: job.config.whatsappPhoneNumber }
      );

      if (result.success) {
        job.lastRun = new Date();
        job.status = 'active';
        job.errorMessage = undefined;
        console.log(`Job ${job.name} completed successfully`);
      } else {
        throw new Error(result.error || 'Unknown error');
      }

    } catch (error) {
      job.status = 'error';
      job.errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Job ${job.name} failed:`, error);
    }

    // Schedule next run
    this.scheduleNextRun(jobId);
  }

  /**
   * Schedule the next run for a job
   */
  private scheduleNextRun(jobId: string): void {
    const job = this.jobs.get(jobId);
    if (!job) return;

    const [hours, minutes] = job.config.scheduleTime.split(':').map(Number);
    const now = new Date();
    
    // Calculate next run time
    const nextRun = new Date();
    nextRun.setHours(hours, minutes, 0, 0);
    
    // If the time has passed today, schedule for tomorrow
    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }

    job.nextRun = nextRun;
    console.log(`Next run for ${job.name}: ${nextRun.toLocaleString()}`);
  }

  /**
   * Get all jobs
   */
  getJobs(): ScheduledJob[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): ScheduledJob | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Run a job immediately (for testing)
   */
  async runJobNow(jobId: string): Promise<{ success: boolean; message: string }> {
    const job = this.jobs.get(jobId);
    if (!job) {
      return { success: false, message: 'Job not found' };
    }

    try {
      await this.runJob(jobId);
      return { success: true, message: 'Job completed successfully' };
    } catch (error) {
      return { 
        success: false, 
        message: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }
}

// Global scheduler instance
export const dailyCSVScheduler = new DailyCSVScheduler();

/**
 * Initialize default scheduled job
 * This should be called when the application starts
 */
export const initializeDefaultScheduledJob = (): void => {
  const marketingNumber = process.env.WHATSAPP_MARKETING_NUMBER || 
                         process.env.NEXT_PUBLIC_WHATSAPP_MARKETING_NUMBER || 
                         '+256700000000';

  const defaultJob: ScheduledJob = {
    id: 'daily-csv-export',
    name: 'Daily Customer CSV Export',
    config: {
      whatsappPhoneNumber: marketingNumber,
      scheduleTime: '08:00', // 8:00 AM daily
      timezone: 'Africa/Kampala',
      enabled: true
    },
    lastRun: null,
    nextRun: null,
    status: 'active'
  };

  dailyCSVScheduler.addJob(defaultJob);
  console.log('Default scheduled job initialized with number:', marketingNumber);
};

/**
 * Create a new scheduled job
 */
export const createScheduledJob = (
  name: string,
  whatsappPhoneNumber: string,
  scheduleTime: string = '08:00',
  timezone: string = 'Africa/Kampala'
): ScheduledJob => {
  const job: ScheduledJob = {
    id: `job-${Date.now()}`,
    name,
    config: {
      whatsappPhoneNumber,
      scheduleTime,
      timezone,
      enabled: true
    },
    lastRun: null,
    nextRun: null,
    status: 'active'
  };

  dailyCSVScheduler.addJob(job);
  return job;
};

/**
 * Get scheduler status
 */
export const getSchedulerStatus = () => {
  const jobs = dailyCSVScheduler.getJobs();
  return {
    isRunning: dailyCSVScheduler['isRunning'],
    totalJobs: jobs.length,
    activeJobs: jobs.filter(job => job.status === 'active').length,
    errorJobs: jobs.filter(job => job.status === 'error').length,
    jobs: jobs.map(job => ({
      id: job.id,
      name: job.name,
      status: job.status,
      lastRun: job.lastRun,
      nextRun: job.nextRun,
      errorMessage: job.errorMessage
    }))
  };
};
