import express from 'express';
import Transaction from '../models/transaction.model.js';
import Account from '../models/account.model.js';
import { validatePagination, validateTransactionFilters } from '../utils/validators.js';
import { CATEGORIES, getAllCategories, getSubcategoriesForCategory } from '../config/categories.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    // Separate pagination and filter parameters
    const { page, limit, sort_by, sort_order, ...filterParams } = req.query;
    const paginationParams = { page, limit, sort_by, sort_order };
    
    console.log('📊 Pagination params:', paginationParams);
    console.log('🔍 Filter params:', filterParams);
    
    const pagination = validatePagination(paginationParams);
    const filters = validateTransactionFilters(filterParams);
    
    const query = {};
    
    if (filters.start_date && filters.end_date) {
      query.date = {
        $gte: new Date(filters.start_date),
        $lte: new Date(filters.end_date)
      };
    }
    
    if (filters.category) {
      query.category = filters.category;
    }
    
    if (filters.subcategory) {
      query.subcategory = filters.subcategory;
    }
    
    if (filters.merchant) {
      query.merchant_id = filters.merchant;
    }
    
    if (filters.account) {
      query.account_id = filters.account;
    }
    
    if (filters.amount_min !== undefined || filters.amount_max !== undefined) {
      query.amount = {};
      if (filters.amount_min !== undefined) {
        query.amount.$gte = filters.amount_min;
      }
      if (filters.amount_max !== undefined) {
        query.amount.$lte = filters.amount_max;
      }
    }
    
    if (filters.is_income !== undefined) {
      query.is_income = filters.is_income;
    }
    
    if (filters.is_recurring !== undefined) {
      query.is_recurring = filters.is_recurring;
    }
    
    // Add search functionality
    if (filters.search) {
      query.$or = [
        { original_description: new RegExp(filters.search, 'i') },
        { cleaned_description: new RegExp(filters.search, 'i') }
      ];
    }

    const sortField = pagination.sort_by || 'date';
    const sortOrder = pagination.sort_order === 'asc' ? 1 : -1;
    const sortObj = { [sortField]: sortOrder };

    const skip = (pagination.page - 1) * pagination.limit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.aggregate([
        { $match: query },
        { $sort: sortObj },
        { $skip: skip },
        { $limit: pagination.limit },
        {
          $lookup: {
            from: 'accounts',
            localField: 'account_id',
            foreignField: 'account_id',
            as: 'account'
          }
        },
        {
          $addFields: {
            account_name: { $arrayElemAt: ['$account.account_name', 0] },
            bank_name: { $arrayElemAt: ['$account.bank_name', 0] }
          }
        },
        { $unset: 'account' }
      ]),
      Transaction.countDocuments(query)
    ]);

    const totalPages = Math.ceil(totalCount / pagination.limit);

    res.json({
      success: true,
      data: transactions,
      pagination: {
        current_page: pagination.page,
        total_pages: totalPages,
        total_count: totalCount,
        per_page: pagination.limit
      }
    });
  } catch (error) {
    console.error('Transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch transactions: ${error.message}`
    });
  }
});

// Bulk update transactions
router.put('/bulk/category', async (req, res) => {
  try {
    const { transaction_ids, category, subcategory } = req.body;
    
    if (!transaction_ids || !Array.isArray(transaction_ids) || transaction_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Transaction IDs array is required'
      });
    }
    
    if (!category || !subcategory) {
      return res.status(400).json({
        success: false,
        message: 'Category and subcategory are required'
      });
    }

    const updateResult = await Transaction.updateMany(
      { transaction_id: { $in: transaction_ids } },
      { 
        category,
        subcategory,
        updated_at: new Date()
      }
    );

    res.json({
      success: true,
      data: {
        matched_count: updateResult.matchedCount,
        modified_count: updateResult.modifiedCount
      },
      message: `Successfully updated ${updateResult.modifiedCount} transactions`
    });
  } catch (error) {
    console.error('Bulk transaction update error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update transactions: ${error.message}`
    });
  }
});

// Bulk update transaction descriptions
router.put('/bulk/description', async (req, res) => {
  try {
    const { transaction_ids, cleaned_description } = req.body;
    
    if (!transaction_ids || !Array.isArray(transaction_ids) || transaction_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Transaction IDs array is required'
      });
    }
    
    if (!cleaned_description) {
      return res.status(400).json({
        success: false,
        message: 'Cleaned description is required'
      });
    }

    const updateResult = await Transaction.updateMany(
      { transaction_id: { $in: transaction_ids } },
      { 
        cleaned_description,
        updated_at: new Date()
      }
    );

    res.json({
      success: true,
      data: {
        matched_count: updateResult.matchedCount,
        modified_count: updateResult.modifiedCount
      },
      message: `Successfully updated descriptions for ${updateResult.modifiedCount} transactions`
    });
  } catch (error) {
    console.error('Bulk description update error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update transaction descriptions: ${error.message}`
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ 
      transaction_id: req.params.id 
    }).lean();

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      data: transaction
    });
  } catch (error) {
    console.error('Transaction fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch transaction: ${error.message}`
    });
  }
});

// Update individual transaction (general endpoint)
router.put('/:id', async (req, res) => {
  try {
    const allowedFields = ['cleaned_description', 'category', 'subcategory'];
    const updateData = {};

    // Only allow specific fields to be updated
    Object.keys(req.body).forEach(key => {
      if (allowedFields.includes(key)) {
        updateData[key] = req.body[key];
      }
    });

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    // Add timestamp
    updateData.updated_at = new Date();

    const transaction = await Transaction.findOneAndUpdate(
      { transaction_id: req.params.id },
      updateData,
      { new: true }
    );

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      data: transaction,
      message: 'Transaction updated successfully'
    });
  } catch (error) {
    console.error('Transaction update error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update transaction: ${error.message}`
    });
  }
});

router.put('/:id/category', async (req, res) => {
  try {
    const { category, subcategory } = req.body;

    if (!category || !subcategory) {
      return res.status(400).json({
        success: false,
        message: 'Category and subcategory are required'
      });
    }

    const transaction = await Transaction.findOneAndUpdate(
      { transaction_id: req.params.id },
      {
        category,
        subcategory,
        updated_at: new Date()
      },
      { new: true }
    ).populate('merchant_id');

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      data: transaction,
      message: 'Transaction category updated successfully'
    });
  } catch (error) {
    console.error('Transaction update error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update transaction: ${error.message}`
    });
  }
});

router.get('/search/:term', async (req, res) => {
  try {
    const searchTerm = req.params.term;
    const pagination = validatePagination(req.query);
    
    const query = {
      $or: [
        { original_description: new RegExp(searchTerm, 'i') },
        { cleaned_description: new RegExp(searchTerm, 'i') }
      ]
    };

    const skip = (pagination.page - 1) * pagination.limit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find(query)
        .populate('merchant_id')
        .sort({ date: -1 })
        .skip(skip)
        .limit(pagination.limit)
        .lean(),
      Transaction.countDocuments(query)
    ]);

    const totalPages = Math.ceil(totalCount / pagination.limit);

    res.json({
      success: true,
      data: transactions,
      pagination: {
        current_page: pagination.page,
        total_pages: totalPages,
        total_count: totalCount,
        per_page: pagination.limit
      }
    });
  } catch (error) {
    console.error('Transaction search error:', error);
    res.status(500).json({
      success: false,
      message: `Search failed: ${error.message}`
    });
  }
});

router.get('/recurring/all', async (req, res) => {
  try {
    const pagination = validatePagination(req.query);
    const skip = (pagination.page - 1) * pagination.limit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find({ is_recurring: true })
        .populate('merchant_id')
        .sort({ date: -1 })
        .skip(skip)
        .limit(pagination.limit)
        .lean(),
      Transaction.countDocuments({ is_recurring: true })
    ]);

    const totalPages = Math.ceil(totalCount / pagination.limit);

    res.json({
      success: true,
      data: transactions,
      pagination: {
        current_page: pagination.page,
        total_pages: totalPages,
        total_count: totalCount,
        per_page: pagination.limit
      }
    });
  } catch (error) {
    console.error('Recurring transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch recurring transactions: ${error.message}`
    });
  }
});

router.get('/anomalies/all', async (req, res) => {
  try {
    const { severity = ['medium', 'high'] } = req.query;
    const severityArray = Array.isArray(severity) ? severity : [severity];
    const pagination = validatePagination(req.query);
    
    const query = {
      'anomaly_flags.severity': { $in: severityArray }
    };

    const skip = (pagination.page - 1) * pagination.limit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find(query)
        .populate('merchant_id')
        .sort({ date: -1 })
        .skip(skip)
        .limit(pagination.limit)
        .lean(),
      Transaction.countDocuments(query)
    ]);

    const totalPages = Math.ceil(totalCount / pagination.limit);

    res.json({
      success: true,
      data: transactions.map(transaction => ({
        transaction,
        flags: transaction.anomaly_flags.filter(flag => severityArray.includes(flag.severity))
      })),
      pagination: {
        current_page: pagination.page,
        total_pages: totalPages,
        total_count: totalCount,
        per_page: pagination.limit
      }
    });
  } catch (error) {
    console.error('Anomaly transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch anomaly transactions: ${error.message}`
    });
  }
});

// Delete all transactions
router.delete('/all', async (req, res) => {
  try {
    const result = await Transaction.deleteMany({});

    res.json({
      success: true,
      message: `Successfully deleted ${result.deletedCount} transactions`,
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    console.error('Delete all transactions error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to delete transactions: ${error.message}`
    });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findOneAndDelete({
      transaction_id: req.params.id
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    console.error('Transaction delete error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to delete transaction: ${error.message}`
    });
  }
});

// Get filter options for dropdowns
router.get('/filters/options', async (req, res) => {
  try {
    const [categories, accounts] = await Promise.all([
      Transaction.distinct('category'),
      Transaction.aggregate([
        {
          $lookup: {
            from: 'accounts',
            localField: 'account_id', 
            foreignField: 'account_id',
            as: 'account'
          }
        },
        {
          $group: {
            _id: {
              account_id: '$account_id',
              account_name: { $arrayElemAt: ['$account.account_name', 0] },
              account_type: '$account_type'
            }
          }
        },
        {
          $project: {
            _id: 0,
            account_id: '$_id.account_id',
            account_name: '$_id.account_name',
            account_type: '$_id.account_type'
          }
        }
      ])
    ]);

    res.json({
      success: true,
      data: {
        categories: categories.sort(),
        accounts: accounts
      }
    });
  } catch (error) {
    console.error('Filter options fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch filter options: ${error.message}`
    });
  }
});

// Get fixed categories and subcategories
router.get('/categories/fixed', async (req, res) => {
  try {
    const categories = getAllCategories();
    const categoriesWithSubcategories = categories.map(category => ({
      category,
      subcategories: getSubcategoriesForCategory(category)
    }));

    res.json({
      success: true,
      data: {
        categories: categoriesWithSubcategories
      }
    });
  } catch (error) {
    console.error('Fixed categories fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch categories: ${error.message}`
    });
  }
});

export default router;