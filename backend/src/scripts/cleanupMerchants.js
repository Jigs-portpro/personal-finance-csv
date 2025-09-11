import { connectDB } from '../utils/database.js';
import Merchant from '../models/merchant.model.js';

async function cleanupMerchants() {
  try {
    console.log('🔍 Analyzing merchant database...');
    
    // Connect to database
    await connectDB();
    console.log('✅ Connected to database');

    // Get all merchants
    const allMerchants = await Merchant.find({}).sort({ created_at: 1 });
    console.log(`📊 Total merchants in database: ${allMerchants.length}`);

    // Find merchants that were likely created during CSV uploads
    // These would be:
    // 1. Created after the original seed (check classification_method)
    // 2. Have 'openai' or 'fallback' classification_method
    // 3. Have very simple names that look like they came from CSV descriptions

    const originalMerchants = allMerchants.filter(m => 
      m.classification_method === 'ai_comprehensive' || 
      m.classification_method === 'manual'
    );

    const testMerchants = allMerchants.filter(m => 
      m.classification_method === 'openai' || 
      m.classification_method === 'fallback'
    );

    console.log(`📈 Original merchants (from seed): ${originalMerchants.length}`);
    console.log(`🧪 Test merchants (from CSV uploads): ${testMerchants.length}`);

    if (testMerchants.length === 0) {
      console.log('✅ No test merchants to clean up');
      process.exit(0);
    }

    // Show sample test merchants for review
    console.log('\n🔍 Sample test merchants that will be deleted:');
    testMerchants.slice(0, 10).forEach(m => {
      console.log(`  - ${m.clean_name} (${m.classification_method}) - ${m.category}/${m.subcategory}`);
    });

    if (testMerchants.length > 10) {
      console.log(`  ... and ${testMerchants.length - 10} more`);
    }

    // Ask for confirmation (in production, you might want to prompt)
    console.log(`\n⚠️  This will delete ${testMerchants.length} test merchants, keeping ${originalMerchants.length} original ones.`);
    
    // Delete test merchants
    const deleteResult = await Merchant.deleteMany({
      classification_method: { $in: ['openai', 'fallback'] }
    });

    console.log(`🗑️  Deleted ${deleteResult.deletedCount} test merchants`);
    
    // Verify final count
    const finalCount = await Merchant.countDocuments();
    console.log(`📊 Final merchant count: ${finalCount}`);
    
    console.log('✅ Merchant cleanup completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during merchant cleanup:', error);
    process.exit(1);
  }
}

cleanupMerchants();