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
      <div className="min-h-screen py-8 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div
              className="rounded-xl p-8 mx-auto max-w-md"
              style={getGlassStyle(0.15)}
            >
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400 mx-auto"></div>
              <p className="mt-4 text-white/80">Loading sophisticated analytics...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen py-8 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className="rounded-xl p-6 border border-red-300/30"
            style={{...getGlassStyle(0.15), background: 'rgba(239, 68, 68, 0.1)'}}
          >
            <div className="flex items-center">
              <AlertTriangle className="w-5 h-5 text-red-400 mr-3" />
              <p className="text-red-200">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="min-h-screen py-8 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className="rounded-xl p-12 text-center"
            style={getGlassStyle(0.15)}
          >
            <BarChart3 className="mx-auto h-12 w-12 text-blue-400 mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No data available</h3>
            <p className="text-white/70 mb-4">Upload CSV files to see sophisticated analytics</p>
            <Link
              href="/upload"
              className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-sm font-medium rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all duration-200 shadow-lg"
            >
              Upload CSV File
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 left-0 w-96 h-96 bg-gradient-to-br from-blue-400 to-purple-600 rounded-full blur-3xl transform -translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-gradient-to-br from-pink-400 to-red-600 rounded-full blur-3xl transform translate-x-1/2 translate-y-1/2"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header */}
        <div className="mb-8">
          <div
            className="rounded-xl p-6 mb-6"
            style={getGlassStyle(0.15)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <Link
                  href="/upload"
                  className="inline-flex items-center text-blue-400 hover:text-blue-300 mr-6 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Upload
                </Link>
                <div>
                  <h1 className="text-3xl font-bold text-white">Financial Command Center</h1>
                  <p className="text-white/70 mt-1">
                    {overview.total_stats.total_transactions} transactions • {overview.total_stats.unique_merchants} merchants • {overview.total_stats.categories_count} categories
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => setIsDarkMode(!isDarkMode)}
                  className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <Eye className="w-5 h-5 text-white/70" />
                </button>
                <button className="p-2 rounded-lg hover:bg-white/10 transition-colors">
                  <Settings className="w-5 h-5 text-white/70" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Widget Selector */}
        <div className="mb-8">
          <div
            className="rounded-xl p-2"
            style={getGlassStyle(0.1)}
          >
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
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg'
                      : 'text-white/70 hover:text-white hover:bg-white/10'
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
              <div
                className="rounded-xl p-6 group hover:scale-105 transition-all duration-300"
                style={getGlassStyle(0.15)}
              >
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-red-400 to-red-600">
                      <TrendingDown className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-white/70">Total Spending</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(overview.total_stats.total_spending)}</p>
                    <p className="text-xs text-white/50 mt-1">Excluding transfers</p>
                  </div>
                </div>
              </div>

              <div
                className="rounded-xl p-6 group hover:scale-105 transition-all duration-300"
                style={getGlassStyle(0.15)}
              >
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-green-400 to-green-600">
                      <TrendingUp className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-white/70">Total Income</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(overview.total_stats.total_income)}</p>
                    <p className="text-xs text-white/50 mt-1">All income sources</p>
                  </div>
                </div>
              </div>

              <div
                className="rounded-xl p-6 group hover:scale-105 transition-all duration-300"
                style={getGlassStyle(0.15)}
              >
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className={`p-3 rounded-xl bg-gradient-to-br ${overview.total_stats.net_income >= 0 ? 'from-emerald-400 to-emerald-600' : 'from-red-400 to-red-600'}`}>
                      <Target className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-white/70">Net Income</p>
                    <p className={`text-2xl font-bold ${overview.total_stats.net_income >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {formatCurrency(overview.total_stats.net_income)}
                    </p>
                    <p className="text-xs text-white/50 mt-1">Income - Spending</p>
                  </div>
                </div>
              </div>

              <div
                className="rounded-xl p-6 group hover:scale-105 transition-all duration-300"
                style={getGlassStyle(0.15)}
              >
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-400 to-purple-600">
                      <Activity className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-white/70">Avg Transaction</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(overview.total_stats.avg_transaction)}</p>
                    <p className="text-xs text-white/50 mt-1">{overview.total_stats.unique_merchants} merchants</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Account Type Breakdown */}
            <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Account Breakdown</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {overview.account_breakdown.map((account) => (
                  <div key={account.account_type} className="border border-gray-200 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 capitalize mb-2">{account.account_type.replace('_', ' ')}</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Spending:</span>
                        <span className="font-medium text-red-600">{formatCurrency(account.spending)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Income:</span>
                        <span className="font-medium text-green-600">{formatCurrency(account.income)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Transfers:</span>
                        <span className="font-medium text-blue-600">{formatCurrency(account.transfers)}</span>
                      </div>
                      <div className="flex justify-between border-t pt-2">
                        <span className="text-gray-600">Net:</span>
                        <span className={`font-medium ${account.net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(account.net)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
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
              style={getGlassStyle(0.15)}
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-white">Cash Flow Analysis</h3>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-white/70">Net Flow:</span>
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
                  <div className="text-sm text-white/70">Total Income</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-400">
                    {formatCurrency(cashFlowData.summary.total_spending)}
                  </div>
                  <div className="text-sm text-white/70">Total Spending</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-400">
                    {cashFlowData.summary.average_savings_rate}%
                  </div>
                  <div className="text-sm text-white/70">Avg Savings Rate</div>
                </div>
              </div>

              <div className="space-y-3">
                {cashFlowData.cash_flow_periods.slice(-6).map((period, index) => (
                  <div key={period.period} className="flex items-center justify-between p-3 rounded-lg bg-white/5">
                    <div className="flex items-center space-x-4">
                      <div className="text-sm font-medium text-white">{period.period}</div>
                      <div className="text-xs text-white/70">{period.savings_rate}% savings</div>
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
              style={getGlassStyle(0.15)}
            >
              <h3 className="text-xl font-semibold text-white mb-6">Goal Tracking & Projections</h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div
                  className="rounded-lg p-4"
                  style={getGlassStyle(0.1)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-white/70">Spending Change</span>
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
                  style={getGlassStyle(0.1)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-white/70">Income Change</span>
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
                  style={getGlassStyle(0.1)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-white/70">Daily Burn Rate</span>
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
                      <span className="text-white/70">Projected Spending:</span>
                      <span className="text-red-400 font-medium">
                        {formatCurrency(goalData.projections.monthly_spending_projection)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/70">Projected Income:</span>
                      <span className="text-green-400 font-medium">
                        {formatCurrency(goalData.projections.monthly_income_projection)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-white/20 pt-2">
                      <span className="text-white/70">Projected Net:</span>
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
                      <span className="text-white/70">Previous Period:</span>
                      <span className="text-white/80">
                        {formatCurrency(goalData.previous_period.total_spending)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/70">Current Period:</span>
                      <span className="text-white/80">
                        {formatCurrency(goalData.current_period.total_spending)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-white/20 pt-2">
                      <span className="text-white/70">Net Change:</span>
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
            style={getGlassStyle(0.15)}
          >
            <h3 className="text-xl font-semibold text-white mb-6">Spending by Category</h3>
            <div className="space-y-4">
              {overview.category_breakdown.map((category, index) => (
                <div
                  key={category.category}
                  className="rounded-lg border border-white/20"
                  style={getGlassStyle(0.1)}
                >
                  <div
                    className="p-4 cursor-pointer hover:bg-white/10 transition-colors"
                    onClick={() => setExpandedCategory(expandedCategory === category.category ? null : category.category)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-4 h-4 rounded-full bg-gradient-to-br ${getCategoryColor(index)}`}></div>
                        <div>
                          <span className="font-medium text-white">{category.category}</span>
                          <span className="text-sm text-white/60 ml-2">
                            ({category.transaction_count} transactions)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <div className="font-semibold text-white">{formatCurrency(category.amount)}</div>
                          <div className="text-sm text-white/60">{formatPercentage(category.percentage)}</div>
                        </div>
                        <ChevronDown className={`w-5 h-5 text-white/60 transition-transform ${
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
                    <div className="border-t border-white/20 p-4" style={{background: 'rgba(255, 255, 255, 0.05)'}}>
                      <h4 className="text-sm font-medium text-white/80 mb-3">Subcategories</h4>
                      <div className="space-y-2">
                        {category.subcategories.map((sub) => (
                          <div key={sub.name} className="flex items-center justify-between py-2">
                            <div>
                              <span className="text-sm text-white/90">{sub.name}</span>
                              <span className="text-xs text-white/50 ml-2">
                                ({sub.transaction_count} transactions, {sub.merchant_count} merchants)
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium text-white/90">{formatCurrency(sub.amount)}</div>
                              <div className="text-xs text-white/50">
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
            style={getGlassStyle(0.15)}
          >
            <h3 className="text-xl font-semibold text-white mb-6">Top Spending by Payee</h3>
            <div className="space-y-4">
              {payeeAnalysis.map((payee, index) => (
                <div
                  key={payee.merchant_id || index}
                  className="rounded-lg p-4 hover:scale-105 transition-all duration-300"
                  style={getGlassStyle(0.1)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <div className="flex-shrink-0">
                          <div className={`w-3 h-3 rounded-full bg-gradient-to-br ${getCategoryColor(index)}`}></div>
                        </div>
                        <div>
                          <h4 className="font-medium text-white">{payee.payee_name}</h4>
                          <div className="text-sm text-white/60">
                            {payee.categories.join(', ')} • Last: {payee.days_since_last} days ago
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-white">{formatCurrency(payee.total_spent)}</div>
                      <div className="text-sm text-white/60">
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
            style={getGlassStyle(0.15)}
          >
            <h3 className="text-xl font-semibold text-white mb-6">Account Performance Analysis</h3>
            <div className="space-y-6">
              {/* Account Type Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                {overview.account_breakdown.map((account, index) => (
                  <div
                    key={account.account_type}
                    className="rounded-lg p-4 hover:scale-105 transition-all duration-300"
                    style={getGlassStyle(0.1)}
                  >
                    <h4 className="font-medium text-white capitalize mb-4 flex items-center">
                      <Building className="w-4 h-4 mr-2" />
                      {account.account_type.replace('_', ' ')}
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-white/70">Spending:</span>
                        <span className="font-medium text-red-400">{formatCurrency(account.spending)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-white/70">Income:</span>
                        <span className="font-medium text-green-400">{formatCurrency(account.income)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-white/70">Transfers:</span>
                        <span className="font-medium text-blue-400">{formatCurrency(account.transfers)}</span>
                      </div>
                      <div className="flex justify-between border-t border-white/20 pt-2">
                        <span className="text-white/70">Net:</span>
                        <span className={`font-bold ${
                          account.net >= 0 ? 'text-green-400' : 'text-red-400'
                        }`}>
                          {formatCurrency(account.net)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-white/50">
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
                      style={getGlassStyle(0.1)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h4 className="font-medium text-white">{merchant.merchant_name || 'Unknown Merchant'}</h4>
                          <p className="text-sm text-white/60">{merchant.merchant_category}</p>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-white">{formatCurrency(merchant.total_spent)}</div>
                          <div className="text-xs text-white/50">
                            {merchant.transaction_count} transactions
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-white/70">Avg Transaction:</span>
                          <span className="font-medium text-white">{formatCurrency(merchant.avg_transaction)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/70">Frequency Score:</span>
                          <span className="font-medium text-white">{merchant.frequency_score.toFixed(3)}/day</span>
                        </div>
                        <div className="mt-2">
                          <span className="text-white/60 text-xs">Categories: </span>
                          <span className="text-xs text-white/80">{merchant.categories.join(', ')}</span>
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