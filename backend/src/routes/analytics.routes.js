import express from 'express';
import analyticsService from '../services/analytics.service.js';
import { validateAnalyticsParams } from '../utils/validators.js';

const router = express.Router();

router.get('/dashboard', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    const dashboardData = await analyticsService.getDashboardData(start_date, end_date);
    
    res.json({
      success: true,
      data: dashboardData
    });
  } catch (error) {
    console.error('Dashboard analytics error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get dashboard data: ${error.message}`
    });
  }
});

router.get('/spending/trends', async (req, res) => {
  try {
    const { start_date, end_date, granularity = 'monthly' } = req.query;
    
    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    
    const trends = await analyticsService.getSpendingTrends(startDate, endDate, granularity);
    
    res.json({
      success: true,
      data: trends
    });
  } catch (error) {
    console.error('Spending trends error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get spending trends: ${error.message}`
    });
  }
});

router.get('/spending/categories', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    
    const breakdown = await analyticsService.getCategoryBreakdown(startDate, endDate);
    
    res.json({
      success: true,
      data: breakdown
    });
  } catch (error) {
    console.error('Category breakdown error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get category breakdown: ${error.message}`
    });
  }
});

router.get('/spending/merchants/top', async (req, res) => {
  try {
    const { start_date, end_date, limit = 10 } = req.query;
    
    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    
    const topMerchants = await analyticsService.getTopMerchants(startDate, endDate, parseInt(limit));
    
    res.json({
      success: true,
      data: topMerchants
    });
  } catch (error) {
    console.error('Top merchants error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get top merchants: ${error.message}`
    });
  }
});

router.get('/comparison/monthly', async (req, res) => {
  try {
    const { date } = req.query;
    const comparisonDate = date ? new Date(date) : new Date();
    
    const comparison = await analyticsService.getMonthlyComparison(comparisonDate);
    
    res.json({
      success: true,
      data: comparison
    });
  } catch (error) {
    console.error('Monthly comparison error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get monthly comparison: ${error.message}`
    });
  }
});

router.get('/insights', async (req, res) => {
  try {
    const insights = await analyticsService.getSpendingInsights();
    
    res.json({
      success: true,
      data: insights
    });
  } catch (error) {
    console.error('Spending insights error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get spending insights: ${error.message}`
    });
  }
});

router.get('/summary/period', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    const [spending, income, categoryBreakdown] = await Promise.all([
      analyticsService.getTotalSpending(startDate, endDate),
      analyticsService.getTotalIncome(startDate, endDate),
      analyticsService.getCategoryBreakdown(startDate, endDate)
    ]);

    const summary = {
      period: {
        start_date: startDate,
        end_date: endDate,
        days: Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24))
      },
      totals: {
        spending: spending.total,
        income: income.total,
        net: income.total - spending.total,
        transaction_count: spending.count + income.count
      },
      averages: {
        daily_spending: spending.total / Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)),
        daily_income: income.total / Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)),
        transaction_amount: (spending.total + income.total) / (spending.count + income.count) || 0
      },
      top_categories: categoryBreakdown.slice(0, 5)
    };

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Period summary error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get period summary: ${error.message}`
    });
  }
});

router.get('/merchants/analysis', async (req, res) => {
  try {
    const { start_date, end_date, category, limit = 20, min_amount = 0 } = req.query;
    
    const startDate = start_date ? new Date(start_date) : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const endDate = end_date ? new Date(end_date) : new Date();
    
    const merchantAnalysis = await analyticsService.getMerchantAnalysis(startDate, endDate, category, parseInt(limit), parseFloat(min_amount));
    
    res.json({
      success: true,
      data: merchantAnalysis
    });
  } catch (error) {
    console.error('Merchant analysis error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get merchant analysis: ${error.message}`
    });
  }
});

router.get('/categories/detailed', async (req, res) => {
  try {
    const { start_date, end_date, include_transfers = false } = req.query;
    
    const startDate = start_date ? new Date(start_date) : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const endDate = end_date ? new Date(end_date) : new Date();
    
    const detailedBreakdown = await analyticsService.getDetailedCategoryBreakdown(startDate, endDate, include_transfers === 'true');
    
    res.json({
      success: true,
      data: detailedBreakdown
    });
  } catch (error) {
    console.error('Detailed category breakdown error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get detailed category breakdown: ${error.message}`
    });
  }
});

router.get('/transactions/filtered', async (req, res) => {
  try {
    const { 
      start_date, 
      end_date, 
      category, 
      subcategory, 
      merchant_id, 
      account_type,
      min_amount,
      max_amount,
      search,
      page = 1,
      limit = 50
    } = req.query;
    
    const filters = {};
    
    if (start_date && end_date) {
      filters.date = { $gte: new Date(start_date), $lte: new Date(end_date) };
    }
    
    if (category) filters.category = category;
    if (subcategory) filters.subcategory = subcategory;
    if (merchant_id) filters.merchant_id = merchant_id;
    if (account_type) filters.account_type = account_type;
    
    if (min_amount || max_amount) {
      filters.amount = {};
      if (min_amount) filters.amount.$gte = -Math.abs(parseFloat(max_amount) || Infinity);
      if (max_amount) filters.amount.$lte = -Math.abs(parseFloat(min_amount) || 0);
    }
    
    if (search) {
      filters.$or = [
        { cleaned_description: { $regex: search, $options: 'i' } },
        { original_description: { $regex: search, $options: 'i' } }
      ];
    }
    
    const filteredTransactions = await analyticsService.getFilteredTransactions(
      filters, 
      parseInt(page), 
      parseInt(limit)
    );
    
    res.json({
      success: true,
      data: filteredTransactions
    });
  } catch (error) {
    console.error('Filtered transactions error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get filtered transactions: ${error.message}`
    });
  }
});

router.get('/spending/by-payee', async (req, res) => {
  try {
    const { start_date, end_date, limit = 25, category } = req.query;
    
    const startDate = start_date ? new Date(start_date) : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const endDate = end_date ? new Date(end_date) : new Date();
    
    const payeeAnalysis = await analyticsService.getSpendingByPayee(startDate, endDate, parseInt(limit), category);
    
    res.json({
      success: true,
      data: payeeAnalysis
    });
  } catch (error) {
    console.error('Spending by payee error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get spending by payee: ${error.message}`
    });
  }
});

router.get('/overview/comprehensive', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    const startDate = start_date ? new Date(start_date) : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const endDate = end_date ? new Date(end_date) : new Date();
    
    const overview = await analyticsService.getComprehensiveOverview(startDate, endDate);
    
    res.json({
      success: true,
      data: overview
    });
  } catch (error) {
    console.error('Comprehensive overview error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get comprehensive overview: ${error.message}`
    });
  }
});

router.get('/export/data', async (req, res) => {
  try {
    const { start_date, end_date, format = 'json' } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const dashboardData = await analyticsService.getDashboardData(start_date, end_date);

    if (format === 'csv') {
      const csvData = this.convertToCSV(dashboardData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="analytics-export.csv"');
      return res.send(csvData);
    }

    res.json({
      success: true,
      data: dashboardData,
      export_format: format,
      exported_at: new Date()
    });
  } catch (error) {
    console.error('Data export error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to export data: ${error.message}`
    });
  }
});

router.get('/cash-flow', async (req, res) => {
  try {
    const { start_date, end_date, granularity = 'monthly' } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    const cashFlowData = await analyticsService.getCashFlowAnalysis(startDate, endDate, granularity);

    res.json({
      success: true,
      data: cashFlowData
    });
  } catch (error) {
    console.error('Cash flow analysis error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get cash flow analysis: ${error.message}`
    });
  }
});

router.get('/heatmap', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    const heatmapData = await analyticsService.getSpendingHeatmap(startDate, endDate);

    res.json({
      success: true,
      data: heatmapData
    });
  } catch (error) {
    console.error('Spending heatmap error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get spending heatmap: ${error.message}`
    });
  }
});

router.get('/goals', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    const goalData = await analyticsService.getGoalTracking(startDate, endDate);

    res.json({
      success: true,
      data: goalData
    });
  } catch (error) {
    console.error('Goal tracking error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get goal tracking: ${error.message}`
    });
  }
});

router.get('/sankey', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required'
      });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    const sankeyData = await analyticsService.getSankeyDiagramData(startDate, endDate);

    res.json({
      success: true,
      data: sankeyData
    });
  } catch (error) {
    console.error('Sankey diagram error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get sankey diagram data: ${error.message}`
    });
  }
});

function convertToCSV(data) {
  const csvRows = [];
  
  csvRows.push('Type,Category,Amount,Count');
  
  data.category_breakdown.forEach(category => {
    csvRows.push(`Category,${category.category},${category.amount},${category.transaction_count}`);
    category.subcategories.forEach(sub => {
      csvRows.push(`Subcategory,${sub.name},${sub.amount},${sub.transaction_count}`);
    });
  });
  
  csvRows.push(`Total Spending,,${data.total_spending},`);
  csvRows.push(`Total Income,,${data.total_income},`);
  csvRows.push(`Net Change,,${data.net_change},`);
  
  return csvRows.join('\n');
}

export default router;