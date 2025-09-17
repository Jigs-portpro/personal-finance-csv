import openaiService from '../utils/openai.js';

class MerchantVerificationService {
  constructor() {
    this.verificationCache = new Map();
    this.dailyVerificationLimit = 100; // Reasonable limit for web searches
    this.verificationsToday = 0;
  }

  async verifyAndEnhanceMerchant(merchantName, suspectedCategory = null) {
    try {
      // Check cache first
      const cacheKey = merchantName.toLowerCase().trim();
      if (this.verificationCache.has(cacheKey)) {
        console.log(`📋 Using cached verification for ${merchantName}`);
        return this.verificationCache.get(cacheKey);
      }

      // Check daily limit
      if (this.verificationsToday >= this.dailyVerificationLimit) {
        console.log(`⚠️ Daily verification limit reached (${this.dailyVerificationLimit})`);
        return this.getFallbackVerification(merchantName, suspectedCategory);
      }

      console.log(`🔍 AI web search verification for: ${merchantName}`);
      this.verificationsToday++;

      const verificationPrompt = `
You are a merchant verification assistant. Research the following business name and provide accurate information.

Merchant Name: "${merchantName}"
${suspectedCategory ? `Suspected Category: "${suspectedCategory}"` : ''}

Please research this business and provide:

1. **Is this a real business?** (yes/no/uncertain)
2. **Business Type**: What type of business is this?
3. **Category**: Pick ONE from: Food & Dining, Transportation, Shopping, Entertainment, Bills & Utilities, Healthcare, Travel, Education, Personal Care, Technology, Financial Services, Other
4. **Subcategory**: Appropriate subcategory within the chosen category
5. **Clean Name**: How should this merchant be displayed (proper capitalization, remove codes/numbers)
6. **Match Patterns**: Other common ways this business appears on bank statements (max 3)
7. **Confidence**: How confident are you in this information (0-100)?

Format your response as JSON:
{
  "is_real_business": true/false,
  "business_type": "description",
  "category": "category name",
  "subcategory": "subcategory name",
  "clean_name": "Properly Formatted Name",
  "match_patterns": ["pattern1", "pattern2", "pattern3"],
  "confidence": 85,
  "reasoning": "Brief explanation of your assessment"
}

Important: Only mark as real business if you have confidence it exists. When uncertain, mark as false and explain.
`;

      const response = await openaiService.createChatCompletion([
        { role: 'user', content: verificationPrompt }
      ], {
        temperature: 0.1, // Low temperature for factual accuracy
        max_tokens: 500
      });

      let verification;
      try {
        verification = JSON.parse(response);
      } catch (parseError) {
        console.error('Failed to parse AI verification response:', parseError);
        return this.getFallbackVerification(merchantName, suspectedCategory);
      }

      // Validate response structure
      if (!this.isValidVerificationResponse(verification)) {
        console.error('Invalid verification response structure');
        return this.getFallbackVerification(merchantName, suspectedCategory);
      }

      // Cache the result
      this.verificationCache.set(cacheKey, verification);

      console.log(`✅ Verified: ${verification.clean_name} (${verification.confidence}% confidence)`);
      return verification;

    } catch (error) {
      console.error('Merchant verification error:', error);
      return this.getFallbackVerification(merchantName, suspectedCategory);
    }
  }

  getFallbackVerification(merchantName, suspectedCategory) {
    // Basic fallback when AI verification fails
    return {
      is_real_business: false, // Conservative approach
      business_type: 'Unknown',
      category: suspectedCategory || 'Other',
      subcategory: suspectedCategory ? this.getDefaultSubcategory(suspectedCategory) : 'Other',
      clean_name: this.cleanMerchantName(merchantName),
      match_patterns: [merchantName.toLowerCase()],
      confidence: 30, // Low confidence for fallback
      reasoning: 'Fallback verification - could not verify business exists'
    };
  }

  getDefaultSubcategory(category) {
    const defaults = {
      'Food & Dining': 'Restaurants',
      'Transportation': 'Gas Stations',
      'Shopping': 'General Retail',
      'Entertainment': 'Other Entertainment',
      'Bills & Utilities': 'Utilities',
      'Healthcare': 'General Healthcare',
      'Travel': 'Other Travel',
      'Education': 'Other Education',
      'Personal Care': 'Other Personal Care',
      'Technology': 'Software/Apps',
      'Financial Services': 'Banking',
      'Other': 'Other'
    };
    return defaults[category] || 'Other';
  }

  cleanMerchantName(name) {
    return name
      .replace(/[#*]\w+/g, '') // Remove codes like #1234, *ABC123
      .replace(/\b\d{4,}\b/g, '') // Remove long numbers
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, l => l.toUpperCase()); // Title case
  }

  isValidVerificationResponse(verification) {
    const required = ['is_real_business', 'business_type', 'category', 'subcategory', 'clean_name', 'confidence'];
    return required.every(field => verification.hasOwnProperty(field));
  }

  async shouldCreateMerchant(verificationResult) {
    // Strict criteria for merchant creation
    if (!verificationResult.is_real_business) {
      console.log(`❌ Not creating merchant - business not verified as real`);
      return false;
    }

    if (verificationResult.confidence < 60) {
      console.log(`❌ Not creating merchant - confidence too low (${verificationResult.confidence}%)`);
      return false;
    }

    console.log(`✅ Merchant creation approved - verified business with ${verificationResult.confidence}% confidence`);
    return true;
  }

  getVerificationStats() {
    return {
      cache_size: this.verificationCache.size,
      verifications_today: this.verificationsToday,
      daily_limit: this.dailyVerificationLimit
    };
  }

  clearDailyStats() {
    this.verificationsToday = 0;
    console.log('🔄 Daily verification stats reset');
  }
}

export default new MerchantVerificationService();