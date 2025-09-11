import express from 'express';
import Transaction from '../models/transaction.model.js';
import { validatePagination, validateTransactionFilters } from '../utils/validators.js';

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

    const sortField = pagination.sort_by || 'date';
    const sortOrder = pagination.sort_order === 'asc' ? 1 : -1;
    const sortObj = { [sortField]: sortOrder };

    const skip = (pagination.page - 1) * pagination.limit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find(query)
        .sort(sortObj)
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
    console.error('Transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch transactions: ${error.message}`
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

export default router;