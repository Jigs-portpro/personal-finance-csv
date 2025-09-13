import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/personal-finance');
    console.log('MongoDB Connected');
  } catch (error) {
    console.error('Database connection error:', error);
    process.exit(1);
  }
};

const cleanupZeroTransactions = async () => {
  try {
    console.log('🔍 Looking for $0 transactions...');
    
    // Find all transactions with amount = 0
    const zeroTransactions = await Transaction.find({ amount: 0 });
    
    console.log(`📊 Found ${zeroTransactions.length} transactions with $0 amount`);
    
    if (zeroTransactions.length > 0) {
      // Show some examples
      console.log('📋 Examples of $0 transactions:');
      zeroTransactions.slice(0, 5).forEach((tx, index) => {
        console.log(`  ${index + 1}. ${tx.original_description} - ${tx.cleaned_description} (${tx.date.toDateString()})`);
      });
      
      // Ask for confirmation (in a real scenario, you might want to add a prompt)
      console.log(`\n🗑️ Deleting ${zeroTransactions.length} $0 transactions...`);
      
      const deleteResult = await Transaction.deleteMany({ amount: 0 });
      console.log(`✅ Successfully deleted ${deleteResult.deletedCount} $0 transactions`);
    } else {
      console.log('✅ No $0 transactions found - database is clean!');
    }
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  } finally {
    await mongoose.connection.close();
    console.log('📊 Database connection closed');
  }
};

// Run the cleanup
(async () => {
  await connectDB();
  await cleanupZeroTransactions();
})();