import ImprovedCategorizationService from '../../src/services/improvedCategorization.service.js';
import Merchant from '../../src/models/merchant.model.js';
import Transaction from '../../src/models/transaction.model.js';

// Mock OpenAI responses to avoid API calls during testing
const mockCategorizeTransaction = async (prompt) => {
  // Simple mock that returns basic categorization
  if (prompt.includes('STARBUCKS')) {
    return {
      cleanName: 'Starbucks',
      category: 'Food & Dining',
      subcategory: 'Coffee/Cafe',
      confidence: 85
    };
  }

  if (prompt.includes('AMAZON')) {
    return {
      cleanName: 'Amazon',
      category: 'Shopping',
      subcategory: 'Online Shopping',
      confidence: 90
    };
  }

  return {
    cleanName: 'Unknown Merchant',
    category: 'Other',
    subcategory: 'Miscellaneous',
    confidence: 50
  };
};

// Override the OpenAI module
let originalCategorizeTransaction;

describe('Categorization Integration Tests', () => {
  beforeAll(async () => {
    // Store original function and replace with mock
    const openaiService = await import('../../src/utils/openai.js');
    originalCategorizeTransaction = openaiService.default.categorizeTransaction;
    openaiService.default.categorizeTransaction = mockCategorizeTransaction;
  });

  afterAll(async () => {
    // Restore original function
    if (originalCategorizeTransaction) {
      const openaiService = await import('../../src/utils/openai.js');
      openaiService.default.categorizeTransaction = originalCategorizeTransaction;
    }
  });

  describe('Account-Aware Categorization', () => {
    test('should categorize P2P payments correctly', async () => {
      const transaction = {
        description: 'ZELLE PAYMENT TO JOHN DOE',
        amount: -50.00,
        account_type: 'checking',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('P2P Payment Sent');
      expect(result.confidence).toBeGreaterThanOrEqual(90);
      expect(result.method).toBe('account_aware');
    });

    test('should categorize internal transfers correctly', async () => {
      const transaction = {
        description: 'Online Transfer to SAV',
        amount: -500.00,
        account_type: 'checking',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('Internal Transfer');
      expect(result.confidence).toBeGreaterThanOrEqual(90);
    });

    test('should categorize credit card payments correctly', async () => {
      const transaction = {
        description: 'AUTOPAY PAYMENT - THANK YOU',
        amount: 500.00, // Positive amount = payment to credit card
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('Credit Card Payment');
      expect(result.is_income).toBe(false); // Payments are not income
    });
  });

  describe('Credit Card Transaction Logic', () => {
    test('should correctly identify credit card purchases', async () => {
      const transaction = {
        description: 'AMAZON.COM ORDER 123',
        amount: -50.00, // Negative amount = purchase on credit card
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.is_income).toBe(false);
      expect(result.category).not.toBe('Transfers');
      expect(result.category).toBe('Shopping'); // Mocked response
    });

    test('should correctly identify credit card returns', async () => {
      const transaction = {
        description: 'AMAZON.COM RETURN 456',
        amount: 25.00, // Positive amount = return on credit card
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.is_income).toBe(true);
      expect(result.category).toBe('Income');
      expect(result.subcategory).toBe('Refund/Return');
    });
  });

  describe('Merchant Management', () => {
    test('should create new merchant on first transaction', async () => {
      // Clear any existing merchants
      await Merchant.deleteMany({});

      const transaction = {
        description: 'NEW TEST MERCHANT LLC',
        amount: -25.00,
        account_type: 'checking',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result).toHaveProperty('merchant_id');

      // Verify merchant was created in database
      const merchant = await Merchant.findOne({ merchant_id: result.merchant_id });
      expect(merchant).toBeTruthy();
      expect(merchant.clean_name).toBe('New Test Merchant LLC');
    });

    test('should reuse existing merchant for similar transactions', async () => {
      // Clear merchants first
      await Merchant.deleteMany({});

      // First transaction creates merchant
      const transaction1 = {
        description: 'STARBUCKS STORE 1234',
        amount: -5.50,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result1 = await ImprovedCategorizationService.categorizeTransaction(transaction1);

      // Second similar transaction should reuse merchant
      const transaction2 = {
        description: 'STARBUCKS STORE 5678',
        amount: -4.75,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result2 = await ImprovedCategorizationService.categorizeTransaction(transaction2);

      // Should have same merchant ID (fuzzy matching)
      expect(result1.merchant_id).toBe(result2.merchant_id);

      // Verify merchant has both original names
      const merchant = await Merchant.findOne({ merchant_id: result1.merchant_id });
      expect(merchant.original_names.length).toBeGreaterThan(0);
    });
  });

  describe('Banking Transaction Logic', () => {
    test('should correctly categorize bank deposits', async () => {
      const transaction = {
        description: 'DIRECT DEPOSIT PAYROLL COMPANY ABC',
        amount: 2500.00,
        account_type: 'checking',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.is_income).toBe(true);
      expect(result.category).toBe('Income');
      expect(result.subcategory).toBe('Salary/Wages');
    });

    test('should correctly categorize ATM withdrawals', async () => {
      const transaction = {
        description: 'ATM WITHDRAWAL 123 MAIN ST',
        amount: -100.00,
        account_type: 'checking',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result.category).toBe('Transfers');
      expect(result.subcategory).toBe('ATM/Cash Withdrawal');
    });
  });

  describe('Error Handling', () => {
    test('should handle empty descriptions', async () => {
      const transaction = {
        description: '',
        amount: -10.00,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('subcategory');
      expect(result).toHaveProperty('confidence');
    });

    test('should handle undefined descriptions', async () => {
      const transaction = {
        amount: -10.00,
        account_type: 'credit_card',
        date: new Date('2025-01-15')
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
        account_type: 'credit_card',
        date: new Date('2025-01-15')
      };

      const result = await ImprovedCategorizationService.categorizeTransaction(transaction);

      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('subcategory');
      expect(result.cleaned_description.length).toBeLessThanOrEqual(255);
    });
  });
});