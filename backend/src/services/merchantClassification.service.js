import { classifyMerchant } from '../utils/openai.js';

// Standard category mappings based on common financial app categories
const STANDARD_CATEGORIES = [
  'Food & Dining',
  'Transportation', 
  'Shopping',
  'Entertainment',
  'Bills & Utilities',
  'Healthcare',
  'Travel',
  'Education',
  'Personal Care',
  'Income',
  'Transfers',
  'Technology',
  'Financial Services',
  'Other'
];

// Standard subcategories based on merchant category codes (MCC) and common usage
const STANDARD_SUBCATEGORIES = {
  'Food & Dining': [
    'Fast Food', 'Restaurant', 'Coffee Shop', 'Grocery', 'Bar', 'Pizza',
    'Asian Cuisine', 'Mexican Cuisine', 'Italian Cuisine', 'Indian Cuisine',
    'Middle Eastern Cuisine', 'Bakery', 'Ice Cream', 'Desserts', 'Deli',
    'Seafood', 'Steakhouse', 'Breakfast', 'Lunch', 'Fine Dining',
    'Food Delivery', 'Catering', 'Specialty Food Store'
  ],
  'Transportation': [
    'Gas Station', 'Rideshare', 'Public Transit', 'Taxi', 'Car Rental',
    'Airline', 'Parking', 'Tolls', 'Car Maintenance', 'Auto Parts',
    'Car Insurance', 'Vehicle Registration', 'Train', 'Bus'
  ],
  'Shopping': [
    'Department Store', 'Clothing', 'Electronics', 'Home & Garden',
    'Sporting Goods', 'Books', 'Toys', 'Jewelry', 'Shoes', 'Beauty',
    'Pharmacy', 'Office Supplies', 'Pet Supplies', 'Online Shopping',
    'Discount Store', 'Warehouse Club', 'Specialty Store'
  ],
  'Entertainment': [
    'Movies', 'Streaming Service', 'Music', 'Games', 'Sports Event',
    'Concert', 'Theater', 'Museum', 'Theme Park', 'Bars & Nightlife',
    'Recreation', 'Hobbies', 'Books & Media'
  ],
  'Bills & Utilities': [
    'Electric', 'Gas', 'Water', 'Internet', 'Phone', 'Cable TV',
    'Trash', 'Insurance', 'Mortgage', 'Rent', 'Property Tax',
    'HOA Fees', 'Storage', 'Security'
  ],
  'Healthcare': [
    'Doctor', 'Dentist', 'Pharmacy', 'Hospital', 'Specialist',
    'Physical Therapy', 'Mental Health', 'Vision Care', 'Lab Tests',
    'Medical Equipment', 'Health Insurance', 'Alternative Medicine'
  ],
  'Travel': [
    'Hotel', 'Flight', 'Car Rental', 'Travel Insurance', 'Luggage',
    'Travel Agent', 'Vacation Rental', 'Cruise', 'Tours', 'Visa Fees'
  ],
  'Education': [
    'Tuition', 'Books', 'School Supplies', 'Training', 'Certification',
    'Online Courses', 'Workshops', 'Conference'
  ],
  'Personal Care': [
    'Hair Salon', 'Spa', 'Gym', 'Fitness', 'Massage', 'Nail Salon',
    'Skincare', 'Wellness'
  ],
  'Income': [
    'Salary', 'Freelance', 'Investment', 'Business Income', 'Rental Income',
    'Dividends', 'Interest', 'Refund', 'Gift', 'Bonus'
  ],
  'Transfers': [
    'Bank Transfer', 'Payment App', 'Wire Transfer', 'Check Deposit',
    'Cash Withdrawal', 'Investment Transfer', 'Savings Transfer'
  ],
  'Technology': [
    'Software Subscription', 'Cloud Service', 'Domain Registration',
    'Web Hosting', 'IT Services', 'Hardware', 'Mobile Apps',
    'Development Tools', 'AI Services'
  ],
  'Financial Services': [
    'Banking Fees', 'Investment Fees', 'Credit Card Fee', 'Loan Payment',
    'Insurance Premium', 'Financial Advisor', 'Tax Preparation',
    'Accounting', 'Legal Services'
  ],
  'Other': [
    'Charity', 'Government', 'Fees', 'Miscellaneous', 'Unknown'
  ]
};

/**
 * Classifies a merchant using OpenAI LLM
 * @param {Object} merchant - Merchant data with clean_name and original_names
 * @returns {Object} - Classification result with category and subcategory
 */
export const classifyMerchantWithLLM = async (merchant) => {
  try {
    const merchantNames = [merchant.clean_name, ...(merchant.original_names || [])];
    const merchantContext = merchantNames.join(', ');
    
    const classification = await classifyMerchant(merchantContext, {
      categories: STANDARD_CATEGORIES,
      subcategories: STANDARD_SUBCATEGORIES
    });
    
    return {
      category: classification.category || 'Other',
      subcategory: classification.subcategory || 'Unknown',
      confidence_score: classification.confidence_score || 85,
      classification_method: 'openai'
    };
  } catch (error) {
    console.error(`Error classifying merchant ${merchant.clean_name}:`, error);
    // Fallback to existing classification or defaults
    return {
      category: merchant.category || 'Other',
      subcategory: merchant.subcategory || 'Unknown', 
      confidence_score: 50,
      classification_method: 'fallback'
    };
  }
};

/**
 * Batch classify multiple merchants
 * @param {Array} merchants - Array of merchant objects
 * @param {Object} options - Options for batch processing
 * @returns {Array} - Array of classified merchants
 */
export const batchClassifyMerchants = async (merchants, options = {}) => {
  const { batchSize = 10, delayMs = 1000 } = options;
  const results = [];
  
  for (let i = 0; i < merchants.length; i += batchSize) {
    const batch = merchants.slice(i, i + batchSize);
    console.log(`🤖 Classifying batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(merchants.length/batchSize)} (${batch.length} merchants)`);
    
    const batchPromises = batch.map(async (merchant) => {
      const classification = await classifyMerchantWithLLM(merchant);
      return { ...merchant, ...classification };
    });
    
    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults);
    
    // Add delay between batches to respect rate limits
    if (i + batchSize < merchants.length) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  
  return results;
};

export default {
  classifyMerchantWithLLM,
  batchClassifyMerchants,
  STANDARD_CATEGORIES,
  STANDARD_SUBCATEGORIES
};