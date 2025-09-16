import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import multer from 'multer';

import { connectDB } from './utils/database.js';

// Security middleware
import {
  apiRateLimit,
  uploadRateLimit,
  speedLimiter,
  sanitizeInput,
  preventNoSQLInjection,
  securityLogger,
  securityHeaders,
  validateRequestSize,
  validateOrigin
} from './middleware/security.js';

import uploadRoutes from './routes/upload.routes.js';
import transactionRoutes from './routes/transactions.routes.js';
import merchantRoutes from './routes/merchants.routes.js';
import jobRoutes from './routes/jobs.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import subscriptionRoutes from './routes/subscriptions.routes.js';
import accountRoutes from './routes/account.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enhanced security headers with Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// Custom security headers
app.use(securityHeaders);

// CORS with enhanced validation
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3040',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 200 // For legacy browser support
}));

// Origin validation middleware
app.use(validateOrigin);

// Security logging
app.use(securityLogger);

// Request size validation
app.use(validateRequestSize);

// Rate limiting and slow down
app.use(apiRateLimit);
app.use(speedLimiter);

// Input sanitization and NoSQL injection protection
app.use(sanitizeInput);
app.use(preventNoSQLInjection);

app.use(morgan('combined'));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Personal Finance API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Apply stricter rate limiting to upload endpoints
app.use('/api/upload', uploadRateLimit, uploadRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/merchants', merchantRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/jobs', jobRoutes);

app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found',
    path: req.originalUrl
  });
});

app.use((error, req, res, next) => {
  console.error('API Error:', error);
  
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File size too large. Maximum size is 50MB.'
      });
    }
  }
  
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: `Validation Error: ${error.message}`
    });
  }
  
  if (error.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format'
    });
  }

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
});

const startServer = async () => {
  try {
    await connectDB();
    console.log('✅ Database connected successfully');

    const server = app.listen(PORT, () => {
      console.log(`🚀 Personal Finance API running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      console.log(`📁 Upload endpoint: http://localhost:${PORT}/api/upload`);
      console.log(`💰 Transactions endpoint: http://localhost:${PORT}/api/transactions`);
      console.log(`🏪 Merchants endpoint: http://localhost:${PORT}/api/merchants`);
      console.log(`📈 Analytics endpoint: http://localhost:${PORT}/api/analytics`);
      console.log(`🔄 Subscriptions endpoint: http://localhost:${PORT}/api/subscriptions`);
      console.log(`🏦 Accounts endpoint: http://localhost:${PORT}/api/accounts`);
    });

    // Increase timeout for large CSV files (1000s of transactions)
    server.timeout = 1800000; // 30 minutes for large files
    server.keepAliveTimeout = 120000; // 2 minutes
    server.headersTimeout = 125000; // 2 minutes 5 seconds

    const gracefulShutdown = () => {
      console.log('Received shutdown signal. Gracefully shutting down...');
      server.close(() => {
        console.log('✅ HTTP server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();