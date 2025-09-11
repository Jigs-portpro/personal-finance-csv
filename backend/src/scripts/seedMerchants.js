import { connectDB, disconnectDB } from '../utils/database.js';
import Merchant from '../models/merchant.model.js';
import { v4 as uuidv4 } from 'uuid';

const sampleMerchants = [
  // Food & Dining
  {
    clean_name: 'McDonald\'s',
    original_names: ['MCDONALD\'S #1234', 'MCDONALDS', 'MCD 1234'],
    category: 'Food & Dining',
    subcategory: 'Fast Food',
    confidence_score: 98,
    user_verified: true,
    merchant_info: {
      business_type: 'Fast Food Restaurant'
    },
    classification_method: 'manual',
    match_patterns: ['\\bmcdonald', '\\bmcd\\b']
  },
  {
    clean_name: 'Starbucks',
    original_names: ['STARBUCKS #2345', 'STARBUCKS COFFEE', 'SBX 2345'],
    category: 'Food & Dining',
    subcategory: 'Coffee & Tea',
    confidence_score: 97,
    user_verified: true,
    merchant_info: {
      business_type: 'Coffee Shop'
    },
    classification_method: 'manual',
    match_patterns: ['\\bstarbucks', '\\bsbx\\b']
  },
  {
    clean_name: 'Whole Foods Market',
    original_names: ['WHOLE FOODS MKT', 'WFM #123', 'WHOLEFOODS'],
    category: 'Food & Dining',
    subcategory: 'Groceries',
    confidence_score: 96,
    user_verified: true,
    merchant_info: {
      business_type: 'Grocery Store'
    },
    classification_method: 'manual',
    match_patterns: ['\\bwhole foods', '\\bwfm\\b']
  },

  // Transportation
  {
    clean_name: 'Shell Gas Station',
    original_names: ['SHELL OIL', 'SHELL #5678', 'SHELL GAS'],
    category: 'Transportation',
    subcategory: 'Gas & Fuel',
    confidence_score: 95,
    user_verified: true,
    merchant_info: {
      business_type: 'Gas Station'
    },
    classification_method: 'manual',
    match_patterns: ['\\bshell\\b']
  },
  {
    clean_name: 'Uber',
    original_names: ['UBER TRIP', 'UBER *TRIP', 'UBER BV'],
    category: 'Transportation',
    subcategory: 'Ride Share',
    confidence_score: 99,
    user_verified: true,
    merchant_info: {
      business_type: 'Ride Share Service'
    },
    classification_method: 'manual',
    match_patterns: ['\\buber\\b']
  },

  // Shopping
  {
    clean_name: 'Amazon',
    original_names: ['AMAZON.COM', 'AMZN MKTP US', 'AMAZON WEB SERVICES'],
    category: 'Shopping',
    subcategory: 'Online Shopping',
    confidence_score: 98,
    user_verified: true,
    merchant_info: {
      business_type: 'Online Marketplace',
      website: 'https://amazon.com'
    },
    classification_method: 'manual',
    match_patterns: ['\\bamazon', '\\bamzn\\b']
  },
  {
    clean_name: 'Target',
    original_names: ['TARGET T-1234', 'TARGET STORE', 'TGT #1234'],
    category: 'Shopping',
    subcategory: 'Department Stores',
    confidence_score: 96,
    user_verified: true,
    merchant_info: {
      business_type: 'Department Store'
    },
    classification_method: 'manual',
    match_patterns: ['\\btarget\\b', '\\btgt\\b']
  },

  // Bills & Utilities
  {
    clean_name: 'Electric Company',
    original_names: ['PG&E', 'PACIFIC GAS ELEC', 'ELECTRIC BILL'],
    category: 'Bills & Utilities',
    subcategory: 'Electricity',
    confidence_score: 94,
    user_verified: true,
    merchant_info: {
      business_type: 'Utility Company'
    },
    classification_method: 'manual',
    match_patterns: ['\\bpg&e', '\\belectric']
  },
  {
    clean_name: 'Verizon',
    original_names: ['VERIZON WIRELESS', 'VZWRLSS', 'VZW'],
    category: 'Bills & Utilities',
    subcategory: 'Phone',
    confidence_score: 97,
    user_verified: true,
    merchant_info: {
      business_type: 'Telecommunications'
    },
    classification_method: 'manual',
    match_patterns: ['\\bverizon', '\\bvzw']
  },

  // Entertainment
  {
    clean_name: 'Netflix',
    original_names: ['NETFLIX.COM', 'NETFLIX STREAMING'],
    category: 'Entertainment',
    subcategory: 'Movies & TV',
    confidence_score: 99,
    user_verified: true,
    merchant_info: {
      business_type: 'Streaming Service',
      website: 'https://netflix.com'
    },
    classification_method: 'manual',
    match_patterns: ['\\bnetflix']
  },
  {
    clean_name: 'Spotify',
    original_names: ['SPOTIFY USA', 'SPOTIFY PREMIUM'],
    category: 'Entertainment',
    subcategory: 'Music',
    confidence_score: 98,
    user_verified: true,
    merchant_info: {
      business_type: 'Music Streaming',
      website: 'https://spotify.com'
    },
    classification_method: 'manual',
    match_patterns: ['\\bspotify']
  },

  // Healthcare
  {
    clean_name: 'CVS Pharmacy',
    original_names: ['CVS #9876', 'CVS PHARMACY', 'CVS/PHARMACY'],
    category: 'Healthcare',
    subcategory: 'Pharmacy',
    confidence_score: 96,
    user_verified: true,
    merchant_info: {
      business_type: 'Pharmacy'
    },
    classification_method: 'manual',
    match_patterns: ['\\bcvs\\b']
  },

  // Personal Care
  {
    clean_name: 'Planet Fitness',
    original_names: ['PLANET FITNESS', 'PF #123'],
    category: 'Personal Care',
    subcategory: 'Gym & Fitness',
    confidence_score: 95,
    user_verified: true,
    merchant_info: {
      business_type: 'Gym'
    },
    classification_method: 'manual',
    match_patterns: ['\\bplanet fitness', '\\bpf\\s+\\d']
  },

  // Income
  {
    clean_name: 'Employer Direct Deposit',
    original_names: ['DIRECT DEPOSIT', 'DD EMPLOYER', 'PAYROLL'],
    category: 'Income',
    subcategory: 'Salary',
    confidence_score: 90,
    user_verified: true,
    merchant_info: {
      business_type: 'Employment Income'
    },
    classification_method: 'manual',
    match_patterns: ['\\bdirect deposit', '\\bpayroll']
  }
];

const seedMerchants = async () => {
  try {
    console.log('🌱 Starting merchant seeding process...');
    
    await connectDB();
    console.log('✅ Connected to database');

    await Merchant.deleteMany({});
    console.log('🗑️  Cleared existing merchants');

    const merchantsToInsert = sampleMerchants.map(merchant => ({
      ...merchant,
      merchant_id: uuidv4(),
      created_at: new Date(),
      updated_at: new Date()
    }));

    const result = await Merchant.insertMany(merchantsToInsert);
    console.log(`✅ Successfully seeded ${result.length} merchants`);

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

    console.log('\n📊 Merchants by category:');
    categoryCount.forEach(cat => {
      console.log(`  ${cat._id}: ${cat.count} merchants`);
    });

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