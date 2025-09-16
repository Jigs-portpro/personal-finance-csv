import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import csvProcessorService from '../../src/services/csvProcessor.service.js';
import Merchant from '../../src/models/merchant.model.js';
import Transaction from '../../src/models/transaction.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Mock OpenAI responses to avoid API calls
const mockCategorizeTransaction = async (prompt) => {
  // Simple mock that returns basic categorization
  return {
    cleanName: 'Test Merchant',
    category: 'Shopping',
    subcategory: 'Department Store',
    confidence: 85
  };
};

// Mock CSV analyzer responses
const mockAnalyzeCSVStructure = async (filePath) => {
  return {
    headers: ['Transaction Date', 'Description', 'Amount', 'Type'],
    sampleRows: [],
    bank: 'chase',
    confidence: 95
  };
};

const mockCreateDynamicFormat = (detectedFormat) => {
  return {
    bank: 'chase',
    detected_bank: 'chase',
    confidence: 95,
    reasoning: 'Mock format for testing',
    date_column: 'Transaction Date',
    description_column: 'Description',
    amount_column: 'Amount',
    type_column: 'Type',
    amount_format: 'positive_negative',
    date_format: 'MM/dd/yyyy'
  };
};

// Override the modules
let originalCategorizeTransaction;
let originalAnalyzeCSVStructure;
let originalCreateDynamicFormat;

describe('End-to-End CSV Processing Tests', () => {
  beforeAll(async () => {
    // Store original functions and replace with mocks
    try {
      const openaiService = await import('../../src/utils/openai.js');
      originalCategorizeTransaction = openaiService.default.categorizeTransaction;
      openaiService.default.categorizeTransaction = mockCategorizeTransaction;
    } catch (error) {
      console.warn('Could not mock OpenAI service:', error.message);
    }

    try {
      const csvAnalyzer = await import('../../src/services/csvAnalyzer.service.js');
      originalAnalyzeCSVStructure = csvAnalyzer.default.analyzeCSVStructure;
      originalCreateDynamicFormat = csvAnalyzer.default.createDynamicFormat;
      csvAnalyzer.default.analyzeCSVStructure = mockAnalyzeCSVStructure;
      csvAnalyzer.default.createDynamicFormat = mockCreateDynamicFormat;
    } catch (error) {
      console.warn('Could not mock CSV Analyzer service:', error.message);
    }
  });

  afterAll(async () => {
    // Restore original functions
    if (originalCategorizeTransaction) {
      try {
        const openaiService = await import('../../src/utils/openai.js');
        openaiService.default.categorizeTransaction = originalCategorizeTransaction;
      } catch (error) {
        console.warn('Could not restore OpenAI service:', error.message);
      }
    }

    if (originalAnalyzeCSVStructure && originalCreateDynamicFormat) {
      try {
        const csvAnalyzer = await import('../../src/services/csvAnalyzer.service.js');
        csvAnalyzer.default.analyzeCSVStructure = originalAnalyzeCSVStructure;
        csvAnalyzer.default.createDynamicFormat = originalCreateDynamicFormat;
      } catch (error) {
        console.warn('Could not restore CSV Analyzer service:', error.message);
      }
    }
  });

  beforeEach(async () => {
    // Clear database before each test
    await Transaction.deleteMany({});
    await Merchant.deleteMany({});
  });

  describe('Chase Bank CSV Processing', () => {
    test('should process Chase checking account CSV correctly', async () => {
      // Create test CSV content
      const csvContent = `Transaction Date,Description,Amount,Type,Balance,Check or Slip #
01/15/2025,"STARBUCKS STORE #1234",-5.67,Sale,1234.56,
01/16/2025,"DIRECT DEPOSIT PAYROLL",2500.00,Credit,3734.56,
01/17/2025,"AUTOPAY PAYMENT - CHASE CC",-500.00,Payment,3234.56,
01/18/2025,"ATM WITHDRAWAL #12345",-100.00,ATM,3134.56,
01/19/2025,"Online Transfer to SAV",-200.00,Transfer,2934.56,`;

      // Write CSV to temp file
      const tempCsvPath = path.join(__dirname, 'temp_chase_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        // Process CSV
        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'chase', 'checking');

        console.log('Processing result:', JSON.stringify(result, null, 2));

        // Verify processing results
        expect(result.success).toBe(true);
        expect(result.processed_count).toBe(5);
        expect(result.error_count).toBe(0);

        // Verify transactions were created
        const transactions = await Transaction.find().sort({ date: 1 });
        expect(transactions).toHaveLength(5);

        // Test specific transactions
        const starbucks = transactions[0];
        expect(starbucks.original_description).toBe('STARBUCKS STORE #1234');
        expect(starbucks.amount).toBe(-5.67);
        expect(starbucks.account_type).toBe('checking');
        expect(starbucks.is_income).toBe(false);

        const payroll = transactions[1];
        expect(payroll.original_description).toBe('DIRECT DEPOSIT PAYROLL');
        expect(payroll.amount).toBe(2500.00);
        expect(payroll.is_income).toBe(true);
        expect(payroll.category).toBe('Income');

        const ccPayment = transactions[2];
        expect(ccPayment.original_description).toBe('AUTOPAY PAYMENT - CHASE CC');
        expect(ccPayment.category).toBe('Transfers');
        expect(ccPayment.subcategory).toBe('Credit Card Payment');

        const atmWithdrawal = transactions[3];
        expect(atmWithdrawal.original_description).toBe('ATM WITHDRAWAL #12345');
        expect(atmWithdrawal.category).toBe('Transfers');
        expect(atmWithdrawal.subcategory).toBe('ATM/Cash Withdrawal');

        const transfer = transactions[4];
        expect(transfer.original_description).toBe('Online Transfer to SAV');
        expect(transfer.category).toBe('Transfers');
        expect(transfer.subcategory).toBe('Internal Transfer');

      } finally {
        // Clean up temp file
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });

    test('should process Chase credit card CSV correctly', async () => {
      const csvContent = `Transaction Date,Description,Amount,Type
01/15/2025,"AMAZON.COM ORDER 123",-50.00,Sale
01/16/2025,"COSTCO WHSE #0371",25.00,Return
01/17/2025,"AUTOPAY PAYMENT - THANK YOU",500.00,Payment
01/18/2025,"STARBUCKS STORE #5678",-4.50,Sale`;

      const tempCsvPath = path.join(__dirname, 'temp_chase_cc_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'chase', 'credit_card');

        expect(result.success).toBe(true);
        expect(result.processed_count).toBe(4);

        const transactions = await Transaction.find().sort({ date: 1 });
        expect(transactions).toHaveLength(4);

        // Amazon purchase (expense)
        const amazon = transactions[0];
        expect(amazon.amount).toBe(-50.00);
        expect(amazon.is_income).toBe(false);
        expect(amazon.category).not.toBe('Transfers');

        // Costco return (income)
        const costco = transactions[1];
        expect(costco.amount).toBe(25.00);
        expect(costco.is_income).toBe(true);
        expect(costco.category).toBe('Income');
        expect(costco.subcategory).toBe('Refund/Return');

        // Credit card payment (transfer, not income)
        const payment = transactions[2];
        expect(payment.amount).toBe(500.00);
        expect(payment.is_income).toBe(false);
        expect(payment.category).toBe('Transfers');
        expect(payment.subcategory).toBe('Credit Card Payment');

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });
  });

  describe('American Express CSV Processing', () => {
    test('should process Amex CSV correctly', async () => {
      const csvContent = `Date,Description,Amount
01/15/2025,"WHOLE FOODS MARKET",-89.32
01/16/2025,"AMERICAN AIRLINES",-250.00
01/17/2025,"PLATINUM DIGITAL ENTERTAINMENT CREDIT",15.00
01/18/2025,"PAYMENT THANK YOU",1200.00`;

      const tempCsvPath = path.join(__dirname, 'temp_amex_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        // Use singleton csvProcessorService instance
        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'amex', 'credit_card');

        expect(result.success).toBe(true);
        expect(result.processed_count).toBe(4);

        const transactions = await Transaction.find().sort({ date: 1 });
        expect(transactions).toHaveLength(4);

        // Verify Amex-specific logic
        const wholeFoods = transactions[0];
        expect(wholeFoods.amount).toBe(-89.32);
        expect(wholeFoods.is_income).toBe(false);

        const credit = transactions[2];
        expect(credit.amount).toBe(15.00);
        expect(credit.is_income).toBe(true);

        const payment = transactions[3];
        expect(payment.amount).toBe(1200.00);
        expect(payment.category).toBe('Transfers');
        expect(payment.subcategory).toBe('Credit Card Payment');

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });
  });

  describe('Citibank CSV Processing', () => {
    test('should process Citibank CSV correctly', async () => {
      const csvContent = `Date,Description,Debit,Credit
01/15/2025,"TARGET STORE #1234",45.67,
01/16/2025,"SALARY DEPOSIT",,2500.00
01/17/2025,"CITIBANK CREDIT CARD PAYMENT",500.00,
01/18/2025,"INTEREST PAYMENT",,5.25`;

      const tempCsvPath = path.join(__dirname, 'temp_citi_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        // Use singleton csvProcessorService instance
        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'citibank', 'checking');

        expect(result.success).toBe(true);
        expect(result.processed_count).toBe(4);

        const transactions = await Transaction.find().sort({ date: 1 });
        expect(transactions).toHaveLength(4);

        // Verify Citi debit/credit logic
        const target = transactions[0];
        expect(target.amount).toBe(-45.67); // Debit becomes negative
        expect(target.is_income).toBe(false);

        const salary = transactions[1];
        expect(salary.amount).toBe(2500.00); // Credit stays positive
        expect(salary.is_income).toBe(true);

        const ccPayment = transactions[2];
        expect(ccPayment.amount).toBe(-500.00); // Debit becomes negative
        expect(ccPayment.category).toBe('Transfers');

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed CSV gracefully', async () => {
      const csvContent = `Transaction Date,Description,Amount
01/15/2025,"Missing Amount Field"
Invalid Date,"SOME MERCHANT",-25.00
01/17/2025,"Valid Transaction",-10.00`;

      const tempCsvPath = path.join(__dirname, 'temp_malformed_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        // Use singleton csvProcessorService instance
        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'chase', 'checking');

        // Should complete without throwing
        expect(result.success).toBe(true);
        expect(result.error_count).toBeGreaterThan(0);
        expect(result.processed_count).toBeGreaterThan(0);

        // Should process valid transactions
        const transactions = await Transaction.find();
        expect(transactions.length).toBeGreaterThan(0);

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });

    test('should handle duplicate transactions', async () => {
      const csvContent = `Transaction Date,Description,Amount,Type
01/15/2025,"STARBUCKS STORE #1234",-5.67,Sale
01/15/2025,"STARBUCKS STORE #1234",-5.67,Sale
01/16/2025,"DIFFERENT MERCHANT",-10.00,Sale`;

      const tempCsvPath = path.join(__dirname, 'temp_duplicate_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'chase', 'credit_card');

        expect(result.success).toBe(true);

        // Should only create unique transactions
        const transactions = await Transaction.find();
        expect(transactions.length).toBeLessThan(3); // Should have deduplicated

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });

    test('should handle empty CSV file', async () => {
      const csvContent = `Transaction Date,Description,Amount,Type`;

      const tempCsvPath = path.join(__dirname, 'temp_empty_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        // Use singleton csvProcessorService instance
        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'chase', 'checking');

        expect(result.success).toBe(true);
        expect(result.processed_count).toBe(0);
        expect(result.error_count).toBe(0);

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });
  });

  describe('Merchant Creation During Processing', () => {
    test('should create merchants during CSV processing', async () => {
      const csvContent = `Transaction Date,Description,Amount,Type
01/15/2025,"STARBUCKS STORE #1234",-5.67,Sale
01/16/2025,"AMAZON.COM ORDER 456",-25.00,Sale
01/17/2025,"STARBUCKS STORE #5678",-4.50,Sale`;

      const tempCsvPath = path.join(__dirname, 'temp_merchant_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        // Use singleton csvProcessorService instance
        await csvProcessorService.processCSVFile(tempCsvPath, 'chase', 'credit_card');

        // Should have created merchants
        const merchants = await Merchant.find();
        expect(merchants.length).toBeGreaterThan(0);

        // Should have reused Starbucks merchant for both transactions
        const starbucksTransactions = await Transaction.find({
          original_description: { $regex: /STARBUCKS/i }
        });

        if (starbucksTransactions.length === 2) {
          // If fuzzy matching worked, both should have same merchant_id
          expect(starbucksTransactions[0].merchant_id).toBe(starbucksTransactions[1].merchant_id);
        }

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });
  });

  describe('Performance Testing', () => {
    test('should handle large CSV files efficiently', async () => {
      // Generate large CSV content
      let csvContent = 'Transaction Date,Description,Amount,Type\n';
      for (let i = 0; i < 100; i++) {
        csvContent += `01/${String(i % 28 + 1).padStart(2, '0')}/2025,"TEST MERCHANT ${i}",-${(i + 1) * 10}.00,Sale\n`;
      }

      const tempCsvPath = path.join(__dirname, 'temp_large_test.csv');
      fs.writeFileSync(tempCsvPath, csvContent);

      try {
        // Use singleton csvProcessorService instance
        const startTime = Date.now();

        const result = await csvProcessorService.processCSVFile(tempCsvPath, 'chase', 'credit_card');

        const endTime = Date.now();
        const duration = endTime - startTime;

        expect(result.success).toBe(true);
        expect(result.processed_count).toBe(100);

        // Should complete within reasonable time (5 seconds for 100 transactions)
        expect(duration).toBeLessThan(5000);

        // Verify all transactions were created
        const transactions = await Transaction.find();
        expect(transactions.length).toBe(100);

      } finally {
        if (fs.existsSync(tempCsvPath)) {
          fs.unlinkSync(tempCsvPath);
        }
      }
    });
  });
});