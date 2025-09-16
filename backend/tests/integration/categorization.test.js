import ImprovedCategorizationService from '../../src/services/improvedCategorization.service.js';
import Merchant from '../../src/models/merchant.model.js';
import Transaction from '../../src/models/transaction.model.js';
import mongoose from 'mongoose';
import { sampleTransactions, mockAIResponses } from '../fixtures/transactions.js';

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

describe('Categorization Integration Tests', () => {
  beforeEach(async () => {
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
      expect(result.category).toBe('Other');
      expect(result.subcategory).toBe('Miscellaneous');
    });

    test('should handle very long descriptions', async () => {
      const longDescription = 'A'.repeat(1000);
      const transaction = {
        description: longDescription,
        amount: -10.00,
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('subcategory');
      expect(result.cleaned_description.length).toBeLessThanOrEqual(255);
    });
  });

  describe('Merchant Management Integration', () => {
    test('should create new merchant on first transaction', async () => {
      const transaction = {
        description: 'NEW TEST MERCHANT LLC',
        amount: -25.00,
        account_type: 'checking'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result).toHaveProperty('merchant_id');

      // Verify merchant was created in database
      const merchant = await Merchant.findOne({ merchant_id: result.merchant_id });
      expect(merchant).toBeTruthy();
      expect(merchant.clean_name).toBe('New Test Merchant LLC');
    });

    test('should reuse existing merchant for similar transactions', async () => {
      // First transaction creates merchant
      const transaction1 = {
        description: 'STARBUCKS STORE 1234',
        amount: -5.50,
        account_type: 'credit_card'
      };

      const result1 = await ImprovedCategorizationService.categorizeTransaction(transaction1);

      // Second similar transaction should reuse merchant
      const transaction2 = {
        description: 'STARBUCKS STORE 5678',
        amount: -4.75,
        account_type: 'credit_card'
      };

      const result2 = await ImprovedCategorizationService.categorizeTransaction(transaction2);

      // Should have same merchant ID (fuzzy matching)
      expect(result1.merchant_id).toBe(result2.merchant_id);

      // Verify merchant has both original names
      const merchant = await Merchant.findOne({ merchant_id: result1.merchant_id });
      expect(merchant.original_names).toContain('Starbucks');
    });

    test('should handle merchant consolidation correctly', async () => {
      // Create two very similar merchants
      const merchant1 = new Merchant({
        merchant_id: 'test-merchant-1',
        clean_name: 'Walmart Supercenter',
        original_names: ['WALMART SUPERCENTER #1234'],
        category: 'Shopping',
        subcategory: 'Department Store',
        confidence_score: 85,
        classification_method: 'openai',
        user_verified: false
      });

      const merchant2 = new Merchant({
        merchant_id: 'test-merchant-2',
        clean_name: 'Walmart SuperCenter',
        original_names: ['WALMART SUPERCENTER #5678'],
        category: 'Shopping',
        subcategory: 'Department Store',
        confidence_score: 85,
        classification_method: 'openai',
        user_verified: false
      });

      await merchant1.save();
      await merchant2.save();

      // Process transaction that should match one of them
      const transaction = {
        description: 'WALMART SUPERCENTER #9999',
        amount: -25.00,
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      // Should match one of the existing merchants
      expect([merchant1.merchant_id, merchant2.merchant_id]).toContain(result.merchant_id);
    });
  });

  describe('Credit Card Transaction Logic', () => {
    test('should correctly identify credit card purchases', async () => {
      const transaction = {
        description: 'AMAZON.COM ORDER 123',
        amount: -50.00, // Negative amount = purchase on credit card
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.is_income).toBe(false);
      expect(result.category).not.toBe('Transfers');
    });

    test('should correctly identify credit card returns', async () => {
      const transaction = {
        description: 'AMAZON.COM RETURN 456',
        amount: 25.00, // Positive amount = return on credit card
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.is_income).toBe(true);
      expect(result.category).toBe('Income');
      expect(result.subcategory).toBe('Refund/Return');
    });

    test('should correctly identify credit card payments', async () => {
      const transaction = {
        description: 'AUTOPAY PAYMENT - THANK YOU',
        amount: 500.00, // Positive amount = payment to credit card
        account_type: 'credit_card'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('Credit Card Payment');
      expect(result.is_income).toBe(false); // Payments are not income
    });
  });

  describe('Banking Transaction Logic', () => {
    test('should correctly categorize bank deposits', async () => {
      const transaction = {
        description: 'DIRECT DEPOSIT PAYROLL COMPANY ABC',
        amount: 2500.00,
        account_type: 'checking'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.is_income).toBe(true);
      expect(result.category).toBe('Income');
      expect(result.subcategory).toBe('Salary/Wages');
    });

    test('should correctly categorize bank withdrawals', async () => {
      const transaction = {
        description: 'ATM WITHDRAWAL 123 MAIN ST',
        amount: -100.00,
        account_type: 'checking'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('ATM/Cash Withdrawal');
    });

    test('should correctly categorize internal transfers', async () => {
      const transaction = {
        description: 'Online Transfer to SAV',
        amount: -500.00,
        account_type: 'checking'
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('Internal Transfer');
      expect(result.confidence).toBeGreaterThanOrEqual(90);
    });
  });

  describe('Performance and Edge Cases', () => {
    test('should handle batch processing efficiently', async () => {
      const transactions = Array.from({ length: 50 }, (_, i) => ({
        description: `TEST MERCHANT ${i}`,
        amount: -(i + 1) * 10,
        account_type: 'credit_card'
      }));

      const startTime = Date.now();
      const results = await Promise.all(
        transactions.map(t => ImprovedCategorizationService.categorizeTransaction(t))
      );
      const endTime = Date.now();

      expect(results).toHaveLength(50);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds

      // All should have valid categorization
      results.forEach(result => {
        expect(result).toHaveProperty('category');
        expect(result).toHaveProperty('subcategory');
        expect(result).toHaveProperty('confidence');
      });
    });

    test('should handle special characters in descriptions', async () => {
      const specialChars = [
        'CAFÉ MÜNÜ KÖLN',
        'H&M STORE #123',
        'AT&T WIRELESS 555-1234',
        'MCDONALD\'S #4567',
        'WAL*MART SUPERCENTER'
      ];

      for (const description of specialChars) {
        const transaction = {
          description,
          amount: -25.00,
          account_type: 'credit_card'
        };

        const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

        expect(result).toHaveProperty('category');
        expect(result).toHaveProperty('subcategory');
        expect(result.cleaned_description).toBeTruthy();
      }
    });
  });

  describe('Categorization Accuracy', () => {
    test('should achieve high confidence for well-known merchants', async () => {
      const wellKnownMerchants = [
        { description: 'STARBUCKS COFFEE', expectedCategory: 'Food & Dining' },
        { description: 'SHELL GAS STATION', expectedCategory: 'Transportation' },
        { description: 'AMAZON.COM', expectedCategory: 'Shopping' },
        { description: 'NETFLIX.COM', expectedCategory: 'Entertainment' }
      ];

      for (const test of wellKnownMerchants) {
        const transaction = {
          description: test.description,
          amount: -25.00,
          account_type: 'credit_card'
        };

        const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

        // Should have reasonable confidence
        expect(result.confidence).toBeGreaterThan(70);

        // Category should make sense (though exact match depends on AI)
        expect(result.category).toBeTruthy();
        expect(result.category).not.toBe('Other');
      }
    });
  });
});