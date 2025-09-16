#!/usr/bin/env node

import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';
import Merchant from '../models/merchant.model.js';
import Subscription from '../models/subscription.model.js';

async function clearAllData() {
  try {
    await mongoose.connect('mongodb://localhost:27017/personal-finance');
    console.log('Connected to MongoDB');

    console.log('\n🧹 Starting complete database cleanup...\n');

    // Get counts before deletion
    const [transactionCount, merchantCount, subscriptionCount] = await Promise.all([
      Transaction.countDocuments(),
      Merchant.countDocuments(),
      Subscription.countDocuments()
    ]);

    console.log('📊 Current database contents:');
    console.log(`  📄 Transactions: ${transactionCount}`);
    console.log(`  🏪 Merchants: ${merchantCount}`);
    console.log(`  🔄 Subscriptions: ${subscriptionCount}`);
    console.log(`  📈 Total records: ${transactionCount + merchantCount + subscriptionCount}`);

    if (transactionCount + merchantCount + subscriptionCount === 0) {
      console.log('\n✨ Database is already empty. Nothing to clear.');
      return;
    }

    console.log('\n⚠️  WARNING: This will permanently delete ALL data!');
    console.log('   - All transactions');
    console.log('   - All merchants');
    console.log('   - All subscriptions');
    console.log('   - All analytics will be reset');

    // In a real CLI tool, you'd want to add confirmation
    // For now, we'll proceed with a 3-second delay
    console.log('\n⏳ Starting deletion in 3 seconds...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('⏳ 2...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('⏳ 1...');
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('\n🗑️  Deleting all data...');

    // Delete in order (transactions first since they reference merchants)
    console.log('  🗑️  Deleting transactions...');
    const deletedTransactions = await Transaction.deleteMany({});
    console.log(`    ✅ Deleted ${deletedTransactions.deletedCount} transactions`);

    console.log('  🗑️  Deleting subscriptions...');
    const deletedSubscriptions = await Subscription.deleteMany({});
    console.log(`    ✅ Deleted ${deletedSubscriptions.deletedCount} subscriptions`);

    console.log('  🗑️  Deleting merchants...');
    const deletedMerchants = await Merchant.deleteMany({});
    console.log(`    ✅ Deleted ${deletedMerchants.deletedCount} merchants`);

    // Verify cleanup
    const [finalTransactions, finalMerchants, finalSubscriptions] = await Promise.all([
      Transaction.countDocuments(),
      Merchant.countDocuments(),
      Subscription.countDocuments()
    ]);

    console.log('\n📊 Final database state:');
    console.log(`  📄 Transactions: ${finalTransactions}`);
    console.log(`  🏪 Merchants: ${finalMerchants}`);
    console.log(`  🔄 Subscriptions: ${finalSubscriptions}`);

    if (finalTransactions === 0 && finalMerchants === 0 && finalSubscriptions === 0) {
      console.log('\n🎉 SUCCESS! Database completely cleared.');
      console.log('\n📋 What to do next:');
      console.log('  1. Navigate to http://localhost:3040/merchants to see empty merchant list');
      console.log('  2. Upload a CSV file to test the fixed Amex logic');
      console.log('  3. Check analytics to verify income calculations are correct');
      console.log('  4. Use merchant management page to clean up any duplicates');
    } else {
      console.log('\n❌ Warning: Some data may remain in the database');
    }

  } catch (error) {
    console.error('❌ Script error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

// Check if script is being run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  clearAllData().then(() => {
    console.log('\n✨ Cleanup script completed');
    process.exit(0);
  }).catch(error => {
    console.error('❌ Cleanup failed:', error);
    process.exit(1);
  });
}

export default clearAllData;