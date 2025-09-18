import fs from 'fs';
import csvParser from 'csv-parser';
import { parse, format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import Transaction from '../models/transaction.model.js';
import Subscription from '../models/subscription.model.js';
import categorizationService from './improvedCategorization.service.js';
import csvAnalyzer from './csvAnalyzer.service.js';
import { validateCSVRow } from '../utils/validators.js';

// All formats are now dynamically detected by AI - no hard-coding needed!

class CSVProcessorService {
  constructor() {
    this.processed_count = 0;
    this.duplicate_count = 0;
    this.error_count = 0;
    this.errors = [];
    this.duplicates = [];
    this.batch_size = 250; // Larger batches for faster processing of big files
  }

  async processCSVFile(filePath, bankType = 'auto', accountType = 'checking', accountId = null, progressCallback = null) {
    this.resetCounters();
    
    try {
      // Always use AI-powered format detection
      console.log('🤖 Using AI-powered CSV format detection...');
      if (progressCallback) progressCallback(5);

      const detectedFormat = await csvAnalyzer.analyzeCSVStructure(filePath);
      const bankFormat = csvAnalyzer.createDynamicFormat(detectedFormat);

      console.log(`🎯 AI detected format: ${bankFormat.bank} (confidence: ${bankFormat.confidence}%)`);
      console.log(`📋 Format details: ${bankFormat.reasoning}`);
      if (progressCallback) progressCallback(10);

      const rawTransactions = await this.parseCSVFile(filePath, bankFormat, accountType, accountId, progressCallback);
      if (progressCallback) progressCallback(25);

      const processedTransactions = await this.processTransactionsBatch(rawTransactions, bankFormat, progressCallback);
      if (progressCallback) progressCallback(90);

      await this.detectRecurringPayments();
      if (progressCallback) progressCallback(100);
      
      return {
        success: true,
        message: `Successfully processed ${this.processed_count} transactions (AI-detected format: ${bankFormat.detected_bank || bankFormat.bank})`,
        processed_count: this.processed_count,
        duplicate_count: this.duplicate_count,
        error_count: this.error_count,
        errors: this.errors,
        duplicates: this.duplicates,
        detected_format: {
          bank: bankFormat.detected_bank || bankFormat.bank,
          confidence: bankFormat.confidence,
          reasoning: bankFormat.reasoning,
          columns_detected: {
            date: bankFormat.date_column,
            description: bankFormat.description_column,
            amount: bankFormat.amount_column,
            credit: bankFormat.credit_column,
            account: bankFormat.account_column
          }
        }
      };
    } catch (error) {
      console.error('CSV processing error:', error);
      return {
        success: false,
        message: `CSV processing failed: ${error.message}`,
        processed_count: this.processed_count,
        duplicate_count: this.duplicate_count,
        error_count: this.error_count,
        errors: [...this.errors, error.message],
        duplicates: this.duplicates
      };
    }
  }

  async parseCSVFile(filePath, bankFormat, accountType = 'checking', accountId = null, progressCallback = null) {
    return new Promise((resolve, reject) => {
      const transactions = [];
      
      fs.createReadStream(filePath)
        .pipe(csvParser())
        .on('data', (row) => {
          try {
            validateCSVRow(row, bankFormat);
            const parsedTransaction = this.parseTransactionRow(row, bankFormat, accountType, accountId);
            transactions.push(parsedTransaction);
          } catch (error) {
            this.error_count++;
            this.errors.push(`Row error: ${error.message}`);
          }
        })
        .on('end', () => {
          resolve(transactions);
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  parseTransactionRow(row, bankFormat, accountType = 'checking', accountId = null) {
    const dateStr = row[bankFormat.date_column];
    const description = row[bankFormat.description_column].trim();

    let amount = 0;
    let isIncome = false;

    switch (bankFormat.amount_format) {
      case 'positive_negative':
        amount = parseFloat(row[bankFormat.amount_column]);
        // For credit cards: positive amount in CSV = charge (expense), negative amount in CSV = credit (income)
        // For bank accounts: positive amounts are deposits (income), negative amounts are withdrawals (expenses)
        if (accountType === 'credit_card') {
          if (amount > 0) {
            // Positive amount in CSV = charge/expense to credit card
            isIncome = false;
            amount = -Math.abs(amount); // Store as negative for expenses
          } else {
            // Negative amount in CSV = credit/return to credit card
            isIncome = true;
            amount = Math.abs(amount); // Store as positive for income
          }
        } else {
          isIncome = amount > 0; // Positive amounts (deposits) are income for bank accounts
        }
        break;

      case 'debit_credit':
        const debitAmount = parseFloat(row[bankFormat.amount_column] || '0');
        const creditAmount = parseFloat(row[bankFormat.credit_column] || '0');

        if (debitAmount > 0) {
          amount = -debitAmount;
          // For credit cards, debits are charges (expenses) - will be overridden by payment detection if needed
          // For bank accounts, debits are withdrawals (expenses)
          isIncome = false;
        } else if (creditAmount > 0) {
          amount = creditAmount;
          // For credit cards, credits are typically payments but we'll let payment detection decide
          // For bank accounts, credits are deposits (income)
          if (accountType === 'credit_card') {
            isIncome = false; // Start as expense, payment detection will override if needed
          } else {
            isIncome = true; // Bank account credits are income
          }
        } else {
          // Skip rows where both debit and credit are 0 or empty
          throw new Error(`Both debit and credit amounts are zero or empty - skipping row`);
        }
        break;

      case 'absolute_with_type':
        amount = parseFloat(row[bankFormat.amount_column]);
        const transactionType = row[bankFormat.type_column]?.toLowerCase() || '';

        // Check if it's a debit/expense transaction
        if (transactionType.includes('debit') ||
            transactionType.includes('withdrawal') ||
            transactionType.includes('check') ||
            transactionType.includes('payment') ||
            transactionType.includes('fee') ||
            transactionType.includes('atm')) {
          amount = -Math.abs(amount);
          isIncome = false;
        } else if (transactionType.includes('credit') ||
                   transactionType.includes('deposit') ||
                   transactionType.includes('payroll') ||
                   transactionType.includes('refund')) {
          amount = Math.abs(amount);
          isIncome = true;
        } else {
          // Default: positive amounts are income, negative are expenses
          isIncome = amount > 0;
        }
        break;
    }

    // For credit cards, the CSV amount sign is authoritative:
    // Positive CSV amount = charge (expense), Negative CSV amount = credit (income)
    // No additional payment/return detection needed

    const parsedDate = this.parseDate(dateStr, bankFormat.date_format);

    return {
      date: parsedDate,
      amount,
      original_description: description,
      account_id: accountId,
      account_type: accountType,
      is_income: isIncome,
      reference: row[bankFormat.reference_column] || null
    };
  }

  parseDate(dateStr, dateFormat) {
    try {
      return parse(dateStr, dateFormat, new Date());
    } catch (error) {
      return new Date(dateStr);
    }
  }

  async processTransactionsBatch(rawTransactions, bankFormat, progressCallback = null) {
    const processedTransactions = [];
    const totalBatches = Math.ceil(rawTransactions.length / this.batch_size);
    
    console.log(`📦 Processing ${rawTransactions.length} transactions in ${totalBatches} batches of ${this.batch_size}...`);
    
    for (let i = 0; i < rawTransactions.length; i += this.batch_size) {
      const currentBatch = Math.ceil((i + 1) / this.batch_size);
      const batch = rawTransactions.slice(i, i + this.batch_size);

      console.log(`⚡ Processing batch ${currentBatch}/${totalBatches} (${batch.length} transactions)...`);
      const startTime = Date.now();

      const batchResults = await this.processBatch(batch);
      processedTransactions.push(...batchResults);

      // Update progress during batch processing (25% to 90% range)
      if (progressCallback) {
        const batchProgress = 25 + Math.round((currentBatch / totalBatches) * 65);
        progressCallback(batchProgress);
      }

      const batchTime = Date.now() - startTime;
      const avgTimePerTransaction = batchTime / batch.length;
      const remainingTransactions = rawTransactions.length - (i + batch.length);
      const estimatedTimeRemaining = Math.round((remainingTransactions * avgTimePerTransaction) / 1000);

      console.log(`✅ Batch ${currentBatch}/${totalBatches} complete (${batchTime}ms) - ETA: ${estimatedTimeRemaining}s remaining`);
    }
    
    console.log(`🎯 All ${rawTransactions.length} transactions processed! Final stats: ${this.processed_count} processed, ${this.duplicate_count} duplicates, ${this.error_count} errors`);
    return processedTransactions;
  }

  async processBatch(transactions) {
    const processedBatch = [];
    
    for (const rawTransaction of transactions) {
      try {
        const existingTransaction = await this.checkForDuplicate(rawTransaction);
        if (existingTransaction) {
          this.duplicate_count++;
          this.duplicates.push({
            new_transaction: {
              date: rawTransaction.date.toISOString().split('T')[0],
              amount: rawTransaction.amount,
              description: rawTransaction.original_description,
              account_type: rawTransaction.account_type
            },
            existing_transaction: {
              date: existingTransaction.date.toISOString().split('T')[0],
              amount: existingTransaction.amount,
              description: existingTransaction.original_description,
              account_type: existingTransaction.account_type,
              transaction_id: existingTransaction.transaction_id
            }
          });
          continue;
        }

        const categorization = await categorizationService.categorizeTransaction(rawTransaction);
        const anomalies = await categorizationService.detectAnomalies({
          ...rawTransaction,
          merchant_id: categorization.merchant_id
        });

        const transactionId = uuidv4();
        const transaction = new Transaction({
          transaction_id: transactionId,
          date: rawTransaction.date,
          amount: rawTransaction.amount,
          original_description: rawTransaction.original_description,
          cleaned_description: categorization.cleaned_description,
          description: categorization.cleaned_description, // Use cleaned description as display description
          confidence: categorization.confidence,
          method: categorization.method,
          merchant_id: categorization.merchant_id,
          category: categorization.category,
          subcategory: categorization.subcategory,
          account_id: rawTransaction.account_id,
          account_type: rawTransaction.account_type,
          is_income: rawTransaction.is_income,
          is_recurring: false,
          anomaly_flags: anomalies
        });

        await transaction.save();
        processedBatch.push(transaction);
        this.processed_count++;

      } catch (error) {
        this.error_count++;
        this.errors.push(`Transaction processing error: ${error.message}`);
      }
    }
    
    return processedBatch;
  }

  async checkForDuplicate(transaction) {
    const duplicateWindow = 24 * 60 * 60 * 1000; // 24 hours
    const startTime = new Date(transaction.date.getTime() - duplicateWindow);
    const endTime = new Date(transaction.date.getTime() + duplicateWindow);

    return await Transaction.findOne({
      amount: transaction.amount,
      date: { $gte: startTime, $lte: endTime },
      original_description: transaction.original_description
    });
  }

  async detectRecurringPayments() {
    try {
      console.log('Detecting recurring payments...');
      
      const merchants = await Transaction.aggregate([
        {
          $group: {
            _id: '$merchant_id',
            transactions: {
              $push: {
                id: '$transaction_id',
                date: '$date',
                amount: '$amount'
              }
            },
            count: { $sum: 1 }
          }
        },
        {
          $match: { count: { $gte: 3 } }
        }
      ]);

      for (const merchantGroup of merchants) {
        if (!merchantGroup._id) continue;
        
        const recurringPatterns = this.analyzeRecurrencePatterns(merchantGroup.transactions);
        
        for (const pattern of recurringPatterns) {
          await this.createOrUpdateSubscription(merchantGroup._id, pattern);
          await this.markTransactionsAsRecurring(pattern.transaction_ids, pattern);
        }
      }
    } catch (error) {
      console.error('Error detecting recurring payments:', error);
    }
  }

  analyzeRecurrencePatterns(transactions) {
    const patterns = [];
    
    transactions.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    const monthlyPattern = this.findMonthlyPattern(transactions);
    if (monthlyPattern) patterns.push(monthlyPattern);
    
    const weeklyPattern = this.findWeeklyPattern(transactions);
    if (weeklyPattern) patterns.push(weeklyPattern);
    
    const quarterlyPattern = this.findQuarterlyPattern(transactions);
    if (quarterlyPattern) patterns.push(quarterlyPattern);
    
    return patterns;
  }

  findMonthlyPattern(transactions) {
    const monthlyGroups = {};
    
    transactions.forEach(t => {
      const date = new Date(t.date);
      const dayOfMonth = date.getDate();
      
      if (!monthlyGroups[dayOfMonth]) {
        monthlyGroups[dayOfMonth] = [];
      }
      monthlyGroups[dayOfMonth].push(t);
    });

    for (const [dayOfMonth, groupTransactions] of Object.entries(monthlyGroups)) {
      if (groupTransactions.length >= 3) {
        const amounts = groupTransactions.map(t => Math.abs(t.amount));
        const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
        const variance = this.calculateVariance(amounts);
        
        if (variance < 0.1) { // 10% variance threshold
          const sortedTransactions = groupTransactions.sort((a, b) => new Date(a.date) - new Date(b.date));
          
          return {
            frequency: 'monthly',
            interval: 1,
            amount: Math.round(avgAmount * 100) / 100,
            day_of_month: parseInt(dayOfMonth),
            transaction_ids: groupTransactions.map(t => t.id),
            start_date: new Date(sortedTransactions[0].date),
            last_charged: new Date(sortedTransactions[sortedTransactions.length - 1].date),
            confidence: Math.min(95, 60 + (groupTransactions.length * 5))
          };
        }
      }
    }
    
    return null;
  }

  findWeeklyPattern(transactions) {
    const weeklyGroups = {};
    
    transactions.forEach(t => {
      const date = new Date(t.date);
      const dayOfWeek = date.getDay();
      
      if (!weeklyGroups[dayOfWeek]) {
        weeklyGroups[dayOfWeek] = [];
      }
      weeklyGroups[dayOfWeek].push(t);
    });

    for (const [dayOfWeek, groupTransactions] of Object.entries(weeklyGroups)) {
      if (groupTransactions.length >= 4) {
        const amounts = groupTransactions.map(t => Math.abs(t.amount));
        const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
        const variance = this.calculateVariance(amounts);
        
        if (variance < 0.05) {
          const sortedTransactions = groupTransactions.sort((a, b) => new Date(a.date) - new Date(b.date));
          
          return {
            frequency: 'weekly',
            interval: 1,
            amount: Math.round(avgAmount * 100) / 100,
            day_of_week: parseInt(dayOfWeek),
            transaction_ids: groupTransactions.map(t => t.id),
            start_date: new Date(sortedTransactions[0].date),
            last_charged: new Date(sortedTransactions[sortedTransactions.length - 1].date),
            confidence: Math.min(95, 60 + (groupTransactions.length * 3))
          };
        }
      }
    }
    
    return null;
  }

  findQuarterlyPattern(transactions) {
    if (transactions.length < 4) return null;
    
    const sortedTransactions = transactions.sort((a, b) => new Date(a.date) - new Date(b.date));
    const intervals = [];
    
    for (let i = 1; i < sortedTransactions.length; i++) {
      const diff = new Date(sortedTransactions[i].date) - new Date(sortedTransactions[i-1].date);
      const days = diff / (1000 * 60 * 60 * 24);
      intervals.push(days);
    }
    
    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    
    if (Math.abs(avgInterval - 90) < 15) { // Within 15 days of quarterly
      const amounts = sortedTransactions.map(t => Math.abs(t.amount));
      const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
      const variance = this.calculateVariance(amounts);
      
      if (variance < 0.1) {
        return {
          frequency: 'quarterly',
          interval: 1,
          amount: Math.round(avgAmount * 100) / 100,
          transaction_ids: sortedTransactions.map(t => t.id),
          start_date: new Date(sortedTransactions[0].date),
          last_charged: new Date(sortedTransactions[sortedTransactions.length - 1].date),
          confidence: Math.min(90, 50 + (sortedTransactions.length * 5))
        };
      }
    }
    
    return null;
  }

  calculateVariance(amounts) {
    const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const variance = amounts.reduce((sum, amount) => sum + Math.pow(amount - mean, 2), 0) / amounts.length;
    return Math.sqrt(variance) / mean;
  }

  async createOrUpdateSubscription(merchantId, pattern) {
    try {
      const existingSubscription = await Subscription.findOne({
        merchant_id: merchantId,
        frequency: pattern.frequency,
        is_active: true
      });

      if (existingSubscription) {
        existingSubscription.last_charged = pattern.last_charged;
        existingSubscription.transactions.push(...pattern.transaction_ids);
        await existingSubscription.updateNextExpected();
        return existingSubscription;
      }

      const nextExpected = this.calculateNextExpectedDate(pattern.last_charged, pattern);
      
      const subscription = new Subscription({
        subscription_id: uuidv4(),
        merchant_id: merchantId,
        amount: Math.abs(pattern.amount),
        frequency: pattern.frequency,
        interval: pattern.interval,
        start_date: pattern.start_date,
        last_charged: pattern.last_charged,
        next_expected: nextExpected,
        is_active: true,
        variance_threshold: 5,
        transactions: pattern.transaction_ids
      });

      return await subscription.save();
    } catch (error) {
      console.error('Error creating subscription:', error);
    }
  }

  calculateNextExpectedDate(lastCharged, pattern) {
    const nextDate = new Date(lastCharged);
    
    switch (pattern.frequency) {
      case 'weekly':
        nextDate.setDate(nextDate.getDate() + 7);
        break;
      case 'monthly':
        nextDate.setMonth(nextDate.getMonth() + 1);
        break;
      case 'quarterly':
        nextDate.setMonth(nextDate.getMonth() + 3);
        break;
      case 'yearly':
        nextDate.setFullYear(nextDate.getFullYear() + 1);
        break;
    }
    
    return nextDate;
  }

  async markTransactionsAsRecurring(transactionIds, pattern) {
    const recurrencePattern = {
      frequency: pattern.frequency,
      interval: pattern.interval,
      next_expected_date: this.calculateNextExpectedDate(pattern.last_charged, pattern)
    };

    await Transaction.updateMany(
      { transaction_id: { $in: transactionIds } },
      { 
        is_recurring: true,
        recurrence_pattern: recurrencePattern
      }
    );
  }

  resetCounters() {
    this.processed_count = 0;
    this.duplicate_count = 0;
    this.error_count = 0;
    this.errors = [];
    this.duplicates = [];
  }

  async getProcessingStats() {
    const totalTransactions = await Transaction.countDocuments();
    const recurringTransactions = await Transaction.countDocuments({ is_recurring: true });
    const categorizedTransactions = await Transaction.countDocuments({ 
      merchant_id: { $exists: true } 
    });

    return {
      total_transactions: totalTransactions,
      recurring_transactions: recurringTransactions,
      categorized_transactions: categorizedTransactions,
      categorization_rate: totalTransactions > 0 ? (categorizedTransactions / totalTransactions) * 100 : 0
    };
  }
}

export default new CSVProcessorService();