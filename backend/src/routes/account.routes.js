import express from 'express';
import Joi from 'joi';
import Account from '../models/account.model.js';

const router = express.Router();

const accountValidation = Joi.object({
  account_name: Joi.string().trim().max(100).required(),
  account_type: Joi.string().valid('checking', 'savings', 'credit_card', 'investment').required(),
  bank_name: Joi.string().trim().max(100).required(),
  last_four: Joi.string().pattern(/^\d{4}$/).allow('').optional(),
  opening_balance: Joi.number().default(0),
  notes: Joi.string().trim().max(500).allow('').optional()
});

const accountUpdateValidation = Joi.object({
  account_name: Joi.string().trim().max(100).optional(),
  bank_name: Joi.string().trim().max(100).optional(),
  last_four: Joi.string().pattern(/^\d{4}$/).optional(),
  current_balance: Joi.number().optional(),
  notes: Joi.string().trim().max(500).optional(),
  is_active: Joi.boolean().optional()
});

router.post('/', async (req, res) => {
  try {
    const { error, value } = accountValidation.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        details: error.details
      });
    }

    const existingAccount = await Account.findOne({
      account_name: value.account_name,
      bank_name: value.bank_name,
      is_active: true
    });

    if (existingAccount) {
      return res.status(409).json({
        success: false,
        message: 'Account with this name already exists for this bank'
      });
    }

    const account = new Account(value);
    await account.save();

    res.status(201).json({
      success: true,
      data: account,
      message: 'Account created successfully'
    });
  } catch (error) {
    console.error('Error creating account:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

router.get('/', async (req, res) => {
  try {
    const { type, bank, active = 'true' } = req.query;
    
    let query = {};
    if (active === 'true') query.is_active = true;
    if (type) query.account_type = type;
    if (bank) query.bank_name = { $regex: new RegExp(bank, 'i') };

    const accounts = await Account.find(query).sort({ account_type: 1, account_name: 1 });

    res.json({
      success: true,
      data: accounts
    });
  } catch (error) {
    console.error('Error fetching accounts:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

router.get('/:accountId', async (req, res) => {
  try {
    const account = await Account.findOne({ account_id: req.params.accountId });
    
    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    res.json({
      success: true,
      data: account
    });
  } catch (error) {
    console.error('Error fetching account:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

router.put('/:accountId', async (req, res) => {
  try {
    const { error, value } = accountUpdateValidation.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        details: error.details
      });
    }

    const account = await Account.findOneAndUpdate(
      { account_id: req.params.accountId },
      value,
      { new: true, runValidators: true }
    );

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    res.json({
      success: true,
      data: account,
      message: 'Account updated successfully'
    });
  } catch (error) {
    console.error('Error updating account:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

router.delete('/:accountId', async (req, res) => {
  try {
    const account = await Account.findOneAndUpdate(
      { account_id: req.params.accountId },
      { is_active: false },
      { new: true }
    );

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    res.json({
      success: true,
      message: 'Account deactivated successfully'
    });
  } catch (error) {
    console.error('Error deactivating account:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

router.get('/:accountId/balance', async (req, res) => {
  try {
    const Transaction = (await import('../models/transaction.model.js')).default;
    
    const account = await Account.findOne({ account_id: req.params.accountId });
    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    const transactions = await Transaction.find({ account_id: req.params.accountId });
    const calculatedBalance = transactions.reduce((sum, transaction) => {
      return sum + (transaction.is_income ? transaction.amount : -transaction.amount);
    }, account.opening_balance || 0);

    if (Math.abs(calculatedBalance - (account.current_balance || 0)) > 0.01) {
      account.current_balance = calculatedBalance;
      await account.save();
    }

    res.json({
      success: true,
      data: {
        account_id: account.account_id,
        account_name: account.account_name,
        opening_balance: account.opening_balance || 0,
        current_balance: calculatedBalance,
        transaction_count: transactions.length
      }
    });
  } catch (error) {
    console.error('Error calculating account balance:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;