#!/usr/bin/env node

import mongoose from 'mongoose';
import stringSimilarity from 'string-similarity';
import Merchant from '../models/merchant.model.js';
import Transaction from '../models/transaction.model.js';
import { CATEGORIES, isValidCategory, isValidSubcategory } from '../config/categories.js';

class MerchantConsolidationValidator {
  constructor() {
    this.consolidationThreshold = 0.85;
    this.reviewThreshold = 0.8;
  }

  async validateAndFix() {
    try {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/personal-finance');
      console.log('🔗 Connected to MongoDB');

      console.log('\n📊 Running merchant consolidation validation...');

      // 1. Check for consolidation opportunities
      await this.findConsolidationOpportunities();

      // 2. Validate merchant categorizations
      await this.validateCategorizations();

      // 3. Fix obvious issues
      await this.fixObviousIssues();

      // 4. Generate consolidation report
      await this.generateReport();

      console.log('\n✅ Merchant consolidation validation complete!');

    } catch (error) {
      console.error('❌ Validation failed:', error);
    } finally {
      await mongoose.disconnect();
    }
  }

  async findConsolidationOpportunities() {
    console.log('\n🔍 Finding consolidation opportunities...');

    const merchants = await Merchant.find().lean();
    const opportunities = [];

    for (let i = 0; i < merchants.length; i++) {
      for (let j = i + 1; j < merchants.length; j++) {
        const similarity = stringSimilarity.compareTwoStrings(
          merchants[i].clean_name.toLowerCase(),
          merchants[j].clean_name.toLowerCase()
        );

        if (similarity >= this.reviewThreshold) {
          opportunities.push({
            merchant1: merchants[i],
            merchant2: merchants[j],
            similarity: Math.round(similarity * 100),
            shouldConsolidate: similarity >= this.consolidationThreshold
          });
        }
      }
    }

    console.log(`Found ${opportunities.length} potential consolidation opportunities:`);

    for (const opp of opportunities) {
      const action = opp.shouldConsolidate ? '🔗 CONSOLIDATE' : '⚠️  REVIEW';
      console.log(`  ${action}: "${opp.merchant1.clean_name}" ↔ "${opp.merchant2.clean_name}" (${opp.similarity}%)`);

      if (opp.shouldConsolidate) {
        await this.consolidateMerchants(opp.merchant1, opp.merchant2);
      }
    }
  }

  async consolidateMerchants(merchant1, merchant2) {
    try {
      // Choose the better merchant (higher confidence or user verified)
      const primaryMerchant = this.choosePrimaryMerchant(merchant1, merchant2);
      const secondaryMerchant = merchant1.merchant_id === primaryMerchant.merchant_id ? merchant2 : merchant1;

      console.log(`  🔗 Consolidating: "${secondaryMerchant.clean_name}" → "${primaryMerchant.clean_name}"`);

      // Update all transactions using the secondary merchant to use the primary
      const updatedTransactions = await Transaction.updateMany(
        { merchant_id: secondaryMerchant.merchant_id },
        {
          $set: {
            merchant_id: primaryMerchant.merchant_id,
            category: primaryMerchant.category,
            subcategory: primaryMerchant.subcategory
          }
        }
      );

      console.log(`    📝 Updated ${updatedTransactions.modifiedCount} transactions`);

      // Add secondary merchant's original names to primary
      await Merchant.findOneAndUpdate(
        { merchant_id: primaryMerchant.merchant_id },
        {
          $addToSet: {
            original_names: {
              $each: [
                secondaryMerchant.clean_name,
                ...secondaryMerchant.original_names
              ]
            }
          }
        }
      );

      // Remove the secondary merchant
      await Merchant.deleteOne({ merchant_id: secondaryMerchant.merchant_id });
      console.log(`    🗑️  Removed duplicate merchant: ${secondaryMerchant.clean_name}`);

    } catch (error) {
      console.error(`    ❌ Failed to consolidate: ${error.message}`);
    }
  }

  choosePrimaryMerchant(merchant1, merchant2) {
    // Priority: user_verified > higher confidence > more transactions > alphabetical
    if (merchant1.user_verified && !merchant2.user_verified) return merchant1;
    if (merchant2.user_verified && !merchant1.user_verified) return merchant2;

    if (merchant1.confidence_score !== merchant2.confidence_score) {
      return merchant1.confidence_score > merchant2.confidence_score ? merchant1 : merchant2;
    }

    // If equal, choose alphabetically first for consistency
    return merchant1.clean_name < merchant2.clean_name ? merchant1 : merchant2;
  }

  async validateCategorizations() {
    console.log('\n🏷️  Validating merchant categorizations...');

    const merchants = await Merchant.find().lean();
    const issues = [];

    for (const merchant of merchants) {
      // Check if category is valid
      if (!isValidCategory(merchant.category)) {
        issues.push({
          merchant_id: merchant.merchant_id,
          issue: 'invalid_category',
          current: merchant.category,
          suggested: 'Other'
        });
      }

      // Check if subcategory is valid for the category
      if (!isValidSubcategory(merchant.category, merchant.subcategory)) {
        issues.push({
          merchant_id: merchant.merchant_id,
          issue: 'invalid_subcategory',
          current: merchant.subcategory,
          suggested: CATEGORIES[merchant.category]?.subcategories?.[0] || 'Miscellaneous'
        });
      }
    }

    console.log(`Found ${issues.length} categorization issues`);

    for (const issue of issues) {
      console.log(`  ⚠️  ${issue.issue}: ${issue.current} → ${issue.suggested}`);
    }

    return issues;
  }

  async fixObviousIssues() {
    console.log('\n🔧 Fixing obvious categorization issues...');

    const fixes = [
      {
        pattern: /costco.*whse/i,
        category: 'Shopping',
        subcategory: 'Warehouse Club',
        reason: 'Costco warehouse stores'
      },
      {
        pattern: /costco.*gas/i,
        category: 'Transportation',
        subcategory: 'Gas/Fuel',
        reason: 'Costco gas stations'
      },
      {
        pattern: /automatic.*payment.*thank/i,
        category: 'Transfers',
        subcategory: 'Credit Card Payment',
        reason: 'Credit card autopay confirmations'
      },
      {
        pattern: /online.*transfer.*sav|online.*transfer.*chk/i,
        category: 'Transfers',
        subcategory: 'Internal Transfer',
        reason: 'Bank internal transfers'
      },
      {
        pattern: /new york life.*ins.*prem/i,
        category: 'Bills & Utilities',
        subcategory: 'Life Insurance',
        reason: 'Life insurance premiums'
      }
    ];

    let totalFixed = 0;

    for (const fix of fixes) {
      const result = await Merchant.updateMany(
        { clean_name: { $regex: fix.pattern } },
        {
          $set: {
            category: fix.category,
            subcategory: fix.subcategory,
            confidence_score: 90
          }
        }
      );

      if (result.modifiedCount > 0) {
        console.log(`  ✅ Fixed ${result.modifiedCount} merchants: ${fix.reason}`);
        totalFixed += result.modifiedCount;
      }
    }

    console.log(`Total merchants fixed: ${totalFixed}`);
  }

  async generateReport() {
    console.log('\n📋 Generating consolidation report...');

    const totalMerchants = await Merchant.countDocuments();
    const unverified = await Merchant.countDocuments({ user_verified: false });
    const lowConfidence = await Merchant.countDocuments({ confidence_score: { $lt: 80 } });
    const highConfidence = await Merchant.countDocuments({ confidence_score: { $gte: 90 } });

    const categoryBreakdown = await Merchant.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    console.log(`📊 Final Statistics:`);
    console.log(`  Total merchants: ${totalMerchants}`);
    console.log(`  Unverified: ${unverified} (${Math.round(unverified/totalMerchants*100)}%)`);
    console.log(`  Low confidence (<80%): ${lowConfidence}`);
    console.log(`  High confidence (>=90%): ${highConfidence}`);

    console.log(`\n📈 Category breakdown:`);
    categoryBreakdown.forEach(cat => {
      const percentage = Math.round(cat.count / totalMerchants * 100);
      console.log(`  ${cat._id}: ${cat.count} (${percentage}%)`);
    });
  }
}

// Run the validation if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const validator = new MerchantConsolidationValidator();
  validator.validateAndFix();
}

export default MerchantConsolidationValidator;