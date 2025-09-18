import stringSimilarity from 'string-similarity';
import { v4 as uuidv4 } from 'uuid';
import Merchant from '../models/merchant.model.js';
import Transaction from '../models/transaction.model.js';
import openaiService from '../utils/openai.js';
import merchantVerificationService from './merchantVerification.service.js';
import merchantReviewQueueService from './merchantReviewQueue.service.js';
import { CATEGORIES, GOVERNMENT_PATTERNS, isValidCategory, isValidSubcategory, getDefaultSubcategory, isIncomeCategory } from '../config/categories.js';

class ImprovedCategorizationService {
  constructor() {
    this.confidenceThreshold = 90;
    this.fuzzyMatchThreshold = 0.7;
    this.merchantCache = new Map();
    this.merchantIndex = new Map(); // New: Fast lookup index
    this.lastCacheRefresh = 0;
    this.cacheRefreshInterval = 5 * 60 * 1000; // 5 minutes
    this.aiRequestsToday = 0;
    this.dailyAiLimit = 1000;
    
    // Load your master merchant lists
    this.loadMasterMerchantData();
  }

  async loadMasterMerchantData() {
    try {
      // Load from your MongoDB Merchant collection
      const merchantData = await this.loadMerchantsFromMongoDB();
      
      // Index all merchants for fast lookup
      this.indexMerchants(merchantData);
      
      console.log(`Loaded ${merchantData.length} merchants from MongoDB`);
    } catch (error) {
      console.error('Error loading master merchant data:', error);
    }
  }

  async loadMerchantsFromMongoDB() {
    try {
      // Load all merchants from your MongoDB collection
      const merchants = await Merchant.find({}).lean();
      
      return merchants.map(merchant => ({
        merchant_id: merchant.merchant_id,
        clean_name: merchant.clean_name,
        category: merchant.category,
        subcategory: merchant.subcategory,
        confidence_score: merchant.confidence_score,
        original_names: merchant.original_names || [],
        match_patterns: merchant.match_patterns || [],
        user_verified: merchant.user_verified || false
      }));
    } catch (error) {
      console.error('Error loading merchants from MongoDB:', error);
      return [];
    }
  }

  indexMerchants(merchantList) {
    merchantList.forEach(merchant => {
      const merchantData = {
        merchant_id: uuidv4(),
        clean_name: merchant.clean_name,
        category: merchant.category,
        subcategory: merchant.subcategory,
        confidence: merchant.confidence_score,
        original_names: merchant.original_names ? merchant.original_names.split('|') : [],
        match_patterns: merchant.match_patterns ? merchant.match_patterns.split('|') : []
      };

      // Index by clean name
      this.merchantIndex.set(this.normalizeForIndex(merchant.clean_name), merchantData);

      // Index by all original names
      merchantData.original_names.forEach(name => {
        if (name && name.trim()) {
          this.merchantIndex.set(this.normalizeForIndex(name), merchantData);
        }
      });

      // Index by all match patterns
      merchantData.match_patterns.forEach(pattern => {
        if (pattern && pattern.trim()) {
          this.merchantIndex.set(this.normalizeForIndex(pattern), merchantData);
        }
      });

      // Also add to cache for backward compatibility
      this.merchantCache.set(merchantData.merchant_id, merchantData);
    });
  }

  normalizeForIndex(text) {
    if (!text) return '';
    return text.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '')
      .trim();
  }

  async categorizeTransaction(transactionData) {
    try {
      const description = transactionData.description || transactionData.original_description;
      console.log(`\n=== DEBUGGING: ${description} ===`);
      console.log(`Merchant index size: ${this.merchantIndex.size}`);

      if (!description) {
        return await this.getFallbackCategorization('Unknown Transaction');
      }
      
      console.log(`Categorizing: "${description}" (Amount: ${transactionData.amount})`);
      
      // 1. Check government/benefits patterns (high confidence)
      const govResult = await this.checkGovernmentPatterns(description, transactionData);
      if (govResult) {
        console.log(`Government pattern match: ${govResult.cleaned_description}`);
        return govResult;
      }
      
      // 2. Check account-aware patterns (transfers, payments, etc.)
      const accountResult = await this.getAccountAwareCategorization(transactionData);
      if (accountResult) {
        console.log(`Account-aware categorization: ${accountResult.category}`);
        return accountResult;
      }
      
      // 3. NEW: Direct lookup in master merchant index
      const directMatch = this.findDirectMerchantMatch(description);
      console.log(`Direct match result:`, directMatch ? directMatch.clean_name : 'NONE');
      if (directMatch) {
        console.log(`Direct master merchant match: ${directMatch.clean_name} (${directMatch.confidence}%)`);
        return {
          merchant_id: directMatch.merchant_id,
          category: directMatch.category,
          subcategory: directMatch.subcategory,
          cleaned_description: directMatch.clean_name,
          confidence: directMatch.confidence,
          method: 'direct_master_match',
          is_income: isIncomeCategory(directMatch.category)
        };
      }

      // 4. Enhanced fuzzy matching against master list
      const fuzzyMatch = this.findFuzzyMerchantMatch(description);
      console.log(`Fuzzy match result:`, fuzzyMatch ? fuzzyMatch.clean_name : 'NONE');
      if (fuzzyMatch && fuzzyMatch.confidence >= 75) {
        console.log(`Fuzzy master merchant match: ${fuzzyMatch.clean_name} (${fuzzyMatch.confidence}%)`);
        return {
          merchant_id: fuzzyMatch.merchant_id,
          category: fuzzyMatch.category,
          subcategory: fuzzyMatch.subcategory,
          cleaned_description: fuzzyMatch.clean_name,
          confidence: fuzzyMatch.confidence,
          method: 'fuzzy_master_match',
          is_income: isIncomeCategory(fuzzyMatch.category)
        };
      }
      
      // 5. Try existing merchant match (legacy)
      const existingMerchant = await this.findExistingMerchant(description);
      if (existingMerchant && existingMerchant.confidence > 80) {
        console.log(`Existing merchant match: ${existingMerchant.clean_name} (${existingMerchant.confidence}%)`);
        return {
          merchant_id: existingMerchant.merchant_id,
          category: existingMerchant.category,
          subcategory: existingMerchant.subcategory,
          cleaned_description: existingMerchant.clean_name,
          confidence: existingMerchant.confidence,
          method: 'existing_merchant',
          is_income: isIncomeCategory(existingMerchant.category)
        };
      }

      // 6. Use AI categorization only as last resort
      const aiResult = await this.categorizeWithAI(description, transactionData);
      if (aiResult && aiResult.confidence > 60) {
        console.log(`AI categorization: ${aiResult.category}/${aiResult.subcategory} (${aiResult.confidence}%)`);
        return aiResult;
      }

      // 7. Pattern-based fallback
      const patternResult = await this.categorizeWithPatterns(description, transactionData);
      console.log(`Pattern-based fallback: ${patternResult.category}`);
      return patternResult;

    } catch (error) {
      console.error('Categorization error:', error);
      return await this.getFallbackCategorization(description || 'Unknown Transaction');
    }
  }

  findDirectMerchantMatch(description) {
    const cleanDesc = this.cleanDescription(description);
    const normalizedDesc = this.normalizeForIndex(cleanDesc);
    
    // Try exact match first
    let match = this.merchantIndex.get(normalizedDesc);
    if (match) {
      return { ...match, confidence: 100 };
    }

    // Try partial matches with key terms
    const words = cleanDesc.toLowerCase().split(/\s+/).filter(word => word.length > 2);
    for (const word of words) {
      const normalizedWord = this.normalizeForIndex(word);
      match = this.merchantIndex.get(normalizedWord);
      if (match) {
        return { ...match, confidence: 85 };
      }
    }

    // Try substring matching for complex merchant names
    for (const [key, merchant] of this.merchantIndex) {
      if (key.length > 5 && normalizedDesc.includes(key)) {
        return { ...merchant, confidence: 80 };
      }
      if (normalizedDesc.length > 5 && key.includes(normalizedDesc)) {
        return { ...merchant, confidence: 80 };
      }
    }

    return null;
  }

  findFuzzyMerchantMatch(description) {
    const cleanDesc = this.cleanDescription(description);
    let bestMatch = null;
    let bestScore = 0;

    // Only check against entries with high confidence to avoid noise
    for (const [key, merchant] of this.merchantIndex) {
      if (merchant.confidence < 80) continue;

      const similarity = stringSimilarity.compareTwoStrings(cleanDesc.toLowerCase(), key);
      if (similarity > bestScore && similarity >= 0.7) {
        bestScore = similarity;
        bestMatch = {
          ...merchant,
          confidence: Math.round(similarity * 100)
        };
      }

      // Also check against clean name
      const cleanNameSimilarity = stringSimilarity.compareTwoStrings(
        cleanDesc.toLowerCase(),
        merchant.clean_name.toLowerCase()
      );
      if (cleanNameSimilarity > bestScore && cleanNameSimilarity >= 0.7) {
        bestScore = cleanNameSimilarity;
        bestMatch = {
          ...merchant,
          confidence: Math.round(cleanNameSimilarity * 100)
        };
      }
    }

    return bestMatch;
  }

  // Keep all existing methods with same signatures but improve logic

  async checkGovernmentPatterns(description, transactionData) {
    const descLower = description.toLowerCase();
    
    for (const [key, pattern] of Object.entries(GOVERNMENT_PATTERNS)) {
      const found = pattern.keywords.some(keyword => descLower.includes(keyword));
      if (found) {
        return {
          merchant_id: await this.getOrCreateMerchantId(pattern.cleanName, pattern.category, pattern.subcategory),
          category: pattern.category,
          subcategory: pattern.subcategory,
          cleaned_description: pattern.cleanName,
          confidence: 95,
          method: 'government_pattern',
          is_income: isIncomeCategory(pattern.category)
        };
      }
    }
    return null;
  }

  async getAccountAwareCategorization(transactionData) {
    const description = (transactionData.description || transactionData.original_description || '').toLowerCase();
    const accountType = transactionData.account_type;
    const amount = transactionData.amount;
    const isIncome = transactionData.is_income || amount > 0;

    // Enhanced patterns based on your Chase data analysis
    
    // P2P payments (highest priority)
    if (description.includes('zelle') || description.includes('venmo') || description.includes('paypal')) {
      return await this.createCategorization(
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        'Transfers',
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        95,
        'account_aware'
      );
    }

    // Credit card payments - enhanced detection
    const creditCardPatterns = [
      /chase credit crd autopay/i,
      /american express ach pmt/i,
      /citi autopay.*payment/i,
      /autopay.*payment.*thank/i,
      /payment.*credit.*card/i,
      /payment to.*card ending/i
    ];

    if (creditCardPatterns.some(pattern => pattern.test(description))) {
      return await this.createCategorization(
        'Credit Card Payment',
        'Transfers',
        'Credit Card Payment',
        95,
        'account_aware'
      );
    }

    // Internal transfers
    if (description.includes('online transfer') && (description.includes('sav') || description.includes('chk'))) {
      return await this.createCategorization(
        'Internal Transfer',
        'Transfers',
        'Internal Transfer',
        98,
        'account_aware'
      );
    }

    // Mortgage payments
    if (description.includes('mortgage') || description.includes('5/3 mortgage')) {
      return await this.createCategorization(
        'Mortgage Payment',
        'Housing',
        'Rent/Mortgage',
        95,
        'account_aware'
      );
    }

    // Payroll deposits
    if (description.includes('payroll') || description.includes('direct dep')) {
      return await this.createCategorization(
        'Salary/Wages',
        'Income',
        'Salary',
        95,
        'account_aware'
      );
    }

    // ATM withdrawals
    if (description.includes('atm withdrawal') || description.includes('cash withdrawal')) {
      return await this.createCategorization(
        'ATM Withdrawal',
        'Transfers',
        'ATM/Cash Withdrawal',
        98,
        'account_aware'
      );
    }

    return null;
  }

  async categorizeWithAI(description, transactionData) {
    if (this.aiRequestsToday >= this.dailyAiLimit) {
      console.log('AI daily limit reached, using pattern fallback');
      return null;
    }

    try {
      const categoryList = Object.keys(CATEGORIES).join(', ');
      const isIncome = transactionData.amount > 0 && transactionData.is_income;
      
      const prompt = `Categorize this transaction using ONLY the provided categories.

Transaction: "${description}"
Amount: $${Math.abs(transactionData.amount)}
Type: ${isIncome ? 'Income' : 'Expense'}

AVAILABLE CATEGORIES: ${categoryList}

Return ONLY a JSON object:
{
  "cleanName": "Clean readable name",
  "category": "Exact category name",
  "subcategory": "Exact subcategory name",
  "confidence": 85
}`;

      const response = await openaiService.categorizeTransaction(prompt);
      this.aiRequestsToday++;
      
      if (response && response.category && response.subcategory) {
        if (isValidCategory(response.category) && isValidSubcategory(response.category, response.subcategory)) {
          return {
            merchant_id: await this.getOrCreateMerchantId(response.cleanName, response.category, response.subcategory),
            category: response.category,
            subcategory: response.subcategory,
            cleaned_description: response.cleanName,
            confidence: Math.min(response.confidence || 75, 95),
            method: 'ai_categorization'
          };
        }
      }
    } catch (error) {
      console.error('AI categorization error:', error);
    }
    
    return null;
  }

  async categorizeWithPatterns(description, transactionData) {
    const descLower = description.toLowerCase();
    const cleanedDesc = this.cleanDescription(description);
    const amount = Math.abs(transactionData.amount);

    // Enhanced pattern matching based on your merchant data

    // Food & Dining
    if (descLower.includes('starbucks')) {
      return await this.createCategorization('Starbucks', 'Food & Dining', 'Coffee/Cafe', 90, 'pattern');
    }
    if (descLower.includes('mcdonald')) {
      return await this.createCategorization('McDonalds', 'Food & Dining', 'Fast Food', 90, 'pattern');
    }
    if (descLower.includes('jewel') || descLower.includes('target') || descLower.includes('walmart')) {
      return await this.createCategorization('Grocery Store', 'Food & Dining', 'Groceries', 85, 'pattern');
    }

    // Transportation
    if (descLower.includes('shell') || descLower.includes('exxon') || descLower.includes('gas')) {
      return await this.createCategorization('Gas Station', 'Transportation', 'Gas/Fuel', 85, 'pattern');
    }
    if (descLower.includes('uber')) {
      return await this.createCategorization('Uber', 'Transportation', 'Rideshare/Taxi', 90, 'pattern');
    }

    // Shopping
    if (descLower.includes('amazon')) {
      return await this.createCategorization('Amazon', 'Shopping', 'Other Shopping', 90, 'pattern');
    }

    // Bills & Utilities
    if (descLower.includes('comed') || descLower.includes('electric')) {
      return await this.createCategorization('Electric Bill', 'Bills & Utilities', 'Electricity', 85, 'pattern');
    }
    if (descLower.includes('tmobile') || descLower.includes('phone')) {
      return await this.createCategorization('Phone Bill', 'Bills & Utilities', 'Phone/Mobile', 85, 'pattern');
    }

    // Default fallback
    return await this.createCategorization(cleanedDesc, 'Other', 'Miscellaneous', 50, 'fallback');
  }

  async createCategorization(cleanName, category, subcategory, confidence, method) {
    return {
      merchant_id: await this.getOrCreateMerchantId(cleanName, category, subcategory),
      category,
      subcategory,
      cleaned_description: cleanName,
      confidence,
      method,
      is_income: isIncomeCategory(category)
    };
  }

  async findExistingMerchant(description) {
    try {
      await this.refreshMerchantCache();
      const cleanDesc = this.cleanDescription(description);
      let bestMatch = null;
      let bestScore = 0;

      for (const merchant of this.merchantCache.values()) {
        const cleanNameSimilarity = stringSimilarity.compareTwoStrings(
          cleanDesc.toLowerCase(),
          merchant.clean_name.toLowerCase()
        );

        if (cleanNameSimilarity > bestScore && cleanNameSimilarity >= this.fuzzyMatchThreshold) {
          bestScore = cleanNameSimilarity;
          bestMatch = {
            ...merchant,
            confidence: Math.round(cleanNameSimilarity * 100)
          };
        }
      }

      return bestMatch;
    } catch (error) {
      console.error('Error finding existing merchant:', error);
      return null;
    }
  }

  async refreshMerchantCache() {
    const now = Date.now();
    if (now - this.lastCacheRefresh < this.cacheRefreshInterval) {
      return;
    }

    try {
      const merchants = await Merchant.find({}).lean();
      this.merchantCache.clear();
      
      merchants.forEach(merchant => {
        this.merchantCache.set(merchant.merchant_id, merchant);
      });
      
      this.lastCacheRefresh = now;
      console.log(`Refreshed merchant cache with ${merchants.length} merchants`);
    } catch (error) {
      console.error('Error refreshing merchant cache:', error);
    }
  }

  cleanDescription(description) {
    if (!description) return 'Unknown Transaction';

    let cleaned = description.trim();

    // Step 1: Remove payment method prefixes
    cleaned = cleaned
      .replace(/^(AplPay|ApplePay|Apple Pay|GooglePay|Google Pay|GglPay|PayPal|Venmo|Zelle)\s+/gi, '')
      .replace(/^(TST\*|PY\s*\*|BT\*|GLF\*|HLU\*|VCN\*|NYX=|CTLP\*|MED\*|SHS\*|MP\s*\*)\s*/gi, '');

    // Step 2: Handle specific known patterns first (based on your CSV data)
    const knownPatterns = {
      // Banking/Financial
      'Chase Credit Card Autopay': /chase credit crd autopay/gi,
      'American Express Payment': /american express ach pmt/gi,
      'Citi Autopay': /citi autopay/gi,
      'Credit Card Payment': /(payment.*credit.*card|autopay.*payment.*thank)/gi,
      'Internal Transfer': /online transfer.*(sav|chk|savings|checking)/gi,
      'ATM Withdrawal': /atm withdrawal/gi,
      'Mobile Payment': /mobile payment.*thank/gi,
      
      // Insurance
      'New York Life Insurance': /new york life.*ins.*prem/gi,
      'State Farm Insurance': /state farm.*client/gi,
      'Northwestern Mutual': /northwestern mu.*isa/gi,
      
      // Utilities
      'ComEd Electric': /comed.*payments/gi,
      'T-Mobile': /tmobile.*auto pay/gi,
      'Comcast': /comcast.*cable/gi,
      'Village Utilities': /village of.*vill/gi,
      
      // Income
      'Salary/Wages': /(payroll|direct dep|salary|wages)/gi,
      'Tax Refund': /(irs.*tax ref|state.*tax.*refund)/gi,
      'Unemployment Benefits': /ides.*payments/gi,
      
      // Education
      'Tuition Payment': /(tej academy|depaul universit|tuition)/gi,
      
      // Mortgage
      'Mortgage Payment': /5\/3 mortgage ln.*payment/gi
    };

    // Check for known patterns first
    for (const [cleanName, pattern] of Object.entries(knownPatterns)) {
      if (pattern.test(cleaned)) {
        return cleanName;
      }
    }

    // Step 3: Extract merchant names from common formats
    cleaned = this.extractMerchantName(cleaned);

    // Step 4: Remove transaction metadata
    cleaned = cleaned
      // Remove IDs and reference numbers
      .replace(/\s+(ID|PPD\s+ID|CCD\s+ID|TEL\s+ID|WEB\s+ID|ORIG\s+ID):\s*\d+/gi, '')
      .replace(/\s+REF\s+\d+/gi, '')
      .replace(/\s+#\d+/gi, '')
      
      // Remove transaction codes
      .replace(/\*[A-Z0-9]{4,}/g, '')
      .replace(/\s+[A-Z]\d{4,}/g, '')
      .replace(/\s+\d{5,}/g, '')
      
      // Remove dates and times
      .replace(/\s+\d{2}\/\d{2}(\/(20)?\d{2})?\s*/g, ' ')
      .replace(/\s+\d{4}\s+/g, ' ')
      
      // Remove transaction types
      .replace(/\s+(PAYMENT|PMT|ACH|DEBIT|CREDIT|DEPOSIT|WITHDRAWAL|TRANSFER)\s*/gi, ' ')
      
      // Remove websites and URLs
      .replace(/\s*https?:\/\/[^\s]+/gi, '')
      .replace(/\s*www\.[^\s]+/gi, '')
      .replace(/\s*\.com[^\s]*/gi, '');

    // Step 5: Handle location information intelligently
    cleaned = this.cleanLocationInfo(cleaned);

    // Step 6: Normalize merchant names
    cleaned = this.normalizeMerchantName(cleaned);

    // Step 7: Final cleanup
    cleaned = cleaned
      .replace(/\s{2,}/g, ' ')
      .trim()
      .substring(0, 100) // Reasonable limit for clean names
      .trim();

    return cleaned || 'Unknown Transaction';
  }

  extractMerchantName(text) {
    // Extract core merchant name from common transaction formats
    
    // Handle branded merchants with store numbers
    const brandedMerchants = {
      'Starbucks': /starbucks(?:\s+\w+)*(?:\s+\d+)*/gi,
      'McDonalds': /mcdonald'?s?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Chipotle': /chipotle(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Subway': /subway(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Dunkin': /dunkin'?(?:\s+donuts)?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Taco Bell': /taco\s+bell(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Burger King': /burger\s+king(?:\s+\w+)*(?:\s+\d+)*/gi,
      'KFC': /kfc(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Pizza Hut': /pizza\s+hut(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Dominos': /domino'?s(?:\s+\w+)*(?:\s+\d+)*/gi,
      
      // Retail
      'Target': /target(?!\s+date)(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Walmart': /wal-?mart(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Amazon': /amazon(?:\.com)?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Costco': /costco(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Home Depot': /home\s+depot(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Best Buy': /best\s+buy(?:\s+\w+)*(?:\s+\d+)*/gi,
      'CVS': /cvs(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Walgreens': /walgreens?(?:\s+\w+)*(?:\s+\d+)*/gi,
      
      // Grocery
      'Jewel-Osco': /jewel(?:\s+osco)?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Whole Foods': /whole\s+foods(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Trader Joes': /trader\s+joe'?s?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Kroger': /kroger(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Safeway': /safeway(?:\s+\w+)*(?:\s+\d+)*/gi,
      
      // Gas Stations
      'Shell': /shell(?:\s+oil)?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Exxon': /exxon(?:mobil)?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Chevron': /chevron(?:\s+\w+)*(?:\s+\d+)*/gi,
      'BP': /\bbp\b(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Mobil': /mobil(?:\s+\w+)*(?:\s+\d+)*/gi,
      
      // Transportation
      'Uber': /uber(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Lyft': /lyft(?:\s+\w+)*(?:\s+\d+)*/gi,
      
      // Streaming/Entertainment
      'Netflix': /netflix(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Spotify': /spotify(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Hulu': /hulu(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Disney Plus': /disney\s*\+?(?:\s+\w+)*(?:\s+\d+)*/gi,
      'YouTube': /youtube(?:\s+\w+)*(?:\s+\d+)*/gi,
      'Apple': /apple(?:\s+\w+)*(?:\s+\d+)*(?:\s+cupertino)?/gi
    };

    for (const [cleanName, pattern] of Object.entries(brandedMerchants)) {
      if (pattern.test(text)) {
        return cleanName;
      }
    }

    return text;
  }

  cleanLocationInfo(text) {
    // Remove detailed location info but keep major cities if helpful
    return text
      // Remove street addresses
      .replace(/\s+\d+\s+[A-Z\s]+(ST|AVE|BLVD|RD|DR|WAY|LN|CT|STREET|AVENUE|ROAD|DRIVE)\s*/gi, ' ')
      
      // Remove state codes at end
      .replace(/\s+(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\s*$/gi, '')
      
      // Remove zip codes
      .replace(/\s+\d{5}(-\d{4})?\s*/g, ' ')
      
      // Remove country codes for international
      .replace(/\s+(US|USA|CA|GB|UK|DE|FR|IT|ES|NL|AU|JP|CN)\s*$/gi, '');
  }

  normalizeMerchantName(text) {
    // Normalize common business name variations
    return text
      .replace(/\s+(LLC|INC|CORP|LTD|CO|COMPANY|CORPORATION|LIMITED)\s*$/gi, '')
      .replace(/\s+&\s+/g, ' & ')
      .replace(/\s+'S\s+/gi, "'s ")
      .replace(/\s+THE\s+/gi, ' ')
      .trim();
  }

  async getOrCreateMerchantId(cleanName, category = null, subcategory = null) {
    try {
      // Check if already exists in master index first
      const existingMerchant = this.findDirectMerchantMatch(cleanName);
      if (existingMerchant) {
        return existingMerchant.merchant_id;
      }

      // Check database
      const dbMerchant = await Merchant.findOne({
        clean_name: { $regex: new RegExp(`^${cleanName}$`, 'i') }
      });

      if (dbMerchant) {
        return dbMerchant.merchant_id;
      }

      // Create new merchant
      const newMerchantId = uuidv4();
      const newMerchant = new Merchant({
        merchant_id: newMerchantId,
        clean_name: cleanName,
        original_names: [cleanName],
        category: category || 'Other',
        subcategory: subcategory || 'Miscellaneous',
        confidence_score: 75,
        classification_method: 'auto_generated',
        user_verified: false,
        match_patterns: []
      });

      await newMerchant.save();
      this.merchantCache.set(newMerchantId, newMerchant.toObject());

      return newMerchantId;
    } catch (error) {
      console.error('Error in getOrCreateMerchantId:', error);
      return uuidv4();
    }
  }

  async getFallbackCategorization(description) {
    return await this.createCategorization(this.cleanDescription(description), 'Other', 'Miscellaneous', 25, 'fallback');
  }

  // Keep existing methods for compatibility
  async detectAnomalies(transaction) {
    const anomalies = [];
    const duplicates = await Transaction.findDuplicates(transaction, 2);
    if (duplicates.length > 0) {
      anomalies.push({
        type: 'duplicate',
        severity: 'high',
        description: `Potential duplicate of ${duplicates.length} similar transaction(s) within 2 hours`,
        confidence: 85
      });
    }
    return anomalies;
  }

  toTitleCase(str) {
    if (!str) return '';
    return str.toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
  }

  normalizeDescription(description) {
    if (!description) return 'Unknown Transaction';
    let normalized = this.toTitleCase(description);
    normalized = normalized
      .replace(/\bAtm\b/g, 'ATM')
      .replace(/\bApi\b/g, 'API')
      .replace(/\bIrs\b/g, 'IRS')
      .replace(/\bSsa\b/g, 'SSA')
      .replace(/\bIdes\b/g, 'IDES')
      .replace(/\bLlc\b/g, 'LLC')
      .replace(/\bInc\b/g, 'Inc')
      .replace(/\bCorp\b/g, 'Corp')
      .replace(/\bCo\b/g, 'Co');
    return normalized;
  }
}

export default new ImprovedCategorizationService();