import express from 'express';
import Subscription from '../models/subscription.model.js';
import { validatePagination } from '../utils/validators.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { status = 'active' } = req.query;
    const pagination = validatePagination(req.query);
    
    const query = status === 'active' ? { is_active: true } : {};
    
    const skip = (pagination.page - 1) * pagination.limit;

    const [subscriptions, totalCount] = await Promise.all([
      Subscription.find(query)
        .populate('merchant_id')
        .sort({ amount: -1 })
        .skip(skip)
        .limit(pagination.limit)
        .lean(),
      Subscription.countDocuments(query)
    ]);

    const totalPages = Math.ceil(totalCount / pagination.limit);

    const subscriptionsWithMonthlyAmount = subscriptions.map(sub => ({
      ...sub,
      monthly_amount: this.calculateMonthlyAmount(sub)
    }));

    res.json({
      success: true,
      data: subscriptionsWithMonthlyAmount,
      pagination: {
        current_page: pagination.page,
        total_pages: totalPages,
        total_count: totalCount,
        per_page: pagination.limit
      }
    });
  } catch (error) {
    console.error('Subscriptions fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch subscriptions: ${error.message}`
    });
  }
});

router.get('/summary', async (req, res) => {
  try {
    const [activeSubscriptions, upcomingCharges, overdueSubscriptions, totalMonthlySpending] = await Promise.all([
      Subscription.countDocuments({ is_active: true }),
      Subscription.findUpcoming(7),
      Subscription.findOverdue(7),
      Subscription.getTotalMonthlySpending()
    ]);

    const summary = {
      active_count: activeSubscriptions,
      upcoming_charges: upcomingCharges.length,
      overdue_count: overdueSubscriptions.length,
      total_monthly_cost: totalMonthlySpending[0]?.total_monthly || 0,
      upcoming_charges_data: upcomingCharges,
      overdue_subscriptions: overdueSubscriptions
    };

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Subscription summary error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get subscription summary: ${error.message}`
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const subscription = await Subscription.findOne({
      subscription_id: req.params.id
    }).populate('merchant_id').lean();

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    const subscriptionWithDetails = {
      ...subscription,
      monthly_amount: this.calculateMonthlyAmount(subscription),
      yearly_amount: this.calculateYearlyAmount(subscription),
      days_until_next: this.getDaysUntilNext(subscription.next_expected)
    };

    res.json({
      success: true,
      data: subscriptionWithDetails
    });
  } catch (error) {
    console.error('Subscription fetch error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to fetch subscription: ${error.message}`
    });
  }
});

router.put('/:id/status', async (req, res) => {
  try {
    const { is_active } = req.body;
    
    if (typeof is_active !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_active must be a boolean value'
      });
    }

    const subscription = await Subscription.findOneAndUpdate(
      { subscription_id: req.params.id },
      { 
        is_active,
        end_date: is_active ? null : new Date(),
        updated_at: new Date()
      },
      { new: true }
    ).populate('merchant_id');

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    res.json({
      success: true,
      data: subscription,
      message: `Subscription ${is_active ? 'activated' : 'deactivated'} successfully`
    });
  } catch (error) {
    console.error('Subscription status update error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update subscription status: ${error.message}`
    });
  }
});

router.put('/:id/amount', async (req, res) => {
  try {
    const { amount, variance_threshold } = req.body;
    
    if (typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be a positive number'
      });
    }

    const updateData = { amount };
    if (variance_threshold !== undefined) {
      updateData.variance_threshold = variance_threshold;
    }

    const subscription = await Subscription.findOneAndUpdate(
      { subscription_id: req.params.id },
      updateData,
      { new: true }
    ).populate('merchant_id');

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    res.json({
      success: true,
      data: subscription,
      message: 'Subscription amount updated successfully'
    });
  } catch (error) {
    console.error('Subscription amount update error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to update subscription amount: ${error.message}`
    });
  }
});

router.get('/:id/transactions', async (req, res) => {
  try {
    const pagination = validatePagination(req.query);
    const subscriptionId = req.params.id;
    
    const subscription = await Subscription.findOne({
      subscription_id: subscriptionId
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    const skip = (pagination.page - 1) * pagination.limit;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find({
        transaction_id: { $in: subscription.transactions }
      })
      .populate('merchant_id')
      .sort({ date: -1 })
      .skip(skip)
      .limit(pagination.limit)
      .lean(),
      subscription.transactions.length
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
    console.error('Subscription transactions error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get subscription transactions: ${error.message}`
    });
  }
});

router.get('/upcoming/:days', async (req, res) => {
  try {
    const days = parseInt(req.params.days) || 7;
    
    const upcomingSubscriptions = await Subscription.findUpcoming(days);
    
    const subscriptionsWithDetails = upcomingSubscriptions.map(sub => ({
      ...sub.toObject(),
      monthly_amount: this.calculateMonthlyAmount(sub),
      days_until_charge: this.getDaysUntilNext(sub.next_expected)
    }));

    res.json({
      success: true,
      data: subscriptionsWithDetails
    });
  } catch (error) {
    console.error('Upcoming subscriptions error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get upcoming subscriptions: ${error.message}`
    });
  }
});

router.get('/overdue/:days', async (req, res) => {
  try {
    const days = parseInt(req.params.days) || 7;
    
    const overdueSubscriptions = await Subscription.findOverdue(days);
    
    const subscriptionsWithDetails = overdueSubscriptions.map(sub => ({
      ...sub.toObject(),
      monthly_amount: this.calculateMonthlyAmount(sub),
      days_overdue: this.getDaysOverdue(sub.next_expected)
    }));

    res.json({
      success: true,
      data: subscriptionsWithDetails
    });
  } catch (error) {
    console.error('Overdue subscriptions error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to get overdue subscriptions: ${error.message}`
    });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const subscription = await Subscription.findOneAndUpdate(
      { subscription_id: req.params.id },
      { 
        is_active: false,
        end_date: new Date()
      },
      { new: true }
    );

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    res.json({
      success: true,
      message: 'Subscription cancelled successfully'
    });
  } catch (error) {
    console.error('Subscription cancellation error:', error);
    res.status(500).json({
      success: false,
      message: `Failed to cancel subscription: ${error.message}`
    });
  }
});

function calculateMonthlyAmount(subscription) {
  switch (subscription.frequency) {
    case 'daily':
      return Math.round(subscription.amount * 30 * 100) / 100;
    case 'weekly':
      return Math.round(subscription.amount * 4.33 * 100) / 100;
    case 'monthly':
      return subscription.amount;
    case 'quarterly':
      return Math.round((subscription.amount / 3) * 100) / 100;
    case 'yearly':
      return Math.round((subscription.amount / 12) * 100) / 100;
    default:
      return subscription.amount;
  }
}

function calculateYearlyAmount(subscription) {
  switch (subscription.frequency) {
    case 'daily':
      return Math.round(subscription.amount * 365 * 100) / 100;
    case 'weekly':
      return Math.round(subscription.amount * 52 * 100) / 100;
    case 'monthly':
      return Math.round(subscription.amount * 12 * 100) / 100;
    case 'quarterly':
      return Math.round(subscription.amount * 4 * 100) / 100;
    case 'yearly':
      return subscription.amount;
    default:
      return subscription.amount * 12;
  }
}

function getDaysUntilNext(nextExpected) {
  const today = new Date();
  const next = new Date(nextExpected);
  const diffTime = next - today;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function getDaysOverdue(nextExpected) {
  const today = new Date();
  const expected = new Date(nextExpected);
  const diffTime = today - expected;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export default router;