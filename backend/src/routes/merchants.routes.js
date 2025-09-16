import express from 'express';
import Merchant from '../models/merchant.model.js';
import Transaction from '../models/transaction.model.js';
import categorizationService from '../services/improvedCategorization.service.js';
import { validatePagination, validateMerchantUpdate } from '../utils/validators.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const pagination = validatePagination(req.query);
    const { category, confidence_min, user_verified, search } = req.query;
    
    const query = {};
    
    if (category) {
      query.category = category;
    }
    
    if (confidence_min !== undefined) {
      query.confidence_score = { $gte: parseInt(confidence_min) };
    }
    
    if (user_verified !== undefined) {
      query.user_verified = user_verified === 'true';
    }
    
    if (search) {
      query.$or = [
        { clean_name: new RegExp(search, 'i') },
        { original_names: new RegExp(search, 'i') }
      ];
    }

    const sortField = pagination.sort_by || 'created_at';
    const sortOrder = pagination.sort_order === 'asc' ? 1 : -1;
    const sortObj = { [sortField]: sortOrder };

    const skip = (pagination.page - 1) * pagination.limit;

    const [merchants, totalCount] = await Promise.all([
      Merchant.find(query)
        .sort(sortObj)
        .skip(skip)
        .limit(pagination.limit)
        .lean(),
      Merchant.countDocuments(query)
    ]);

    const totalPages = Math.ceil(totalCount / pagination.limit);

    res.json({
      success: true,
      data: merchants,
      pagination: {
        current_page: pagination.page,
        total_pages: totalPages,
        total_count: totalCount,
        per_page: pagination.limit
      }
    });
  } catch (error) {
    console.error('Merchants fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch merchants: ${error.message}`
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const merchant = await Merchant.findOne({
      merchant_id: req.params.id
    }).lean();

    if (!merchant) {
      return res.status(404).json({
        success: false,
        message: 'Merchant not found'
      });
    }

    res.json({
      success: true,
      data: merchant
    });
  } catch (error) {
    console.error('Merchant fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch merchant: ${error.message}`
    });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const updates = validateMerchantUpdate(req.body);
    
    const updatedMerchant = await categorizationService.updateMerchantFromUserFeedback(
      req.params.id,
      updates
    );

    if (!updatedMerchant) {
      return res.status(404).json({
        success: false,
        message: 'Merchant not found'
      });
    }

    res.json({
      success: true,
      data: updatedMerchant,
      message: 'Merchant updated successfully. Associated transactions have been recategorized.'
    });
  } catch (error) {
    console.error('Merchant update error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update merchant: ${error.message}`
    });
  }
});

router.get('/:id/transactions', async (req, res) => {
  try {
    const pagination = validatePagination(req.query);
    const merchantId = req.params.id;
    
    const query = { merchant_id: merchantId };

    const skip = (pagination.page - 1) * pagination.limit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find(query)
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
    console.error('Merchant transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch merchant transactions: ${error.message}`
    });
  }
});

router.get('/categories/stats', async (req, res) => {
  try {
    const stats = await categorizationService.getCategoryStats();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Category stats error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get category stats: ${error.message}`
    });
  }
});

router.get('/confidence/low', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const lowConfidenceTransactions = await categorizationService.getLowConfidenceTransactions(parseInt(limit));
    
    res.json({
      success: true,
      data: lowConfidenceTransactions
    });
  } catch (error) {
    console.error('Low confidence transactions error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get low confidence transactions: ${error.message}`
    });
  }
});

router.post('/recategorize/:id', async (req, res) => {
  try {
    const merchantId = req.params.id;
    
    const merchant = await Merchant.findOne({ merchant_id: merchantId });
    if (!merchant) {
      return res.status(404).json({
        success: false,
        message: 'Merchant not found'
      });
    }

    const categorization = await categorizationService.identifyMerchant(
      merchant.clean_name
    );

    await categorizationService.updateMerchantFromUserFeedback(merchantId, {
      category: categorization.category,
      subcategory: categorization.subcategory,
      confidence_score: categorization.confidence
    });

    res.json({
      success: true,
      message: 'Merchant recategorized successfully',
      data: {
        category: categorization.category,
        subcategory: categorization.subcategory,
        confidence: categorization.confidence
      }
    });
  } catch (error) {
    console.error('Merchant recategorization error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to recategorize merchant: ${error.message}`
    });
  }
});

router.post('/merge', async (req, res) => {
  try {
    const { primary_id, secondary_ids } = req.body;

    if (!primary_id || !secondary_ids || !Array.isArray(secondary_ids)) {
      return res.status(400).json({
        success: false,
        message: 'primary_id and secondary_ids array are required'
      });
    }

    const primaryMerchant = await Merchant.findOne({ merchant_id: primary_id });
    if (!primaryMerchant) {
      return res.status(404).json({
        success: false,
        message: 'Primary merchant not found'
      });
    }

    const secondaryMerchants = await Merchant.find({
      merchant_id: { $in: secondary_ids }
    });

    // Merge original names and patterns
    const allOriginalNames = new Set(primaryMerchant.original_names);
    const allPatterns = new Set(primaryMerchant.match_patterns);

    secondaryMerchants.forEach(merchant => {
      merchant.original_names.forEach(name => allOriginalNames.add(name));
      merchant.match_patterns.forEach(pattern => allPatterns.add(pattern));
      allOriginalNames.add(merchant.clean_name);
    });

    // Update primary merchant
    primaryMerchant.original_names = Array.from(allOriginalNames);
    primaryMerchant.match_patterns = Array.from(allPatterns);
    primaryMerchant.user_verified = true;
    await primaryMerchant.save();

    // Update all transactions to use primary merchant
    await Transaction.updateMany(
      { merchant_id: { $in: secondary_ids } },
      { merchant_id: primary_id }
    );

    // Delete secondary merchants
    await Merchant.deleteMany({
      merchant_id: { $in: secondary_ids }
    });

    res.json({
      success: true,
      data: primaryMerchant,
      message: `Merged ${secondaryMerchants.length} merchants into ${primaryMerchant.clean_name}`
    });
  } catch (error) {
    console.error('Merge merchants error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to merge merchants: ${error.message}`
    });
  }
});

// Delete all merchants
router.delete('/all', async (req, res) => {
  try {
    const result = await Merchant.deleteMany({});

    // Reset all transactions to remove merchant references
    await Transaction.updateMany(
      { merchant_id: { $exists: true } },
      {
        $unset: { merchant_id: "" },
        category: 'Other',
        subcategory: 'Miscellaneous'
      }
    );

    res.json({
      success: true,
      message: `Successfully deleted ${result.deletedCount} merchants and reset associated transactions`,
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    console.error('Delete all merchants error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to delete merchants: ${error.message}`
    });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const merchant = await Merchant.findOneAndDelete({
      merchant_id: req.params.id
    });

    if (!merchant) {
      return res.status(404).json({
        success: false,
        message: 'Merchant not found'
      });
    }

    await Transaction.updateMany(
      { merchant_id: req.params.id },
      {
        $unset: { merchant_id: "" },
        category: 'Other',
        subcategory: 'Miscellaneous'
      }
    );

    res.json({
      success: true,
      message: 'Merchant deleted successfully. Associated transactions have been reset.'
    });
  } catch (error) {
    console.error('Merchant delete error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to delete merchant: ${error.message}`
    });
  }
});

export default router;