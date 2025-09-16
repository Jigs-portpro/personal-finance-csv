import openaiService from '../../src/utils/openai.js';
import ImprovedCategorizationService from '../../src/services/improvedCategorization.service.js';
import { sampleTransactions, mockAIResponses } from '../fixtures/transactions.js';

describe('Categorization Integration Tests', () => {
  beforeEach(() => {
    // Mock AI responses to avoid API calls
    jest.clearAllMocks();
    openaiService.categorizeTransaction.mockImplementation(async (prompt) => {
      // Extract transaction description from prompt
      const descriptionMatch = prompt.match(/Transaction: "([^"]+)"/);
      if (descriptionMatch) {
        const description = descriptionMatch[1];
        return mockAIResponses[description] || {
          cleanName: 'Unknown',
          category: 'Other',
          subcategory: 'Miscellaneous',
          confidence: 50
        };
      }
      throw new Error('Could not parse prompt');
    });
  });

  describe('AI Categorization Function Call', () => {
    test('should have categorizeTransaction method available', () => {
      expect(typeof openaiService.categorizeTransaction).toBe('function');
    });

    test('should call AI categorization successfully', async () => {
      const mockPrompt = 'Transaction: "STARBUCKS STORE #1234 CHICAGO IL"';
      const result = await openaiService.categorizeTransaction(mockPrompt);

      expect(result).toHaveProperty('cleanName');
      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('subcategory');
      expect(result).toHaveProperty('confidence');
    });
  });

  describe('Account-Aware Categorization', () => {
    test('should categorize P2P payments correctly', async () => {
      const transaction = sampleTransactions.find(t => t.description.includes('ZELLE'));
      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('P2P Payment Sent');
      expect(result.confidence).toBeGreaterThanOrEqual(90);
      expect(result.method).toBe('account_aware');
    });

    test('should categorize credit card payments correctly', async () => {
      const transaction = sampleTransactions.find(t => t.description.includes('AUTOPAY'));
      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('Credit Card Payment');
      expect(result.confidence).toBeGreaterThanOrEqual(90);
    });

    test('should categorize internal transfers correctly', async () => {
      const transaction = sampleTransactions.find(t => t.description.includes('TRANSFER TO SAVINGS'));
      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('Internal Transfer');
      expect(result.confidence).toBeGreaterThanOrEqual(95);
    });
  });

  describe('AI-Powered Categorization', () => {
    test('should use AI for regular merchant transactions', async () => {
      const transaction = sampleTransactions.find(t => t.description.includes('STARBUCKS'));
      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Food & Dining');
      expect(result.subcategory).toBe('Coffee Shops');
      expect(result.cleaned_description).toBe('Starbucks');
      expect(result.method).toBe('ai_categorization');
    });

    test('should handle AI failures gracefully', async () => {
      // Mock AI to throw error
      openaiService.categorizeTransaction.mockRejectedValueOnce(new Error('API Error'));

      const transaction = {
        description: 'UNKNOWN MERCHANT XYZ',
        amount: -25.00,
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.method).toMatch(/pattern|fallback/);
      expect(result).toHaveProperty('confidence');
    });
  });

  describe('Merchant Creation and Consolidation', () => {
    test('should create merchants with proper confidence scores', async () => {
      const transaction = sampleTransactions.find(t => t.description.includes('AMAZON'));
      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result).toHaveProperty('merchant_id');
      expect(result.confidence).toBeGreaterThan(70); // Should not be the default 75%
      expect(result.confidence).toBeLessThanOrEqual(95);
    });

    test('should consolidate similar merchants', async () => {
      // Process first Jewel Osco transaction
      const transaction1 = sampleTransactions.find(t => t.description.includes('JEWEL OSCO 2346'));
      const result1 = await ImprovedCategorizationService.categorizeTransaction(transaction1);

      // Process similar Jewel Osco transaction
      const transaction2 = sampleTransactions.find(t => t.description.includes('JEWEL OSCO 3346'));
      const result2 = await ImprovedCategorizationService.categorizeTransaction(transaction2);

      // Both should have same clean name and category
      expect(result1.cleaned_description).toBe('Jewel Osco');
      expect(result2.cleaned_description).toBe('Jewel Osco');
      expect(result1.category).toBe(result2.category);
      expect(result1.subcategory).toBe(result2.subcategory);
    });
  });

  describe('Error Handling and Fallbacks', () => {
    test('should handle empty descriptions', async () => {
      const transaction = {
        description: '',
        amount: -10.00,
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('subcategory');
      expect(result).toHaveProperty('confidence');
    });

    test('should handle undefined descriptions', async () => {
      const transaction = {
        amount: -10.00,
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.method).toBe('fallback');
      expect(result.confidence).toBeLessThanOrEqual(50);
    });
  });
});