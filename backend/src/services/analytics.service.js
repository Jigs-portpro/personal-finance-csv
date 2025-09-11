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
          is_income: true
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
              $cond: [{ $eq: ['$is_income', true] }, '$amount', 0] 
            }
          },
          net: { 
            $sum: { 
              $cond: [{ $eq: ['$is_income', true] }, '$amount', { $multiply: ['$amount', -1] }] 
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
      .populate('merchant_id')
      .sort({ date: -1 })
      .limit(limit)
      .lean();
  }

  async getActiveSubscriptions() {
    const subscriptions = await Subscription.find({ is_active: true })
      .populate('merchant_id')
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
    }).populate('merchant_id').sort({ date: -1 }).limit(20).lean();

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
    }).populate('merchant_id').sort({ date: -1 }).limit(10).lean();
  }

  async identifySavingsOpportunities() {
    const subscriptions = await Subscription.find({ is_active: true })
      .populate('merchant_id')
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
}

export default new AnalyticsService();