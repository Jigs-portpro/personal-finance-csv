import mongoose from 'mongoose';
import Transaction from '../models/transaction.model.js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Enhanced cleanDescription method - matches the one in improvedCategorization.service.js
 */
function cleanDescription(description) {
  if (!description) return 'Unknown Transaction';

  return description
    // Remove payment method prefixes (most common patterns)
    .replace(/^AplPay\s+/gi, '') // Apple Pay transactions
    .replace(/^ApplePay\s+/gi, '') // Alternative Apple Pay format
    .replace(/^Apple Pay\s+/gi, '') // Full Apple Pay format
    .replace(/^GooglePay\s+/gi, '') // Google Pay transactions
    .replace(/^Google Pay\s+/gi, '') // Full Google Pay format
    .replace(/^SamsungPay\s+/gi, '') // Samsung Pay transactions
    .replace(/^Samsung Pay\s+/gi, '') // Full Samsung Pay format
    .replace(/^PayPal\s+/gi, '') // PayPal prefix
    .replace(/^Venmo\s+/gi, '') // Venmo prefix
    .replace(/^Zelle\s+/gi, '') // Zelle prefix
    .replace(/^CashApp\s+/gi, '') // Cash App prefix
    .replace(/^Cash App\s+/gi, '') // Cash App full format

    // Remove transaction type indicators
    .replace(/^POS\s+/gi, '') // Point of Sale
    .replace(/^ACH\s+/gi, '') // ACH transfers
    .replace(/^DEBIT\s+/gi, '') // Debit card transactions
    .replace(/^CREDIT\s+/gi, '') // Credit transactions

    // Existing cleaning rules
    .replace(/\s+ID:\s*\d+/gi, '') // Remove " ID: 123456"
    .replace(/\s+PPD\s+ID:\s*\d+/gi, '') // Remove " PPD ID: 123456"
    .replace(/\*[A-Z0-9]+/g, '') // Remove "*M82XY4" type codes
    .replace(/\s+\d{5,}/g, '') // Remove long number sequences
    .replace(/\s{2,}/g, ' ') // Multiple spaces to single
    .trim();
}

async function cleanExistingDescriptions() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Find transactions with payment method prefixes that need cleaning
    const paymentMethodPrefixes = [
      /^AplPay\s+/i,
      /^ApplePay\s+/i,
      /^Apple Pay\s+/i,
      /^GooglePay\s+/i,
      /^Google Pay\s+/i,
      /^SamsungPay\s+/i,
      /^Samsung Pay\s+/i,
      /^PayPal\s+/i,
      /^Venmo\s+/i,
      /^Zelle\s+/i,
      /^CashApp\s+/i,
      /^Cash App\s+/i,
      /^POS\s+/i,
      /^ACH\s+/i,
      /^DEBIT\s+/i,
      /^CREDIT\s+/i
    ];

    const transactions = await Transaction.find({
      $or: paymentMethodPrefixes.map(pattern => ({
        $or: [
          { cleaned_description: { $regex: pattern } },
          { original_description: { $regex: pattern } }
        ]
      }))
    });

    console.log(`🔍 Found ${transactions.length} transactions with payment method prefixes to clean`);

    let updatedCount = 0;

    for (const transaction of transactions) {
      // Clean both descriptions - use original_description as the source
      const newCleanedDescription = cleanDescription(transaction.original_description);

      // Only update if the cleaned description actually changed
      if (newCleanedDescription !== transaction.cleaned_description) {
        console.log(`📝 Updating Transaction ID: ${transaction.transaction_id}`);
        console.log(`   Before: "${transaction.cleaned_description}"`);
        console.log(`   After:  "${newCleanedDescription}"`);
        console.log(`   Original: "${transaction.original_description}"`);
        console.log('   ---');

        await Transaction.updateOne(
          { transaction_id: transaction.transaction_id },
          {
            cleaned_description: newCleanedDescription,
            updated_at: new Date()
          }
        );

        updatedCount++;
      }
    }

    console.log(`✅ Successfully updated ${updatedCount} transaction descriptions`);
    console.log(`📊 Total transactions checked: ${transactions.length}`);

  } catch (error) {
    console.error('❌ Error cleaning existing descriptions:', error);
    process.exit(1);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    process.exit(0);
  }
}

// Run the script
console.log('🧹 Starting cleanup of existing transaction descriptions...');
cleanExistingDescriptions();