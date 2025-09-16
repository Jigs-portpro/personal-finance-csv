import Transaction from '../models/transaction.model.js';
import Subscription from '../models/subscription.model.js';
import Merchant from '../models/merchant.model.js';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfDay, endOfDay, 
         subMonths, subWeeks, subDays, format, differenceInDays } from 'date-fns';

class AnalyticsService {
  constructor() {
    this.defaultDateRange = 90; // 90 days
  }

  async getDashboardData(startDate, endDate) {
    try {
      const start = startDate ? new Date(startDate) : subDays(new Date(), this.defaultDateRange);
      const end = endDate ? new Date(endDate) : new Date();

      const [
        spendingData,
        incomeData,
        categoryBreakdown,
        spendingTrends,
        recentTransactions,
        activeSubscriptions,
        anomalies
      ] = await Promise.all([
        this.getTotalSpending(start, end),
        this.getTotalIncome(start, end),
        this.getCategoryBreakdown(start, end),
        this.getSpendingTrends(start, end),
        this.getRecentTransactions(10),
        this.getActiveSubscriptions(),
        this.getAnomalies(start, end)
      ]);

      return {
        total_spending: spendingData.total,
        total_income: incomeData.total,
        net_change: incomeData.total - spendingData.total,
        spending_trends: spendingTrends,
        category_breakdown: categoryBreakdown,
        recent_transactions: recentTransactions,
        active_subscriptions: activeSubscriptions,
        anomalies: anomalies,
        period: {
          start_date: start,
          end_date: end,
          days: differenceInDays(end, start)
        }
      };
    } catch (error) {
      console.error('Dashboard data error:', error);
      throw error;
    }
  }

  async getTotalSpending(startDate, endDate) {
    const result = await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate },
          is_income: false
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: { $abs: '$amount' } },
          count: { $sum: 1 },
          average: { $avg: { $abs: '$amount' } }
        }
      }
    ]);

    return result[0] || { total: 0, count: 0, average: 0 };
  }

  async getTotalIncome(startDate, endDate) {
    const result = await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate },
          is_income: true,
          category: { $ne: 'Transfers' }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
          count: { $sum: 1 },
          average: { $avg: '$amount' }
        }
      }
    ]);

    return result[0] || { total: 0, count: 0, average: 0 };
  }

  async getCategoryBreakdown(startDate, endDate) {
    const results = await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate },
          is_income: false
        }
      },
      {
        $group: {
          _id: {
            category: '$category',
            subcategory: '$subcategory'
          },
          amount: { $sum: { $abs: '$amount' } },
          transaction_count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.category',
          total_amount: { $sum: '$amount' },
          transaction_count: { $sum: '$transaction_count' },
          subcategories: {
            $push: {
              name: '$_id.subcategory',
              amount: '$amount',
              transaction_count: '$transaction_count'
            }
          }
        }
      },
      { $sort: { total_amount: -1 } }
    ]);

    const totalSpending = results.reduce((sum, cat) => sum + cat.total_amount, 0);

    return results.map(category => ({
      category: category._id,
      amount: Math.round(category.total_amount * 100) / 100,
      percentage: totalSpending > 0 ? Math.round((category.total_amount / totalSpending) * 100 * 100) / 100 : 0,
      transaction_count: category.transaction_count,
      subcategories: category.subcategories
        .sort((a, b) => b.amount - a.amount)
        .map(sub => ({
          name: sub.name,
          amount: Math.round(sub.amount * 100) / 100,
          percentage: category.total_amount > 0 ? Math.round((sub.amount / category.total_amount) * 100 * 100) / 100 : 0,
          transaction_count: sub.transaction_count
        }))
    }));
  }

  async getSpendingTrends(startDate, endDate, granularity = 'weekly') {
    let groupStage;
    let sortStage = { '_id.year': 1, '_id.month': 1 };

    switch (granularity) {
      case 'daily':
        groupStage = {
          year: { $year: '$date' },
          month: { $month: '$date' },
          day: { $dayOfMonth: '$date' }
        };
        sortStage = { '_id.year': 1, '_id.month': 1, '_id.day': 1 };
        break;
      
      case 'weekly':
        groupStage = {
          year: { $year: '$date' },
          week: { $week: '$date' }
        };
        sortStage = { '_id.year': 1, '_id.week': 1 };
        break;
      
      case 'monthly':
        groupStage = {
          year: { $year: '$date' },
          month: { $month: '$date' }
        };
        break;
      
      default:
        groupStage = {
          year: { $year: '$date' },
          month: { $month: '$date' }
        };
    }

    const results = await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: groupStage,
          spending: { 
            $sum: { 
              $cond: [{ $eq: ['$is_income', false] }, { $abs: '$amount' }, 0] 
            }
          },
          income: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$is_income', true] }, { $ne: ['$category', 'Transfers'] }] },
                '$amount',
                0
              ]
            }
          },
          net: {
            $sum: {
              $cond: [
                { $ne: ['$category', 'Transfers'] },
                {
                  $cond: [{ $eq: ['$is_income', true] }, '$amount', { $multiply: ['$amount', -1] }]
                },
                0
              ]
            }
          },
          transaction_count: { $sum: 1 }
        }
      },
      { $sort: sortStage }
    ]);

    return results.map((item, index, array) => {
      const prevItem = array[index - 1];
      const spendingChange = prevItem ? 
        ((item.spending - prevItem.spending) / prevItem.spending) * 100 : 0;

      return {
        period: this.formatPeriodLabel(item._id, granularity),
        spending: Math.round(item.spending * 100) / 100,
        income: Math.round(item.income * 100) / 100,
        net: Math.round(item.net * 100) / 100,
        transaction_count: item.transaction_count,
        spending_change_percentage: Math.round(spendingChange * 100) / 100
      };
    });
  }

  formatPeriodLabel(period, granularity) {
    switch (granularity) {
      case 'daily':
        return `${period.year}-${String(period.month).padStart(2, '0')}-${String(period.day).padStart(2, '0')}`;
      case 'weekly':
        return `${period.year} Week ${period.week}`;
      case 'monthly':
        return `${period.year}-${String(period.month).padStart(2, '0')}`;
      default:
        return `${period.year}-${String(period.month).padStart(2, '0')}`;
    }
  }

  async getRecentTransactions(limit = 10) {
    return await Transaction.find({})
      .sort({ date: -1 })
      .limit(limit)
      .lean();
  }

  async getActiveSubscriptions() {
    const subscriptions = await Subscription.find({ is_active: true })
      .sort({ amount: -1 })
      .lean();

    const totalMonthlySpending = subscriptions.reduce((total, sub) => {
      let monthlyAmount = sub.amount;
      
      switch (sub.frequency) {
        case 'daily':
          monthlyAmount = sub.amount * 30;
          break;
        case 'weekly':
          monthlyAmount = sub.amount * 4.33;
          break;
        case 'quarterly':
          monthlyAmount = sub.amount / 3;
          break;
        case 'yearly':
          monthlyAmount = sub.amount / 12;
          break;
      }
      
      return total + monthlyAmount;
    }, 0);

    return {
      subscriptions,
      total_monthly_cost: Math.round(totalMonthlySpending * 100) / 100,
      count: subscriptions.length
    };
  }

  async getAnomalies(startDate, endDate, severities = ['medium', 'high']) {
    const transactions = await Transaction.find({
      date: { $gte: startDate, $lte: endDate },
      'anomaly_flags.severity': { $in: severities }
    }).sort({ date: -1 }).limit(20).lean();

    return transactions.map(transaction => ({
      transaction,
      flags: transaction.anomaly_flags.filter(flag => severities.includes(flag.severity))
    }));
  }

  async getMonthlyComparison(currentDate = new Date()) {
    const currentMonthStart = startOfMonth(currentDate);
    const currentMonthEnd = endOfMonth(currentDate);
    const previousMonthStart = startOfMonth(subMonths(currentDate, 1));
    const previousMonthEnd = endOfMonth(subMonths(currentDate, 1));

    const [currentMonth, previousMonth] = await Promise.all([
      this.getSpendingByCategories(currentMonthStart, currentMonthEnd),
      this.getSpendingByCategories(previousMonthStart, previousMonthEnd)
    ]);

    const comparison = currentMonth.map(currentCat => {
      const previousCat = previousMonth.find(p => p.category === currentCat.category);
      const previousAmount = previousCat ? previousCat.amount : 0;
      const change = previousAmount > 0 ? ((currentCat.amount - previousAmount) / previousAmount) * 100 : 0;

      return {
        category: currentCat.category,
        current_amount: currentCat.amount,
        previous_amount: previousAmount,
        change_amount: currentCat.amount - previousAmount,
        change_percentage: Math.round(change * 100) / 100
      };
    });

    return comparison.sort((a, b) => Math.abs(b.change_percentage) - Math.abs(a.change_percentage));
  }

  async getSpendingByCategories(startDate, endDate) {
    return await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate },
          is_income: false
        }
      },
      {
        $group: {
          _id: '$category',
          amount: { $sum: { $abs: '$amount' } },
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          category: '$_id',
          amount: { $round: ['$amount', 2] },
          count: 1,
          _id: 0
        }
      },
      { $sort: { amount: -1 } }
    ]);
  }

  async getTopMerchants(startDate, endDate, limit = 10) {
    return await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate },
          merchant_id: { $exists: true },
          is_income: false
        }
      },
      {
        $group: {
          _id: '$merchant_id',
          total_spent: { $sum: { $abs: '$amount' } },
          transaction_count: { $sum: 1 },
          avg_transaction: { $avg: { $abs: '$amount' } }
        }
      },
      { $sort: { total_spent: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'merchants',
          localField: '_id',
          foreignField: 'merchant_id',
          as: 'merchant_info'
        }
      },
      {
        $project: {
          merchant_id: '$_id',
          merchant_name: { $arrayElemAt: ['$merchant_info.clean_name', 0] },
          category: { $arrayElemAt: ['$merchant_info.category', 0] },
          total_spent: { $round: ['$total_spent', 2] },
          transaction_count: 1,
          avg_transaction: { $round: ['$avg_transaction', 2] },
          _id: 0
        }
      }
    ]);
  }

  async getSpendingInsights(userId = null) {
    const endDate = new Date();
    const startDate = subDays(endDate, this.defaultDateRange);

    try {
      const [
        categoryTrends,
        unusualSpending,
        savingsOpportunities,
        budgetRecommendations
      ] = await Promise.all([
        this.analyzeCategoryTrends(startDate, endDate),
        this.identifyUnusualSpending(startDate, endDate),
        this.identifySavingsOpportunities(),
        this.generateBudgetRecommendations(startDate, endDate)
      ]);

      return {
        category_trends: categoryTrends,
        unusual_spending: unusualSpending,
        savings_opportunities: savingsOpportunities,
        budget_recommendations: budgetRecommendations,
        generated_at: new Date()
      };
    } catch (error) {
      console.error('Spending insights error:', error);
      throw error;
    }
  }

  async analyzeCategoryTrends(startDate, endDate) {
    const monthlyTrends = await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate },
          is_income: false
        }
      },
      {
        $group: {
          _id: {
            category: '$category',
            month: { $month: '$date' },
            year: { $year: '$date' }
          },
          amount: { $sum: { $abs: '$amount' } }
        }
      },
      {
        $group: {
          _id: '$_id.category',
          monthly_amounts: { $push: '$amount' }
        }
      }
    ]);

    return monthlyTrends.map(trend => {
      const amounts = trend.monthly_amounts;
      const avgSpending = amounts.reduce((a, b) => a + b, 0) / amounts.length;
      const variance = this.calculateVariance(amounts);
      const isIncreasing = amounts.length > 1 && amounts[amounts.length - 1] > amounts[0];

      return {
        category: trend._id,
        average_monthly_spending: Math.round(avgSpending * 100) / 100,
        variance_coefficient: Math.round(variance * 100) / 100,
        trend_direction: isIncreasing ? 'increasing' : 'decreasing',
        volatility: variance > 0.3 ? 'high' : variance > 0.1 ? 'medium' : 'low'
      };
    });
  }

  async identifyUnusualSpending(startDate, endDate) {
    return await Transaction.find({
      date: { $gte: startDate, $lte: endDate },
      'anomaly_flags.type': { $in: ['unusual_amount', 'unusual_merchant'] },
      'anomaly_flags.severity': { $in: ['medium', 'high'] }
    }).sort({ date: -1 }).limit(10).lean();
  }

  async identifySavingsOpportunities() {
    const subscriptions = await Subscription.find({ is_active: true })
      .lean();

    const opportunities = [];

    for (const sub of subscriptions) {
      const recentUsage = await Transaction.countDocuments({
        merchant_id: sub.merchant_id,
        date: { $gte: subDays(new Date(), 90) }
      });

      if (recentUsage === 0) {
        opportunities.push({
          type: 'unused_subscription',
          merchant: sub.merchant_id?.clean_name || 'Unknown',
          monthly_cost: this.getMonthlyAmount(sub),
          description: 'No recent activity - consider canceling',
          potential_savings: this.getMonthlyAmount(sub) * 12
        });
      }
    }

    const duplicateCategories = await this.findDuplicateServices();
    opportunities.push(...duplicateCategories);

    return opportunities.sort((a, b) => b.potential_savings - a.potential_savings);
  }

  async findDuplicateServices() {
    const subscriptionCategories = await Subscription.aggregate([
      { $match: { is_active: true } },
      {
        $lookup: {
          from: 'merchants',
          localField: 'merchant_id',
          foreignField: 'merchant_id',
          as: 'merchant'
        }
      },
      {
        $group: {
          _id: { $arrayElemAt: ['$merchant.subcategory', 0] },
          subscriptions: { $push: '$$ROOT' },
          count: { $sum: 1 }
        }
      },
      { $match: { count: { $gt: 1 } } }
    ]);

    return subscriptionCategories.map(group => {
      const totalCost = group.subscriptions.reduce((sum, sub) => sum + this.getMonthlyAmount(sub), 0);
      
      return {
        type: 'duplicate_services',
        category: group._id,
        service_count: group.count,
        total_monthly_cost: Math.round(totalCost * 100) / 100,
        description: `${group.count} services in ${group._id} category`,
        potential_savings: Math.round((totalCost * 0.5) * 12 * 100) / 100
      };
    });
  }

  getMonthlyAmount(subscription) {
    let monthlyAmount = subscription.amount;
    
    switch (subscription.frequency) {
      case 'daily':
        monthlyAmount = subscription.amount * 30;
        break;
      case 'weekly':
        monthlyAmount = subscription.amount * 4.33;
        break;
      case 'quarterly':
        monthlyAmount = subscription.amount / 3;
        break;
      case 'yearly':
        monthlyAmount = subscription.amount / 12;
        break;
    }
    
    return Math.round(monthlyAmount * 100) / 100;
  }

  async generateBudgetRecommendations(startDate, endDate) {
    const categorySpending = await this.getSpendingByCategories(startDate, endDate);
    const totalSpending = categorySpending.reduce((sum, cat) => sum + cat.amount, 0);
    
    const budgetRules = {
      'Food & Dining': 0.15,
      'Transportation': 0.15,
      'Shopping': 0.10,
      'Bills & Utilities': 0.25,
      'Entertainment': 0.05,
      'Healthcare': 0.10,
      'Other': 0.20
    };

    return categorySpending.map(category => {
      const recommendedPercentage = budgetRules[category.category] || 0.10;
      const recommendedAmount = totalSpending * recommendedPercentage;
      const difference = category.amount - recommendedAmount;
      
      return {
        category: category.category,
        current_spending: category.amount,
        recommended_spending: Math.round(recommendedAmount * 100) / 100,
        difference: Math.round(difference * 100) / 100,
        status: difference > 0 ? 'over_budget' : 'under_budget',
        recommended_percentage: recommendedPercentage * 100
      };
    });
  }

  calculateVariance(amounts) {
    const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const variance = amounts.reduce((sum, amount) => sum + Math.pow(amount - mean, 2), 0) / amounts.length;
    return Math.sqrt(variance) / mean;
  }

  async getMerchantAnalysis(startDate, endDate, category = null, limit = 20, minAmount = 0) {
    const matchStage = {
      date: { $gte: startDate, $lte: endDate },
      is_income: false,
      merchant_id: { $exists: true }
    };

    if (category) {
      matchStage.category = category;
    }

    const pipeline = [
      { $match: matchStage },
      {
        $group: {
          _id: '$merchant_id',
          total_spent: { $sum: { $abs: '$amount' } },
          transaction_count: { $sum: 1 },
          avg_transaction: { $avg: { $abs: '$amount' } },
          categories: { $addToSet: '$category' },
          subcategories: { $addToSet: '$subcategory' },
          account_types: { $addToSet: '$account_type' },
          date_range: {
            $push: {
              first_transaction: { $min: '$date' },
              last_transaction: { $max: '$date' }
            }
          }
        }
      },
      { $match: { total_spent: { $gte: minAmount } } },
      { $sort: { total_spent: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'merchants',
          localField: '_id',
          foreignField: 'merchant_id',
          as: 'merchant_info'
        }
      },
      {
        $project: {
          merchant_id: '$_id',
          merchant_name: { $arrayElemAt: ['$merchant_info.clean_name', 0] },
          merchant_category: { $arrayElemAt: ['$merchant_info.category', 0] },
          total_spent: { $round: ['$total_spent', 2] },
          transaction_count: 1,
          avg_transaction: { $round: ['$avg_transaction', 2] },
          categories: 1,
          subcategories: 1,
          account_types: 1,
          frequency_score: { $round: [{ $divide: ['$transaction_count', { $divide: [{ $subtract: [endDate, startDate] }, 86400000] }] }, 4] },
          _id: 0
        }
      }
    ];

    return await Transaction.aggregate(pipeline);
  }

  async getDetailedCategoryBreakdown(startDate, endDate, includeTransfers = false) {
    const matchStage = {
      date: { $gte: startDate, $lte: endDate },
      is_income: false
    };

    if (!includeTransfers) {
      matchStage.category = { $ne: 'Transfers' };
    }

    const breakdown = await Transaction.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: {
            category: '$category',
            subcategory: '$subcategory'
          },
          amount: { $sum: { $abs: '$amount' } },
          transaction_count: { $sum: 1 },
          avg_amount: { $avg: { $abs: '$amount' } },
          merchants: { $addToSet: '$merchant_id' },
          account_types: { $addToSet: '$account_type' }
        }
      },
      {
        $group: {
          _id: '$_id.category',
          total_amount: { $sum: '$amount' },
          total_transactions: { $sum: '$transaction_count' },
          subcategories: {
            $push: {
              name: '$_id.subcategory',
              amount: '$amount',
              transaction_count: '$transaction_count',
              avg_amount: '$avg_amount',
              merchant_count: { $size: { $ifNull: ['$merchants', []] } },
              account_types: '$account_types'
            }
          }
        }
      },
      { $sort: { total_amount: -1 } }
    ]);

    const totalSpending = breakdown.reduce((sum, cat) => sum + cat.total_amount, 0);

    return breakdown.map(category => ({
      category: category._id,
      amount: Math.round(category.total_amount * 100) / 100,
      percentage: totalSpending > 0 ? Math.round((category.total_amount / totalSpending) * 100 * 100) / 100 : 0,
      transaction_count: category.total_transactions,
      avg_transaction: Math.round((category.total_amount / category.total_transactions) * 100) / 100,
      subcategories: category.subcategories
        .sort((a, b) => b.amount - a.amount)
        .map(sub => ({
          name: sub.name,
          amount: Math.round(sub.amount * 100) / 100,
          percentage: category.total_amount > 0 ? Math.round((sub.amount / category.total_amount) * 100 * 100) / 100 : 0,
          transaction_count: sub.transaction_count,
          avg_amount: Math.round(sub.avg_amount * 100) / 100,
          merchant_count: sub.merchant_count,
          account_types: sub.account_types
        }))
    }));
  }

  async getFilteredTransactions(filters, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    
    const [transactions, totalCount] = await Promise.all([
      Transaction.aggregate([
        { $match: filters },
        { $sort: { date: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: 'merchants',
            localField: 'merchant_id',
            foreignField: 'merchant_id',
            as: 'merchant_info'
          }
        },
        {
          $project: {
            transaction_id: 1,
            date: 1,
            amount: 1,
            cleaned_description: 1,
            original_description: 1,
            category: 1,
            subcategory: 1,
            account_type: 1,
            is_income: 1,
            merchant_name: { $arrayElemAt: ['$merchant_info.clean_name', 0] },
            merchant_category: { $arrayElemAt: ['$merchant_info.category', 0] }
          }
        }
      ]),
      Transaction.countDocuments(filters)
    ]);

    return {
      transactions,
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      },
      filters_applied: filters
    };
  }

  async getSpendingByPayee(startDate, endDate, limit = 25, category = null) {
    const matchStage = {
      date: { $gte: startDate, $lte: endDate },
      is_income: false,
      category: { $ne: 'Transfers' }
    };

    if (category) {
      matchStage.category = category;
    }

    return await Transaction.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: {
            merchant_id: '$merchant_id',
            cleaned_description: { $ifNull: ['$merchant_id', '$cleaned_description'] }
          },
          total_spent: { $sum: { $abs: '$amount' } },
          transaction_count: { $sum: 1 },
          avg_transaction: { $avg: { $abs: '$amount' } },
          categories: { $addToSet: '$category' },
          last_transaction: { $max: '$date' },
          first_transaction: { $min: '$date' }
        }
      },
      { $sort: { total_spent: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'merchants',
          localField: '_id.merchant_id',
          foreignField: 'merchant_id',
          as: 'merchant_info'
        }
      },
      {
        $project: {
          payee_name: {
            $ifNull: [
              { $arrayElemAt: ['$merchant_info.clean_name', 0] },
              '$_id.cleaned_description'
            ]
          },
          merchant_id: '$_id.merchant_id',
          total_spent: { $round: ['$total_spent', 2] },
          transaction_count: 1,
          avg_transaction: { $round: ['$avg_transaction', 2] },
          categories: 1,
          last_transaction: 1,
          first_transaction: 1,
          days_since_last: {
            $round: [
              { $divide: [{ $subtract: [endDate, '$last_transaction'] }, 86400000] },
              0
            ]
          },
          _id: 0
        }
      }
    ]);
  }

  async getComprehensiveOverview(startDate, endDate) {
    const [
      totalStats,
      categoryBreakdown,
      topMerchants,
      monthlyTrends,
      accountBreakdown,
      recentTransactions
    ] = await Promise.all([
      this.getOverviewStats(startDate, endDate),
      this.getDetailedCategoryBreakdown(startDate, endDate, false),
      this.getMerchantAnalysis(startDate, endDate, null, 10, 0),
      this.getSpendingTrends(startDate, endDate, 'monthly'),
      this.getAccountTypeBreakdown(startDate, endDate),
      this.getRecentTransactions(20)
    ]);

    return {
      period: {
        start_date: startDate,
        end_date: endDate,
        days: Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24))
      },
      total_stats: totalStats,
      category_breakdown: categoryBreakdown,
      top_merchants: topMerchants,
      monthly_trends: monthlyTrends,
      account_breakdown: accountBreakdown,
      recent_transactions: recentTransactions,
      generated_at: new Date()
    };
  }

  async getOverviewStats(startDate, endDate) {
    const stats = await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: null,
          total_transactions: { $sum: 1 },
          total_spending: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$is_income', false] }, { $ne: ['$category', 'Transfers'] }] },
                { $abs: '$amount' },
                0
              ]
            }
          },
          total_income: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$is_income', true] }, { $ne: ['$category', 'Transfers'] }] },
                '$amount',
                0
              ]
            }
          },
          transfer_amount: {
            $sum: {
              $cond: [{ $eq: ['$category', 'Transfers'] }, { $abs: '$amount' }, 0]
            }
          },
          avg_transaction: { $avg: { $abs: '$amount' } },
          unique_merchants: { $addToSet: '$merchant_id' },
          categories_used: { $addToSet: '$category' }
        }
      },
      {
        $project: {
          total_transactions: 1,
          total_spending: { $round: ['$total_spending', 2] },
          total_income: { $round: ['$total_income', 2] },
          net_income: { $round: [{ $subtract: ['$total_income', '$total_spending'] }, 2] },
          transfer_amount: { $round: ['$transfer_amount', 2] },
          avg_transaction: { $round: ['$avg_transaction', 2] },
          unique_merchants: { $size: { $filter: { input: '$unique_merchants', cond: { $ne: ['$$this', null] } } } },
          categories_count: { $size: '$categories_used' },
          _id: 0
        }
      }
    ]);

    return stats[0] || {
      total_transactions: 0,
      total_spending: 0,
      total_income: 0,
      net_income: 0,
      transfer_amount: 0,
      avg_transaction: 0,
      unique_merchants: 0,
      categories_count: 0
    };
  }

  async getAccountTypeBreakdown(startDate, endDate) {
    return await Transaction.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: '$account_type',
          transaction_count: { $sum: 1 },
          spending: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$is_income', false] }, { $ne: ['$category', 'Transfers'] }] },
                { $abs: '$amount' },
                0
              ]
            }
          },
          income: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$is_income', true] }, { $ne: ['$category', 'Transfers'] }] },
                '$amount',
                0
              ]
            }
          },
          transfers: {
            $sum: {
              $cond: [{ $eq: ['$category', 'Transfers'] }, { $abs: '$amount' }, 0]
            }
          }
        }
      },
      {
        $project: {
          account_type: '$_id',
          transaction_count: 1,
          spending: { $round: ['$spending', 2] },
          income: { $round: ['$income', 2] },
          transfers: { $round: ['$transfers', 2] },
          net: { $round: [{ $subtract: ['$income', '$spending'] }, 2] },
          _id: 0
        }
      },
      { $sort: { spending: -1 } }
    ]);
  }

  async getCashFlowAnalysis(startDate, endDate, granularity = 'monthly') {
    try {
      const trends = await this.getSpendingTrends(startDate, endDate, granularity);

      const cashFlowData = trends.map(period => ({
        period: period.period,
        income: period.income,
        spending: period.spending,
        net_flow: period.net,
        cumulative_net: 0,
        income_vs_spending_ratio: period.income > 0 ? (period.income / period.spending).toFixed(2) : 0,
        savings_rate: period.income > 0 ? ((period.income - period.spending) / period.income * 100).toFixed(1) : 0
      }));

      let cumulativeNet = 0;
      cashFlowData.forEach(period => {
        cumulativeNet += period.net_flow;
        period.cumulative_net = cumulativeNet;
      });

      const totalIncome = cashFlowData.reduce((sum, p) => sum + p.income, 0);
      const totalSpending = cashFlowData.reduce((sum, p) => sum + p.spending, 0);
      const avgSavingsRate = totalIncome > 0 ? ((totalIncome - totalSpending) / totalIncome * 100).toFixed(1) : 0;

      return {
        cash_flow_periods: cashFlowData,
        summary: {
          total_income: totalIncome,
          total_spending: totalSpending,
          net_cash_flow: totalIncome - totalSpending,
          average_savings_rate: avgSavingsRate,
          best_period: cashFlowData.reduce((best, current) =>
            current.net_flow > best.net_flow ? current : best, cashFlowData[0] || {}),
          worst_period: cashFlowData.reduce((worst, current) =>
            current.net_flow < worst.net_flow ? current : worst, cashFlowData[0] || {})
        }
      };
    } catch (error) {
      console.error('Cash flow analysis error:', error);
      throw error;
    }
  }

  async getSpendingHeatmap(startDate, endDate) {
    try {
      const result = await Transaction.aggregate([
        {
          $match: {
            date: { $gte: startDate, $lte: endDate },
            is_income: false,
            category: { $ne: 'Transfers' }
          }
        },
        {
          $group: {
            _id: {
              day_of_week: { $dayOfWeek: '$date' },
              hour: { $hour: '$date' },
              category: '$category'
            },
            amount: { $sum: { $abs: '$amount' } },
            transaction_count: { $sum: 1 }
          }
        },
        {
          $group: {
            _id: {
              day_of_week: '$_id.day_of_week',
              hour: '$_id.hour'
            },
            total_amount: { $sum: '$amount' },
            total_transactions: { $sum: '$transaction_count' },
            categories: {
              $push: {
                category: '$_id.category',
                amount: '$amount',
                count: '$transaction_count'
              }
            }
          }
        },
        { $sort: { '_id.day_of_week': 1, '_id.hour': 1 } }
      ]);

      const heatmapData = Array.from({ length: 7 }, (_, day) =>
        Array.from({ length: 24 }, (_, hour) => {
          const data = result.find(r => r._id.day_of_week === day + 1 && r._id.hour === hour);
          return {
            day_of_week: day + 1,
            hour,
            amount: data ? data.total_amount : 0,
            transaction_count: data ? data.total_transactions : 0,
            top_categories: data ? data.categories.sort((a, b) => b.amount - a.amount).slice(0, 3) : []
          };
        })
      );

      const maxAmount = Math.max(...result.map(r => r.total_amount));

      return {
        heatmap_data: heatmapData,
        max_amount: maxAmount,
        day_labels: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        insights: {
          peak_spending_time: result.reduce((peak, current) =>
            current.total_amount > peak.total_amount ? current : peak, result[0] || {}),
          busiest_day: this.findBusiestDay(result),
          quietest_day: this.findQuietestDay(result)
        }
      };
    } catch (error) {
      console.error('Spending heatmap error:', error);
      throw error;
    }
  }

  async getGoalTracking(startDate, endDate) {
    try {
      const [currentPeriod, previousPeriod] = await Promise.all([
        this.getOverviewStats(startDate, endDate),
        this.getOverviewStats(
          subDays(startDate, differenceInDays(endDate, startDate)),
          startDate
        )
      ]);

      const monthlyDays = differenceInDays(endDate, startDate);
      const dailySpendingAvg = currentPeriod.total_spending / monthlyDays;
      const dailyIncomeAvg = currentPeriod.total_income / monthlyDays;

      const categoryGoals = await this.getCategoryGoalTracking(startDate, endDate);

      return {
        current_period: currentPeriod,
        previous_period: previousPeriod,
        comparisons: {
          spending_change: this.calculatePercentageChange(
            previousPeriod.total_spending,
            currentPeriod.total_spending
          ),
          income_change: this.calculatePercentageChange(
            previousPeriod.total_income,
            currentPeriod.total_income
          ),
          net_change: this.calculatePercentageChange(
            previousPeriod.net_income,
            currentPeriod.net_income
          )
        },
        projections: {
          monthly_spending_projection: dailySpendingAvg * 30,
          monthly_income_projection: dailyIncomeAvg * 30,
          days_remaining_in_period: Math.max(0, differenceInDays(endOfMonth(new Date()), new Date())),
          burn_rate: dailySpendingAvg
        },
        category_goals: categoryGoals
      };
    } catch (error) {
      console.error('Goal tracking error:', error);
      throw error;
    }
  }

  async getSankeyDiagramData(startDate, endDate) {
    try {
      const result = await Transaction.aggregate([
        {
          $match: {
            date: { $gte: startDate, $lte: endDate },
            category: { $ne: 'Transfers' }
          }
        },
        {
          $group: {
            _id: {
              account_type: '$account_type',
              category: '$category',
              subcategory: '$subcategory',
              is_income: '$is_income'
            },
            amount: { $sum: { $abs: '$amount' } },
            transaction_count: { $sum: 1 }
          }
        },
        { $sort: { amount: -1 } }
      ]);

      const nodes = [];
      const links = [];
      const nodeMap = new Map();

      let nodeIndex = 0;
      const getNodeIndex = (name, type) => {
        const key = `${type}_${name}`;
        if (!nodeMap.has(key)) {
          nodeMap.set(key, nodeIndex++);
          nodes.push({ name, type, index: nodeMap.get(key) });
        }
        return nodeMap.get(key);
      };

      result.forEach(item => {
        const sourceIndex = getNodeIndex(
          item._id.account_type.replace('_', ' '),
          'account'
        );
        const targetIndex = getNodeIndex(item._id.category, 'category');

        links.push({
          source: sourceIndex,
          target: targetIndex,
          value: item.amount,
          transaction_count: item.transaction_count,
          flow_type: item._id.is_income ? 'income' : 'spending'
        });

        if (item._id.subcategory && item._id.subcategory !== item._id.category) {
          const subCategoryIndex = getNodeIndex(item._id.subcategory, 'subcategory');
          links.push({
            source: targetIndex,
            target: subCategoryIndex,
            value: item.amount,
            transaction_count: item.transaction_count,
            flow_type: item._id.is_income ? 'income' : 'spending'
          });
        }
      });

      return {
        nodes,
        links,
        total_flow_value: links.reduce((sum, link) => sum + link.value, 0),
        flow_summary: {
          income_flows: links.filter(l => l.flow_type === 'income').length,
          spending_flows: links.filter(l => l.flow_type === 'spending').length,
          total_nodes: nodes.length
        }
      };
    } catch (error) {
      console.error('Sankey diagram error:', error);
      throw error;
    }
  }

  calculatePercentageChange(oldValue, newValue) {
    if (oldValue === 0) return newValue > 0 ? 100 : 0;
    return ((newValue - oldValue) / oldValue * 100).toFixed(2);
  }

  findBusiestDay(heatmapResult) {
    const dayTotals = Array.from({ length: 7 }, (_, i) => ({ day: i + 1, total: 0 }));
    heatmapResult.forEach(item => {
      dayTotals[item._id.day_of_week - 1].total += item.total_amount;
    });
    return dayTotals.reduce((max, day) => day.total > max.total ? day : max);
  }

  findQuietestDay(heatmapResult) {
    const dayTotals = Array.from({ length: 7 }, (_, i) => ({ day: i + 1, total: 0 }));
    heatmapResult.forEach(item => {
      dayTotals[item._id.day_of_week - 1].total += item.total_amount;
    });
    return dayTotals.reduce((min, day) => day.total < min.total ? day : min);
  }

  async getCategoryGoalTracking(startDate, endDate) {
    const categories = await this.getDetailedCategoryBreakdown(startDate, endDate);
    const totalSpending = categories.reduce((sum, cat) => sum + cat.amount, 0);

    return categories.map(category => ({
      category: category.category,
      actual_spending: category.amount,
      percentage_of_total: category.percentage,
      suggested_budget: totalSpending * 0.1,
      goal_status: category.amount > (totalSpending * 0.15) ? 'over_budget' : 'on_track',
      trend: 'stable'
    }));
  }
}

export default new AnalyticsService();