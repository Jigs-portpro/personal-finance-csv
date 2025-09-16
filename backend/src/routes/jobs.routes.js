import express from 'express';
import jobQueue from '../services/jobQueue.service.js';

const router = express.Router();

// Get job status
router.get('/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = jobQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    res.json({
      success: true,
      data: {
        id: job.id,
        type: job.type,
        status: job.status,
        progress: job.progress,
        result: job.result,
        error: job.error,
        createdAt: job.createdAt,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        estimatedDuration: job.estimatedDuration
      }
    });
  } catch (error) {
    console.error('Error getting job status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get job status'
    });
  }
});

// Get all jobs (for admin/debug)
router.get('/', async (req, res) => {
  try {
    const jobs = jobQueue.getAllJobs().map(job => ({
      id: job.id,
      type: job.type,
      status: job.status,
      progress: job.progress,
      createdAt: job.createdAt,
      completedAt: job.completedAt
    }));

    res.json({
      success: true,
      data: jobs
    });
  } catch (error) {
    console.error('Error getting jobs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get jobs'
    });
  }
});

// Cancel a job (if still pending)
router.delete('/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = jobQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (job.status === 'processing') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel job that is currently processing'
      });
    }

    if (['completed', 'failed'].includes(job.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel job that is already finished'
      });
    }

    jobQueue.updateJob(jobId, {
      status: 'cancelled',
      completedAt: new Date()
    });

    res.json({
      success: true,
      message: 'Job cancelled successfully'
    });
  } catch (error) {
    console.error('Error cancelling job:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel job'
    });
  }
});

export default router;