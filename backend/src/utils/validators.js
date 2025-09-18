import Joi from 'joi';

const transactionSchema = Joi.object({
  date: Joi.date().required(),
  amount: Joi.number().required(),
  description: Joi.string().trim().min(1).required(),
  account_type: Joi.string().optional(),
  reference: Joi.string().optional()
});

const uploadSchema = Joi.object({
  bank: Joi.string().valid('auto').default('auto'),
  accountType: Joi.string().valid('checking', 'savings', 'credit_card', 'investment').default('checking'),
  accountId: Joi.string().required()
});

const merchantUpdateSchema = Joi.object({
  clean_name: Joi.string().trim().min(1).optional(),
  category: Joi.string().valid(
    'Food & Dining',
    'Transportation',
    'Shopping',
    'Entertainment',
    'Bills & Utilities',
    'Healthcare',
    'Travel',
    'Education',
    'Personal Care',
    'Income',
    'Transfers',
    'Technology',
    'Financial Services',
    'Other'
  ).optional(),
  subcategory: Joi.string().trim().min(1).optional(),
  user_verified: Joi.boolean().optional(),
  merchant_info: Joi.object({
    website: Joi.string().uri().optional(),
    phone: Joi.string().optional(),
    address: Joi.string().optional(),
    business_type: Joi.string().optional()
  }).optional()
});

const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50000).default(20),
  sort_by: Joi.string().optional(),
  sort_order: Joi.string().valid('asc', 'desc').default('desc'),
  search: Joi.string().optional(),
  category: Joi.string().optional(),
  confidence_min: Joi.number().optional(),
  user_verified: Joi.string().valid('true', 'false').optional()
});

const transactionFiltersSchema = Joi.object({
  start_date: Joi.date().optional(),
  end_date: Joi.date().optional(),
  category: Joi.string().optional(),
  subcategory: Joi.string().optional(),
  merchant: Joi.string().optional(),
  account: Joi.string().optional(),
  amount_min: Joi.number().optional(),
  amount_max: Joi.number().optional(),
  is_income: Joi.boolean().optional(),
  is_recurring: Joi.boolean().optional(),
  search: Joi.string().trim().min(1).max(200).optional(),
  _t: Joi.number().optional() // Cache busting timestamp
}).and('start_date', 'end_date').options({ allowUnknown: false, stripUnknown: true });

const analyticsParamsSchema = Joi.object({
  start_date: Joi.date().required(),
  end_date: Joi.date().required(),
  granularity: Joi.string().valid('daily', 'weekly', 'monthly', 'yearly').default('monthly')
});

const validateTransaction = (transaction) => {
  const { error, value } = transactionSchema.validate(transaction);
  if (error) {
    throw new Error(`Transaction validation error: ${error.details[0].message}`);
  }
  return value;
};

const validateUploadParams = (params) => {
  const { error, value } = uploadSchema.validate(params);
  if (error) {
    throw new Error(`Upload validation error: ${error.details[0].message}`);
  }
  return value;
};

const validateMerchantUpdate = (update) => {
  const { error, value } = merchantUpdateSchema.validate(update);
  if (error) {
    throw new Error(`Merchant update validation error: ${error.details[0].message}`);
  }
  return value;
};

const validatePagination = (params) => {
  const { error, value } = paginationSchema.validate(params);
  if (error) {
    throw new Error(`Pagination validation error: ${error.details[0].message}`);
  }
  return value;
};

const validateTransactionFilters = (filters) => {
  const { error, value } = transactionFiltersSchema.validate(filters);
  if (error) {
    throw new Error(`Filter validation error: ${error.details[0].message}`);
  }
  
  if (value.start_date && value.end_date && value.start_date > value.end_date) {
    throw new Error('Start date cannot be after end date');
  }
  
  if (value.amount_min && value.amount_max && value.amount_min > value.amount_max) {
    throw new Error('Minimum amount cannot be greater than maximum amount');
  }
  
  return value;
};

const validateAnalyticsParams = (params) => {
  const { error, value } = analyticsParamsSchema.validate(params);
  if (error) {
    throw new Error(`Analytics validation error: ${error.details[0].message}`);
  }
  return value;
};

const validateCSVRow = (row, bankFormat) => {
  // Always require date and description
  const requiredFields = [
    bankFormat.date_column,
    bankFormat.description_column
  ];

  for (const field of requiredFields) {
    if (!row[field] || row[field].trim() === '') {
      throw new Error(`Missing required field: ${field}`);
    }
  }

  const date = new Date(row[bankFormat.date_column]);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date format: ${row[bankFormat.date_column]}`);
  }

  // Handle amount validation based on format
  if (bankFormat.amount_format === 'debit_credit') {
    // For debit/credit format, check that at least one column has a valid amount
    const debitValue = row[bankFormat.amount_column] || '0';
    const creditValue = row[bankFormat.credit_column] || '0';
    
    const debitAmount = parseFloat(debitValue);
    const creditAmount = parseFloat(creditValue);
    
    // Allow NaN for empty values, but at least one should be a valid non-zero number
    const hasValidDebit = !isNaN(debitAmount) && debitAmount !== 0;
    const hasValidCredit = !isNaN(creditAmount) && creditAmount !== 0;
    
    if (!hasValidDebit && !hasValidCredit) {
      throw new Error(`No valid amount found in debit (${debitValue}) or credit (${creditValue}) columns`);
    }
  } else {
    // For other formats, validate the single amount column
    const amountValue = row[bankFormat.amount_column];
    if (!amountValue || amountValue.trim() === '') {
      throw new Error(`Missing required field: ${bankFormat.amount_column}`);
    }
    
    const amount = parseFloat(amountValue);
    if (isNaN(amount)) {
      throw new Error(`Invalid amount format: ${amountValue}`);
    }
  }

  return true;
};

const validateEmail = (email) => {
  const emailSchema = Joi.string().email().required();
  const { error } = emailSchema.validate(email);
  return !error;
};

const validatePassword = (password) => {
  const passwordSchema = Joi.string()
    .min(8)
    .pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#\\$%\\^&\\*])'))
    .required()
    .messages({
      'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character'
    });
  
  const { error } = passwordSchema.validate(password);
  if (error) {
    throw new Error(`Password validation error: ${error.details[0].message}`);
  }
  return true;
};

const sanitizeString = (str) => {
  if (typeof str !== 'string') return str;
  return str.trim().replace(/[<>]/g, '');
};

const sanitizeObject = (obj) => {
  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value);
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
};

// Enhanced validation schemas for better security
const bulkCategoryUpdateSchema = Joi.object({
  transaction_ids: Joi.array()
    .items(Joi.string().uuid().required())
    .min(1)
    .max(1000)
    .required()
    .messages({
      'array.min': 'At least one transaction ID is required',
      'array.max': 'Cannot update more than 1000 transactions at once'
    }),
  category: Joi.string().valid(
    'Food & Dining',
    'Transportation', 
    'Shopping',
    'Entertainment',
    'Bills & Utilities',
    'Healthcare',
    'Travel',
    'Education',
    'Personal Care',
    'Income',
    'Transfers',
    'Technology',
    'Financial Services',
    'Other'
  ).required(),
  subcategory: Joi.string().trim().min(1).max(100).optional()
});

const accountSchema = Joi.object({
  account_id: Joi.string().uuid().required(),
  account_name: Joi.string().trim().min(1).max(100).required(),
  account_type: Joi.string().valid('checking', 'savings', 'credit_card', 'investment').required(),
  bank_name: Joi.string().trim().min(1).max(100).required(),
  balance: Joi.number().optional(),
  currency: Joi.string().length(3).uppercase().default('USD').optional()
});

const dateRangeSchema = Joi.object({
  start_date: Joi.date().iso().max('now').required(),
  end_date: Joi.date().iso().min(Joi.ref('start_date')).max('now').required()
}).messages({
  'date.max': 'Dates cannot be in the future',
  'date.min': 'End date must be after start date'
});

// ID validation schema
const idSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.uuid': 'Invalid ID format. Must be a valid UUID.'
  })
});

// File upload validation
const fileValidationSchema = Joi.object({
  fieldname: Joi.string().valid('file').required(),
  originalname: Joi.string().pattern(/\.(csv)$/i).required().messages({
    'string.pattern.base': 'Only CSV files are allowed'
  }),
  mimetype: Joi.string().valid('text/csv', 'application/csv', 'text/plain').required(),
  size: Joi.number().max(52428800).required().messages({ // 50MB
    'number.max': 'File size cannot exceed 50MB'
  })
});

const validateBulkCategoryUpdate = (data) => {
  const { error, value } = bulkCategoryUpdateSchema.validate(data);
  if (error) {
    throw new Error(`Bulk category update validation error: ${error.details[0].message}`);
  }
  return value;
};

const validateAccount = (account) => {
  const { error, value } = accountSchema.validate(account);
  if (error) {
    throw new Error(`Account validation error: ${error.details[0].message}`);
  }
  return value;
};

const validateDateRange = (dates) => {
  const { error, value } = dateRangeSchema.validate(dates);
  if (error) {
    throw new Error(`Date range validation error: ${error.details[0].message}`);
  }
  return value;
};

const validateId = (id) => {
  const { error, value } = idSchema.validate({ id });
  if (error) {
    throw new Error(`ID validation error: ${error.details[0].message}`);
  }
  return value.id;
};

const validateFileUpload = (file) => {
  const { error, value } = fileValidationSchema.validate(file);
  if (error) {
    throw new Error(`File validation error: ${error.details[0].message}`);
  }
  return value;
};

// Enhanced request validation middleware
const createValidationMiddleware = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], { 
      abortEarly: false,
      stripUnknown: true 
    });
    
    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));
      
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors
      });
    }
    
    req[property] = value;
    next();
  };
};

export {
  validateTransaction,
  validateUploadParams,
  validateMerchantUpdate,
  validatePagination,
  validateTransactionFilters,
  validateAnalyticsParams,
  validateCSVRow,
  validateEmail,
  validatePassword,
  validateBulkCategoryUpdate,
  validateAccount,
  validateDateRange,
  validateId,
  validateFileUpload,
  sanitizeString,
  sanitizeObject,
  createValidationMiddleware,
  bulkCategoryUpdateSchema,
  accountSchema,
  dateRangeSchema,
  idSchema,
  fileValidationSchema
};