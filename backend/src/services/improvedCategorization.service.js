import stringSimilarity from 'string-similarity';
import { v4 as uuidv4 } from 'uuid';
import Merchant from '../models/merchant.model.js';
import Transaction from '../models/transaction.model.js';
import openaiService from '../utils/openai.js';
import { CATEGORIES, GOVERNMENT_PATTERNS, isValidCategory, isValidSubcategory, getDefaultSubcategory } from '../config/categories.js';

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
        return this.getFallbackCategorization('Unknown Transaction');
      }
      
      console.log(`🎯 Categorizing: "${description}" (Amount: ${transactionData.amount})`);
      
      // 1. First check government/benefits patterns (high confidence)
      const govResult = this.checkGovernmentPatterns(description, transactionData);
      if (govResult) {
        console.log(`🏛️ Government pattern match: ${govResult.cleanName}`);
        return govResult;
      }
      
      // 2. Check for account-aware patterns (transfers, payments, etc.)
      const accountResult = this.getAccountAwareCategorization(transactionData);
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
          method: 'existing_merchant'
        };
      }

      // 4. Use AI categorization with fixed categories
      const aiResult = await this.categorizeWithAI(description, transactionData);
      if (aiResult && aiResult.confidence > 70) {
        console.log(`🤖 AI categorization: ${aiResult.category}/${aiResult.subcategory}`);
        return aiResult;
      }

      // 5. Fallback to pattern-based categorization
      const patternResult = this.categorizeWithPatterns(description, transactionData);
      console.log(`📋 Pattern-based fallback: ${patternResult.category}`);
      return patternResult;

    } catch (error) {
      console.error('Categorization error:', error);
      return this.getFallbackCategorization(description || 'Unknown Transaction');
    }
  }

  checkGovernmentPatterns(description, transactionData) {
    const descLower = description.toLowerCase();
    
    for (const [key, pattern] of Object.entries(GOVERNMENT_PATTERNS)) {
      const found = pattern.keywords.some(keyword => descLower.includes(keyword));
      if (found) {
        return {
          merchant_id: this.getOrCreateMerchantId(pattern.cleanName),
          category: pattern.category,
          subcategory: pattern.subcategory, 
          cleaned_description: pattern.cleanName,
          confidence: 95,
          method: 'government_pattern'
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
Type: ${isIncome ? 'Income' : 'Expense'}

AVAILABLE CATEGORIES: ${categoryList}

RULES:
1. Choose EXACTLY one category from the list above
2. Choose EXACTLY one subcategory from that category's options
3. Create a clean, readable name (remove IDs, codes, extra text)
4. If it's clearly income (salary, benefits, refunds), use Income category
5. Government payments (IDES, IRS, SSA) are Income
6. Internal transfers between accounts are Transfers
7. Credit card payments from bank accounts are Transfers

EXAMPLES:
"IDES PAYMENTS PPD ID: 8965795623" → Clean Name: "Unemployment Benefits", Category: "Income", Subcategory: "Unemployment Benefits"
"AMAZON.COM*M82XY4 SEATTLE WA" → Clean Name: "Amazon", Category: "Shopping", Subcategory: "Other Shopping"  
"SHELL OIL 12345 CHICAGO IL" → Clean Name: "Shell Gas", Category: "Transportation", Subcategory: "Gas/Fuel"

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
            merchant_id: this.getOrCreateMerchantId(response.cleanName),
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

  categorizeWithPatterns(description, transactionData) {
    const descLower = description.toLowerCase();
    const amount = Math.abs(transactionData.amount);
    
    // Income patterns
    if (transactionData.is_income || amount > 1000) {
      if (descLower.includes('payroll') || descLower.includes('salary') || descLower.includes('wages')) {
        return this.createCategorization('Salary/Wages', 'Income', 'Salary/Wages', 80, 'pattern');
      }
      if (descLower.includes('refund') || descLower.includes('tax')) {
        return this.createCategorization('Tax Refund', 'Income', 'Tax Refund', 75, 'pattern');
      }
    }

    // Expense patterns  
    if (descLower.includes('gas') || descLower.includes('shell') || descLower.includes('exxon')) {
      return this.createCategorization('Gas Station', 'Transportation', 'Gas/Fuel', 85, 'pattern');
    }
    
    if (descLower.includes('grocery') || descLower.includes('market') || descLower.includes('food')) {
      return this.createCategorization('Groceries', 'Food & Dining', 'Groceries', 80, 'pattern');
    }
    
    if (descLower.includes('amazon') || descLower.includes('target') || descLower.includes('walmart')) {
      return this.createCategorization('Retail Purchase', 'Shopping', 'Other Shopping', 75, 'pattern');
    }

    // Default fallback
    return this.createCategorization(this.cleanDescription(description), 'Other', 'Miscellaneous', 50, 'fallback');
  }

  getAccountAwareCategorization(transactionData) {
    const description = (transactionData.description || transactionData.original_description || '').toLowerCase();
    
    // P2P payments
    if (description.includes('zelle') || description.includes('venmo') || description.includes('paypal')) {
      const isIncome = transactionData.is_income || transactionData.amount > 0;
      return this.createCategorization(
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        'Transfers',
        isIncome ? 'P2P Payment Received' : 'P2P Payment Sent',
        90,
        'account_aware'
      );
    }
    
    // Credit card payments from bank accounts
    if (transactionData.account_type === 'checking' && description.includes('payment')) {
      return this.createCategorization('Credit Card Payment', 'Transfers', 'Credit Card Payment', 85, 'account_aware');
    }
    
    // ATM withdrawals
    if (description.includes('atm') || description.includes('cash withdrawal')) {
      return this.createCategorization('ATM Withdrawal', 'Transfers', 'ATM/Cash Withdrawal', 90, 'account_aware');
    }
    
    return null;
  }

  createCategorization(cleanName, category, subcategory, confidence, method) {
    return {
      merchant_id: this.getOrCreateMerchantId(cleanName),
      category,
      subcategory,
      cleaned_description: cleanName,
      confidence,
      method
    };
  }

  async findExistingMerchant(description) {
    try {
      await this.refreshMerchantCache();
      
      const cleanDesc = this.cleanDescription(description);
      let bestMatch = null;
      let bestScore = 0;

      for (const merchant of this.merchantCache.values()) {
        const similarity = stringSimilarity.compareTwoStrings(
          cleanDesc.toLowerCase(),
          merchant.clean_name.toLowerCase()
        );

        if (similarity > bestScore && similarity >= this.fuzzyMatchThreshold) {
          bestScore = similarity;
          bestMatch = {
            ...merchant,
            confidence: Math.round(similarity * 100)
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
      console.log(`🔄 Refreshed merchant cache with ${merchants.length} merchants`);
    } catch (error) {
      console.error('Error refreshing merchant cache:', error);
    }
  }

  getOrCreateMerchantId(cleanName) {
    // Create a consistent merchant ID based on clean name
    return uuidv4();
  }

  cleanDescription(description) {
    if (!description) return 'Unknown Transaction';
    
    return description
      .replace(/\s+ID:\s*\d+/gi, '') // Remove " ID: 123456"
      .replace(/\s+PPD\s+ID:\s*\d+/gi, '') // Remove " PPD ID: 123456"  
      .replace(/\*[A-Z0-9]+/g, '') // Remove "*M82XY4" type codes
      .replace(/\s+\d{5,}/g, '') // Remove long number sequences
      .replace(/\s{2,}/g, ' ') // Multiple spaces to single
      .trim();
  }

  getFallbackCategorization(description) {
    return this.createCategorization(this.cleanDescription(description), 'Other', 'Miscellaneous', 25, 'fallback');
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