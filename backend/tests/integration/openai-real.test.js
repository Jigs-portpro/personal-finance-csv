import openaiService from '../../src/utils/openai.js';

describe('OpenAI Real Integration Tests', () => {

  describe('Real OpenAI API Calls', () => {
    test('should categorize a transaction using real OpenAI API', async () => {
      const merchantName = 'STARBUCKS COFFEE #1234';
      const transactionDescription = 'STARBUCKS COFFEE #1234 CHICAGO IL';

      console.log('🧪 Testing real OpenAI categorization...');
      console.log(`📝 Merchant: ${merchantName}`);
      console.log(`📄 Description: ${transactionDescription}`);

      const result = await openaiService.categorizeMerchant(merchantName, transactionDescription);

      console.log('✅ OpenAI Response:', JSON.stringify(result, null, 2));

      // Verify response structure
      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('subcategory');
      expect(result).toHaveProperty('confidence');
      expect(result).toHaveProperty('clean_name');

      // Verify data types
      expect(typeof result.category).toBe('string');
      expect(typeof result.subcategory).toBe('string');
      expect(typeof result.confidence).toBe('number');
      expect(typeof result.clean_name).toBe('string');

      // Verify confidence is reasonable
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.confidence).toBeLessThanOrEqual(100);

      // For Starbucks, we expect high confidence and food category
      expect(result.confidence).toBeGreaterThan(70);
      expect(result.category).toBe('Food & Dining');
      expect(result.clean_name.toLowerCase()).toContain('starbucks');
    }, 10000); // 10 second timeout for API call

    test('should classify merchant using real OpenAI API', async () => {
      const merchantContext = 'Target Corporation - retail department store chain';
      const categories = ['Shopping', 'Food & Dining', 'Transportation', 'Bills & Utilities', 'Other'];
      const subcategories = {
        'Shopping': ['Department Store', 'Grocery Store', 'Online Shopping', 'Clothing Store'],
        'Other': ['Miscellaneous']
      };

      console.log('🧪 Testing real OpenAI merchant classification...');
      console.log(`📝 Context: ${merchantContext}`);

      const result = await openaiService.classifyMerchant(merchantContext, { categories, subcategories });

      console.log('✅ Classification Response:', JSON.stringify(result, null, 2));

      // Verify response structure
      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('subcategory');
      expect(result).toHaveProperty('confidence_score');

      // Verify Target should be classified as Shopping
      expect(result.category).toBe('Shopping');
      expect(result.subcategory).toBe('Department Store');
      expect(result.confidence_score).toBeGreaterThan(80);
    }, 10000);

    test('should generate completion using real OpenAI API', async () => {
      const prompt = 'Explain what a credit card payment transaction means in personal finance';

      console.log('🧪 Testing real OpenAI completion...');
      console.log(`📝 Prompt: ${prompt}`);

      const result = await openaiService.generateCompletion(prompt, {
        maxTokens: 100,
        temperature: 0.1
      });

      console.log('✅ Completion Response:', result.substring(0, 200) + '...');

      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(50);
      expect(result.toLowerCase()).toContain('credit card');
    }, 10000);

    test('should detect anomalies using real OpenAI API', async () => {
      const transaction = {
        amount: 2500,
        merchant: 'LUXURY JEWELRY STORE',
        date: '2024-01-15',
        description: 'TIFFANY & CO PURCHASE'
      };

      const historicalData = {
        avgAmount: 45.50,
        commonMerchants: ['STARBUCKS', 'GROCERY STORE', 'GAS STATION'],
        commonDays: ['Monday', 'Tuesday', 'Wednesday'],
        minAmount: 5.00,
        maxAmount: 150.00
      };

      console.log('🧪 Testing real OpenAI anomaly detection...');
      console.log(`📝 Transaction: $${transaction.amount} at ${transaction.merchant}`);

      const result = await openaiService.detectAnomalies(transaction, historicalData);

      console.log('✅ Anomaly Response:', JSON.stringify(result, null, 2));

      expect(result).toHaveProperty('anomalies');
      expect(result).toHaveProperty('overall_risk');
      expect(result).toHaveProperty('confidence');

      // This should be flagged as unusual due to high amount
      expect(result.anomalies.length).toBeGreaterThan(0);
      expect(result.overall_risk).toMatch(/medium|high/);
    }, 10000);

    test('should handle invalid inputs gracefully', async () => {
      console.log('🧪 Testing OpenAI error handling...');

      try {
        await openaiService.categorizeMerchant('');
        // Should not reach here
        expect(true).toBe(false);
      } catch (error) {
        console.log('✅ Expected error caught:', error.message);
        expect(error.message).toContain('Failed to categorize merchant');
      }
    }, 10000);

    test('should maintain reasonable response times', async () => {
      const startTime = Date.now();

      await openaiService.categorizeMerchant('AMAZON.COM', 'AMAZON.COM PURCHASE');

      const responseTime = Date.now() - startTime;
      console.log(`⏱️  Response time: ${responseTime}ms`);

      // OpenAI should respond within 8 seconds
      expect(responseTime).toBeLessThan(8000);
    }, 10000);
  });

  describe('API Key Validation', () => {
    test('should have valid OpenAI API key configured', () => {
      expect(process.env.OPENAI_API_KEY).toBeDefined();
      expect(process.env.OPENAI_API_KEY).toMatch(/^sk-/);
      console.log('✅ OpenAI API key is properly configured');
    });

    test('should initialize OpenAI service without errors', () => {
      expect(openaiService).toBeDefined();
      expect(openaiService.client).toBeDefined();
      console.log('✅ OpenAI service initialized successfully');
    });
  });
});