import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import csvProcessor from '../services/csvProcessor.service.js';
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
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

router.post('/', upload.single('csvFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No CSV file provided'
      });
    }

    const { bank } = validateUploadParams(req.body);
    
    console.log(`Processing CSV file: ${req.file.filename} for bank: ${bank}`);
    
    const result = await csvProcessor.processCSVFile(req.file.path, bank);
    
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
      bank: 'chase',
      name: 'Chase Bank',
      required_columns: ['Transaction Date', 'Description', 'Amount', 'Type'],
      date_format: 'MM/dd/yyyy',
      description: 'Chase Bank CSV export format'
    },
    {
      bank: 'amex',
      name: 'American Express',
      required_columns: ['Date', 'Description', 'Amount'],
      date_format: 'MM/dd/yyyy',
      description: 'American Express CSV export format'
    },
    {
      bank: 'citi',
      name: 'Citibank',
      required_columns: ['Date', 'Description', 'Debit', 'Credit'],
      date_format: 'MM/dd/yyyy',
      description: 'Citibank CSV export format'
    }
  ];

  res.json({
    success: true,
    data: supportedFormats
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