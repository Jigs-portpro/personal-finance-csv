import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import csvProcessor from '../services/csvProcessor.service.js';
import jobQueue from '../services/jobQueue.service.js';
import { validateUploadParams } from '../utils/validators.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'text/csv' || path.extname(file.originalname).toLowerCase() === '.csv') {
    cb(null, true);
  } else {
    cb(new Error('Only CSV files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit for large transaction files
  }
});

router.post('/', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No CSV file provided'
      });
    }

    const { bank, accountType, accountId } = validateUploadParams(req.body);

    console.log(`Queuing CSV file for background processing: ${req.file.filename} for ${accountType} account`);

    // Get file stats for progress estimation
    const fileStats = fs.statSync(req.file.path);
    const fileSize = fileStats.size;

    // Rough estimation: 1MB = ~3000 transactions, 1 transaction = ~50ms processing
    const estimatedTransactions = Math.floor(fileSize / 350); // Rough bytes per transaction
    const estimatedDuration = Math.max(10000, estimatedTransactions * 50); // At least 10 seconds

    // Create background job
    const jobId = jobQueue.addJob('csv_upload', {
      filePath: req.file.path,
      accountData: { bank, accountType, accountId },
      originalFilename: req.file.originalname,
      fileSize
    }, {
      estimatedDuration
    });

    // Return job ID immediately
    res.json({
      success: true,
      message: 'CSV upload queued for processing',
      jobId,
      estimatedDuration,
      checkStatusUrl: `/api/jobs/${jobId}`
    });

  } catch (error) {
    console.error('Upload error:', error);

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({
      success: false,
      message: `Upload failed: ${error.message}`,
      processed_count: 0,
      duplicate_count: 0,
      error_count: 1,
      errors: [error.message]
    });
  }
});

// Add synchronous upload endpoint for small files
router.post('/sync', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No CSV file provided'
      });
    }

    const { bank, accountType, accountId } = validateUploadParams(req.body);

    console.log(`Processing CSV file synchronously: ${req.file.filename} with AI-powered format detection for ${accountType} account`);

    const result = await csvProcessor.processCSVFile(req.file.path, bank, accountType, accountId);

    fs.unlinkSync(req.file.path);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Upload error:', error);

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({
      success: false,
      message: `Upload failed: ${error.message}`,
      processed_count: 0,
      duplicate_count: 0,
      error_count: 1,
      errors: [error.message]
    });
  }
});

router.get('/formats', (req, res) => {
  const supportedFormats = [
    {
      bank: 'auto',
      name: '🤖 AI Smart Detection',
      required_columns: ['Any CSV format will work'],
      date_format: 'Auto-detected',
      description: 'Our AI automatically detects and processes any bank CSV format - Chase, Bank of America, Wells Fargo, Amex, Citi, credit unions, and more. No configuration needed!'
    }
  ];

  res.json({
    success: true,
    data: supportedFormats,
    message: 'Upload any CSV from any financial institution - our AI will figure out the format automatically!'
  });
});

router.get('/stats', async (req, res) => {
  try {
    const stats = await csvProcessor.getProcessingStats();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get processing stats: ${error.message}`
    });
  }
});

export default router;