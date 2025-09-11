import stringSimilarity from 'string-similarity';
import { v4 as uuidv4 } from 'uuid';
import Merchant from '../models/merchant.model.js';
import Transaction from '../models/transaction.model.js';
import openaiService from '../utils/openai.js';

class CategorizationService {
  constructor() {
    this.confidenceThreshold = 95;
    this.fuzzyMatchThreshold = 0.6; // Lower threshold to reuse more existing merchants
    this.merchantCache = new Map();
    this.lastCacheRefresh = 0;
    this.cacheRefreshInterval = 5 * 60 * 1000; // 5 minutes
  }

  async categorizeTransaction(transactionData) {
    try {
      const description = transactionData.description || transactionData.original_description;
      if (!description) {
        return this.getFallbackCategorization('Unknown Transaction');
      }
      
      // First check if this should get smart account-aware categorization
      const smartCategorization = this.getAccountAwareCategorization(transactionData);
      if (smartCategorization) {
        return smartCategorization;
      }
      
      const merchantResult = await this.identifyMerchant(
        description,
        transactionData.amount
      );

      const category = merchantResult.category || 'Other';
      const subcategory = merchantResult.subcategory || 'Miscellaneous';

      return {
        merchant_id: merchantResult.merchant_id,
        category,
        subcategory,
        cleaned_description: merchantResult.clean_name || this.cleanDescription(description),
        confidence: merchantResult.confidence || 50,
        method: merchantResult.method || 'fallback'
      };
    } catch (error) {
      console.error('Categorization error:', error);
      return this.getFallbackCategorization(description || 'Unknown Transaction');
    }
  }

  // Smart account-aware categorization for transfers and internal transactions
  getAccountAwareCategorization(transactionData) {
    const description = (transactionData.description || transactionData.original_description || '').toLowerCase();
    const amount = transactionData.amount || 0;
    const accountType = transactionData.account_type || 'checking';

    // Credit Card Payments (from bank accounts)
    if (['checking', 'savings'].includes(accountType) && amount < 0) {
      if (description.includes('citi') || description.includes('citibank')) {
        return this.createSmartCategorization('CITIBANK', 'Bills & Utilities', 'Credit Card Payment', 95);
      }
      if (description.includes('chase') && description.includes('payment')) {
        return this.createSmartCategorization('CHASE PAYMENT', 'Bills & Utilities', 'Credit Card Payment', 95);
      }
      if (description.includes('capital one') || description.includes('capitalone')) {
        return this.createSmartCategorization('CAPITAL ONE PAYMENT', 'Bills & Utilities', 'Credit Card Payment', 95);
      }
      if (description.includes('discover') && description.includes('payment')) {
        return this.createSmartCategorization('DISCOVER PAYMENT', 'Bills & Utilities', 'Credit Card Payment', 95);
      }
      if (description.includes('amex') || description.includes('american express')) {
        return this.createSmartCategorization('AMERICAN EXPRESS PAYMENT', 'Bills & Utilities', 'Credit Card Payment', 95);
      }
    }

    // Internal Transfers
    if (description.includes('transfer to') || description.includes('transfer from') || 
        description.includes('online transfer') || description.includes('internal transfer')) {
      return this.createSmartCategorization('INTERNAL TRANSFER', 'Transfers', 'Internal Transfers', 100);
    }

    // P2P Payments (Zelle, Venmo, etc.)
    if (description.includes('zelle') || description.includes('venmo') || description.includes('paypal')) {
      if (amount < 0) {
        return this.createSmartCategorization('P2P PAYMENT SENT', 'Transfers', 'P2P Payments Sent', 95);
      } else {
        return this.createSmartCategorization('P2P PAYMENT RECEIVED', 'Transfers', 'P2P Payments Received', 95);
      }
    }

    // ATM/Cash Withdrawals
    if (description.includes('atm') || description.includes('cash withdrawal')) {
      return this.createSmartCategorization('ATM WITHDRAWAL', 'Transfers', 'ATM/Cash Withdrawal', 95);
    }

    // Check Cashing
    if (description.includes('check') && (description.includes('deposit') || description.includes('payment'))) {
      return this.createSmartCategorization('CHECK PAYMENT', 'Transfers', 'Check Cashing', 95);
    }

    // Insurance Payments (move to Bills & Utilities)
    if (description.includes('insurance') || description.includes('life') || 
        description.includes('auto') || description.includes('property')) {
      if (description.includes('life')) {
        return this.createSmartCategorization(this.cleanDescription(description), 'Bills & Utilities', 'Life Insurance', 90);
      }
      if (description.includes('auto') || description.includes('property')) {
        return this.createSmartCategorization(this.cleanDescription(description), 'Bills & Utilities', 'Auto/Property Insurance', 90);
      }
    }

    // College/Education Savings
    if (description.includes('college') || description.includes('529') || description.includes('education')) {
      return this.createSmartCategorization(this.cleanDescription(description), 'Transfers', 'College Savings Plan', 95);
    }

    return null; // Let normal categorization handle it
  }

  createSmartCategorization(cleanedName, category, subcategory, confidence) {
    return {
      merchant_id: uuidv4(),
      category,
      subcategory,
      cleaned_description: cleanedName,
      confidence,
      method: 'smart_categorization'
    };
  }

  async identifyMerchant(description, amount = null) {
    const cleanedName = this.cleanDescription(description);
    
    // Step 1: Try exact match with our existing merchants
    let merchant = await this.findExactMatch(cleanedName);
    if (merchant && merchant.confidence_score >= this.confidenceThreshold) {
      console.log(`✅ Exact match found: ${merchant.clean_name}`);
      return this.formatMerchantResult(merchant, 'exact_match', merchant.confidence_score);
    }

    // Step 2: Try fuzzy match with our existing merchants  
    merchant = await this.findFuzzyMatch(cleanedName);
    if (merchant && merchant.similarity >= this.fuzzyMatchThreshold) {
      const confidenceScore = Math.round(merchant.similarity * 100);
      console.log(`🔍 Fuzzy match found: ${merchant.clean_name} (${confidenceScore}% similarity)`);
      
      // Even if confidence is lower, use existing merchant rather than creating new ones
      await this.updateMerchantWithNewName(merchant, cleanedName);
      return this.formatMerchantResult(merchant, 'fuzzy_match', confidenceScore);
    }

    // Step 3: Only use OpenAI as last resort for completely new merchants
    console.log(`🤖 No existing merchant match found, using OpenAI for: ${cleanedName}`);
    const openaiResult = await this.getOpenAICategorization(cleanedName, description);
    if (openaiResult && openaiResult.confidence >= 70) { // Lower threshold since we already have good data
      const newMerchant = await this.createMerchantFromOpenAI(openaiResult, cleanedName, description);
      return this.formatMerchantResult(newMerchant, 'openai', openaiResult.confidence);
    }

    // Step 4: Fallback - but still prefer existing low-confidence matches over creating new ones
    if (merchant) {
      console.log(`📝 Using low-confidence existing merchant: ${merchant.clean_name}`);
      await this.updateMerchantWithNewName(merchant, cleanedName);
      return this.formatMerchantResult(merchant, 'fuzzy_match_low', Math.round(merchant.similarity * 100));
    }

    // Step 5: Last resort - create fallback merchant
    console.log(`⚠️  Creating fallback merchant for: ${cleanedName}`);
    const fallbackMerchant = await this.createFallbackMerchant(cleanedName, description);
    return this.formatMerchantResult(fallbackMerchant, 'fallback', 50);
  }

  async findExactMatch(cleanedName) {
    await this.refreshMerchantCache();
    
    const exactMatch = Array.from(this.merchantCache.values()).find(merchant =>
      merchant.clean_name.toLowerCase() === cleanedName.toLowerCase() ||
      merchant.original_names.some(name => 
        name.toLowerCase() === cleanedName.toLowerCase()
      ) ||
      merchant.match_patterns.some(pattern =>
        new RegExp(pattern, 'i').test(cleanedName)
      )
    );

    return exactMatch;
  }

  async findFuzzyMatch(cleanedName) {
    await this.refreshMerchantCache();
    
    const merchants = Array.from(this.merchantCache.values());
    let bestMatch = null;
    let bestSimilarity = 0;

    for (const merchant of merchants) {
      const similarities = [
        stringSimilarity.compareTwoStrings(cleanedName.toLowerCase(), merchant.clean_name.toLowerCase()),
        ...merchant.original_names.map(name =>
          stringSimilarity.compareTwoStrings(cleanedName.toLowerCase(), name.toLowerCase())
        )
      ];

      const maxSimilarity = Math.max(...similarities);
      if (maxSimilarity > bestSimilarity && maxSimilarity >= this.fuzzyMatchThreshold) {
        bestSimilarity = maxSimilarity;
        bestMatch = { ...merchant, similarity: maxSimilarity };
      }
    }

    return bestMatch;
  }

  async getOpenAICategorization(cleanedName, originalDescription) {
    try {
      const result = await openaiService.categorizeMerchant(cleanedName, originalDescription);
      return result;
    } catch (error) {
      console.error('OpenAI categorization failed:', error);
      return null;
    }
  }

  async createMerchantFromOpenAI(openaiResult, cleanedName, originalDescription) {
    const merchantId = uuidv4();
    
    const merchantData = {
      merchant_id: merchantId,
      clean_name: openaiResult.clean_name || cleanedName,
      original_names: [cleanedName],
      category: openaiResult.category,
      subcategory: openaiResult.subcategory,
      confidence_score: openaiResult.confidence,
      user_verified: false,
      merchant_info: {},
      classification_method: 'openai',
      match_patterns: [this.createMatchPattern(cleanedName)]
    };

    const merchant = new Merchant(merchantData);
    await merchant.save();
    
    this.merchantCache.set(merchantId, merchantData);
    
    return merchantData;
  }

  async createFallbackMerchant(cleanedName, originalDescription) {
    const merchantId = uuidv4();
    
    const merchantData = {
      merchant_id: merchantId,
      clean_name: cleanedName,
      original_names: [cleanedName],
      category: 'Other',
      subcategory: 'Miscellaneous',
      confidence_score: 50,
      user_verified: false,
      merchant_info: {},
      classification_method: 'fallback',
      match_patterns: [this.createMatchPattern(cleanedName)]
    };

    const merchant = new Merchant(merchantData);
    await merchant.save();
    
    this.merchantCache.set(merchantId, merchantData);
    
    return merchantData;
  }

  async updateMerchantWithNewName(merchant, newName) {
    if (!merchant.original_names.includes(newName)) {
      await Merchant.findOneAndUpdate(
        { merchant_id: merchant.merchant_id },
        { 
          $addToSet: { 
            original_names: newName,
            match_patterns: this.createMatchPattern(newName)
          }
        }
      );
      
      const cachedMerchant = this.merchantCache.get(merchant.merchant_id);
      if (cachedMerchant) {
        cachedMerchant.original_names.push(newName);
        cachedMerchant.match_patterns.push(this.createMatchPattern(newName));
      }
    }
  }

  async refreshMerchantCache() {
    const now = Date.now();
    if (now - this.lastCacheRefresh < this.cacheRefreshInterval && this.merchantCache.size > 0) {
      return;
    }

    const merchants = await Merchant.find({}).lean();
    this.merchantCache.clear();
    
    merchants.forEach(merchant => {
      this.merchantCache.set(merchant.merchant_id, merchant);
    });
    
    this.lastCacheRefresh = now;
    console.log(`Refreshed merchant cache with ${merchants.length} merchants`);
  }

  cleanDescription(description) {
    return description
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s&-]/g, '')
      .replace(/\b(inc|corp|llc|ltd|co)\b/gi, '')
      .replace(/\b\d{4,}\b/g, '')
      .trim()
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  createMatchPattern(name) {
    const cleanedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return `\\b${cleanedName}\\b`;
  }

  formatMerchantResult(merchant, method, confidence) {
    return {
      merchant_id: merchant.merchant_id,
      category: merchant.category,
      subcategory: merchant.subcategory,
      clean_name: merchant.clean_name,
      confidence,
      method
    };
  }

  getFallbackCategorization(description) {
    if (!description || typeof description !== 'string') {
      return { category: 'Other', subcategory: 'Miscellaneous', confidence: 30, method: 'fallback' };
    }
    
    const lowerDesc = description.toLowerCase();
    
    if (lowerDesc.includes('grocery') || lowerDesc.includes('market') || lowerDesc.includes('food')) {
      return { category: 'Food & Dining', subcategory: 'Groceries', confidence: 60, method: 'keyword' };
    }
    if (lowerDesc.includes('gas') || lowerDesc.includes('fuel') || lowerDesc.includes('shell') || lowerDesc.includes('exxon')) {
      return { category: 'Transportation', subcategory: 'Gas & Fuel', confidence: 70, method: 'keyword' };
    }
    if (lowerDesc.includes('amazon') || lowerDesc.includes('shop') || lowerDesc.includes('store')) {
      return { category: 'Shopping', subcategory: 'Online Shopping', confidence: 65, method: 'keyword' };
    }
    if (lowerDesc.includes('restaurant') || lowerDesc.includes('cafe') || lowerDesc.includes('pizza')) {
      return { category: 'Food & Dining', subcategory: 'Restaurants', confidence: 70, method: 'keyword' };
    }
    
    return { category: 'Other', subcategory: 'Miscellaneous', confidence: 30, method: 'fallback' };
  }

  async detectAnomalies(transaction, userId = null) {
    const anomalies = [];

    try {
      const duplicates = await Transaction.findDuplicates(transaction);
      if (duplicates.length > 0) {
        anomalies.push({
          type: 'duplicate',
          severity: 'high',
          description: `${duplicates.length} similar transaction(s) found within 24 hours`,
          confidence: 90
        });
      }

      const merchantTransactions = await Transaction.find({
        merchant_id: transaction.merchant_id
      }).sort({ date: -1 }).limit(50);

      if (merchantTransactions.length > 5) {
        const amounts = merchantTransactions.map(t => Math.abs(t.amount));
        const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
        const stdDev = Math.sqrt(amounts.reduce((sq, n) => sq + Math.pow(n - avgAmount, 2), 0) / amounts.length);
        
        if (Math.abs(transaction.amount) > avgAmount + (3 * stdDev)) {
          anomalies.push({
            type: 'unusual_amount',
            severity: 'medium',
            description: `Amount is ${Math.round(((Math.abs(transaction.amount) - avgAmount) / avgAmount) * 100)}% higher than average`,
            confidence: 80
          });
        }
      }

      const hourOfDay = new Date(transaction.date).getHours();
      if (hourOfDay < 6 || hourOfDay > 23) {
        anomalies.push({
          type: 'unusual_time',
          severity: 'low',
          description: 'Transaction occurred during unusual hours (late night/early morning)',
          confidence: 60
        });
      }

      const daysSinceLastTransaction = await this.getDaysSinceLastMerchantTransaction(transaction.merchant_id);
      if (daysSinceLastTransaction > 365) {
        anomalies.push({
          type: 'unusual_merchant',
          severity: 'medium',
          description: 'First transaction with this merchant in over a year',
          confidence: 70
        });
      }

    } catch (error) {
      console.error('Anomaly detection error:', error);
    }

    return anomalies;
  }

  async getDaysSinceLastMerchantTransaction(merchantId) {
    const lastTransaction = await Transaction.findOne({
      merchant_id: merchantId
    }).sort({ date: -1 }).limit(1);

    if (!lastTransaction) return Infinity;
    
    const diffTime = Math.abs(new Date() - new Date(lastTransaction.date));
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  async updateMerchantFromUserFeedback(merchantId, updates) {
    try {
      const merchant = await Merchant.findOneAndUpdate(
        { merchant_id: merchantId },
        {
          ...updates,
          user_verified: true,
          confidence_score: Math.max(updates.confidence_score || 0, 95),
          classification_method: 'manual'
        },
        { new: true }
      );

      if (merchant) {
        this.merchantCache.set(merchantId, merchant.toObject());
        
        await Transaction.updateMany(
          { merchant_id: merchantId },
          { 
            category: merchant.category,
            subcategory: merchant.subcategory
          }
        );
      }

      return merchant;
    } catch (error) {
      console.error('Error updating merchant:', error);
      throw error;
    }
  }

  async getCategoryStats() {
    return await Transaction.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          total_amount: { $sum: { $abs: '$amount' } },
          avg_confidence: { $avg: '$confidence' }
        }
      },
      { $sort: { count: -1 } }
    ]);
  }

  async getLowConfidenceTransactions(limit = 50) {
    return await Transaction.find({})
      .populate('merchant_id')
      .sort({ 'merchant.confidence_score': 1 })
      .limit(limit);
  }
}

export default new CategorizationService();