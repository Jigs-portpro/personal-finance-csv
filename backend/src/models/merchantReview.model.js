import mongoose from 'mongoose';

const merchantReviewSchema = new mongoose.Schema({
  review_id: {
    type: String,
    required: true,
    unique: true,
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
    trim: true
  },
  suggested_category: {
    type: String,
    trim: true
  },
  suggested_subcategory: {
    type: String,
    trim: true
  },
  verification_result: {
    is_real_business: { type: Boolean, default: false },
    business_type: { type: String },
    confidence: { type: Number, min: 0, max: 100 },
    reasoning: { type: String }
  },
  review_status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'needs_info'],
    default: 'pending',
    index: true
  },
  transaction_count: {
    type: Number,
    default: 1,
    min: 1
  },
  total_amount: {
    type: Number,
    default: 0
  },
  first_seen: {
    type: Date,
    default: Date.now
  },
  last_seen: {
    type: Date,
    default: Date.now
  },
  priority: {
    type: String,
    enum: ['high', 'medium', 'low'],
    default: 'medium',
    index: true
  },
  reviewer_notes: {
    type: String,
    trim: true
  },
  reviewed_by: {
    type: String,
    trim: true
  },
  reviewed_at: {
    type: Date
  },
  approved_merchant_data: {
    clean_name: { type: String },
    category: { type: String },
    subcategory: { type: String },
    match_patterns: [{ type: String }]
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

merchantReviewSchema.index({ review_status: 1, priority: -1, created_at: -1 });
merchantReviewSchema.index({ transaction_count: -1, total_amount: -1 });

merchantReviewSchema.methods.markApproved = function(approvedData, reviewerName) {
  this.review_status = 'approved';
  this.approved_merchant_data = approvedData;
  this.reviewed_by = reviewerName;
  this.reviewed_at = new Date();
  return this.save();
};

merchantReviewSchema.methods.markRejected = function(reason, reviewerName) {
  this.review_status = 'rejected';
  this.reviewer_notes = reason;
  this.reviewed_by = reviewerName;
  this.reviewed_at = new Date();
  return this.save();
};

merchantReviewSchema.statics.getPendingHighPriority = function() {
  return this.find({
    review_status: 'pending',
    priority: 'high'
  }).sort({ transaction_count: -1, total_amount: -1 });
};

merchantReviewSchema.statics.updateTransactionStats = function(reviewId, amount) {
  return this.findOneAndUpdate(
    { review_id: reviewId },
    {
      $inc: { transaction_count: 1, total_amount: amount },
      $set: { last_seen: new Date() }
    },
    { upsert: false }
  );
};

export default mongoose.model('MerchantReview', merchantReviewSchema);