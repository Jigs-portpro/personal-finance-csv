import { connectDB } from '../utils/database.js';
import Transaction from '../models/transaction.model.js';
import Subscription from '../models/subscription.model.js';

async function clearTransactions() {
  try {
    console.log('🗑️  Clearing all transactions and subscriptions from database...');
    
    // Connect to database
    await connectDB();
    console.log('✅ Connected to database');

    // Clear all transactions
    const transactionResult = await Transaction.deleteMany({});
    console.log(`🗑️  Deleted ${transactionResult.deletedCount} transactions`);

    // Clear all subscriptions (since they're linked to transactions)
    const subscriptionResult = await Subscription.deleteMany({});
    console.log(`🗑️  Deleted ${subscriptionResult.deletedCount} subscriptions`);

    console.log('✅ Database cleared successfully!');
    console.log('📊 Ready for fresh transaction imports');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error clearing database:', error);
    process.exit(1);
  }
}

clearTransactions();