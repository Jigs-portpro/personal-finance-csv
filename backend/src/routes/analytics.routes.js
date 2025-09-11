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