#!/usr/bin/env node

import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';
import improvedCategorizationService from '../services/improvedCategorization.service.js';

async function fixFakeReturns() {
  try {
    await mongoose.connect('mongodb://localhost:27017/personal-finance');
    console.log('Connected to MongoDB');

    // Find all transactions with artificially added ' Return' suffix
    const fakeReturns = await Transaction.find({
      cleaned_description: { $regex: ' Return$', $options: 'i' },
      is_income: true,
      category: 'Income',
      subcategory: 'Refund/Return'
    });

    console.log(`Found ${fakeReturns.length} fake return transactions to fix`);

    let fixed = 0;
    let errors = 0;

    for (const transaction of fakeReturns) {
      try {
        console.log(`\nFixing: ${transaction.original_description} (${transaction.amount})`);

        // Remove the artificial " Return" suffix from cleaned description
        const originalCleanedDesc = transaction.cleaned_description.replace(/ Return$/i, '');

        // Recategorize this transaction properly as an expense
        const recategorized = await improvedCategorizationService.categorizeTransaction({
          description: transaction.original_description,
          amount: Math.abs(transaction.amount), // Use absolute amount for categorization
          date: transaction.date,
          account_type: transaction.account_type,
          is_income: false // Force as expense since these are charges from CSV
        });

        // Update the transaction
        await Transaction.findByIdAndUpdate(transaction._id, {
          cleaned_description: recategorized.cleaned_description,
          category: recategorized.category,
          subcategory: recategorized.subcategory,
          merchant_id: recategorized.merchant_id,
          is_income: false, // These are expenses, not income
          amount: -Math.abs(transaction.amount), // Ensure negative for credit card expenses
          // Keep confidence and method from recategorization
          confidence: recategorized.confidence,
          method: `fixed_fake_return_${recategorized.method}`
        });

        console.log(`  ✅ Fixed: ${recategorized.category} / ${recategorized.subcategory}`);
        fixed++;

      } catch (error) {
        console.error(`  ❌ Error fixing transaction ${transaction._id}:`, error.message);
        errors++;
      }
    }

    console.log(`\n📊 Summary:`);
    console.log(`  ✅ Fixed: ${fixed} transactions`);
    console.log(`  ❌ Errors: ${errors} transactions`);
    console.log(`  🎯 Total processed: ${fakeReturns.length} transactions`);

    if (fixed > 0) {
      console.log(`\n🎉 Success! Credit card income should now be more accurate.`);
      console.log(`   These transactions are now properly categorized as expenses.`);
    }

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

// Run the script
fixFakeReturns();