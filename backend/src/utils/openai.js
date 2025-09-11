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
      'Other'
    ];

    if (!result.category || !validCategories.includes(result.category)) {
      throw new Error('Invalid category returned from OpenAI');
    }

    if (!result.subcategory || typeof result.subcategory !== 'string') {
      throw new Error('Invalid subcategory returned from OpenAI');
    }

    if (typeof result.confidence !== 'number' || result.confidence < 0 || result.confidence > 100) {
      throw new Error('Invalid confidence score returned from OpenAI');
    }

    if (!result.clean_name || typeof result.clean_name !== 'string') {
      result.clean_name = result.clean_name || 'Unknown Merchant';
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
}

export default new OpenAIService();