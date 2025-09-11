import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema({
  subscription_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  merchant_id: {
    type: String,
    ref: 'Merchant',
    required: true,
    index: true
  },
  amount: {
    type: Number,
    required: true
  },
  frequency: {
    type: String,
    required: true,
    enum: ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'],
    index: true
  },
  interval: {
    type: Number,
    required: true,
    min: 1,
    default: 1
  },
  start_date: {
    type: Date,
    required: true,
    index: true
  },
  end_date: {
    type: Date,
    index: true
  },
  is_active: {
    type: Boolean,
    default: true,
    index: true
  },
  last_charged: {
    type: Date,
    required: true,
    index: true
  },
  next_expected: {
    type: Date,
    required: true,
    index: true
  },
  variance_threshold: {
    type: Number,
    default: 5.0,
    min: 0
  },
  transactions: [{
    type: String,
    ref: 'Transaction'
  }]
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

subscriptionSchema.index({ merchant_id: 1, is_active: 1 });
subscriptionSchema.index({ next_expected: 1, is_active: 1 });
subscriptionSchema.index({ frequency: 1, is_active: 1 });

subscriptionSchema.methods.updateNextExpected = function() {
  const lastCharged = new Date(this.last_charged);
  const nextExpected = new Date(lastCharged);
  
  switch (this.frequency) {
    case 'daily':
      nextExpected.setDate(lastCharged.getDate() + this.interval);
      break;
    case 'weekly':
      nextExpected.setDate(lastCharged.getDate() + (this.interval * 7));
      break;
    case 'monthly':
      nextExpected.setMonth(lastCharged.getMonth() + this.interval);
      break;
    case 'quarterly':
      nextExpected.setMonth(lastCharged.getMonth() + (this.interval * 3));
      break;
    case 'yearly':
      nextExpected.setFullYear(lastCharged.getFullYear() + this.interval);
      break;
  }
  
  this.next_expected = nextExpected;
  return this.save();
};

subscriptionSchema.methods.addTransaction = function(transactionId) {
  if (!this.transactions.includes(transactionId)) {
    this.transactions.push(transactionId);
    this.last_charged = new Date();
    this.updateNextExpected();
    return this.save();
  }
  return Promise.resolve(this);
};

subscriptionSchema.methods.isAmountInRange = function(amount) {
  const variance = (this.variance_threshold / 100) * this.amount;
  return Math.abs(amount - this.amount) <= variance;
};

subscriptionSchema.statics.findActive = function() {
  return this.find({ is_active: true }).populate('merchant_id').sort({ next_expected: 1 });
};

subscriptionSchema.statics.findOverdue = function(days = 7) {
  const overdueDate = new Date();
  overdueDate.setDate(overdueDate.getDate() - days);
  
  return this.find({
    is_active: true,
    next_expected: { $lt: overdueDate }
  }).populate('merchant_id');
};

subscriptionSchema.statics.findUpcoming = function(days = 7) {
  const upcomingDate = new Date();
  upcomingDate.setDate(upcomingDate.getDate() + days);
  
  return this.find({
    is_active: true,
    next_expected: { $lte: upcomingDate, $gte: new Date() }
  }).populate('merchant_id').sort({ next_expected: 1 });
};

subscriptionSchema.statics.getTotalMonthlySpending = function() {
  return this.aggregate([
    {
      $match: { is_active: true }
    },
    {
      $addFields: {
        monthly_amount: {
          $switch: {
            branches: [
              { case: { $eq: ['$frequency', 'daily'] }, then: { $multiply: ['$amount', 30] } },
              { case: { $eq: ['$frequency', 'weekly'] }, then: { $multiply: ['$amount', 4.33] } },
              { case: { $eq: ['$frequency', 'monthly'] }, then: '$amount' },
              { case: { $eq: ['$frequency', 'quarterly'] }, then: { $divide: ['$amount', 3] } },
              { case: { $eq: ['$frequency', 'yearly'] }, then: { $divide: ['$amount', 12] } }
            ],
            default: 0
          }
        }
      }
    },
    {
      $group: {
        _id: null,
        total_monthly: { $sum: '$monthly_amount' },
        subscription_count: { $sum: 1 }
      }
    }
  ]);
};

export default mongoose.model('Subscription', subscriptionSchema);