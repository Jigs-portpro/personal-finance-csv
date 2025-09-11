import { connectDB } from '../utils/database.js';
import Merchant from '../models/merchant.model.js';

async function clearMerchants() {
  try {
    console.log('🗑️  Clearing all merchants from database...');
    
    // Connect to database
    await connectDB();
    console.log('✅ Connected to database');

    // Clear all merchants
    const result = await Merchant.deleteMany({});
    console.log(`🗑️  Deleted ${result.deletedCount} merchants`);

    console.log('✅ All merchants cleared! Ready for fresh seed.');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error clearing merchants:', error);
    process.exit(1);
  }
}

clearMerchants();