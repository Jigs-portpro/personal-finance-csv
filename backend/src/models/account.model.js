import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const accountSchema = new mongoose.Schema({
  account_id: {
    type: String,
    required: true,
    unique: true,
    index: true,
    default: uuidv4
  },
  account_name: {
    type: String,
    required: true,
    trim: true,
    maxLength: 100
  },
  account_type: {
    type: String,
    required: true,
    enum: ['checking', 'savings', 'credit_card', 'investment'],
    index: true
  },
  bank_name: {
    type: String,
    required: true,
    trim: true,
    maxLength: 100
  },
  last_four: {
    type: String,
    required: false,
    trim: true,
    match: /^\d{4}$/,
    maxLength: 4
  },
  is_active: {
    type: Boolean,
    default: true,
    index: true
  },
  opening_balance: {
    type: Number,
    default: 0
  },
  current_balance: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    trim: true,
    maxLength: 500
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

accountSchema.index({ account_type: 1, is_active: 1 });
accountSchema.index({ bank_name: 1, account_type: 1 });

accountSchema.methods.updateBalance = function(amount) {
  this.current_balance = (this.current_balance || 0) + amount;
  return this.save();
};

accountSchema.statics.findByType = function(accountType) {
  return this.find({ 
    account_type: accountType, 
    is_active: true 
  }).sort({ account_name: 1 });
};

accountSchema.statics.findByBank = function(bankName) {
  return this.find({ 
    bank_name: { $regex: new RegExp(bankName, 'i') }, 
    is_active: true 
  }).sort({ account_name: 1 });
};

accountSchema.statics.findActiveAccounts = function() {
  return this.find({ is_active: true }).sort({ account_type: 1, account_name: 1 });
};

export default mongoose.model('Account', accountSchema);