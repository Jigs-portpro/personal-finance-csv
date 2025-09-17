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
    this.lastCacheRefresh = 0;
    this.cacheRefreshInterval = 5 * 60 * 1000; // 5 minutes
    this.aiRequestsToday = 0;
    this.dailyAiLimit = 1000; // Reasonable daily limit
  }

  async categorizeTransaction(transactionData) {
    try {
      const description = transactionData.description || transactionData.original_description;
      if (!description) {
        return await this.getFallbackCategorization('Unknown Transaction');
      }
      
      console.log(`🎯 Categorizing: "${description}" (Amount: ${transactionData.amount})`);
      
      // 1. First check government/benefits patterns (high confidence)
      const govResult = await this.checkGovernmentPatterns(description, transactionData);
      if (govResult) {
        console.log(`🏛️ Government pattern match: ${govResult.cleaned_description}`);
        return govResult;
      }
      
      // 2. Check for account-aware patterns (transfers, payments, etc.)
      const accountResult = await this.getAccountAwareCategorization(transactionData);
      if (accountResult) {
        console.log(`🏦 Account-aware categorization: ${accountResult.category}`);
        return accountResult;
      }
      
      // 3. Try to find existing merchant match
      const existingMerchant = await this.findExistingMerchant(description);
      if (existingMerchant && existingMerchant.confidence > 80) {
        console.log(`🔍 Existing merchant match: ${existingMerchant.clean_name} (${existingMerchant.confidence}%)`);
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

      // 4. Use AI categorization with fixed categories
      const aiResult = await this.categorizeWithAI(description, transactionData);
      if (aiResult && aiResult.confidence > 70) {
        console.log(`🤖 AI categorization: ${aiResult.category}/${aiResult.subcategory}`);
        return aiResult;
      }

      // 5. Fallback to pattern-based categorization
      const patternResult = await this.categorizeWithPatterns(description, transactionData);
      console.log(`📋 Pattern-based fallback: ${patternResult.category}`);
      return patternResult;

    } catch (error) {
      console.error('Categorization error:', error);
      return await this.getFallbackCategorization(description || 'Unknown Transaction');
    }
  }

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

  async categorizeWithAI(description, transactionData) {
    if (this.aiRequestsToday >= this.dailyAiLimit) {
      console.log('⚠️ AI daily limit reached, using pattern fallback');
      return null;
    }

    try {
      const categoryList = Object.keys(CATEGORIES).join(', ');
      const isIncome = transactionData.amount > 0 && transactionData.is_income;
      
      const prompt = `You are a financial transaction categorizer. Categorize this transaction using ONLY the provided categories and subcategories.

Transaction: "${description}"
Amount: $${Math.abs(transactionData.amount)}
Account Type: ${transactionData.account_type || 'unknown'}
Type: ${isIncome ? 'Income' : 'Expense'}

AVAILABLE CATEGORIES: ${categoryList}

CRITICAL TRANSFER DETECTION RULES (HIGHEST PRIORITY):
1. P2P payments (Zelle, Venmo, PayPal, CashApp) → Category: "Transfers"
2. Internal bank transfers (savings ↔ checking) → Category: "Transfers", Subcategory: "Internal Transfer"
3. Credit card payments from bank accounts → Category: "Transfers", Subcategory: "Credit Card Payment"
4. ATM/Cash withdrawals → Category: "Transfers", Subcategory: "ATM/Cash Withdrawal"
5. Investment transfers (401k, IRA, brokerage) → Category: "Transfers", Subcategory: "Investment Transfer"
6. Wire transfers, ACH → Category: "Transfers", Subcategory: "Other Transfer"

MERCHANT IDENTIFICATION RULES:
1. Remove transaction codes (*M82XY4, PPD ID: 123456, etc.)
2. Keep core merchant name (Amazon, Shell, Starbucks)
3. Add location context only if helpful (Shell Gas, not Shell Chicago IL)
4. Use generic terms for unclear merchants (Gas Station, Grocery Store)

CATEGORIZATION RULES:
1. Choose EXACTLY one category from the list above
2. Choose EXACTLY one subcategory from that category's options
3. Government payments (IDES, IRS, SSA) are Income category
4. Salary, wages, benefits are Income category
5. If description contains transfer keywords, prioritize Transfers category

EXAMPLES:
"TRANSFER TO SAVINGS ACCOUNT" → Clean Name: "Internal Transfer", Category: "Transfers", Subcategory: "Internal Transfer"
"ZELLE PAYMENT TO JOHN DOE" → Clean Name: "P2P Payment Sent", Category: "Transfers", Subcategory: "P2P Payment Sent"
"IDES PAYMENTS PPD ID: 8965795623" → Clean Name: "Unemployment Benefits", Category: "Income", Subcategory: "Unemployment Benefits"
"AMAZON.COM*M82XY4 SEATTLE WA" → Clean Name: "Amazon", Category: "Shopping", Subcategory: "Other Shopping"
"SHELL OIL 12345 CHICAGO IL" → Clean Name: "Shell Gas", Category: "Transportation", Subcategory: "Gas/Fuel"
"CREDIT CARD PAYMENT CHASE" → Clean Name: "Credit Card Payment", Category: "Transfers", Subcategory: "Credit Card Payment"

Return ONLY a JSON object with this exact format:
{
  "cleanName": "Clean readable name",
  "category": "Exact category name",
  "subcategory": "Exact subcategory name",
  "confidence": 85
}`;

      const response = await openaiService.categorizeTransaction(prompt);
      this.aiRequestsToday++;
      
      if (response && response.category && response.subcategory) {
        // Validate AI response against our fixed categories
        if (isValidCategory(response.category) && isValidSubcategory(response.category, response.subcategory)) {
          return {
            merchant_id: await this.getOrCreateMerchantId(response.cleanName, response.category, response.subcategory),
            category: response.category,
            subcategory: response.subcategory,
            cleaned_description: response.cleanName,
            confidence: Math.min(response.confidence || 75, 95),
            method: 'ai_categorization'
          };
        } else {
          console.log(`⚠️ AI returned invalid category: ${response.category}/${response.subcategory}`);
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
    const cleanedLower = cleanedDesc.toLowerCase();
    const amount = Math.abs(transactionData.amount);

    // Income patterns
    if (transactionData.is_income || amount > 1000) {
      if (descLower.includes('payroll') || descLower.includes('salary') || descLower.includes('wages')) {
        return await this.createCategorization('Salary/Wages', 'Income', 'Salary/Wages', 80, 'pattern');
      }
      if (descLower.includes('refund') || descLower.includes('tax')) {
        return await this.createCategorization('Tax Refund', 'Income', 'Tax Refund', 75, 'pattern');
      }
    }

    // Food & Dining patterns
    if (cleanedLower === 'starbucks' || descLower.includes('starbucks')) {
      return await this.createCategorization('Starbucks', 'Food & Dining', 'Coffee/Tea', 90, 'pattern');
    }
    if (cleanedLower === 'mcdonalds' || descLower.includes('mcdonald')) {
      return await this.createCategorization('McDonalds', 'Food & Dining', 'Fast Food', 90, 'pattern');
    }
    if (descLower.includes('doordash') || descLower.includes('ubereats') || descLower.includes('grubhub')) {
      return await this.createCategorization('Food Delivery', 'Food & Dining', 'Delivery', 85, 'pattern');
    }
    if (descLower.includes('restaurant') || descLower.includes('pizza') || descLower.includes('cafe')) {
      return await this.createCategorization('Restaurant', 'Food & Dining', 'Restaurants', 80, 'pattern');
    }

    // Transportation patterns
    if (descLower.includes('gas') || descLower.includes('shell') || descLower.includes('exxon') ||
        descLower.includes('chevron') || descLower.includes('bp') || descLower.includes('mobil')) {
      return await this.createCategorization('Gas Station', 'Transportation', 'Gas/Fuel', 85, 'pattern');
    }
    if (descLower.includes('uber') || descLower.includes('lyft')) {
      return await this.createCategorization('Rideshare', 'Transportation', 'Public Transportation', 85, 'pattern');
    }

    // Shopping patterns
    if (cleanedLower === 'amazon' || descLower.includes('amazon')) {
      return await this.createCategorization('Amazon', 'Shopping', 'Online Shopping', 90, 'pattern');
    }
    if (cleanedLower === 'target' || descLower.includes('target')) {
      return await this.createCategorization('Target', 'Shopping', 'General Merchandise', 90, 'pattern');
    }
    if (cleanedLower === 'walmart' || descLower.includes('walmart')) {
      return await this.createCategorization('Walmart', 'Shopping', 'General Merchandise', 90, 'pattern');
    }
    if (cleanedLower === 'costco' || descLower.includes('costco')) {
      return await this.createCategorization('Costco', 'Shopping', 'Warehouse Stores', 90, 'pattern');
    }
    if (cleanedLower === 'best buy' || descLower.includes('best buy')) {
      return await this.createCategorization('Best Buy', 'Shopping', 'Electronics', 90, 'pattern');
    }
    if (cleanedLower === 'home depot' || descLower.includes('home depot')) {
      return await this.createCategorization('Home Depot', 'Shopping', 'Home Improvement', 90, 'pattern');
    }

    // Groceries patterns
    if (descLower.includes('grocery') || descLower.includes('market') || descLower.includes('whole foods') ||
        descLower.includes('trader joe') || descLower.includes('safeway') || descLower.includes('kroger')) {
      return await this.createCategorization('Groceries', 'Food & Dining', 'Groceries', 85, 'pattern');
    }

    // Healthcare patterns
    if (descLower.includes('cvs') || descLower.includes('walgreens') || descLower.includes('pharmacy')) {
      return await this.createCategorization('Pharmacy', 'Healthcare', 'Pharmacy', 85, 'pattern');
    }

    // Entertainment patterns
    if (cleanedLower === 'netflix' || descLower.includes('netflix')) {
      return await this.createCategorization('Netflix', 'Entertainment', 'Streaming Services', 90, 'pattern');
    }
    if (cleanedLower === 'spotify' || descLower.includes('spotify')) {
      return await this.createCategorization('Spotify', 'Entertainment', 'Music', 90, 'pattern');
    }
    if (descLower.includes('movie') || descLower.includes('theater') || descLower.includes('cinema')) {
      return await this.createCategorization('Movies', 'Entertainment', 'Movies/Events', 80, 'pattern');
    }

    // Bills & Utilities patterns
    if (descLower.includes('electric') || descLower.includes('power') || descLower.includes('utility')) {
      return await this.createCategorization('Electric Bill', 'Bills & Utilities', 'Electric/Utilities', 80, 'pattern');
    }
    if (descLower.includes('internet') || descLower.includes('cable') || descLower.includes('wifi')) {
      return await this.createCategorization('Internet/Cable', 'Bills & Utilities', 'Internet/Cable', 80, 'pattern');
    }
    if (descLower.includes('phone') || descLower.includes('wireless') || descLower.includes('cellular')) {
      return await this.createCategorization('Phone Bill', 'Bills & Utilities', 'Phone/Cellular', 80, 'pattern');
    }

    // General fallback patterns
    if (descLower.includes('subscription') || descLower.includes('monthly')) {
      return await this.createCategorization('Subscription', 'Bills & Utilities', 'Other Bills', 70, 'pattern');
    }

    // Default fallback
    return await this.createCategorization(cleanedDesc, 'Other', 'Miscellaneous', 50, 'fallback');
  }

  async getAccountAwareCategorization(transactionData) {
    const description = (transactionData.description || transactionData.original_description || '').toLowerCase();
    const accountType = transactionData.account_type;
    const amount = transactionData.amount;
    const isIncome = transactionData.is_income || amount > 0;

    // 0. Handle returns/refunds for credit cards first (highest priority)
    if (accountType === 'credit_card' && isIncome) {
      // Only treat as return/refund if there are specific return keywords OR it's a large positive amount
      const isReturn = description.includes('return') ||
                      description.includes('refund') ||
                      description.includes('credit adjustment') ||
                      description.includes('reversal') ||
                      description.includes('cashback');

      if (isReturn) {
        // This is a return/refund - categorize as income but keep original merchant category if possible
        const merchantName = this.extractMerchantFromReturn(description);
        return await this.createCategorization(
          merchantName + ' Return',
          'Income',
          'Refund/Return',
          95,
          'return_detection'
        );
      }
    }

    // 1. P2P payments (Zelle, Venmo, PayPal, CashApp)
    if (description.includes('zelle') || description.includes('venmo') || description.includes('paypal') ||
        description.includes('cashapp') || description.includes('apple pay') || description.includes('google pay')) {
      return await this.createCategorization(
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        'Transfers',
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        90,
        'account_aware'
      );
    }

    // 2. Internal bank transfers (checking ↔ savings)
    if ((description.includes('transfer') && (description.includes('saving') || description.includes('checking') || description.includes('sav') || description.includes('chk'))) ||
        (description.includes('internal transfer')) ||
        (accountType === 'checking' && (description.includes('to savings') || description.includes('to sav'))) ||
        (accountType === 'savings' && (description.includes('from checking') || description.includes('from chk')))) {
      return await this.createCategorization(
        'Internal Transfer',
        'Transfers',
        'Internal Transfer',
        95,
        'account_aware'
      );
    }

    // 3. Credit card payments - enhanced pattern matching
    const creditCardPaymentPatterns = [
      // Direct credit card payment patterns
      (description.includes('payment') && (description.includes('credit') || description.includes('card'))),

      // ACH payments to credit card companies
      (description.includes('ach') && description.includes('pmt')),
      (description.includes('ach') && description.includes('payment')),

      // Specific credit card company patterns
      (description.includes('american express') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('amex') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('chase') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('citi') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('capital one') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('discover') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('wells fargo') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('bank of america') && (description.includes('pmt') || description.includes('payment'))),
      (description.includes('usaa') && (description.includes('pmt') || description.includes('payment'))),

      // Online payment patterns
      (description.includes('online payment') && description.includes('credit')),
      (description.includes('web payment') && description.includes('card')),

      // Bill pay patterns to credit cards
      (description.includes('bill pay') && (description.includes('credit') || description.includes('card'))),
      (description.includes('billpay') && (description.includes('credit') || description.includes('card'))),

      // Auto-pay patterns
      (description.includes('autopay') && (description.includes('credit') || description.includes('card'))),
      (description.includes('auto pay') && (description.includes('credit') || description.includes('card'))),

      // Payment confirmation patterns (usually on credit card statements)
      (description.includes('autopay payment') && description.includes('thank you')),
      (description.includes('mobile payment') && description.includes('thank you')),
      (description.includes('online payment') && description.includes('thank you')),
      (description.includes('web payment') && description.includes('thank you')),

      // Generic payment + thank you patterns (common in credit card statements)
      (description.includes('payment') && description.includes('thank you')),

      // General credit card payment indicators
      (description.includes('credit card pmt')),
      (description.includes('cc payment')),
      (description.includes('ccpmt')),
    ];

    if (creditCardPaymentPatterns.some(pattern => pattern)) {
      if (accountType === 'checking' || accountType === 'savings') {
        // Payment FROM bank account TO credit card (this is a transfer, not expense)
        return await this.createCategorization(
          'Credit Card Payment',
          'Transfers',
          'Credit Card Payment',
          90,
          'account_aware'
        );
      } else if (accountType === 'credit_card' && isIncome) {
        // Payment TO credit card (reduces balance - this is income for CC account)
        return await this.createCategorization(
          'Payment Received',
          'Transfers',
          'Credit Card Payment',
          90,
          'account_aware'
        );
      }
    }

    // 4. Investment transfers
    if (description.includes('investment') || description.includes('401k') || description.includes('ira') ||
        description.includes('brokerage') || description.includes('retirement')) {
      return await this.createCategorization(
        'Investment Transfer',
        'Transfers',
        'Investment Transfer',
        85,
        'account_aware'
      );
    }

    // 5. ATM withdrawals and cash
    if (description.includes('atm') || description.includes('cash withdrawal') ||
        description.includes('cash advance') || description.includes('teller withdrawal')) {
      return await this.createCategorization(
        'ATM Withdrawal',
        'Transfers',
        'ATM/Cash Withdrawal',
        90,
        'account_aware'
      );
    }

    // 6. Wire transfers
    if (description.includes('wire') || description.includes('ach transfer') ||
        description.includes('electronic transfer')) {
      return await this.createCategorization(
        'Wire Transfer',
        'Transfers',
        'Other Transfer',
        85,
        'account_aware'
      );
    }

    // 7. Loan payments and overdraft
    if (description.includes('loan payment') || description.includes('overdraft') ||
        description.includes('line of credit')) {
      return await this.createCategorization(
        'Loan Payment',
        'Transfers',
        'Loan Payment',
        85,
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

  async findExistingMerchant(description) {
    try {
      await this.refreshMerchantCache();

      const cleanDesc = this.cleanDescription(description);
      let bestMatch = null;
      let bestScore = 0;
      let matchField = '';

      for (const merchant of this.merchantCache.values()) {
        // 1. Check clean_name (primary field)
        const cleanNameSimilarity = stringSimilarity.compareTwoStrings(
          cleanDesc.toLowerCase(),
          merchant.clean_name.toLowerCase()
        );

        if (cleanNameSimilarity > bestScore && cleanNameSimilarity >= this.fuzzyMatchThreshold) {
          bestScore = cleanNameSimilarity;
          matchField = 'clean_name';
          bestMatch = {
            ...merchant,
            confidence: Math.round(cleanNameSimilarity * 100),
            match_field: matchField
          };
        }

        // 2. Check original_names array (raw variations)
        if (merchant.original_names && merchant.original_names.length > 0) {
          for (const originalName of merchant.original_names) {
            const originalSimilarity = stringSimilarity.compareTwoStrings(
              cleanDesc.toLowerCase(),
              originalName.toLowerCase()
            );

            if (originalSimilarity > bestScore && originalSimilarity >= this.fuzzyMatchThreshold) {
              bestScore = originalSimilarity;
              matchField = 'original_names';
              bestMatch = {
                ...merchant,
                confidence: Math.round(originalSimilarity * 100),
                match_field: matchField,
                matched_original: originalName
              };
            }
          }
        }

        // 3. Check match_patterns array (known patterns)
        if (merchant.match_patterns && merchant.match_patterns.length > 0) {
          for (const pattern of merchant.match_patterns) {
            const patternSimilarity = stringSimilarity.compareTwoStrings(
              cleanDesc.toLowerCase(),
              pattern.toLowerCase()
            );

            if (patternSimilarity > bestScore && patternSimilarity >= this.fuzzyMatchThreshold) {
              bestScore = patternSimilarity;
              matchField = 'match_patterns';
              bestMatch = {
                ...merchant,
                confidence: Math.round(patternSimilarity * 100),
                match_field: matchField,
                matched_pattern: pattern
              };
            }
          }
        }
      }

      if (bestMatch) {
        console.log(`🎯 Enhanced fuzzy match: ${bestMatch.clean_name} (${bestScore * 100}% via ${matchField})`);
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
      console.log(`🔄 Refreshed merchant cache with ${merchants.length} merchants`);
    } catch (error) {
      console.error('Error refreshing merchant cache:', error);
    }
  }

  toTitleCase(str) {
    if (!str) return '';
    return str.toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
  }

  normalizeDescription(description) {
    if (!description) return 'Unknown Transaction';

    // Convert to title case for better display
    let normalized = this.toTitleCase(description);

    // Handle common abbreviations that should stay uppercase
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

  async performExhaustiveMerchantSearch(cleanName) {
    try {
      await this.refreshMerchantCache();

      let bestMatch = null;
      let bestScore = 0;
      let matchField = '';

      // Progressive thresholds: Start high and work down
      const thresholds = [
        { name: 'exact', min: 1.0 },
        { name: 'very_high', min: 0.95 },
        { name: 'high', min: 0.85 },
        { name: 'medium', min: 0.75 }
      ];

      for (const merchant of this.merchantCache.values()) {
        // 1. Check clean_name
        const cleanNameSimilarity = stringSimilarity.compareTwoStrings(
          cleanName.toLowerCase(),
          merchant.clean_name.toLowerCase()
        );

        if (cleanNameSimilarity > bestScore) {
          bestScore = cleanNameSimilarity;
          matchField = 'clean_name';
          bestMatch = {
            ...merchant,
            confidence: Math.round(cleanNameSimilarity * 100),
            match_field: matchField
          };
        }

        // 2. Check original_names array
        if (merchant.original_names && merchant.original_names.length > 0) {
          for (const originalName of merchant.original_names) {
            const originalSimilarity = stringSimilarity.compareTwoStrings(
              cleanName.toLowerCase(),
              originalName.toLowerCase()
            );

            if (originalSimilarity > bestScore) {
              bestScore = originalSimilarity;
              matchField = 'original_names';
              bestMatch = {
                ...merchant,
                confidence: Math.round(originalSimilarity * 100),
                match_field: matchField,
                matched_original: originalName
              };
            }
          }
        }

        // 3. Check match_patterns array
        if (merchant.match_patterns && merchant.match_patterns.length > 0) {
          for (const pattern of merchant.match_patterns) {
            const patternSimilarity = stringSimilarity.compareTwoStrings(
              cleanName.toLowerCase(),
              pattern.toLowerCase()
            );

            if (patternSimilarity > bestScore) {
              bestScore = patternSimilarity;
              matchField = 'match_patterns';
              bestMatch = {
                ...merchant,
                confidence: Math.round(patternSimilarity * 100),
                match_field: matchField,
                matched_pattern: pattern
              };
            }
          }
        }

        // 4. Check partial word matches (for chains like "McDonald's")
        const partialMatch = this.checkPartialWordMatch(cleanName, merchant);
        if (partialMatch && partialMatch.score > bestScore) {
          bestScore = partialMatch.score;
          matchField = 'partial_word';
          bestMatch = {
            ...merchant,
            confidence: Math.round(partialMatch.score * 100),
            match_field: matchField,
            partial_match_type: partialMatch.type
          };
        }
      }

      // Only return if above minimum threshold (75%)
      return bestScore >= 0.75 ? bestMatch : null;

    } catch (error) {
      console.error('Error in exhaustive merchant search:', error);
      return null;
    }
  }

  checkPartialWordMatch(cleanName, merchant) {
    const words1 = cleanName.toLowerCase().split(/\s+/);
    const words2 = merchant.clean_name.toLowerCase().split(/\s+/);

    // Check if major words overlap (ignoring numbers, #, store, etc.)
    const significantWords1 = words1.filter(word =>
      word.length > 2 && !word.match(/^\d+$/) && !['store', 'inc', 'llc', 'corp'].includes(word)
    );

    const significantWords2 = words2.filter(word =>
      word.length > 2 && !word.match(/^\d+$/) && !['store', 'inc', 'llc', 'corp'].includes(word)
    );

    if (significantWords1.length === 0 || significantWords2.length === 0) return null;

    // Calculate overlap percentage
    const overlap = significantWords1.filter(word =>
      significantWords2.some(word2 =>
        stringSimilarity.compareTwoStrings(word, word2) > 0.8
      )
    ).length;

    const overlapScore = overlap / Math.max(significantWords1.length, significantWords2.length);

    return overlapScore > 0.6 ? { score: overlapScore, type: 'word_overlap' } : null;
  }

  async addOriginalNameToMerchant(merchantId, newName) {
    try {
      const merchant = await Merchant.findOne({ merchant_id: merchantId });
      if (merchant) {
        await merchant.addOriginalName(newName);
        console.log(`📝 Added "${newName}" to ${merchant.clean_name} original names`);
      }
    } catch (error) {
      console.error('Error adding original name to merchant:', error);
    }
  }

  async getOrCreateMerchantId(cleanName, category = null, subcategory = null) {
    try {
      // Normalize the merchant name for consistent display
      const normalizedName = this.normalizeDescription(cleanName);

      // 1. EXACT MATCH: Try to find existing merchant by clean name
      const existingMerchant = await Merchant.findOne({
        clean_name: { $regex: new RegExp(`^${normalizedName}$`, 'i') }
      });

      if (existingMerchant) {
        console.log(`♻️ Exact match: ${existingMerchant.clean_name} (${existingMerchant.merchant_id})`);
        return existingMerchant.merchant_id;
      }

      // 2. EXHAUSTIVE FUZZY SEARCH: Check all fields with progressive thresholds
      const exhaustiveMatch = await this.performExhaustiveMerchantSearch(cleanName);

      if (exhaustiveMatch) {
        // If match is very high confidence (95%+), auto-reuse
        if (exhaustiveMatch.confidence >= 95) {
          console.log(`🎯 High-confidence match: ${exhaustiveMatch.clean_name} (${exhaustiveMatch.confidence}% via ${exhaustiveMatch.match_field})`);

          // Add this variation to the merchant's original_names
          await this.addOriginalNameToMerchant(exhaustiveMatch.merchant_id, cleanName);
          return exhaustiveMatch.merchant_id;
        }

        // Medium confidence (85-94%) - log for potential consolidation
        if (exhaustiveMatch.confidence >= 85) {
          console.log(`⚠️ Medium-confidence match found: ${exhaustiveMatch.clean_name} (${exhaustiveMatch.confidence}%) - creating new merchant but flagging for review`);
          // Could implement manual review queue here
        }
      }

      // 3. AI WEB SEARCH VERIFICATION: Before creating new merchant
      console.log(`🔍 Performing AI verification for potential new merchant: ${normalizedName}`);
      const verification = await merchantVerificationService.verifyAndEnhanceMerchant(
        normalizedName,
        category
      );

      // Check if we should create this merchant based on verification
      const shouldCreate = await merchantVerificationService.shouldCreateMerchant(verification);

      if (!shouldCreate) {
        console.log(`❌ Merchant creation denied for: ${normalizedName}`);

        // Add to manual review queue
        const reviewId = await merchantReviewQueueService.addToReviewQueue(
          {
            original_description: cleanName,
            cleaned_description: normalizedName,
            amount: 0, // Amount not available at this stage
            category: category,
            subcategory: subcategory
          },
          verification,
          'ai_verification_failed'
        );

        // Return a temporary ID that flags this for manual review
        return `temp_${reviewId || uuidv4()}`;
      }

      // Create new merchant with verified information
      const newMerchantId = uuidv4();
      console.log(`✨ Creating verified merchant: ${verification.clean_name} (${newMerchantId})`);

      const newMerchant = new Merchant({
        merchant_id: newMerchantId,
        clean_name: verification.clean_name,
        original_names: [normalizedName, verification.clean_name],
        category: verification.category,
        subcategory: verification.subcategory,
        confidence_score: verification.confidence,
        classification_method: 'ai_verified',
        user_verified: false,
        match_patterns: verification.match_patterns || []
      });

      await newMerchant.save();
      this.merchantCache.set(newMerchantId, newMerchant.toObject());

      console.log(`💾 Saved verified merchant: ${verification.clean_name} (Category: ${verification.category}/${verification.subcategory})`);
      return newMerchantId;
    } catch (error) {
      console.error('Error in getOrCreateMerchantId:', error);
      return uuidv4(); // Fallback to new ID
    }
  }

  cleanDescription(description) {
    if (!description) return 'Unknown Transaction';

    let cleaned = description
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

      // Remove common transaction codes and patterns
      .replace(/\s+ID:\s*\d+/gi, '') // Remove " ID: 123456"
      .replace(/\s+PPD\s+ID:\s*\d+/gi, '') // Remove " PPD ID: 123456"
      .replace(/\*[A-Z0-9]+/g, '') // Remove "*M82XY4" type codes
      .replace(/\s+\d{5,}/g, '') // Remove long number sequences
      .replace(/\s+#\d+/g, '') // Remove store numbers like "#1234"

      // Clean up location information (keep major cities, remove detailed addresses)
      .replace(/\s+\d+\s+[A-Z\s]+(ST|AVE|BLVD|RD|DR|WAY|LN|CT)\s+/gi, ' ') // Remove street addresses
      .replace(/\s+(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\s*$/gi, '') // Remove trailing state codes

      // Standardize common merchant names
      .replace(/STARBUCKS.*$/gi, 'Starbucks')
      .replace(/MCDONALD.*$/gi, 'McDonalds')
      .replace(/AMAZON\.COM.*$/gi, 'Amazon')
      .replace(/TARGET.*$/gi, 'Target')
      .replace(/WALMART.*$/gi, 'Walmart')
      .replace(/COSTCO.*$/gi, 'Costco')
      .replace(/HOME DEPOT.*$/gi, 'Home Depot')
      .replace(/SHELL.*$/gi, 'Shell')
      .replace(/EXXON.*$/gi, 'Exxon')
      .replace(/CHEVRON.*$/gi, 'Chevron')
      .replace(/BP.*$/gi, 'BP')
      .replace(/MOBIL.*$/gi, 'Mobil')
      .replace(/CVS.*$/gi, 'CVS')
      .replace(/WALGREENS.*$/gi, 'Walgreens')
      .replace(/WHOLE FOODS.*$/gi, 'Whole Foods')
      .replace(/TRADER JOE.*$/gi, 'Trader Joes')
      .replace(/BEST BUY.*$/gi, 'Best Buy')
      .replace(/NETFLIX.*$/gi, 'Netflix')
      .replace(/SPOTIFY.*$/gi, 'Spotify')
      .replace(/UBER.*$/gi, 'Uber')
      .replace(/LYFT.*$/gi, 'Lyft')
      .replace(/DOORDASH.*$/gi, 'DoorDash')
      .replace(/GRUBHUB.*$/gi, 'GrubHub')

      // Multiple spaces to single
      .replace(/\s{2,}/g, ' ')
      .trim()
      .substring(0, 255) // Limit to 255 characters
      .trim(); // Trim again after substring

    return cleaned;
  }

  extractMerchantFromReturn(description) {
    // Extract merchant name from return description
    const descLower = description.toLowerCase();

    // Common merchant patterns
    if (descLower.includes('costco')) return 'Costco';
    if (descLower.includes('amazon')) return 'Amazon';
    if (descLower.includes('target')) return 'Target';
    if (descLower.includes('walmart')) return 'Walmart';
    if (descLower.includes('home depot')) return 'Home Depot';
    if (descLower.includes('starbucks')) return 'Starbucks';
    if (descLower.includes('mcdonalds')) return 'McDonalds';
    if (descLower.includes('best buy')) return 'Best Buy';
    if (descLower.includes('apple')) return 'Apple';
    if (descLower.includes('netflix')) return 'Netflix';
    if (descLower.includes('spotify')) return 'Spotify';

    // Try to extract from common patterns like "MERCHANT NAME #XXXX"
    const merchantMatch = description.match(/([A-Z][A-Z\s&]+)(?:\s+#\d+|\s+\d{4,})/);
    if (merchantMatch) {
      return merchantMatch[1].trim();
    }

    // Fallback to cleaned description
    return this.cleanDescription(description);
  }

  async getFallbackCategorization(description) {
    return await this.createCategorization(this.cleanDescription(description), 'Other', 'Miscellaneous', 25, 'fallback');
  }

  // Anomaly detection methods (existing)
  async detectAnomalies(transaction) {
    const anomalies = [];
    
    // Check for duplicates with a stricter 2-hour window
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
}

export default new ImprovedCategorizationService();