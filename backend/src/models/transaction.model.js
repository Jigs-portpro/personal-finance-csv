import mongoose from 'mongoose';

const anomalyFlagSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['duplicate', 'unusual_amount', 'unusual_merchant', 'unusual_time']
  },
  severity: {
    type: String,
    required: true,
    enum: ['low', 'medium', 'high']
  },
  description: {
    type: String,
    required: true
  },
  confidence: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  }
}, { _id: false });

const recurrencePatternSchema = new mongoose.Schema({
  frequency: {
    type: String,
    required: true,
    enum: ['daily', 'weekly', 'monthly', 'quarterly', 'yearly']
  },
  interval: {
    type: Number,
    required: true,
    min: 1
  },
  next_expected_date: {
    type: Date
  }
}, { _id: false });

const transactionSchema = new mongoose.Schema({
  transaction_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  date: {
    type: Date,
    required: true,
    index: true
  },
  amount: {
    type: Number,
    required: true,
    index: true
  },
  original_description: {
    type: String,
    required: true,
    trim: true
  },
  cleaned_description: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  description: {
    type: String,
    trim: true,
    index: true
  },
  confidence: {
    type: Number,
    min: 0,
    max: 100,
    index: true
  },
  method: {
    type: String,
    trim: true,
    enum: ['existing_merchant', 'ai_categorization', 'pattern', 'fallback', 'government_pattern', 'account_aware', 'return_detection'],
    index: true
  },
  merchant_id: {
    type: String,
    index: true
  },
  category: {
    type: String,
    required: true,
    enum: [
      'Income',             
      'Food & Dining',
      'Transportation',
      'Bills & Utilities',
      'Housing',          
      'Shopping',
      'Healthcare',
      'Entertainment',
      'Travel',
      'Personal Care',
      'Education',
      'Technology',
      'Financial Services',
      'Business Expenses',   
      'Transfers',
      'Taxes',              
      'Charitable',
      'Other'
    ],
    index: true
  },
  subcategory: {
    type: String,
    required: true,
    index: true
  },
  account_id: {
    type: String,
    required: true,
    index: true
  },
  account_type: {
    type: String,
    required: true,
    index: true
  },
  is_income: {
    type: Boolean,
    required: true,
    index: true
  },
  is_recurring: {
    type: Boolean,
    default: false,
    index: true
  },
  recurrence_pattern: recurrencePatternSchema,
  anomaly_flags: [anomalyFlagSchema]
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

transactionSchema.index({ date: -1, amount: -1 });
transactionSchema.index({ category: 1, subcategory: 1, date: -1 });
transactionSchema.index({ merchant_id: 1, date: -1 });
transactionSchema.index({ is_recurring: 1, date: -1 });
transactionSchema.index({ 'anomaly_flags.severity': 1 });
transactionSchema.index({ cleaned_description: 'text' });
transactionSchema.index({ account_id: 1, date: -1 });
transactionSchema.index({ account_id: 1, category: 1, date: -1 });

transactionSchema.methods.addAnomalyFlag = function(flag) {
  const existingFlag = this.anomaly_flags.find(f => f.type === flag.type);
  if (!existingFlag) {
    this.anomaly_flags.push(flag);
    return this.save();
  }
  return Promise.resolve(this);
};

transactionSchema.methods.markAsRecurring = function(pattern) {
  this.is_recurring = true;
  this.recurrence_pattern = pattern;
  return this.save();
};

transactionSchema.statics.findDuplicates = function(transaction, timeWindowHours = 2) {
  const timeWindow = timeWindowHours * 60 * 60 * 1000;
  const startTime = new Date(transaction.date.getTime() - timeWindow);
  const endTime = new Date(transaction.date.getTime() + timeWindow);
  
  return this.find({
    _id: { $ne: transaction._id },
    amount: transaction.amount,
    date: { $gte: startTime, $lte: endTime },
    account_id: transaction.account_id,
    $and: [
      { cleaned_description: transaction.cleaned_description },
      { merchant_id: transaction.merchant_id }
    ]
  });
};

transactionSchema.statics.findByDateRange = function(startDate, endDate) {
  return this.find({
    date: {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    }
  }).sort({ date: -1 });
};

transactionSchema.statics.findRecurring = function() {
  return this.find({ is_recurring: true }).sort({ date: -1 });
};

transactionSchema.statics.getSpendingByCategory = function(startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        date: { $gte: new Date(startDate), $lte: new Date(endDate) },
        is_income: false
      }
    },
    {
      $group: {
        _id: {
          category: '$category',
          subcategory: '$subcategory'
        },
        total_amount: { $sum: '$amount' },
        transaction_count: { $sum: 1 }
      }
    },
    {
      $group: {
        _id: '$_id.category',
        total_amount: { $sum: '$total_amount' },
        transaction_count: { $sum: '$transaction_count' },
        subcategories: {
          $push: {
            name: '$_id.subcategory',
            amount: '$total_amount',
            count: '$transaction_count'
          }
        }
      }
    },
    { $sort: { total_amount: -1 } }
  ]);
};

transactionSchema.statics.getMonthlyTrends = function(months = 12) {
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);
  
  return this.aggregate([
    {
      $match: {
        date: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          is_income: '$is_income'
        },
        total_amount: { $sum: '$amount' },
        transaction_count: { $sum: 1 }
      }
    },
    {
      $sort: { '_id.year': 1, '_id.month': 1 }
    }
  ]);
};

export default mongoose.model('Transaction', transactionSchema);