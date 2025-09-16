import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

class OpenAIService {
  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is required');
    }
    
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    
    this.rateLimitDelay = 1000;
    this.maxRetries = 3;
  }

  async categorizeMerchant(merchantName, transactionDescription = null) {
    try {
      const prompt = this.buildCategorizationPrompt(merchantName, transactionDescription);
      
      const response = await this.client.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a financial transaction categorization expert. Return only valid JSON responses.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 200
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response content from OpenAI');
      }

      const result = JSON.parse(content);
      return this.validateCategorizationResult(result);
    } catch (error) {
      console.error('OpenAI categorization error:', error);
      throw new Error(`Failed to categorize merchant: ${error.message}`);
    }
  }

  buildCategorizationPrompt(merchantName, transactionDescription) {
    const categories = [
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

    const subcategories = {
      'Food & Dining': ['Restaurants', 'Fast Food', 'Groceries', 'Coffee & Tea', 'Alcohol & Bars'],
      'Transportation': ['Gas & Fuel', 'Parking', 'Public Transportation', 'Ride Share', 'Auto Insurance'],
      'Shopping': ['Clothing', 'Electronics', 'Home Improvement', 'Online Shopping', 'Department Stores'],
      'Entertainment': ['Movies & TV', 'Music', 'Games', 'Sports', 'Hobbies'],
      'Bills & Utilities': ['Phone', 'Internet', 'Electricity', 'Gas', 'Water', 'Insurance'],
      'Healthcare': ['Doctor', 'Pharmacy', 'Dental', 'Vision', 'Medical Insurance'],
      'Travel': ['Flights', 'Hotels', 'Rental Cars', 'Travel Insurance', 'Vacation'],
      'Education': ['Tuition', 'Books & Supplies', 'Online Courses', 'Training'],
      'Personal Care': ['Hair Care', 'Cosmetics', 'Gym & Fitness', 'Spa & Massage'],
      'Income': ['Salary', 'Freelance', 'Investment', 'Refunds', 'Bonus'],
      'Transfers': ['Bank Transfer', 'Credit Card Payment', 'Savings', 'Investment Transfer'],
      'Technology': ['Software', 'Hardware', 'Apps', 'Streaming Services', 'Cloud Storage'],
      'Financial Services': ['Bank Fees', 'Investment Fees', 'Insurance', 'Loans', 'Credit Card Fees'],
      'Other': ['Fees', 'Taxes', 'Donations', 'Gifts', 'Miscellaneous']
    };

    const context = transactionDescription ? 
      `Merchant: "${merchantName}"\nTransaction Description: "${transactionDescription}"` :
      `Merchant: "${merchantName}"`;

    return `
Categorize this financial transaction:
${context}

Available categories: ${categories.join(', ')}

Available subcategories by category:
${Object.entries(subcategories).map(([cat, subs]) => `${cat}: ${subs.join(', ')}`).join('\n')}

Provide a confidence score (0-100) based on how certain you are about the categorization.
Aim for 95%+ confidence when possible.

Return only valid JSON in this exact format:
{
  "category": "Category Name",
  "subcategory": "Subcategory Name",
  "confidence": 95,
  "clean_name": "Cleaned merchant name"
}`;
  }

  validateCategorizationResult(result) {
    const validCategories = [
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

    if (!result.category || !validCategories.includes(result.category)) {
      console.log(`⚠️  OpenAI returned invalid category "${result.category}", defaulting to "Other"`);
      result.category = 'Other';
    }

    if (!result.subcategory || typeof result.subcategory !== 'string') {
      console.log(`⚠️  OpenAI returned invalid subcategory, defaulting to "Miscellaneous"`);
      result.subcategory = 'Miscellaneous';
    }

    if (typeof result.confidence !== 'number' || result.confidence < 0 || result.confidence > 100) {
      console.log(`⚠️  OpenAI returned invalid confidence "${result.confidence}", defaulting to 70`);
      result.confidence = 70;
    }

    if (!result.clean_name || typeof result.clean_name !== 'string') {
      result.clean_name = result.clean_name || 'Unknown Merchant';
    }

    return result;
  }

  async classifyMerchant(merchantContext, options = {}) {
    try {
      const { categories, subcategories } = options;
      const prompt = this.buildMerchantClassificationPrompt(merchantContext, categories, subcategories);
      
      const response = await this.client.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a financial merchant classification expert. You understand merchant names, business types, and transaction patterns. Return only valid JSON responses with accurate category and subcategory classifications.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 200
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response content from OpenAI');
      }

      const result = JSON.parse(content);
      return this.validateMerchantClassificationResult(result, categories);
    } catch (error) {
      console.error('OpenAI merchant classification error:', error);
      throw new Error(`Failed to classify merchant: ${error.message}`);
    }
  }

  buildMerchantClassificationPrompt(merchantContext, categories, subcategories) {
    const categoryList = categories.join(', ');
    const subcategoryExamples = Object.entries(subcategories)
      .slice(0, 5) // Show first 5 categories as examples
      .map(([cat, subs]) => `${cat}: ${subs.slice(0, 6).join(', ')}...`)
      .join('\n');

    return `
Classify this merchant based on business type and typical services:

Merchant Information: ${merchantContext}

Available Categories: ${categoryList}

Example Subcategories (choose the most specific and appropriate):
${subcategoryExamples}

Guidelines:
- Analyze the merchant name(s) to determine the primary business type
- Choose the most specific subcategory that accurately describes the business
- If uncertain, prefer broader categories over incorrect specific ones
- Consider common abbreviations and business naming patterns
- Provide high confidence (90+) for clear cases, lower for ambiguous ones

Return only valid JSON in this exact format:
{
  "category": "Most appropriate category from the list",
  "subcategory": "Most specific subcategory that fits this business",
  "confidence_score": 95
}`;
  }

  validateMerchantClassificationResult(result, validCategories) {
    // Fix common issues with AI responses
    if (!result || typeof result !== 'object') {
      throw new Error('Invalid result object from OpenAI');
    }

    // Map common category variations to valid categories
    const categoryMappings = {
      'Food and Dining': 'Food & Dining',
      'Bills and Utilities': 'Bills & Utilities',
      'Personal Services': 'Personal Care',
      'Finance': 'Financial Services',
      'Tech': 'Technology',
      'Government': 'Other',
      'Government Services': 'Other'
    };

    let category = result.category;
    if (category && categoryMappings[category]) {
      category = categoryMappings[category];
      result.category = category;
    }

    if (!category || !validCategories.includes(category)) {
      console.log(`⚠️  Invalid category "${result.category}" from AI, defaulting to "Other"`);
      result.category = 'Other';
    }

    if (!result.subcategory || typeof result.subcategory !== 'string') {
      console.log(`⚠️  Invalid subcategory from AI, defaulting to "Unknown"`);
      result.subcategory = 'Unknown';
    }

    if (typeof result.confidence_score !== 'number' || result.confidence_score < 0 || result.confidence_score > 100) {
      result.confidence_score = 85; // Default confidence
    }

    return result;
  }

  async categorizeInBatch(merchants, batchSize = 5) {
    const results = [];
    
    for (let i = 0; i < merchants.length; i += batchSize) {
      const batch = merchants.slice(i, i + batchSize);
      const batchPromises = batch.map(merchant => 
        this.categorizeMerchant(merchant.name, merchant.description)
          .catch(error => ({
            error: error.message,
            merchant: merchant.name
          }))
      );

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      if (i + batchSize < merchants.length) {
        await new Promise(resolve => setTimeout(resolve, this.rateLimitDelay));
      }
    }

    return results;
  }

  async detectAnomalies(transaction, historicalData) {
    try {
      const prompt = this.buildAnomalyPrompt(transaction, historicalData);
      
      const response = await this.client.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a financial fraud and anomaly detection expert. Analyze transactions for unusual patterns.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 300
      });

      const content = response.choices[0]?.message?.content;
      return JSON.parse(content);
    } catch (error) {
      console.error('OpenAI anomaly detection error:', error);
      return { anomalies: [], confidence: 0 };
    }
  }

  buildAnomalyPrompt(transaction, historicalData) {
    return `
Analyze this transaction for anomalies:
Current Transaction:
- Amount: $${transaction.amount}
- Merchant: ${transaction.merchant}
- Date: ${transaction.date}
- Description: ${transaction.description}

Historical Data Summary:
- Average transaction amount: $${historicalData.avgAmount}
- Typical merchants: ${historicalData.commonMerchants.join(', ')}
- Usual transaction days: ${historicalData.commonDays.join(', ')}
- Amount range: $${historicalData.minAmount} - $${historicalData.maxAmount}

Check for these anomaly types:
1. unusual_amount (significantly higher/lower than normal)
2. unusual_merchant (new or rare merchant)
3. unusual_time (unusual day/time pattern)

Return JSON format:
{
  "anomalies": [
    {
      "type": "unusual_amount",
      "severity": "high",
      "description": "Transaction amount is 300% higher than average",
      "confidence": 85
    }
  ],
  "overall_risk": "low|medium|high",
  "confidence": 75
}`;
  }

  async categorizeTransaction(prompt) {
    try {
      const response = await this.client.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a financial transaction categorization expert. Return only valid JSON responses with accurate category and subcategory classifications.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 300
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response content from OpenAI');
      }

      return JSON.parse(content);
    } catch (error) {
      console.error('OpenAI transaction categorization error:', error);
      throw new Error(`Failed to categorize transaction: ${error.message}`);
    }
  }

  async generateCompletion(prompt, options = {}) {
    try {
      const response = await this.client.chat.completions.create({
        model: options.model || 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: options.systemPrompt || 'You are a helpful AI assistant. Provide accurate and detailed responses.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: options.temperature || 0.1,
        max_tokens: options.maxTokens || 500
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response content from OpenAI');
      }

      return content.trim();
    } catch (error) {
      console.error('OpenAI completion error:', error);
      throw new Error(`Failed to generate completion: ${error.message}`);
    }
  }
}

const openAIService = new OpenAIService();

export default openAIService;
export const classifyMerchant = openAIService.classifyMerchant.bind(openAIService);