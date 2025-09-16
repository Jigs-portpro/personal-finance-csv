import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';
import improvedCategorizationService from '../services/improvedCategorization.service.js';

async function analyzeStillMiscTransactions() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/personal-finance');
    console.log('Connected to MongoDB');

    // Find all transactions still categorized as "Other -> Miscellaneous"
    const miscTransactions = await Transaction.find({
      category: 'Other',
      subcategory: 'Miscellaneous'
    });

    console.log(`\n🔍 Found ${miscTransactions.length} transactions still categorized as Other -> Miscellaneous\n`);

    const patterns = new Map();
    const uniqueDescriptions = new Set();

    for (const transaction of miscTransactions) {
      const desc = transaction.description || transaction.original_description || 'undefined';

      // Track unique descriptions
      uniqueDescriptions.add(desc);

      // Extract patterns (first few words)
      const words = desc.toLowerCase().split(/\s+/).slice(0, 3).join(' ');
      patterns.set(words, (patterns.get(words) || 0) + 1);

      console.log(`📝 "${desc}"`);
      console.log(`   Amount: $${transaction.amount}, Account: ${transaction.account_type}, Income: ${transaction.is_income}`);

      // Test what the current categorization would return
      try {
        const testResult = await improvedCategorizationService.categorizeTransaction({
          description: desc,
          original_description: transaction.original_description,
          amount: transaction.amount,
          account_type: transaction.account_type,
          is_income: transaction.is_income
        });
        console.log(`   Current result: ${testResult.category} -> ${testResult.subcategory} (${testResult.confidence}%, ${testResult.method})`);
        console.log(`   Cleaned: "${testResult.cleaned_description}"`);
      } catch (error) {
        console.log(`   Error: ${error.message}`);
      }
      console.log();
    }

    console.log(`\n📊 PATTERN ANALYSIS (most common patterns):`);
    const sortedPatterns = Array.from(patterns.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    sortedPatterns.forEach(([pattern, count]) => {
      console.log(`   "${pattern}": ${count} transactions`);
    });

    console.log(`\n🔢 UNIQUE DESCRIPTIONS: ${uniqueDescriptions.size}`);

  } catch (error) {
    console.error('Error analyzing transactions:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

// Run the analysis
analyzeStillMiscTransactions();