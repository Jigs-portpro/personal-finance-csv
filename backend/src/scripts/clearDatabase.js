import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';
import Merchant from '../models/merchant.model.js';
import Subscription from '../models/subscription.model.js';
import { connectDB } from '../utils/database.js';

const clearDatabase = async () => {
  try {
    console.log('🗑️  Clearing database for fresh start...');
    
    await connectDB();
    
    // Clear all collections
    const deletedTransactions = await Transaction.deleteMany({});
    console.log(`✅ Deleted ${deletedTransactions.deletedCount} transactions`);
    
    const deletedMerchants = await Merchant.deleteMany({});
    console.log(`✅ Deleted ${deletedMerchants.deletedCount} merchants`);
    
    const deletedSubscriptions = await Subscription.deleteMany({});
    console.log(`✅ Deleted ${deletedSubscriptions.deletedCount} subscriptions`);
    
    console.log('🎉 Database cleared successfully!');
    console.log('📤 Ready for fresh uploads with improved categorization');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error clearing database:', error);
    process.exit(1);
  }
};

clearDatabase();