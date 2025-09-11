import { connectDB, disconnectDB } from '../utils/database.js';
import Merchant from '../models/merchant.model.js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import { batchClassifyMerchants } from '../services/merchantClassification.service.js';

const loadMerchantsFromFiles = () => {
  const merchantsDir = '/Users/jigar/Code/Hobby/personal-finance-csv/files';
  const allMerchants = [];
  
  try {
    const files = fs.readdirSync(merchantsDir);
    const jsonFiles = files.filter(file => file.endsWith('.json'));
    
    console.log(`📁 Found ${jsonFiles.length} merchant JSON files`);
    
    for (const file of jsonFiles) {
      const filePath = path.join(merchantsDir, file);
      const fileContent = fs.readFileSync(filePath, 'utf8');
      const merchants = JSON.parse(fileContent);
      
      console.log(`  📄 ${file}: ${merchants.length} merchants`);
      allMerchants.push(...merchants);
    }
    
    console.log(`📊 Total merchants loaded: ${allMerchants.length}`);
    return allMerchants;
  } catch (error) {
    console.error('❌ Error loading merchant files:', error);
    throw error;
  }
};

const seedMerchants = async () => {
  try {
    console.log('🌱 Starting merchant seeding process...');
    
    await connectDB();
    console.log('✅ Connected to database');

    // Load merchants from JSON files
    const loadedMerchants = loadMerchantsFromFiles();
    
    // Remove duplicates based on clean_name
    const uniqueMerchants = [];
    const seenNames = new Set();
    
    for (const merchant of loadedMerchants) {
      if (!seenNames.has(merchant.clean_name)) {
        seenNames.add(merchant.clean_name);
        uniqueMerchants.push(merchant);
      } else {
        console.log(`⚠️  Skipping duplicate merchant: ${merchant.clean_name}`);
      }
    }
    
    console.log(`🔍 Removed ${loadedMerchants.length - uniqueMerchants.length} duplicates`);
    console.log(`📊 Processing ${uniqueMerchants.length} unique merchants`);

    // Database is already clean, proceeding with fresh import
    console.log('🆕 Fresh database - starting clean import');
    
    console.log(`💾 ${uniqueMerchants.length} merchants to insert`);

    if (uniqueMerchants.length === 0) {
      console.log('ℹ️  No merchants to insert');
      return;
    }

    // Use smart LLM classification for merchants that need it most
    console.log('🤖 Starting smart AI-powered merchant classification...');
    
    // Prioritize merchants that need LLM classification
    const merchantsNeedingAI = uniqueMerchants.filter(merchant => {
      return !merchant.category || 
             !merchant.subcategory || 
             merchant.confidence_score < 85 ||
             ['Technology', 'Financial Services', 'Other'].includes(merchant.category) ||
             merchant.subcategory === 'Uncategorized';
    });
    
    console.log(`🔍 Found ${merchantsNeedingAI.length} merchants that need AI classification`);
    console.log(`📊 ${uniqueMerchants.length - merchantsNeedingAI.length} merchants will use existing classification`);
    
    let classifiedMerchants = [...uniqueMerchants];
    
    if (merchantsNeedingAI.length > 0) {
      try {
        const aiClassifiedMerchants = await batchClassifyMerchants(merchantsNeedingAI, {
          batchSize: 5,
          delayMs: 1500 // Respect rate limits
        });
        
        // Merge AI classifications back into the main array
        const classifiedMap = new Map(aiClassifiedMerchants.map(m => [m.clean_name, m]));
        
        classifiedMerchants = uniqueMerchants.map(merchant => {
          const classified = classifiedMap.get(merchant.clean_name);
          return classified || merchant;
        });
        
        console.log('✅ AI classification completed successfully');
      } catch (error) {
        console.error('⚠️  AI classification failed, using fallback logic:', error.message);
        // Continue with original data if AI fails
      }
    } else {
      console.log('ℹ️  No merchants needed AI classification');
    }
    
    // Apply basic category mapping for any remaining unclassified merchants
    const validCategories = [
      'Food & Dining', 'Transportation', 'Shopping', 'Entertainment',
      'Bills & Utilities', 'Healthcare', 'Travel', 'Education',
      'Personal Care', 'Income', 'Transfers', 'Technology', 
      'Financial Services', 'Other'
    ];
    
    const categoryMapping = {
      'Software Services': 'Technology',
      'Financial': 'Financial Services',
      'Insurance': 'Financial Services',
      'Investment': 'Financial Services',
      'Automotive': 'Transportation',
      'Home Services': 'Other',
      'Professional Services': 'Other',
      'Government': 'Other',
      'Subscription': 'Bills & Utilities',
      'Recurring': 'Bills & Utilities'
    };
    
    const merchantsToInsert = classifiedMerchants.map(merchant => {
      const category = categoryMapping[merchant.category] || merchant.category;
      const finalCategory = validCategories.includes(category) ? category : 'Other';
      
      return {
        ...merchant,
        merchant_id: uuidv4(),
        category: finalCategory,
        subcategory: merchant.subcategory || 'Unknown',
        classification_method: merchant.classification_method || 'manual',
        confidence_score: merchant.confidence_score || 90,
        created_at: new Date(),
        updated_at: new Date()
      };
    });

    const result = await Merchant.insertMany(merchantsToInsert);
    console.log(`✅ Successfully inserted ${result.length} merchants`);

    // Display summary
    const categoryCount = await Merchant.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    console.log('\n📊 All merchants by category:');
    categoryCount.forEach(cat => {
      console.log(`  ${cat._id}: ${cat.count} merchants`);
    });

    const totalMerchants = await Merchant.countDocuments();
    console.log(`\n📈 Total merchants in database: ${totalMerchants}`);
    console.log('\n🎉 Merchant seeding completed successfully!');
    
  } catch (error) {
    console.error('❌ Error seeding merchants:', error);
    process.exit(1);
  } finally {
    await disconnectDB();
    console.log('🔌 Disconnected from database');
  }
};

if (process.argv[1].includes('seedMerchants.js')) {
  seedMerchants();
}

export default seedMerchants;