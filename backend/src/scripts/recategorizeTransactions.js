import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';
import improvedCategorizationService from '../services/improvedCategorization.service.js';

async function recategorizeTransactions() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/personal-finance');
    console.log('Connected to MongoDB');

    // Find all transactions categorized as "Other -> Miscellaneous"
    const miscTransactions = await Transaction.find({
      category: 'Other',
      subcategory: 'Miscellaneous'
    });

    console.log(`\n🔍 Found ${miscTransactions.length} transactions categorized as Other -> Miscellaneous`);

    if (miscTransactions.length === 0) {
      console.log('No transactions to recategorize');
      return;
    }

    console.log('\n⚠️  This will update transactions in your database.');
    console.log('Press Ctrl+C to cancel, or wait 5 seconds to continue...\n');

    // 5 second delay to allow cancellation
    await new Promise(resolve => setTimeout(resolve, 5000));

    let improvedCount = 0;
    let batchUpdates = [];

    console.log('🚀 Starting recategorization...\n');

    for (let i = 0; i < miscTransactions.length; i++) {
      const transaction = miscTransactions[i];

      console.log(`[${i + 1}/${miscTransactions.length}] Processing: "${transaction.description}"`);

      try {
        // Get new categorization
        const newResult = await improvedCategorizationService.categorizeTransaction({
          description: transaction.description,
          original_description: transaction.original_description,
          amount: transaction.amount,
          account_type: transaction.account_type,
          is_income: transaction.is_income
        });

        // Only update if it's genuinely improved (not Other -> Miscellaneous)
        if (newResult.category !== 'Other' || newResult.subcategory !== 'Miscellaneous') {
          console.log(`   ✅ Updating: ${transaction.category}/${transaction.subcategory} → ${newResult.category}/${newResult.subcategory}`);

          batchUpdates.push({
            updateOne: {
              filter: { transaction_id: transaction.transaction_id },
              update: {
                $set: {
                  category: newResult.category,
                  subcategory: newResult.subcategory,
                  merchant_id: newResult.merchant_id,
                  cleaned_description: newResult.cleaned_description,
                  confidence: newResult.confidence,
                  classification_method: newResult.method,
                  is_income: newResult.is_income
                }
              }
            }
          });

          improvedCount++;
        } else {
          console.log(`   ❌ Still: ${newResult.category}/${newResult.subcategory}`);
        }

        // Process in batches of 10 to avoid overwhelming the database
        if (batchUpdates.length >= 10) {
          console.log(`   💾 Saving batch of ${batchUpdates.length} updates...`);
          await Transaction.bulkWrite(batchUpdates);
          batchUpdates = [];
        }

      } catch (error) {
        console.error(`   ❌ Error processing transaction ${transaction.transaction_id}:`, error.message);
      }
    }

    // Process remaining updates
    if (batchUpdates.length > 0) {
      console.log(`\n💾 Saving final batch of ${batchUpdates.length} updates...`);
      await Transaction.bulkWrite(batchUpdates);
    }

    console.log(`\n📊 RECATEGORIZATION COMPLETE:`);
    console.log(`   Total processed: ${miscTransactions.length}`);
    console.log(`   Successfully improved: ${improvedCount} (${Math.round((improvedCount / miscTransactions.length) * 100)}%)`);
    console.log(`   Still miscellaneous: ${miscTransactions.length - improvedCount}`);

    // Show updated category breakdown
    console.log(`\n📈 Updated category breakdown:`);
    const updatedStats = await Transaction.aggregate([
      { $group: {
          _id: { category: '$category', subcategory: '$subcategory' },
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 15 }
    ]);

    updatedStats.forEach(stat => {
      console.log(`   ${stat._id.category} -> ${stat._id.subcategory}: ${stat.count} transactions`);
    });

  } catch (error) {
    console.error('Error during recategorization:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

// Check if script was run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  recategorizeTransactions();
}

export default recategorizeTransactions;