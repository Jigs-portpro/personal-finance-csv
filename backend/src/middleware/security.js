import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import { sanitizeObject } from '../utils/validators.js';

// General API rate limiting
export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    retryAfter: 15 * 60 // 15 minutes in seconds
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req, res) => {
    console.warn(`Rate limit exceeded for IP: ${req.ip}, Path: ${req.path}`);
    res.status(429).json({
      success: false,
      message: 'Too many requests from this IP, please try again later.',
      retryAfter: 15 * 60
    });
  }
});

// Stricter rate limiting for upload endpoints
export const uploadRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // Limit each IP to 10 file uploads per hour
  message: {
    success: false,
    message: 'Too many file uploads from this IP, please try again later.',
    retryAfter: 60 * 60 // 1 hour in seconds
  },
  handler: (req, res) => {
    console.warn(`Upload rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      success: false,
      message: 'Too many file uploads from this IP, please try again later.',
      retryAfter: 60 * 60
    });
  }
});

// Slow down repeated requests
export const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // Allow 50 requests per 15 minutes at full speed
  delayMs: () => 500, // Add 500ms delay per request after delayAfter
  maxDelayMs: 10000, // Maximum delay of 10 seconds
  skipFailedRequests: true, // Don't count failed requests
  skipSuccessfulRequests: false,
  validate: { delayMs: false } // Disable deprecation warning
});

// Input sanitization middleware
export const sanitizeInput = (req, res, next) => {
  try {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObject(req.body);
    }
    
    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeObject(req.query);
    }
    
    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeObject(req.params);
    }
    
    next();
  } catch (error) {
    console.error('Input sanitization error:', error);
    res.status(400).json({
      success: false,
      message: 'Invalid input data'
    });
  }
};

// NoSQL injection protection
export const preventNoSQLInjection = (req, res, next) => {
  try {
    const checkForInjection = (obj) => {
      if (typeof obj === 'object' && obj !== null) {
        for (const key in obj) {
          if (typeof key === 'string' && key.startsWith('$')) {
            throw new Error('NoSQL injection attempt detected');
          }
          if (typeof obj[key] === 'object' && obj[key] !== null) {
            checkForInjection(obj[key]);
          }
        }
      }
    };

    // Check body, query, and params for NoSQL injection attempts
    if (req.body) checkForInjection(req.body);
    if (req.query) checkForInjection(req.query);
    if (req.params) checkForInjection(req.params);
    
    next();
  } catch (error) {
    console.warn(`NoSQL injection attempt from IP: ${req.ip}, Path: ${req.path}`);
    res.status(400).json({
      success: false,
      message: 'Invalid request parameters'
    });
  }
};

// Request logging middleware for security monitoring
export const securityLogger = (req, res, next) => {
  const start = Date.now();
  
  // Log the original end function
  const originalEnd = res.end;
  
  res.end = function(...args) {
    const duration = Date.now() - start;
    const logData = {
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('Content-Length') || 0
    };
    
    // Log suspicious activity
    if (res.statusCode >= 400) {
      console.warn('🚨 Security Alert:', logData);
    } else {
      console.log('📊 API Request:', logData);
    }
    
    // Call the original end function
    originalEnd.apply(this, args);
  };
  
  next();
};

// Content Security Policy headers
export const securityHeaders = (req, res, next) => {
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  // XSS Protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  // Referrer Policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Don't expose server information
  res.removeHeader('X-Powered-By');
  
  next();
};

// Request size validation
export const validateRequestSize = (req, res, next) => {
  const contentLength = parseInt(req.get('Content-Length') || '0');
  const maxSize = 52428800; // 50MB in bytes
  
  if (contentLength > maxSize) {
    return res.status(413).json({
      success: false,
      message: 'Request entity too large. Maximum size allowed is 50MB.'
    });
  }
  
  next();
};

// CORS validation for specific origins
export const validateOrigin = (req, res, next) => {
  const allowedOrigins = [
    'http://localhost:3040', // Frontend development
    'http://localhost:3000', // Fallback frontend port
    process.env.FRONTEND_URL
  ].filter(Boolean);
  
  const origin = req.get('Origin');
  
  // Allow requests without Origin (e.g., curl, Postman)
  if (!origin) {
    return next();
  }
  
  if (!allowedOrigins.includes(origin)) {
    console.warn(`Blocked request from unauthorized origin: ${origin}`);
    return res.status(403).json({
      success: false,
      message: 'Access denied: Unauthorized origin'
    });
  }
  
  next();
};