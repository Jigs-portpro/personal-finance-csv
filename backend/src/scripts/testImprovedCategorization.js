import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';
import improvedCategorizationService from '../services/improvedCategorization.service.js';

async function testImprovedCategorization() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/personal-finance');
    console.log('Connected to MongoDB');

    // Find all transactions categorized as "Other -> Miscellaneous"
    const miscTransactions = await Transaction.find({
      category: 'Other',
      subcategory: 'Miscellaneous'
    }).limit(50);

    console.log(`\n🔍 Found ${miscTransactions.length} transactions categorized as Other -> Miscellaneous\n`);

    let improvedCount = 0;
    const improvements = [];

    for (const transaction of miscTransactions) {
      console.log(`\n📝 Testing: "${transaction.description}"`);
      console.log(`   Current: ${transaction.category} -> ${transaction.subcategory}`);

      // Test the improved categorization
      const newResult = await improvedCategorizationService.categorizeTransaction({
        description: transaction.description,
        original_description: transaction.original_description,
        amount: transaction.amount,
        account_type: transaction.account_type,
        is_income: transaction.is_income
      });

      if (newResult.category !== 'Other' || newResult.subcategory !== 'Miscellaneous') {
        console.log(`   ✅ NEW: ${newResult.category} -> ${newResult.subcategory} (${newResult.confidence}% confidence, method: ${newResult.method})`);
        improvedCount++;
        improvements.push({
          transaction_id: transaction.transaction_id,
          original_description: transaction.description,
          old_category: `${transaction.category} -> ${transaction.subcategory}`,
          new_category: `${newResult.category} -> ${newResult.subcategory}`,
          confidence: newResult.confidence,
          method: newResult.method,
          cleaned_description: newResult.cleaned_description
        });
      } else {
        console.log(`   ❌ Still: ${newResult.category} -> ${newResult.subcategory}`);
      }
    }

    console.log(`\n📊 SUMMARY:`);
    console.log(`   Total tested: ${miscTransactions.length}`);
    console.log(`   Improved: ${improvedCount} (${Math.round((improvedCount / miscTransactions.length) * 100)}%)`);
    console.log(`   Still miscellaneous: ${miscTransactions.length - improvedCount}`);

    if (improvements.length > 0) {
      console.log(`\n🎯 TOP IMPROVEMENTS:`);
      improvements
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 10)
        .forEach((imp, i) => {
          console.log(`   ${i + 1}. "${imp.original_description}"`);
          console.log(`      ${imp.old_category} → ${imp.new_category} (${imp.confidence}%)`);
          console.log(`      Cleaned: "${imp.cleaned_description}"`);
          console.log();
        });
    }

    // Test specific examples mentioned by user
    console.log(`\n🎯 TESTING SPECIFIC EXAMPLES:`);
    const testCases = [
      "AplPay STARBUCKS STOWEST CHICAGO IL",
      "GooglePay MCDONALD'S #12345",
      "AMAZON.COM*M82XY4 SEATTLE WA",
      "TARGET T-1234 ANYTOWN NY"
    ];

    for (const testDesc of testCases) {
      console.log(`\n📝 Testing: "${testDesc}"`);
      const result = await improvedCategorizationService.categorizeTransaction({
        description: testDesc,
        amount: -25.50,
        account_type: 'credit_card',
        is_income: false
      });
      console.log(`   Result: ${result.category} -> ${result.subcategory} (${result.confidence}% confidence)`);
      console.log(`   Cleaned: "${result.cleaned_description}"`);
      console.log(`   Method: ${result.method}`);
    }

  } catch (error) {
    console.error('Error testing categorization:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

// Run the test
testImprovedCategorization();