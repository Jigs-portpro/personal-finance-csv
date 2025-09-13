import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import Transaction from '../models/transaction.model.js';
import Account from '../models/account.model.js';
import { connectDB } from '../utils/database.js';

const migrateAccountIds = async () => {
  try {
    console.log('🔄 Starting account_id migration...');
    
    await connectDB();
    console.log('✅ Database connected');

    // First, find all transactions without account_id
    const transactionsWithoutAccountId = await Transaction.find({ account_id: { $exists: false } });
    
    if (transactionsWithoutAccountId.length === 0) {
      console.log('✅ No transactions need migration');
      return;
    }

    console.log(`📊 Found ${transactionsWithoutAccountId.length} transactions without account_id`);

    // Group transactions by account_type
    const transactionsByType = {};
    transactionsWithoutAccountId.forEach(transaction => {
      if (!transactionsByType[transaction.account_type]) {
        transactionsByType[transaction.account_type] = [];
      }
      transactionsByType[transaction.account_type].push(transaction);
    });

    // Create default accounts for each account type found
    const createdAccounts = {};
    
    for (const [accountType, transactions] of Object.entries(transactionsByType)) {
      console.log(`🏦 Creating default ${accountType} account for ${transactions.length} transactions...`);
      
      // Check if a default account already exists
      let defaultAccount = await Account.findOne({ 
        account_name: `Legacy ${accountType.charAt(0).toUpperCase() + accountType.slice(1).replace('_', ' ')} Account`,
        account_type: accountType
      });

      if (!defaultAccount) {
        // Create default account
        defaultAccount = new Account({
          account_id: uuidv4(),
          account_name: `Legacy ${accountType.charAt(0).toUpperCase() + accountType.slice(1).replace('_', ' ')} Account`,
          account_type: accountType,
          bank_name: 'Legacy Import',
          is_active: true,
          opening_balance: 0,
          notes: 'Auto-created account for legacy transactions'
        });
        
        await defaultAccount.save();
        console.log(`✅ Created default account: ${defaultAccount.account_name}`);
      }
      
      createdAccounts[accountType] = defaultAccount;
    }

    // Update transactions with account_id
    let updatedCount = 0;
    
    for (const [accountType, transactions] of Object.entries(transactionsByType)) {
      const defaultAccount = createdAccounts[accountType];
      
      console.log(`🔄 Updating ${transactions.length} ${accountType} transactions...`);
      
      const result = await Transaction.updateMany(
        { 
          account_type: accountType,
          account_id: { $exists: false }
        },
        { 
          $set: { account_id: defaultAccount.account_id }
        }
      );
      
      updatedCount += result.modifiedCount;
      console.log(`✅ Updated ${result.modifiedCount} ${accountType} transactions`);
    }

    console.log(`🎉 Migration completed successfully!`);
    console.log(`📊 Summary:`);
    console.log(`   - Accounts created: ${Object.keys(createdAccounts).length}`);
    console.log(`   - Transactions updated: ${updatedCount}`);
    
    // Calculate balances for created accounts
    console.log('💰 Calculating account balances...');
    for (const [accountType, account] of Object.entries(createdAccounts)) {
      const transactions = await Transaction.find({ account_id: account.account_id });
      const balance = transactions.reduce((sum, transaction) => {
        return sum + (transaction.is_income ? transaction.amount : -transaction.amount);
      }, account.opening_balance || 0);
      
      account.current_balance = balance;
      await account.save();
      
      console.log(`✅ ${account.account_name}: ${balance.toFixed(2)} (${transactions.length} transactions)`);
    }

  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    mongoose.connection.close();
    console.log('📪 Database connection closed');
  }
};

// Run migration if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateAccountIds()
    .then(() => {
      console.log('✅ Migration script completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Migration script failed:', error);
      process.exit(1);
    });
}

export default migrateAccountIds;