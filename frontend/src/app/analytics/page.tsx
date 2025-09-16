'use client';

import { useState, useEffect } from 'react';
import { ArrowLeft, BarChart3, PieChart, TrendingUp, DollarSign, Users, Calendar, Filter, Search, ChevronDown, Building, Target, Eye, Settings, Maximize2, Grid3X3, Activity, Zap, TrendingDown, AlertTriangle } from 'lucide-react';
import Link from 'next/link';

interface ComprehensiveOverview {
  period: {
    start_date: string;
    end_date: string;
    days: number;
  };
  total_stats: {
    total_transactions: number;
    total_spending: number;
    total_income: number;
    net_income: number;
    transfer_amount: number;
    avg_transaction: number;
    unique_merchants: number;
    categories_count: number;
  };
  category_breakdown: Array<{
    category: string;
    amount: number;
    percentage: number;
    transaction_count: number;
    avg_transaction: number;
    subcategories: Array<{
      name: string;
      amount: number;
      percentage: number;
      transaction_count: number;
      avg_amount: number;
      merchant_count: number;
    }>;
  }>;
  top_merchants: Array<{
    merchant_id: string;
    merchant_name: string;
    merchant_category: string;
    total_spent: number;
    transaction_count: number;
    avg_transaction: number;
    categories: string[];
    frequency_score: number;
  }>;
  account_breakdown: Array<{
    account_type: string;
    transaction_count: number;
    spending: number;
    income: number;
    transfers: number;
    net: number;
  }>;
}

interface PayeeAnalysis {
  payee_name: string;
  merchant_id: string;
  total_spent: number;
  transaction_count: number;
  avg_transaction: number;
  categories: string[];
  last_transaction: string;
  days_since_last: number;
}

interface CashFlowData {
  cash_flow_periods: Array<{
    period: string;
    income: number;
    spending: number;
    net_flow: number;
    cumulative_net: number;
    savings_rate: string;
  }>;
  summary: {
    total_income: number;
    total_spending: number;
    net_cash_flow: number;
    average_savings_rate: string;
  };
}

interface GoalTrackingData {
  current_period: any;
  previous_period: any;
  comparisons: {
    spending_change: string;
    income_change: string;
    net_change: string;
  };
  projections: {
    monthly_spending_projection: number;
    monthly_income_projection: number;
    burn_rate: number;
  };
}

type WidgetType = 'overview' | 'cashflow' | 'categories' | 'goals' | 'heatmap' | 'payees' | 'accounts' | 'trends';

export default function AnalyticsPage() {
  const [overview, setOverview] = useState<ComprehensiveOverview | null>(null);
  const [payeeAnalysis, setPayeeAnalysis] = useState<PayeeAnalysis[] | null>(null);
  const [cashFlowData, setCashFlowData] = useState<CashFlowData | null>(null);
  const [goalData, setGoalData] = useState<GoalTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedView, setSelectedView] = useState<WidgetType>('overview');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [widgets, setWidgets] = useState<WidgetType[]>(['overview', 'cashflow', 'categories', 'goals']);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    fetchComprehensiveData();
    // Check for dark mode preference
    setIsDarkMode(window.matchMedia('(prefers-color-scheme: dark)').matches);
  }, []);

  const fetchComprehensiveData = async () => {
    try {
      setLoading(true);
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8010';
      const endDate = new Date().toISOString().split('T')[0];
      const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const [overviewResponse, payeeResponse, cashFlowResponse, goalResponse] = await Promise.all([
        fetch(`${baseUrl}/api/analytics/overview/comprehensive?start_date=${startDate}&end_date=${endDate}`),
        fetch(`${baseUrl}/api/analytics/spending/by-payee?limit=20&start_date=${startDate}&end_date=${endDate}`),
        fetch(`${baseUrl}/api/analytics/cash-flow?start_date=${startDate}&end_date=${endDate}&granularity=weekly`),
        fetch(`${baseUrl}/api/analytics/goals?start_date=${startDate}&end_date=${endDate}`)
      ]);

      const [overviewData, payeeData, cashFlowDataResponse, goalDataResponse] = await Promise.all([
        overviewResponse.json(),
        payeeResponse.json(),
        cashFlowResponse.json(),
        goalResponse.json()
      ]);

      if (overviewData.success) {
        setOverview(overviewData.data);
      } else {
        setError(overviewData.message);
      }

      if (payeeData.success) {
        setPayeeAnalysis(payeeData.data);
      }

      if (cashFlowDataResponse.success) {
        setCashFlowData(cashFlowDataResponse.data);
      }

      if (goalDataResponse.success) {
        setGoalData(goalDataResponse.data);
      }
    } catch (err) {
      setError('Failed to fetch analytics data');
      console.error('Analytics fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatPercentage = (percentage: number) => {
    return `${percentage.toFixed(1)}%`;
  };

  const getCategoryColor = (index: number) => {
    const colors = [
      'from-blue-400 to-blue-600', 'from-green-400 to-green-600', 'from-yellow-400 to-yellow-600',
      'from-purple-400 to-purple-600', 'from-red-400 to-red-600', 'from-indigo-400 to-indigo-600',
      'from-pink-400 to-pink-600', 'from-gray-400 to-gray-600', 'from-orange-400 to-orange-600',
      'from-teal-400 to-teal-600'
    ];
    return colors[index % colors.length];
  };

  const getGlassStyle = (opacity = 0.1) => ({
    background: `rgba(255, 255, 255, ${opacity})`,
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    boxShadow: '0 8px 32px 0 rgba(31, 38, 135, 0.37)'
  });

  const getDarkGlassStyle = (opacity = 0.1) => ({
    background: `rgba(0, 0, 0, ${opacity})`,
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.37)'
  });

  if (loading) {
    return (
      <div className="min-h-screen py-8 bg-black neon-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="finance-card mx-auto max-w-md">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400 mx-auto"></div>
              <p className="mt-4 text-gray-300">Loading sophisticated analytics...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen py-8 bg-black neon-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="finance-card border-red-500/30 bg-red-900/20">
            <div className="flex items-center">
              <AlertTriangle className="w-5 h-5 text-red-400 mr-3" />
              <p className="text-red-300">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="min-h-screen py-8 bg-black neon-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="finance-card p-12 text-center">
            <BarChart3 className="mx-auto h-12 w-12 text-cyan-400 mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No data available</h3>
            <p className="text-gray-300 mb-4">Upload CSV files to see sophisticated analytics</p>
            <Link
              href="/upload"
              className="inline-flex items-center px-6 py-3 bg-cyan-600 text-white text-sm font-medium rounded-lg hover:bg-cyan-700 transition-all duration-200"
            >
              Upload CSV File
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 bg-black neon-grid">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <div className="flex items-center mb-2">
              <Link
                href="/upload"
                className="inline-flex items-center text-cyan-400 hover:text-cyan-300 mr-4 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Upload
              </Link>
            </div>
            <h1 className="text-3xl font-bold text-white">Financial Command Center</h1>
            <p className="text-gray-300 mt-1">
              {overview.total_stats.total_transactions} transactions • {overview.total_stats.unique_merchants} merchants • {overview.total_stats.categories_count} categories
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 rounded-lg hover:bg-gray-700/50 transition-colors"
            >
              <Eye className="w-5 h-5 text-gray-400" />
            </button>
            <button className="p-2 rounded-lg hover:bg-gray-700/50 transition-colors">
              <Settings className="w-5 h-5 text-gray-400" />
            </button>
            <BarChart3 className="h-12 w-12 text-cyan-400" />
          </div>
        </div>

        {/* Widget Selector */}
        <div className="mb-8">
          <div className="finance-card p-2">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'overview', label: 'Overview', icon: BarChart3 },
                { key: 'cashflow', label: 'Cash Flow', icon: TrendingUp },
                { key: 'categories', label: 'Categories', icon: PieChart },
                { key: 'goals', label: 'Goals', icon: Target },
                { key: 'payees', label: 'Top Payees', icon: Users },
                { key: 'accounts', label: 'Accounts', icon: Building },
                { key: 'trends', label: 'Trends', icon: Activity },
                { key: 'heatmap', label: 'Heatmap', icon: Grid3X3 }
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setSelectedView(key as WidgetType)}
                  className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    selectedView === key
                      ? 'bg-cyan-600 text-white shadow-lg'
                      : 'text-gray-300 hover:text-white hover:bg-gray-700/50'
                  }`}
                >
                  <Icon className="w-4 h-4 mr-2" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Widget Content */}
        {selectedView === 'overview' && (
          <div className="space-y-6">
            {/* Key Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="finance-card group hover:scale-105 transition-all duration-300">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-red-400 to-red-600">
                      <TrendingDown className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-300">Total Spending</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(overview.total_stats.total_spending)}</p>
                    <p className="text-xs text-gray-400 mt-1">Excluding transfers</p>
                  </div>
                </div>
              </div>

              <div className="finance-card group hover:scale-105 transition-all duration-300">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-green-400 to-green-600">
                      <TrendingUp className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-300">Total Income</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(overview.total_stats.total_income)}</p>
                    <p className="text-xs text-gray-400 mt-1">All income sources</p>
                  </div>
                </div>
              </div>

              <div className="finance-card group hover:scale-105 transition-all duration-300">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className={`p-3 rounded-xl bg-gradient-to-br ${overview.total_stats.net_income >= 0 ? 'from-emerald-400 to-emerald-600' : 'from-red-400 to-red-600'}`}>
                      <Target className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-300">Net Income</p>
                    <p className={`text-2xl font-bold ${overview.total_stats.net_income >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {formatCurrency(overview.total_stats.net_income)}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">Income - Spending</p>
                  </div>
                </div>
              </div>

              <div className="finance-card group hover:scale-105 transition-all duration-300">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-400 to-purple-600">
                      <Activity className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-300">Avg Transaction</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(overview.total_stats.avg_transaction)}</p>
                    <p className="text-xs text-gray-400 mt-1">{overview.total_stats.unique_merchants} merchants</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Account Type Breakdown */}
            <div className="finance-card">
              <h3 className="text-lg font-medium text-white mb-4">Account Breakdown</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {overview.account_breakdown.map((account) => (
                  <div key={account.account_type} className="bg-gray-800/60 border border-gray-600/50 rounded-lg p-4">
                    <h4 className="font-medium text-white capitalize mb-2">{account.account_type.replace('_', ' ')}</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-300">Spending:</span>
                        <span className="font-medium text-red-600">{formatCurrency(account.spending)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-300">Income:</span>
                        <span className="font-medium text-green-600">{formatCurrency(account.income)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-300">Transfers:</span>
                        <span className="font-medium text-blue-600">{formatCurrency(account.transfers)}</span>
                      </div>
                      <div className="flex justify-between border-t pt-2">
                        <span className="text-gray-300">Net:</span>
                        <span className={`font-medium ${account.net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(account.net)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-gray-400">
                        <span>Transactions:</span>
                        <span>{account.transaction_count}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Cash Flow Widget */}
        {selectedView === 'cashflow' && cashFlowData && (
          <div className="space-y-6">
            <div
              className="rounded-xl p-6"
              className="finance-card"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-white">Cash Flow Analysis</h3>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-300">Net Flow:</span>
                  <span className={`text-lg font-bold ${
                    cashFlowData.summary.net_cash_flow >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatCurrency(cashFlowData.summary.net_cash_flow)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-400">
                    {formatCurrency(cashFlowData.summary.total_income)}
                  </div>
                  <div className="text-sm text-gray-300">Total Income</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-400">
                    {formatCurrency(cashFlowData.summary.total_spending)}
                  </div>
                  <div className="text-sm text-gray-300">Total Spending</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-400">
                    {cashFlowData.summary.average_savings_rate}%
                  </div>
                  <div className="text-sm text-gray-300">Avg Savings Rate</div>
                </div>
              </div>

              <div className="space-y-3">
                {cashFlowData.cash_flow_periods.slice(-6).map((period, index) => (
                  <div key={period.period} className="flex items-center justify-between p-3 rounded-lg bg-gray-800/40">
                    <div className="flex items-center space-x-4">
                      <div className="text-sm font-medium text-white">{period.period}</div>
                      <div className="text-xs text-gray-300">{period.savings_rate}% savings</div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-sm text-green-400">+{formatCurrency(period.income)}</div>
                      <div className="text-sm text-red-400">-{formatCurrency(period.spending)}</div>
                      <div className={`text-sm font-bold ${
                        period.net_flow >= 0 ? 'text-green-400' : 'text-red-400'
                      }`}>
                        {period.net_flow >= 0 ? '+' : ''}{formatCurrency(period.net_flow)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Goals Widget */}
        {selectedView === 'goals' && goalData && (
          <div className="space-y-6">
            <div
              className="rounded-xl p-6"
              className="finance-card"
            >
              <h3 className="text-xl font-semibold text-white mb-6">Goal Tracking & Projections</h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div
                  className="rounded-lg p-4"
                  className="bg-gray-800/60 border border-gray-600/50 rounded-lg"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-300">Spending Change</span>
                    <span className={`text-sm font-bold ${
                      parseFloat(goalData.comparisons.spending_change) <= 0 ? 'text-green-400' : 'text-red-400'
                    }`}>
                      {goalData.comparisons.spending_change}%
                    </span>
                  </div>
                  <div className="text-lg font-bold text-white">
                    {formatCurrency(goalData.current_period.total_spending)}
                  </div>
                </div>

                <div
                  className="rounded-lg p-4"
                  className="bg-gray-800/60 border border-gray-600/50 rounded-lg"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-300">Income Change</span>
                    <span className={`text-sm font-bold ${
                      parseFloat(goalData.comparisons.income_change) >= 0 ? 'text-green-400' : 'text-red-400'
                    }`}>
                      {goalData.comparisons.income_change}%
                    </span>
                  </div>
                  <div className="text-lg font-bold text-white">
                    {formatCurrency(goalData.current_period.total_income)}
                  </div>
                </div>

                <div
                  className="rounded-lg p-4"
                  className="bg-gray-800/60 border border-gray-600/50 rounded-lg"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-300">Daily Burn Rate</span>
                    <Zap className="w-4 h-4 text-yellow-400" />
                  </div>
                  <div className="text-lg font-bold text-white">
                    {formatCurrency(goalData.projections.burn_rate)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-lg font-medium text-white mb-4">Monthly Projections</h4>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-300">Projected Spending:</span>
                      <span className="text-red-400 font-medium">
                        {formatCurrency(goalData.projections.monthly_spending_projection)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-300">Projected Income:</span>
                      <span className="text-green-400 font-medium">
                        {formatCurrency(goalData.projections.monthly_income_projection)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-gray-600/50 pt-2">
                      <span className="text-gray-300">Projected Net:</span>
                      <span className={`font-bold ${
                        (goalData.projections.monthly_income_projection - goalData.projections.monthly_spending_projection) >= 0
                          ? 'text-green-400' : 'text-red-400'
                      }`}>
                        {formatCurrency(goalData.projections.monthly_income_projection - goalData.projections.monthly_spending_projection)}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-lg font-medium text-white mb-4">Period Comparison</h4>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-300">Previous Period:</span>
                      <span className="text-gray-200">
                        {formatCurrency(goalData.previous_period.total_spending)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-300">Current Period:</span>
                      <span className="text-gray-200">
                        {formatCurrency(goalData.current_period.total_spending)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-gray-600/50 pt-2">
                      <span className="text-gray-300">Net Change:</span>
                      <span className={`font-bold ${
                        parseFloat(goalData.comparisons.net_change) >= 0 ? 'text-green-400' : 'text-red-400'
                      }`}>
                        {goalData.comparisons.net_change}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Categories View */}
        {selectedView === 'categories' && (
          <div
            className="rounded-xl p-6"
            className="finance-card"
          >
            <h3 className="text-xl font-semibold text-white mb-6">Spending by Category</h3>
            <div className="space-y-4">
              {overview.category_breakdown.map((category, index) => (
                <div
                  key={category.category}
                  className="rounded-lg border border-gray-600/50"
                  className="bg-gray-800/60 border border-gray-600/50 rounded-lg"
                >
                  <div
                    className="p-4 cursor-pointer hover:bg-gray-700/50 transition-colors"
                    onClick={() => setExpandedCategory(expandedCategory === category.category ? null : category.category)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-4 h-4 rounded-full bg-gradient-to-br ${getCategoryColor(index)}`}></div>
                        <div>
                          <span className="font-medium text-white">{category.category}</span>
                          <span className="text-sm text-gray-400 ml-2">
                            ({category.transaction_count} transactions)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <div className="font-semibold text-white">{formatCurrency(category.amount)}</div>
                          <div className="text-sm text-gray-400">{formatPercentage(category.percentage)}</div>
                        </div>
                        <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${
                          expandedCategory === category.category ? 'rotate-180' : ''
                        }`} />
                      </div>
                    </div>
                    
                    {/* Progress bar */}
                    <div className="mt-3">
                      <div className="w-full bg-white/20 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all duration-300 bg-gradient-to-r ${getCategoryColor(index)}`}
                          style={{ width: `${category.percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  {/* Subcategories */}
                  {expandedCategory === category.category && (
                    <div className="border-t border-gray-600/50 p-4" style={{background: 'rgba(255, 255, 255, 0.05)'}}>
                      <h4 className="text-sm font-medium text-gray-200 mb-3">Subcategories</h4>
                      <div className="space-y-2">
                        {category.subcategories.map((sub) => (
                          <div key={sub.name} className="flex items-center justify-between py-2">
                            <div>
                              <span className="text-sm text-gray-200">{sub.name}</span>
                              <span className="text-xs text-gray-400 ml-2">
                                ({sub.transaction_count} transactions, {sub.merchant_count} merchants)
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium text-gray-200">{formatCurrency(sub.amount)}</div>
                              <div className="text-xs text-gray-400">
                                {formatPercentage(sub.percentage)} • avg {formatCurrency(sub.avg_amount)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Top Payees View */}
        {selectedView === 'payees' && payeeAnalysis && (
          <div
            className="rounded-xl p-6"
            className="finance-card"
          >
            <h3 className="text-xl font-semibold text-white mb-6">Top Spending by Payee</h3>
            <div className="space-y-4">
              {payeeAnalysis.map((payee, index) => (
                <div
                  key={payee.merchant_id || index}
                  className="rounded-lg p-4 hover:scale-105 transition-all duration-300"
                  className="bg-gray-800/60 border border-gray-600/50 rounded-lg"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <div className="flex-shrink-0">
                          <div className={`w-3 h-3 rounded-full bg-gradient-to-br ${getCategoryColor(index)}`}></div>
                        </div>
                        <div>
                          <h4 className="font-medium text-white">{payee.payee_name}</h4>
                          <div className="text-sm text-gray-400">
                            {payee.categories.join(', ')} • Last: {payee.days_since_last} days ago
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-white">{formatCurrency(payee.total_spent)}</div>
                      <div className="text-sm text-gray-400">
                        {payee.transaction_count} transactions • avg {formatCurrency(payee.avg_transaction)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Account Analysis View */}
        {selectedView === 'accounts' && (
          <div
            className="rounded-xl p-6"
            className="finance-card"
          >
            <h3 className="text-xl font-semibold text-white mb-6">Account Performance Analysis</h3>
            <div className="space-y-6">
              {/* Account Type Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                {overview.account_breakdown.map((account, index) => (
                  <div
                    key={account.account_type}
                    className="rounded-lg p-4 hover:scale-105 transition-all duration-300"
                    className="bg-gray-800/60 border border-gray-600/50 rounded-lg"
                  >
                    <h4 className="font-medium text-white capitalize mb-4 flex items-center">
                      <Building className="w-4 h-4 mr-2" />
                      {account.account_type.replace('_', ' ')}
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-300">Spending:</span>
                        <span className="font-medium text-red-400">{formatCurrency(account.spending)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-300">Income:</span>
                        <span className="font-medium text-green-400">{formatCurrency(account.income)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-300">Transfers:</span>
                        <span className="font-medium text-blue-400">{formatCurrency(account.transfers)}</span>
                      </div>
                      <div className="flex justify-between border-t border-gray-600/50 pt-2">
                        <span className="text-gray-300">Net:</span>
                        <span className={`font-bold ${
                          account.net >= 0 ? 'text-green-400' : 'text-red-400'
                        }`}>
                          {formatCurrency(account.net)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-gray-400">
                        <span>Transactions:</span>
                        <span>{account.transaction_count}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Top Merchants */}
              <div>
                <h4 className="text-lg font-semibold text-white mb-4">Top Merchants</h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {overview.top_merchants.map((merchant, index) => (
                    <div
                      key={merchant.merchant_id}
                      className="rounded-lg p-4 hover:scale-105 transition-all duration-300"
                      className="bg-gray-800/60 border border-gray-600/50 rounded-lg"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h4 className="font-medium text-white">{merchant.merchant_name || 'Unknown Merchant'}</h4>
                          <p className="text-sm text-gray-400">{merchant.merchant_category}</p>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-white">{formatCurrency(merchant.total_spent)}</div>
                          <div className="text-xs text-gray-400">
                            {merchant.transaction_count} transactions
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-300">Avg Transaction:</span>
                          <span className="font-medium text-white">{formatCurrency(merchant.avg_transaction)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-300">Frequency Score:</span>
                          <span className="font-medium text-white">{merchant.frequency_score.toFixed(3)}/day</span>
                        </div>
                        <div className="mt-2">
                          <span className="text-gray-400 text-xs">Categories: </span>
                          <span className="text-xs text-gray-200">{merchant.categories.join(', ')}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}