import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';

class JobQueue extends EventEmitter {
  constructor() {
    super();
    this.jobs = new Map();
    this.processing = false;
    this.queue = [];
  }

  addJob(type, data, options = {}) {
    const jobId = uuidv4();
    const job = {
      id: jobId,
      type,
      data,
      status: 'pending',
      progress: 0,
      result: null,
      error: null,
      createdAt: new Date(),
      startedAt: null,
      completedAt: null,
      estimatedDuration: options.estimatedDuration || null,
      ...options
    };

    this.jobs.set(jobId, job);
    this.queue.push(jobId);

    console.log(`📝 Job ${jobId} added to queue: ${type}`);

    // Start processing if not already running
    if (!this.processing) {
      setImmediate(() => this.processQueue());
    }

    return jobId;
  }

  getJob(jobId) {
    return this.jobs.get(jobId);
  }

  getAllJobs() {
    return Array.from(this.jobs.values());
  }

  updateJob(jobId, updates) {
    const job = this.jobs.get(jobId);
    if (job) {
      Object.assign(job, updates);
      this.emit('jobUpdated', job);
      return job;
    }
    return null;
  }

  async processQueue() {
    if (this.processing) return;

    this.processing = true;
    console.log(`🔄 Starting job queue processing...`);

    while (this.queue.length > 0) {
      const jobId = this.queue.shift();
      const job = this.jobs.get(jobId);

      if (!job) continue;

      try {
        console.log(`⚡ Processing job ${jobId}: ${job.type}`);

        this.updateJob(jobId, {
          status: 'processing',
          startedAt: new Date()
        });

        // Process the job based on type
        const result = await this.processJob(job);

        this.updateJob(jobId, {
          status: 'completed',
          result,
          progress: 100,
          completedAt: new Date()
        });

        console.log(`✅ Job ${jobId} completed successfully`);

      } catch (error) {
        console.error(`❌ Job ${jobId} failed:`, error);

        this.updateJob(jobId, {
          status: 'failed',
          error: error.message,
          completedAt: new Date()
        });
      }
    }

    this.processing = false;
    console.log(`🏁 Job queue processing completed`);
  }

  async processJob(job) {
    switch (job.type) {
      case 'csv_upload':
        return await this.processCsvUpload(job);
      default:
        throw new Error(`Unknown job type: ${job.type}`);
    }
  }

  async processCsvUpload(job) {
    const csvProcessorService = (await import('./csvProcessor.service.js')).default;
    const { filePath, accountData } = job.data;
    const { bank, accountType, accountId } = accountData;

    // Track progress through the CSV processing
    const progressCallback = (progress) => {
      this.updateJob(job.id, { progress });
    };

    try {
      const result = await csvProcessorService.processCSVFile(filePath, bank, accountType, accountId, progressCallback);
      return {
        success: true,
        message: 'CSV processed successfully',
        stats: result
      };
    } catch (error) {
      throw new Error(`CSV processing failed: ${error.message}`);
    }
  }

  // Cleanup old jobs (older than 24 hours)
  cleanupOldJobs() {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    for (const [jobId, job] of this.jobs.entries()) {
      if (job.createdAt < oneDayAgo && ['completed', 'failed'].includes(job.status)) {
        this.jobs.delete(jobId);
        console.log(`🗑️ Cleaned up old job: ${jobId}`);
      }
    }
  }
}

// Singleton instance
const jobQueue = new JobQueue();

// Cleanup old jobs every hour
setInterval(() => {
  jobQueue.cleanupOldJobs();
}, 60 * 60 * 1000);

export default jobQueue;