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

    // Update the merchant directly using MongoDB
    const updatedMerchant = await Merchant.findOneAndUpdate(
      { merchant_id: req.params.id },
      {
        ...updates,
        updated_at: new Date()
      },
      { new: true, runValidators: true }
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
      message: 'Merchant updated successfully.'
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

// Upload merchants via CSV/JSON
router.post('/upload', async (req, res) => {
  try {
    const { merchants, format = 'json' } = req.body;

    if (!merchants || !Array.isArray(merchants)) {
      return res.status(400).json({
        success: false,
        message: 'Merchants array is required'
      });
    }

    const validationErrors = [];
    const validMerchants = [];
    const { v4: uuidv4 } = await import('uuid');

    // Validate each merchant
    for (let i = 0; i < merchants.length; i++) {
      const merchant = merchants[i];
      const errors = [];

      if (!merchant.clean_name || typeof merchant.clean_name !== 'string') {
        errors.push('clean_name is required and must be a string');
      }

      if (!merchant.category || typeof merchant.category !== 'string') {
        errors.push('category is required and must be a string');
      }

      if (!merchant.subcategory || typeof merchant.subcategory !== 'string') {
        errors.push('subcategory is required and must be a string');
      }

      // Validate category exists in our fixed categories
      const { isValidCategory, isValidSubcategory } = await import('../config/categories.js');
      if (merchant.category && !isValidCategory(merchant.category)) {
        errors.push(`Invalid category: ${merchant.category}`);
      }

      if (merchant.category && merchant.subcategory && !isValidSubcategory(merchant.category, merchant.subcategory)) {
        errors.push(`Invalid subcategory: ${merchant.subcategory} for category: ${merchant.category}`);
      }

      if (errors.length > 0) {
        validationErrors.push({
          index: i,
          merchant: merchant.clean_name || 'Unknown',
          errors
        });
      } else {
        // Parse arrays from pipe-separated strings if needed
        let originalNames = merchant.original_names || [merchant.clean_name.trim()];
        if (typeof originalNames === 'string') {
          if (originalNames.includes('|')) {
            originalNames = originalNames.split('|').map(name => name.trim()).filter(name => name.length > 0);
          } else {
            originalNames = [originalNames];
          }
        }

        let matchPatterns = merchant.match_patterns || [];
        if (typeof matchPatterns === 'string') {
          if (matchPatterns.includes('|')) {
            matchPatterns = matchPatterns.split('|').map(pattern => pattern.trim()).filter(pattern => pattern.length > 0);
          } else {
            matchPatterns = [matchPatterns];
          }
        }

        // Create valid merchant object
        const merchantData = {
          merchant_id: merchant.merchant_id || uuidv4(),
          clean_name: merchant.clean_name.trim(),
          original_names: originalNames,
          category: merchant.category,
          subcategory: merchant.subcategory,
          confidence_score: merchant.confidence_score || 100,
          user_verified: merchant.user_verified !== undefined ? merchant.user_verified : true,
          classification_method: merchant.classification_method || 'manual',
          match_patterns: matchPatterns,
          merchant_info: merchant.merchant_info || {}
        };

        validMerchants.push(merchantData);
      }
    }

    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors found',
        errors: validationErrors,
        valid_count: validMerchants.length,
        error_count: validationErrors.length
      });
    }

    // Insert valid merchants using upsert to handle duplicates
    const results = {
      created: 0,
      updated: 0,
      errors: []
    };

    for (const merchantData of validMerchants) {
      try {
        const existingMerchant = await Merchant.findOne({
          $or: [
            { merchant_id: merchantData.merchant_id },
            { clean_name: merchantData.clean_name }
          ]
        });

        if (existingMerchant) {
          // Update existing merchant
          await Merchant.findOneAndUpdate(
            { merchant_id: existingMerchant.merchant_id },
            {
              ...merchantData,
              original_names: [...new Set([...existingMerchant.original_names, ...merchantData.original_names])],
              match_patterns: [...new Set([...existingMerchant.match_patterns, ...merchantData.match_patterns])]
            }
          );
          results.updated++;
        } else {
          // Create new merchant
          await Merchant.create(merchantData);
          results.created++;
        }
      } catch (error) {
        results.errors.push({
          merchant: merchantData.clean_name,
          error: error.message
        });
      }
    }

    res.json({
      success: true,
      message: `Merchant upload completed`,
      data: {
        total_processed: validMerchants.length,
        created: results.created,
        updated: results.updated,
        errors: results.errors
      }
    });

  } catch (error) {
    console.error('Merchant upload error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to upload merchants: ${error.message}`
    });
  }
});

// Get actual subcategories used by merchants (for dynamic filter dropdown)
router.get('/subcategories/actual', async (req, res) => {
  try {
    const { category } = req.query;

    const query = category ? { category } : {};

    const subcategories = await Merchant.distinct('subcategory', query);

    res.json({
      success: true,
      data: {
        subcategories: subcategories.sort(),
        category: category || 'all'
      }
    });
  } catch (error) {
    console.error('Actual subcategories fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch actual subcategories: ${error.message}`
    });
  }
});

export default router;