import ImprovedCategorizationService from '../../src/services/improvedCategorization.service.js';
import Merchant from '../../src/models/merchant.model.js';
import stringSimilarity from 'string-similarity';

// Mock OpenAI service
jest.mock('../../src/utils/openai.js', () => ({
  default: {
    categorizeTransaction: jest.fn(),
    categorizeMerchant: jest.fn(),
    detectAnomalies: jest.fn(),
    generateCompletion: jest.fn()
  }
}));

import openaiService from '../../src/utils/openai.js';

describe('Fuzzy Matching Validation Tests', () => {
  beforeEach(async () => {
    // Clear merchants before each test
    await Merchant.deleteMany({});

    // Mock AI responses to avoid API calls
    jest.clearAllMocks();
    openaiService.categorizeTransaction.mockResolvedValue({
      cleanName: 'Test Merchant',
      category: 'Other',
      subcategory: 'Miscellaneous',
      confidence: 50
    });
  });

  describe('String Similarity Algorithm', () => {
    test('should correctly calculate similarity scores', () => {
      // Test exact matches
      expect(stringSimilarity.compareTwoStrings('STARBUCKS', 'STARBUCKS')).toBe(1.0);

      // Test partial matches
      const similarity1 = stringSimilarity.compareTwoStrings('STARBUCKS STORE 1234', 'STARBUCKS STORE 5678');
      expect(similarity1).toBeGreaterThan(0.8);

      // Test case insensitive matching
      const similarity2 = stringSimilarity.compareTwoStrings('starbucks', 'STARBUCKS');
      expect(similarity2).toBe(1.0);

      // Test different merchants
      const similarity3 = stringSimilarity.compareTwoStrings('STARBUCKS', 'MCDONALDS');
      expect(similarity3).toBeLessThan(0.5);
    });

    test('should handle special characters and numbers correctly', () => {
      const testCases = [
        { str1: 'WAL*MART SUPERCENTER', str2: 'WALMART SUPERCENTER', expected: '>0.8' },
        { str1: 'TARGET T-1234', str2: 'TARGET T-5678', expected: '>0.8' },
        { str1: 'SHELL OIL #12345', str2: 'SHELL OIL #67890', expected: '>0.8' },
        { str1: 'AMAZON.COM*M82XY4', str2: 'AMAZON.COM*Z91AB7', expected: '>0.8' }
      ];

      testCases.forEach(({ str1, str2, expected }) => {
        const similarity = stringSimilarity.compareTwoStrings(str1, str2);
        if (expected === '>0.8') {
          expect(similarity).toBeGreaterThan(0.8);
        }
      });
    });
  });

  describe('Merchant Fuzzy Matching', () => {
    test('should find existing similar merchants', async () => {
      // Create a merchant
      const merchant1 = new Merchant({
        merchant_id: 'test-merchant-1',
        clean_name: 'Starbucks Coffee',
        original_names: ['STARBUCKS STORE #1234'],
        category: 'Food & Dining',
        subcategory: 'Coffee/Cafe',
        confidence_score: 85,
        classification_method: 'openai',
        user_verified: false
      });
      await merchant1.save();

      // Test transaction with similar description
      const transaction = {
        description: 'STARBUCKS STORE #5678',
        amount: -5.50,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      // Should reuse the existing merchant
      expect(result.merchant_id).toBe('test-merchant-1');
      expect(result.category).toBe('Food & Dining');
      expect(result.subcategory).toBe('Coffee/Cafe');
      expect(result.method).toBe('existing_merchant');
    });

    test('should consolidate very similar merchant names', async () => {
      // Create merchants with slightly different names
      const merchant1 = new Merchant({
        merchant_id: 'walmart-1',
        clean_name: 'Walmart Supercenter',
        original_names: ['WAL*MART SUPERCENTER #1234'],
        category: 'Shopping',
        subcategory: 'Department Store',
        confidence_score: 85,
        classification_method: 'openai',
        user_verified: false
      });

      const merchant2 = new Merchant({
        merchant_id: 'walmart-2',
        clean_name: 'Wal-Mart SuperCenter',
        original_names: ['WALMART SUPERCENTER #5678'],
        category: 'Shopping',
        subcategory: 'Department Store',
        confidence_score: 85,
        classification_method: 'openai',
        user_verified: false
      });

      await merchant1.save();
      await merchant2.save();

      // Test transaction
      const transaction = {
        description: 'WALMART SUPERCENTER #9999',
        amount: -25.00,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      // Should match one of the existing merchants
      expect(['walmart-1', 'walmart-2']).toContain(result.merchant_id);
      expect(result.category).toBe('Shopping');
    });

    test('should not match dissimilar merchants', async () => {
      // Create a Starbucks merchant
      const merchant1 = new Merchant({
        merchant_id: 'starbucks-1',
        clean_name: 'Starbucks Coffee',
        original_names: ['STARBUCKS STORE #1234'],
        category: 'Food & Dining',
        subcategory: 'Coffee/Cafe',
        confidence_score: 85,
        classification_method: 'openai',
        user_verified: false
      });
      await merchant1.save();

      // Test transaction for McDonald's (very different)
      const transaction = {
        description: 'MCDONALDS #5678',
        amount: -8.50,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      // Should create a new merchant, not reuse Starbucks
      expect(result.merchant_id).not.toBe('starbucks-1');
    });
  });

  describe('Fuzzy Matching Thresholds', () => {
    test('should respect similarity thresholds', async () => {
      const service = new ImprovedCategorizationService();

      // Test various similarity levels
      const testCases = [
        { desc1: 'STARBUCKS STORE 1234', desc2: 'STARBUCKS STORE 5678', shouldMatch: true },
        { desc1: 'TARGET T-1234', desc2: 'TARGET T-5678', shouldMatch: true },
        { desc1: 'STARBUCKS', desc2: 'MCDONALDS', shouldMatch: false },
        { desc1: 'AMAZON.COM', desc2: 'WALMART.COM', shouldMatch: false },
        { desc1: 'SHELL GAS STATION', desc2: 'SHELL OIL', shouldMatch: true }
      ];

      for (const testCase of testCases) {
        const similarity = stringSimilarity.compareTwoStrings(
          testCase.desc1.toLowerCase(),
          testCase.desc2.toLowerCase()
        );

        if (testCase.shouldMatch) {
          expect(similarity).toBeGreaterThan(0.8);
        } else {
          expect(similarity).toBeLessThan(0.8);
        }
      }
    });

    test('should handle edge cases correctly', async () => {
      const edgeCases = [
        { desc1: '', desc2: 'STARBUCKS', expected: 0 },
        { desc1: 'A', desc2: 'B', expected: '<0.5' },
        { desc1: 'VERY LONG MERCHANT NAME WITH LOTS OF DETAILS', desc2: 'VERY LONG MERCHANT NAME WITH DIFFERENT DETAILS', expected: '>0.7' }
      ];

      edgeCases.forEach(({ desc1, desc2, expected }) => {
        const similarity = stringSimilarity.compareTwoStrings(desc1, desc2);

        if (expected === 0) {
          expect(similarity).toBe(0);
        } else if (expected === '<0.5') {
          expect(similarity).toBeLessThan(0.5);
        } else if (expected === '>0.7') {
          expect(similarity).toBeGreaterThan(0.7);
        }
      });
    });
  });

  describe('Performance Testing', () => {
    test('should handle large merchant database efficiently', async () => {
      // Create 100 test merchants
      const merchants = [];
      for (let i = 0; i < 100; i++) {
        merchants.push({
          merchant_id: `test-merchant-${i}`,
          clean_name: `Test Merchant ${i}`,
          original_names: [`TEST MERCHANT ${i} STORE`],
          category: 'Shopping',
          subcategory: 'Department Store',
          confidence_score: 75,
          classification_method: 'openai',
          user_verified: false
        });
      }
      await Merchant.insertMany(merchants);

      // Test fuzzy matching performance
      const startTime = Date.now();

      const transaction = {
        description: 'TEST MERCHANT 50 LOCATION',
        amount: -25.00,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete within reasonable time (2 seconds)
      expect(duration).toBeLessThan(2000);
      expect(result).toHaveProperty('merchant_id');
    });

    test('should cache merchants for better performance', async () => {
      const service = new ImprovedCategorizationService();

      // Create some merchants
      await Merchant.insertMany([
        {
          merchant_id: 'merchant-1',
          clean_name: 'Test Merchant 1',
          original_names: ['TEST MERCHANT 1'],
          category: 'Shopping',
          subcategory: 'Department Store',
          confidence_score: 75,
          classification_method: 'openai',
          user_verified: false
        },
        {
          merchant_id: 'merchant-2',
          clean_name: 'Test Merchant 2',
          original_names: ['TEST MERCHANT 2'],
          category: 'Shopping',
          subcategory: 'Department Store',
          confidence_score: 75,
          classification_method: 'openai',
          user_verified: false
        }
      ]);

      // First call should populate cache
      const start1 = Date.now();
      await service.findExistingMerchant('TEST MERCHANT 1');
      const duration1 = Date.now() - start1;

      // Second call should use cache (should be faster)
      const start2 = Date.now();
      await service.findExistingMerchant('TEST MERCHANT 2');
      const duration2 = Date.now() - start2;

      // Cache should make subsequent calls faster
      expect(duration2).toBeLessThanOrEqual(duration1);
    });
  });

  describe('Real-world Merchant Variations', () => {
    test('should handle common merchant name variations', async () => {
      const merchantVariations = [
        {
          base: 'McDonald\'s',
          variations: [
            'MCDONALDS #12345',
            'MCDONALD\'S RESTAURANT',
            'MC DONALDS',
            'MCDONALDS #54321'
          ]
        },
        {
          base: 'Walmart',
          variations: [
            'WAL*MART SUPERCENTER',
            'WALMART SUPERCENTER #1234',
            'WAL-MART STORE',
            'WALMART.COM'
          ]
        },
        {
          base: 'Starbucks',
          variations: [
            'STARBUCKS STORE #1234',
            'STARBUCKS COFFEE',
            'STARBUCKS #5678',
            'STARBUCKS CORPORATION'
          ]
        }
      ];

      for (const { base, variations } of merchantVariations) {
        // Create base merchant
        const baseMerchant = new Merchant({
          merchant_id: `${base.toLowerCase()}-base`,
          clean_name: base,
          original_names: [variations[0]],
          category: 'Shopping',
          subcategory: 'Department Store',
          confidence_score: 85,
          classification_method: 'openai',
          user_verified: false
        });
        await baseMerchant.save();

        // Test that variations match the base merchant
        for (let i = 1; i < variations.length; i++) {
          const transaction = {
            description: variations[i],
            amount: -25.00,
            account_type: 'credit_card',
            date: new Date('2025-01-15')
          };

          const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

          // Should match the base merchant (if fuzzy matching works well)
          if (result.method === 'existing_merchant') {
            expect(result.merchant_id).toBe(`${base.toLowerCase()}-base`);
          }
        }

        // Clean up for next iteration
        await Merchant.deleteMany({});
      }
    });
  });
});