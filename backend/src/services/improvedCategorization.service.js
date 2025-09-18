import stringSimilarity from 'string-similarity';
import { v4 as uuidv4 } from 'uuid';
import Merchant from '../models/merchant.model.js';
import Transaction from '../models/transaction.model.js';
import openaiService from '../utils/openai.js';
import merchantVerificationService from './merchantVerification.service.js';
import merchantReviewQueueService from './merchantReviewQueue.service.js';
import { CATEGORIES, GOVERNMENT_PATTERNS, isValidCategory, isValidSubcategory, getDefaultSubcategory, isIncomeCategory } from '../config/categories.js';

// Enhanced Description Cleaner (integrated into the service)
class EnhancedDescriptionCleaner {
  constructor() {
    this.patterns = {
      paymentMethods: /^(AplPay|ApplePay|Apple Pay|GooglePay|Google Pay|GglPay|PayPal|Venmo|Zelle|SamsungPay)\s+/gi,
      transactionCodes: /^(TST\*|PY\s*\*|BT\*|GLF\*|HLU\*|VCN\*|NYX=|CTLP\*|MED\*|SHS\*|MP\s*\*|SQ\s*\*|SP\s*\*)\s*/gi,
      referenceNumbers: /\s+(ID|PPD\s+ID|CCD\s+ID|TEL\s+ID|WEB\s+ID|ORIG\s+ID|REF):\s*[\w\d]+/gi,
      transactionTypes: /\s+(PAYMENT|PMT|ACH|DEBIT|CREDIT|DEPOSIT|WITHDRAWAL|TRANSFER|POS|ONLINE)\s*/gi,
      dates: /\s+\d{2}\/\d{2}(\/\d{2,4})?\s*/g,
      longNumbers: /\s+\d{5,}\s*/g,
      websites: /\s*(https?:\/\/\S+|www\.\S+|\S+\.com\S*)/gi,
      storeNumbers: /\s+(#|STORE|LOC|LOCATION)\s*\d+/gi,
      cardNumbers: /\s+[Xx\*]+\d{4}/g,
      authCodes: /\s+AUTH\s*[A-Z0-9]+/gi
    };

    this.knownMappings = new Map([
      ['chase credit crd autopay', 'Chase Credit Card Payment'],
      ['american express ach pmt', 'American Express Payment'],
      ['citi autopay', 'Citi Autopay Payment'],
      ['mcdonald', 'McDonalds'],
      ['starbucks', 'Starbucks'],
      ['subway', 'Subway'],
      ['target', 'Target'],
      ['walmart', 'Walmart'],
      ['shell', 'Shell'],
      ['exxon', 'Exxon'],
      ['uber', 'Uber'],
      ['lyft', 'Lyft'],
      ['amazon', 'Amazon'],
      ['costco', 'Costco']
    ]);
  }

  cleanDescription(rawDescription) {
    if (!rawDescription || typeof rawDescription !== 'string') {
      return 'Unknown Transaction';
    }

    let cleaned = rawDescription.trim();

    // Check for instant known mappings first
    const lowerDesc = cleaned.toLowerCase();
    for (const [key, cleanName] of this.knownMappings) {
      if (lowerDesc.includes(key)) {
        return cleanName;
      }
    }

    // Apply cleaning patterns
    cleaned = cleaned.replace(this.patterns.paymentMethods, '');
    cleaned = cleaned.replace(this.patterns.transactionCodes, '');
    cleaned = cleaned.replace(this.patterns.referenceNumbers, '');
    cleaned = cleaned.replace(this.patterns.transactionTypes, ' ');
    cleaned = cleaned.replace(this.patterns.dates, ' ');
    cleaned = cleaned.replace(this.patterns.longNumbers, ' ');
    cleaned = cleaned.replace(this.patterns.websites, '');
    cleaned = cleaned.replace(this.patterns.storeNumbers, '');
    cleaned = cleaned.replace(this.patterns.cardNumbers, '');
    cleaned = cleaned.replace(this.patterns.authCodes, '');

    // Final cleanup
    cleaned = cleaned
      .replace(/\s{2,}/g, ' ')
      .replace(/[^\w\s&'-]/g, ' ')
      .replace(/\b(LLC|INC|CORP|LTD|CO)\b/gi, '')
      .replace(/^\W+|\W+$/g, '')
      .trim();

    return cleaned || 'Unknown Transaction';
  }
}

// Enhanced Merchant Indexing (integrated into the service)
class MerchantIndexer {
  constructor() {
    this.exactMatchIndex = new Map();
    this.partialMatchIndex = new Map();
    this.keywordIndex = new Map();
  }

  async loadMerchantsFromMongoDB() {
    const merchants = await Merchant.find({}).lean();
    console.log(`🔄 Loading ${merchants.length} merchants into enhanced index...`);
    
    merchants.forEach(merchant => this.indexMerchant(merchant));
    
    console.log(`✅ Index loaded: ${this.exactMatchIndex.size} exact matches, ${this.keywordIndex.size} keywords`);
    return merchants.length;
  }

  indexMerchant(merchant) {
    const merchantData = {
      merchant_id: merchant.merchant_id,
      clean_name: merchant.clean_name,
      category: merchant.category,
      subcategory: merchant.subcategory,
      confidence: merchant.confidence_score || 80,
      original_names: merchant.original_names || [],
      match_patterns: merchant.match_patterns || []
    };

    // Index exact matches
    this.addToExactIndex(merchant.clean_name, merchantData);
    
    // Index all original names
    merchantData.original_names.forEach(name => {
      if (name && name.trim()) {
        this.addToExactIndex(name, merchantData);
      }
    });

    // Index keywords
    this.extractAndIndexKeywords(merchant.clean_name, merchantData);
  }

  addToExactIndex(name, merchantData) {
    const normalizedName = this.normalizeForExactMatch(name);
    if (!this.exactMatchIndex.has(normalizedName)) {
      this.exactMatchIndex.set(normalizedName, []);
    }
    this.exactMatchIndex.get(normalizedName).push(merchantData);
  }

  extractAndIndexKeywords(name, merchantData) {
    const keywords = name.toLowerCase()
      .split(/\s+/)
      .filter(word => word.length >= 3 && !this.isCommonWord(word));

    keywords.forEach(keyword => {
      if (!this.keywordIndex.has(keyword)) {
        this.keywordIndex.set(keyword, []);
      }
      this.keywordIndex.get(keyword).push(merchantData);
    });
  }

  normalizeForExactMatch(text) {
    return text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  isCommonWord(word) {
    const commonWords = new Set([
      'inc', 'llc', 'corp', 'co', 'ltd', 'store', 'shop', 'market', 
      'center', 'service', 'services', 'company', 'group'
    ]);
    return commonWords.has(word.toLowerCase());
  }

  findMerchant(description) {
    // Try exact match first
    const exactMatch = this.findExactMatch(description);
    if (exactMatch) {
      return { ...exactMatch, confidence: Math.min(exactMatch.confidence + 20, 100), method: 'exact' };
    }

    // Try keyword matching
    const keywordMatch = this.findKeywordMatch(description);
    if (keywordMatch) {
      return { ...keywordMatch, confidence: Math.min(keywordMatch.confidence + 10, 95), method: 'keyword' };
    }

    // Try fuzzy matching
    const fuzzyMatch = this.findFuzzyMatch(description);
    if (fuzzyMatch && fuzzyMatch.similarity > 0.8) {
      return { 
        ...fuzzyMatch.merchant, 
        confidence: Math.round(fuzzyMatch.similarity * fuzzyMatch.merchant.confidence / 100), 
        method: 'fuzzy' 
      };
    }

    return null;
  }

  findExactMatch(description) {
    const normalized = this.normalizeForExactMatch(description);
    const matches = this.exactMatchIndex.get(normalized);
    
    if (matches && matches.length > 0) {
      return matches.reduce((best, current) => 
        current.confidence > best.confidence ? current : best
      );
    }

    // Try partial matches
    for (const [indexKey, merchantList] of this.exactMatchIndex) {
      if (normalized.includes(indexKey) || indexKey.includes(normalized)) {
        return merchantList[0];
      }
    }

    return null;
  }

  findKeywordMatch(description) {
    const keywords = description.toLowerCase()
      .split(/\s+/)
      .filter(word => word.length >= 3 && !this.isCommonWord(word));

    let bestMatch = null;
    let bestScore = 0;

    for (const keyword of keywords) {
      const matches = this.keywordIndex.get(keyword);
      if (matches) {
        for (const match of matches) {
          const score = match.confidence * 0.8;
          if (score > bestScore) {
            bestScore = score;
            bestMatch = match;
          }
        }
      }
    }

    return bestMatch;
  }

  findFuzzyMatch(description) {
    const cleanDesc = description.toLowerCase().replace(/[^a-z0-9]/g, '');
    let bestMatch = null;
    let bestSimilarity = 0;

    for (const [indexKey, merchantList] of this.exactMatchIndex) {
      const merchant = merchantList[0];
      const similarity = stringSimilarity.compareTwoStrings(cleanDesc, indexKey.replace(/[^a-z0-9]/g, ''));
      if (similarity > bestSimilarity && similarity >= 0.75) {
        bestSimilarity = similarity;
        bestMatch = { merchant, similarity };
      }
    }

    return bestMatch;
  }
}

class ImprovedCategorizationService {
  constructor() {
    this.confidenceThreshold = 80;
    this.fuzzyMatchThreshold = 0.7;
    this.merchantCache = new Map();
    this.lastCacheRefresh = 0;
    this.cacheRefreshInterval = 5 * 60 * 1000;
    this.aiRequestsToday = 0;
    this.dailyAiLimit = 1000;
    
    // Initialize new components
    this.descriptionCleaner = new EnhancedDescriptionCleaner();
    this.merchantIndexer = new MerchantIndexer();
    this.indexLoaded = false;
    
    // Load merchant index on startup
    this.loadMerchantIndex();
  }

  async loadMerchantIndex() {
    try {
      await this.merchantIndexer.loadMerchantsFromMongoDB();
      this.indexLoaded = true;
      console.log('✅ Enhanced merchant index loaded successfully');
    } catch (error) {
      console.error('❌ Error loading merchant index:', error);
      this.indexLoaded = false;
    }
  }

  async categorizeTransaction(transactionData) {
    try {
      const description = transactionData.description || transactionData.original_description;
      console.log(`\n🎯 ENHANCED CATEGORIZING: "${description}"`);

      if (!description) {
        return await this.getFallbackCategorization('Unknown Transaction');
      }

      // Ensure index is loaded
      if (!this.indexLoaded) {
        await this.loadMerchantIndex();
      }
      
      // Step 1: Clean the description
      const cleanedDescription = this.descriptionCleaner.cleanDescription(description);
      console.log(`🧹 Cleaned: "${cleanedDescription}"`);

      // Step 2: Check government/benefits patterns (high confidence)
      const govResult = await this.checkGovernmentPatterns(description, transactionData);
      if (govResult) {
        console.log(`🏛️ Government pattern match: ${govResult.cleaned_description}`);
        return govResult;
      }
      
      // Step 3: Check account-aware patterns
      const accountResult = await this.getAccountAwareCategorization(transactionData);
      if (accountResult) {
        console.log(`🏦 Account-aware categorization: ${accountResult.category}`);
        return accountResult;
      }
      
      // Step 4: ENHANCED merchant database lookup (this should work much better now)
      const merchantResult = await this.searchMerchantDatabase(cleanedDescription, description, transactionData);
      if (merchantResult && merchantResult.confidence >= this.confidenceThreshold) {
        console.log(`🎯 Enhanced DB match: ${merchantResult.cleaned_description} (${merchantResult.confidence}%)`);
        return merchantResult;
      }

      // Step 5: Enhanced pattern matching
      const patternResult = await this.advancedPatternMatching(cleanedDescription, transactionData);
      if (patternResult && patternResult.confidence >= 70) {
        console.log(`🔍 Pattern match: ${patternResult.category}`);
        return patternResult;
      }

      // Step 6: Use lower confidence merchant result if available
      if (merchantResult && merchantResult.confidence >= 50) {
        console.log(`📊 Using lower-confidence merchant result: ${merchantResult.confidence}%`);
        return merchantResult;
      }

      // Step 7: AI categorization as backup
      const aiResult = await this.categorizeWithAI(cleanedDescription, transactionData);
      if (aiResult && aiResult.confidence >= 60) {
        console.log(`🤖 AI categorization: ${aiResult.category}`);
        return aiResult;
      }

      // Step 8: Final fallback
      console.log(`❌ Using fallback categorization`);
      return await this.getFallbackCategorization(cleanedDescription);

    } catch (error) {
      console.error('Enhanced categorization error:', error);
      return await this.getFallbackCategorization(description || 'Unknown Transaction');
    }
  }

  async searchMerchantDatabase(cleanedDescription, originalDescription, transactionData) {
    if (!this.indexLoaded) {
      console.log('⚠️ Merchant index not loaded, skipping DB search');
      return null;
    }

    // Try with cleaned description first
    let merchantMatch = this.merchantIndexer.findMerchant(cleanedDescription);
    
    // If no match with cleaned, try with original
    if (!merchantMatch && originalDescription !== cleanedDescription) {
      merchantMatch = this.merchantIndexer.findMerchant(originalDescription);
    }

    // Try with super clean version
    if (!merchantMatch) {
      const superClean = this.createSuperCleanVersion(cleanedDescription);
      if (superClean.length >= 3) {
        merchantMatch = this.merchantIndexer.findMerchant(superClean);
      }
    }

    if (!merchantMatch) {
      console.log(`❌ No merchant found in DB for: "${cleanedDescription}"`);
      return null;
    }

    console.log(`✅ Found merchant: ${merchantMatch.clean_name} via ${merchantMatch.method}`);

    return {
      merchant_id: merchantMatch.merchant_id,
      category: merchantMatch.category,
      subcategory: merchantMatch.subcategory,
      cleaned_description: merchantMatch.clean_name,
      confidence: merchantMatch.confidence,
      method: `enhanced_db_${merchantMatch.method}`,
      is_income: isIncomeCategory(merchantMatch.category)
    };
  }

  createSuperCleanVersion(description) {
    return description
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .split(' ')
      .filter(word => word.length > 2)
      .slice(0, 3)
      .join(' ')
      .trim();
  }

  async advancedPatternMatching(description, transactionData) {
    const merchantPatterns = [
      // Food & Dining
      { regex: /\b(mcdonald|mcdonalds)\b/i, name: 'McDonalds', category: 'Food & Dining', subcategory: 'Fast Food', confidence: 90 },
      { regex: /\b(starbucks|sbux)\b/i, name: 'Starbucks', category: 'Food & Dining', subcategory: 'Coffee Shop', confidence: 95 },
      { regex: /\bsubway\b/i, name: 'Subway', category: 'Food & Dining', subcategory: 'Fast Food', confidence: 85 },
      { regex: /\btaco bell\b/i, name: 'Taco Bell', category: 'Food & Dining', subcategory: 'Fast Food', confidence: 90 },
      { regex: /\bchipotle\b/i, name: 'Chipotle', category: 'Food & Dining', subcategory: 'Fast Food', confidence: 95 },
      
      // Grocery
      { regex: /\b(jewel|jewel osco)\b/i, name: 'Jewel-Osco', category: 'Food & Dining', subcategory: 'Groceries', confidence: 90 },
      { regex: /\bwhole foods\b/i, name: 'Whole Foods', category: 'Food & Dining', subcategory: 'Groceries', confidence: 95 },
      { regex: /\btrader joe/i, name: 'Trader Joes', category: 'Food & Dining', subcategory: 'Groceries', confidence: 90 },
      
      // Gas Stations
      { regex: /\bshell\b/i, name: 'Shell', category: 'Transportation', subcategory: 'Gas Station', confidence: 90 },
      { regex: /\b(exxon|exxonmobil)\b/i, name: 'Exxon', category: 'Transportation', subcategory: 'Gas Station', confidence: 90 },
      { regex: /\bchevron\b/i, name: 'Chevron', category: 'Transportation', subcategory: 'Gas Station', confidence: 90 },
      
      // Retail
      { regex: /\b(walmart|wal-mart)\b/i, name: 'Walmart', category: 'Shopping', subcategory: 'Department Store', confidence: 95 },
      { regex: /\btarget(?!\s+date)\b/i, name: 'Target', category: 'Shopping', subcategory: 'Department Store', confidence: 95 },
      { regex: /\bamazon\b/i, name: 'Amazon', category: 'Shopping', subcategory: 'Online Shopping', confidence: 95 },
      
      // Transportation
      { regex: /\buber\b/i, name: 'Uber', category: 'Transportation', subcategory: 'Rideshare', confidence: 95 },
      { regex: /\blyft\b/i, name: 'Lyft', category: 'Transportation', subcategory: 'Rideshare', confidence: 95 }
    ];

    for (const pattern of merchantPatterns) {
      if (pattern.regex.test(description)) {
        return {
          merchant_id: await this.getOrCreateMerchantId(pattern.name, pattern.category, pattern.subcategory),
          category: pattern.category,
          subcategory: pattern.subcategory,
          cleaned_description: pattern.name,
          confidence: pattern.confidence,
          method: 'enhanced_pattern',
          is_income: isIncomeCategory(pattern.category)
        };
      }
    }

    return null;
  }

  // Keep all your existing methods unchanged below this point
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

    // P2P payments
    if (description.includes('zelle') || description.includes('venmo') || description.includes('paypal')) {
      return await this.createCategorization(
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        'Transfers',
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        95,
        'account_aware'
      );
    }

    // Credit card payments
    const creditCardPatterns = [
      /chase credit crd autopay/i,
      /american express ach pmt/i,
      /citi autopay.*payment/i,
      /autopay.*payment.*thank/i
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

    return null;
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

  // Keep all existing methods below (categorizeWithAI, findExistingMerchant, etc.)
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

  async getOrCreateMerchantId(cleanName, category = null, subcategory = null) {
    try {
      const dbMerchant = await Merchant.findOne({
        clean_name: { $regex: new RegExp(`^${cleanName}$`, 'i') }
      });

      if (dbMerchant) {
        return dbMerchant.merchant_id;
      }

      const newMerchantId = uuidv4();
      const newMerchant = new Merchant({
        merchant_id: newMerchantId,
        clean_name: cleanName,
        original_names: [cleanName],
        category: category || 'Other',
        subcategory: subcategory || 'Miscellaneous',
        confidence_score: 75,
        classification_method: 'fallback',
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
    return {
      merchant_id: await this.getOrCreateMerchantId(this.cleanDescription(description), 'Other', 'Miscellaneous'),
      category: 'Other',
      subcategory: 'Miscellaneous',
      cleaned_description: this.cleanDescription(description),
      confidence: 25,
      method: 'fallback',
      is_income: false
    };
  }

  cleanDescription(description) {
    return this.descriptionCleaner.cleanDescription(description);
  }

  // Keep all other existing methods (detectAnomalies, etc.)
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
}

export default new ImprovedCategorizationService();