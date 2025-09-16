import mongoose from 'mongoose';
import Merchant from '../models/merchant.model.js';

async function fixMiscMerchants() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/personal-finance');
    console.log('Connected to MongoDB');

    // Define merchant fixes based on the analysis
    const merchantFixes = [
      {
        pattern: /state farm/i,
        category: 'Bills & Utilities',
        subcategory: 'Auto/Property Insurance'
      },
      {
        pattern: /walmart|wal-mart/i,
        category: 'Shopping',
        subcategory: 'General Merchandise'
      },
      {
        pattern: /uber/i,
        category: 'Transportation',
        subcategory: 'Public Transportation'
      },
      {
        pattern: /green valley golf/i,
        category: 'Entertainment',
        subcategory: 'Sports/Recreation'
      },
      {
        pattern: /aa employee travel/i,
        category: 'Transportation',
        subcategory: 'Travel'
      },
      {
        pattern: /depop/i,
        category: 'Shopping',
        subcategory: 'Online Shopping'
      },
      {
        pattern: /google.*royal match/i,
        category: 'Entertainment',
        subcategory: 'Games'
      },
      {
        pattern: /interest payment/i,
        category: 'Income',
        subcategory: 'Interest/Dividends'
      },
      {
        pattern: /nike/i,
        category: 'Shopping',
        subcategory: 'Clothing/Apparel'
      },
      {
        pattern: /id protection/i,
        category: 'Bills & Utilities',
        subcategory: 'Other Bills'
      },
      {
        pattern: /car wash/i,
        category: 'Transportation',
        subcategory: 'Car Wash/Maintenance'
      },
      {
        pattern: /dollar general|family dollar/i,
        category: 'Shopping',
        subcategory: 'General Merchandise'
      },
      {
        pattern: /cursor.*ai/i,
        category: 'Bills & Utilities',
        subcategory: 'Software/Subscriptions'
      },
      {
        pattern: /township|glenbard/i,
        category: 'Bills & Utilities',
        subcategory: 'Property Tax'
      },
      {
        pattern: /mortgage/i,
        category: 'Bills & Utilities',
        subcategory: 'Mortgage/Rent'
      },
      {
        pattern: /hulu/i,
        category: 'Entertainment',
        subcategory: 'Streaming Services'
      },
      {
        pattern: /shein/i,
        category: 'Shopping',
        subcategory: 'Clothing/Apparel'
      },
      {
        pattern: /hair.*beauty|salon/i,
        category: 'Personal Care',
        subcategory: 'Hair/Beauty'
      },
      {
        pattern: /city of.*park/i,
        category: 'Entertainment',
        subcategory: 'Sports/Recreation'
      },
      {
        pattern: /jersey.*mike.*sub/i,
        category: 'Food & Dining',
        subcategory: 'Fast Food'
      },
      {
        pattern: /deposit.*id.*number/i,
        category: 'Income',
        subcategory: 'Other Income'
      }
    ];

    console.log('\n🔍 Finding merchants to fix...');

    // Find all merchants categorized as "Other -> Miscellaneous"
    const miscMerchants = await Merchant.find({
      category: 'Other',
      subcategory: 'Miscellaneous'
    });

    console.log(`Found ${miscMerchants.length} merchants categorized as Other -> Miscellaneous`);

    let fixedCount = 0;
    const updates = [];

    for (const merchant of miscMerchants) {
      const merchantName = merchant.clean_name.toLowerCase();

      // Find matching pattern
      const matchingFix = merchantFixes.find(fix => fix.pattern.test(merchantName));

      if (matchingFix) {
        console.log(`✅ Fix: "${merchant.clean_name}" → ${matchingFix.category} -> ${matchingFix.subcategory}`);

        updates.push({
          updateOne: {
            filter: { merchant_id: merchant.merchant_id },
            update: {
              $set: {
                category: matchingFix.category,
                subcategory: matchingFix.subcategory,
                confidence_score: 85,
                classification_method: 'manual_fix'
              }
            }
          }
        });

        fixedCount++;
      } else {
        console.log(`❓ No fix found for: "${merchant.clean_name}"`);
      }
    }

    if (updates.length > 0) {
      console.log(`\n💾 Applying ${updates.length} merchant updates...`);
      const result = await Merchant.bulkWrite(updates);
      console.log(`✅ Updated ${result.modifiedCount} merchants`);
    }

    console.log(`\n📊 SUMMARY:`);
    console.log(`   Total miscellaneous merchants: ${miscMerchants.length}`);
    console.log(`   Fixed: ${fixedCount}`);
    console.log(`   Still need manual review: ${miscMerchants.length - fixedCount}`);

  } catch (error) {
    console.error('Error fixing merchants:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

// Run the fix
fixMiscMerchants();