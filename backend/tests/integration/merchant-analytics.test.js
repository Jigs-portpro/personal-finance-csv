import Transaction from '../../src/models/transaction.model.js';
import Merchant from '../../src/models/merchant.model.js';
import analyticsService from '../../src/services/analytics.service.js';

// Mock OpenAI responses to avoid API calls
const mockCategorizeTransaction = async (prompt) => {
  return {
    cleanName: 'Test Merchant',
    category: 'Shopping',
    subcategory: 'Department Store',
    confidence: 85
  };
};

// Override the OpenAI module
let originalCategorizeTransaction;

describe('Merchant Analytics Validation Tests', () => {
  beforeAll(async () => {
    // Store original function and replace with mock
    try {
      const openaiService = await import('../../src/utils/openai.js');
      originalCategorizeTransaction = openaiService.default.categorizeTransaction;
      openaiService.default.categorizeTransaction = mockCategorizeTransaction;
    } catch (error) {
      console.warn('Could not mock OpenAI service:', error.message);
    }
  });

  afterAll(async () => {
    // Restore original function
    if (originalCategorizeTransaction) {
      try {
        const openaiService = await import('../../src/utils/openai.js');
        openaiService.default.categorizeTransaction = originalCategorizeTransaction;
      } catch (error) {
        console.warn('Could not restore OpenAI service:', error.message);
      }
    }
  });

  beforeEach(async () => {
    // Clear database before each test
    await Transaction.deleteMany({});
    await Merchant.deleteMany({});
  });

  describe('Basic Analytics Validation', () => {
    test('should calculate total spending correctly', async () => {
      // Create test transactions
      const transactions = [
        new Transaction({
          transaction_id: 'txn-1',
          account_id: 'test-account-1',
          merchant_id: 'merchant-1',
          original_description: 'STARBUCKS STORE #1234',
          cleaned_description: 'Starbucks',
          amount: -5.50,
          date: new Date('2025-01-15'),
          account_type: 'credit_card',
          category: 'Food & Dining',
          subcategory: 'Coffee/Cafe',
          is_income: false
        }),
        new Transaction({
          transaction_id: 'txn-2',
          account_id: 'test-account-1',
          merchant_id: 'merchant-2',
          original_description: 'AMAZON.COM ORDER 123',
          cleaned_description: 'Amazon',
          amount: -49.99,
          date: new Date('2025-01-16'),
          account_type: 'credit_card',
          category: 'Shopping',
          subcategory: 'Online Shopping',
          is_income: false
        })
      ];

      await Transaction.insertMany(transactions);

      // Test total spending analytics
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');
      const totalSpending = await analyticsService.getTotalSpending(startDate, endDate);

      expect(totalSpending.total).toBe(55.49); // 5.50 + 49.99
      expect(totalSpending.count).toBe(2);
      expect(totalSpending.average).toBeCloseTo(27.745, 3);
    });

    test('should calculate total income correctly', async () => {
      // Create income transactions
      const transactions = [
        new Transaction({
          transaction_id: 'income-1',
          account_id: 'test-account-1',
          merchant_id: 'employer-1',
          original_description: 'DIRECT DEPOSIT PAYROLL',
          cleaned_description: 'Payroll',
          amount: 2500.00,
          date: new Date('2025-01-15'),
          account_type: 'checking',
          category: 'Income',
          subcategory: 'Salary/Wages',
          is_income: true
        }),
        new Transaction({
          transaction_id: 'income-2',
          account_id: 'test-account-1',
          merchant_id: 'bank-1',
          original_description: 'INTEREST PAYMENT',
          cleaned_description: 'Interest',
          amount: 25.00,
          date: new Date('2025-01-20'),
          account_type: 'savings',
          category: 'Income',
          subcategory: 'Interest',
          is_income: true
        })
      ];

      await Transaction.insertMany(transactions);

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');
      const totalIncome = await analyticsService.getTotalIncome(startDate, endDate);

      expect(totalIncome.total).toBe(2525.00); // 2500 + 25
      expect(totalIncome.count).toBe(2);
      expect(totalIncome.average).toBe(1262.5);
    });

    test('should generate category breakdown correctly', async () => {
      // Create transactions in different categories
      const transactions = [
        new Transaction({
          transaction_id: 'food-1',
          account_id: 'test-account-1',
          merchant_id: 'restaurant-1',
          original_description: 'RESTAURANT ABC',
          cleaned_description: 'Restaurant ABC',
          amount: -25.00,
          date: new Date('2025-01-15'),
          account_type: 'credit_card',
          category: 'Food & Dining',
          subcategory: 'Restaurant',
          is_income: false
        }),
        new Transaction({
          transaction_id: 'food-2',
          account_id: 'test-account-1',
          merchant_id: 'coffee-1',
          original_description: 'STARBUCKS',
          cleaned_description: 'Starbucks',
          amount: -5.50,
          date: new Date('2025-01-16'),
          account_type: 'credit_card',
          category: 'Food & Dining',
          subcategory: 'Coffee/Cafe',
          is_income: false
        }),
        new Transaction({
          transaction_id: 'shopping-1',
          account_id: 'test-account-1',
          merchant_id: 'store-1',
          original_description: 'TARGET STORE',
          cleaned_description: 'Target',
          amount: -50.00,
          date: new Date('2025-01-17'),
          account_type: 'credit_card',
          category: 'Shopping',
          subcategory: 'Department Store',
          is_income: false
        })
      ];

      await Transaction.insertMany(transactions);

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');
      const categoryBreakdown = await analyticsService.getCategoryBreakdown(startDate, endDate);

      expect(categoryBreakdown).toHaveLength(2);

      // Check Food & Dining category
      const foodCategory = categoryBreakdown.find(c => c.category === 'Food & Dining');
      expect(foodCategory).toBeTruthy();
      expect(foodCategory.amount).toBe(30.50); // 25.00 + 5.50
      expect(foodCategory.transaction_count).toBe(2);
      expect(foodCategory.subcategories).toHaveLength(2);

      // Check Shopping category
      const shoppingCategory = categoryBreakdown.find(c => c.category === 'Shopping');
      expect(shoppingCategory).toBeTruthy();
      expect(shoppingCategory.amount).toBe(50.00);
      expect(shoppingCategory.transaction_count).toBe(1);
    });

    test('should generate spending trends correctly', async () => {
      // Create transactions across different weeks
      const transactions = [
        new Transaction({
          transaction_id: 'week1-1',
          account_id: 'test-account-1',
          merchant_id: 'merchant-1',
          original_description: 'WEEK 1 PURCHASE',
          cleaned_description: 'Week 1 Purchase',
          amount: -100.00,
          date: new Date('2025-01-07'), // Week 1
          account_type: 'credit_card',
          category: 'Shopping',
          subcategory: 'Department Store',
          is_income: false
        }),
        new Transaction({
          transaction_id: 'week2-1',
          account_id: 'test-account-1',
          merchant_id: 'merchant-2',
          original_description: 'WEEK 2 PURCHASE',
          cleaned_description: 'Week 2 Purchase',
          amount: -150.00,
          date: new Date('2025-01-14'), // Week 2
          account_type: 'credit_card',
          category: 'Shopping',
          subcategory: 'Department Store',
          is_income: false
        })
      ];

      await Transaction.insertMany(transactions);

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');
      const spendingTrends = await analyticsService.getSpendingTrends(startDate, endDate, 'weekly');

      expect(spendingTrends.length).toBeGreaterThan(0);

      // Check that trends include spending data
      const trendsWithSpending = spendingTrends.filter(trend => trend.spending > 0);
      expect(trendsWithSpending.length).toBeGreaterThanOrEqual(2);

      const totalSpendingInTrends = trendsWithSpending.reduce((sum, trend) => sum + trend.spending, 0);
      expect(totalSpendingInTrends).toBe(250.00); // 100 + 150
    });

    test('should handle dashboard data aggregation', async () => {
      // Create mixed transactions
      const transactions = [
        new Transaction({
          transaction_id: 'expense-1',
          account_id: 'test-account-1',
          merchant_id: 'merchant-1',
          original_description: 'GROCERY STORE',
          cleaned_description: 'Grocery Store',
          amount: -75.00,
          date: new Date('2025-01-15'),
          account_type: 'credit_card',
          category: 'Food & Dining',
          subcategory: 'Groceries',
          is_income: false
        }),
        new Transaction({
          transaction_id: 'income-1',
          account_id: 'test-account-1',
          merchant_id: 'employer-1',
          original_description: 'SALARY DEPOSIT',
          cleaned_description: 'Salary',
          amount: 2000.00,
          date: new Date('2025-01-15'),
          account_type: 'checking',
          category: 'Income',
          subcategory: 'Salary/Wages',
          is_income: true
        })
      ];

      await Transaction.insertMany(transactions);

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');
      const dashboardData = await analyticsService.getDashboardData(startDate, endDate);

      expect(dashboardData).toHaveProperty('total_spending');
      expect(dashboardData).toHaveProperty('total_income');
      expect(dashboardData).toHaveProperty('net_change');
      expect(dashboardData).toHaveProperty('category_breakdown');
      expect(dashboardData).toHaveProperty('spending_trends');
      expect(dashboardData).toHaveProperty('recent_transactions');

      expect(dashboardData.total_spending).toBe(75.00);
      expect(dashboardData.total_income).toBe(2000.00);
      expect(dashboardData.net_change).toBe(1925.00); // 2000 - 75
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle empty date ranges', async () => {
      const startDate = new Date('2025-06-01');
      const endDate = new Date('2025-06-30');

      const totalSpending = await analyticsService.getTotalSpending(startDate, endDate);
      expect(totalSpending.total).toBe(0);
      expect(totalSpending.count).toBe(0);

      const categoryBreakdown = await analyticsService.getCategoryBreakdown(startDate, endDate);
      expect(categoryBreakdown).toHaveLength(0);
    });

    test('should handle only income transactions', async () => {
      const transaction = new Transaction({
        transaction_id: 'income-only',
        account_id: 'test-account-1',
        merchant_id: 'employer-1',
        original_description: 'PAYROLL',
        cleaned_description: 'Payroll',
        amount: 1000.00,
        date: new Date('2025-01-15'),
        account_type: 'checking',
        category: 'Income',
        subcategory: 'Salary/Wages',
        is_income: true
      });

      await transaction.save();

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      const totalSpending = await analyticsService.getTotalSpending(startDate, endDate);
      expect(totalSpending.total).toBe(0); // No expenses

      const totalIncome = await analyticsService.getTotalIncome(startDate, endDate);
      expect(totalIncome.total).toBe(1000.00);
    });

    test('should handle invalid date ranges', async () => {
      const startDate = new Date('2025-01-31');
      const endDate = new Date('2025-01-01'); // End before start

      const dashboardData = await analyticsService.getDashboardData(startDate, endDate);
      expect(dashboardData.total_spending).toBe(0);
      expect(dashboardData.total_income).toBe(0);
    });
  });

  describe('Performance and Data Integrity', () => {
    test('should handle large datasets efficiently', async () => {
      // Create 50 transactions
      const transactions = [];
      for (let i = 1; i <= 50; i++) {
        transactions.push(new Transaction({
          transaction_id: `perf-txn-${i}`,
          account_id: 'test-account-1',
          merchant_id: `merchant-${i % 10}`, // 10 different merchants
          original_description: `MERCHANT ${i % 10} PURCHASE`,
          cleaned_description: `Merchant ${i % 10}`,
          amount: -(i * 5), // Varying amounts
          date: new Date(`2025-01-${String(Math.floor(i/2) + 1).padStart(2, '0')}`),
          account_type: 'credit_card',
          category: i % 2 === 0 ? 'Shopping' : 'Food & Dining',
          subcategory: i % 2 === 0 ? 'Department Store' : 'Restaurant',
          is_income: false
        }));
      }

      await Transaction.insertMany(transactions);

      const startTime = Date.now();
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');
      const dashboardData = await analyticsService.getDashboardData(startDate, endDate);
      const endTime = Date.now();

      // Should complete within reasonable time (2 seconds)
      expect(endTime - startTime).toBeLessThan(2000);

      // Verify data integrity
      expect(dashboardData.total_spending).toBeGreaterThan(0);
      expect(dashboardData.category_breakdown.length).toBeGreaterThan(0);
      expect(dashboardData.spending_trends.length).toBeGreaterThan(0);
    });

    test('should maintain data consistency across different analytics methods', async () => {
      // Create test data
      const transactions = [
        new Transaction({
          transaction_id: 'consistency-1',
          account_id: 'test-account-1',
          merchant_id: 'merchant-1',
          original_description: 'TEST PURCHASE 1',
          cleaned_description: 'Test Purchase 1',
          amount: -100.00,
          date: new Date('2025-01-15'),
          account_type: 'credit_card',
          category: 'Shopping',
          subcategory: 'Department Store',
          is_income: false
        }),
        new Transaction({
          transaction_id: 'consistency-2',
          account_id: 'test-account-1',
          merchant_id: 'merchant-2',
          original_description: 'TEST PURCHASE 2',
          cleaned_description: 'Test Purchase 2',
          amount: -50.00,
          date: new Date('2025-01-16'),
          account_type: 'credit_card',
          category: 'Food & Dining',
          subcategory: 'Restaurant',
          is_income: false
        })
      ];

      await Transaction.insertMany(transactions);

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      // Get data from different methods
      const totalSpending = await analyticsService.getTotalSpending(startDate, endDate);
      const categoryBreakdown = await analyticsService.getCategoryBreakdown(startDate, endDate);
      const dashboardData = await analyticsService.getDashboardData(startDate, endDate);

      // Verify consistency
      expect(totalSpending.total).toBe(dashboardData.total_spending);

      const categoryTotal = categoryBreakdown.reduce((sum, cat) => sum + cat.amount, 0);
      expect(categoryTotal).toBe(totalSpending.total);
      expect(categoryTotal).toBe(150.00); // 100 + 50
    });
  });
});