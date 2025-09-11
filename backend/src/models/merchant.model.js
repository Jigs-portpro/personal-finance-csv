import mongoose from 'mongoose';

const merchantInfoSchema = new mongoose.Schema({
  website: { type: String },
  phone: { type: String },
  address: { type: String },
  business_type: { type: String }
}, { _id: false });

const merchantSchema = new mongoose.Schema({
  merchant_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  clean_name: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  original_names: [{
    type: String,
    trim: true
  }],
  category: {
    type: String,
    required: true,
    enum: [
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
    ],
    index: true
  },
  subcategory: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  confidence_score: {
    type: Number,
    required: true,
    min: 0,
    max: 100,
    index: true
  },
  user_verified: {
    type: Boolean,
    default: false,
    index: true
  },
  merchant_info: merchantInfoSchema,
  classification_method: {
    type: String,
    required: true,
    enum: ['openai', 'fuzzy_match', 'exact_match', 'manual', 'fallback'],
    index: true
  },
  match_patterns: [{
    type: String,
    trim: true
  }]
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

merchantSchema.index({ clean_name: 'text', original_names: 'text' });
merchantSchema.index({ category: 1, subcategory: 1 });
merchantSchema.index({ confidence_score: -1, user_verified: -1 });

merchantSchema.methods.addOriginalName = function(name) {
  if (!this.original_names.includes(name)) {
    this.original_names.push(name);
    return this.save();
  }
  return Promise.resolve(this);
};

merchantSchema.methods.addMatchPattern = function(pattern) {
  if (!this.match_patterns.includes(pattern)) {
    this.match_patterns.push(pattern);
    return this.save();
  }
  return Promise.resolve(this);
};

merchantSchema.statics.findByName = function(name, threshold = 0.8) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return this.find({
    $or: [
      { clean_name: new RegExp(escapedName, 'i') },
      { original_names: new RegExp(escapedName, 'i') },
      { match_patterns: new RegExp(escapedName, 'i') }
    ]
  }).sort({ confidence_score: -1, user_verified: -1 });
};

merchantSchema.statics.findHighConfidence = function(minConfidence = 95) {
  return this.find({
    confidence_score: { $gte: minConfidence }
  }).sort({ confidence_score: -1 });
};

export default mongoose.model('Merchant', merchantSchema);