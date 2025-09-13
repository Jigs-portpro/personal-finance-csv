'use client';

import * as React from 'react';
import { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  CreditCard, 
  AlertCircle,
  Calendar,
  Upload,
  ArrowRight,
  Receipt
} from 'lucide-react';
import { transactionsAPI } from '../utils/api';
import { formatCurrency, formatPercentage, getCategoryColor } from '../utils/formatters';
import Link from 'next/link';
import { BackgroundGradient } from '@/components/ui/aceternity/background-gradient';
import { TextGenerateEffect } from '@/components/ui/aceternity/text-generate-effect';
import { HoverEffect } from '@/components/ui/aceternity/hover-effect';
// import { SimplifiedSparkles } from '@/components/ui/aceternity/sparkles-core';
import NumberTicker from '@/components/ui/aceternity/number-ticker';

// Lazy load heavy components for better performance
const AnimatedPieChart = lazy(() => import('@/components/ui/aceternity/animated-chart').then(module => ({ default: module.AnimatedPieChart })));
const BackgroundBeams = lazy(() => import('@/components/ui/aceternity/background-beams').then(module => ({ default: module.BackgroundBeams })));

// Loading components for lazy-loaded elements
const ChartSkeleton = () => (
  <div className="animate-pulse h-[300px] bg-gray-200 rounded-lg flex items-center justify-center">
    <div className="text-gray-500">Loading chart...</div>
  </div>
);

interface Transaction {
  transaction_id: string;
  date: string;
  amount: number;
  cleaned_description: string;
  category: string;
  subcategory: string;
  is_income: boolean;
  is_recurring: boolean;
}

interface DashboardStats {
  totalTransactions: number;
  totalIncome: number;
  totalExpenses: number;
  netAmount: number;
  recentTransactions: Transaction[];
  categoryBreakdown: Array<{category: string; amount: number; count: number}>;
}

// The backend now handles smart categorization, so we simplified the frontend logic

const Dashboard = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasData, setHasData] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      // Fetch transactions first to check if data exists
      const response = await fetch('/api/transactions?limit=1000');
      const data = await response.json();

      if (data.success && data.data && data.data.length > 0) {
        const txns = data.data as Transaction[];
        setTransactions(txns);
        setHasData(true);
        
        // Calculate dashboard stats from transaction data
        // Now use backend categorization - only exclude 'Transfers' category
        const incomeTransactions = txns.filter(t => t.is_income && t.category !== 'Transfers');
        const income = incomeTransactions.reduce((sum, t) => sum + Math.abs(t.amount), 0);
        
        // For expenses, exclude 'Transfers' but include 'Bills & Utilities' (which now has credit card payments)
        const expenseTransactions = txns.filter(t => 
          !t.is_income && 
          t.category !== 'Transfers'
        );
        const expenses = expenseTransactions.reduce((sum, t) => sum + Math.abs(t.amount), 0);
        
        // Get category breakdown using the filtered transactions
        const categoryMap = new Map<string, {amount: number; count: number}>();
        
        expenseTransactions.forEach(t => {
          const category = t.category; // Use backend category directly
          const existing = categoryMap.get(category) || {amount: 0, count: 0};
          categoryMap.set(category, {
            amount: existing.amount + Math.abs(t.amount),
            count: existing.count + 1
          });
        });
        
        const categoryBreakdown = Array.from(categoryMap.entries())
          .map(([category, data]) => ({category, ...data}))
          .sort((a, b) => b.amount - a.amount);

        setStats({
          totalTransactions: txns.length,
          totalIncome: income,
          totalExpenses: expenses,
          netAmount: income - expenses,
          recentTransactions: txns.slice(0, 5),
          categoryBreakdown: categoryBreakdown.slice(0, 8)
        });
      } else {
        setHasData(false);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      setHasData(false);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-80 bg-gray-200 rounded-lg"></div>
            <div className="h-80 bg-gray-200 rounded-lg"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-blue-50 via-white to-purple-50">
        {/* <SimplifiedSparkles className="absolute inset-0 z-0" /> */}
        <BackgroundGradient className="min-h-screen flex items-center justify-center">
          <div className="relative z-10 text-center py-12 px-8 max-w-4xl mx-auto">
            <div className="mb-8">
              <Upload className="w-20 h-20 text-blue-600 mx-auto mb-6 animate-pulse" />
            </div>
            <TextGenerateEffect
              words="Welcome to Personal Finance Tracker"
              className="text-4xl md:text-6xl font-bold text-gray-900 mb-6"
            />
            <div className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
              Get started by uploading your bank CSV files to see intelligent categorization and insights with AI-powered analysis.
            </div>
            <BackgroundGradient className="inline-block rounded-full p-1">
              <Link 
                href="/upload" 
                className="inline-flex items-center px-8 py-4 bg-white text-blue-600 font-semibold rounded-full hover:bg-gray-50 transition-colors duration-300 shadow-lg"
              >
                Upload Your First CSV
                <ArrowRight className="w-5 h-5 ml-2" />
              </Link>
            </BackgroundGradient>
          </div>
        </BackgroundGradient>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="p-8">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Processing your transaction data...</p>
        </div>
      </div>
    );
  }

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#84CC16', '#F97316'];

  // Memoize heavy calculations for better performance
  const memoizedStats = useMemo(() => {
    return stats;
  }, [stats?.totalTransactions, stats?.totalIncome, stats?.totalExpenses, stats?.netAmount]);

  const statsCards = useMemo(() => {
    if (!stats) return [];
    
    return [
      {
        title: "Total Transactions",
        description: "All imported transactions",
        value: (
          <NumberTicker 
            value={stats.totalTransactions} 
            className="text-2xl font-bold text-gray-900"
            delay={0.2}
          />
        ),
        icon: <Receipt className="w-6 h-6 text-blue-600" />,
        color: "text-gray-900"
      },
      {
        title: "Total Income",
        description: "Money earned",
        value: (
          <div className="text-2xl font-bold text-green-600">
            $<NumberTicker 
              value={stats.totalIncome} 
              className="text-green-600"
              delay={0.4}
              decimalPlaces={2}
            />
          </div>
        ),
        icon: <TrendingUp className="w-6 h-6 text-green-600" />,
        color: "text-green-600"
      },
      {
        title: "Total Expenses", 
        description: "Money spent",
        value: (
          <div className="text-2xl font-bold text-red-600">
            $<NumberTicker 
              value={stats.totalExpenses} 
              className="text-red-600"
              delay={0.6}
              decimalPlaces={2}
            />
          </div>
        ),
        icon: <TrendingDown className="w-6 h-6 text-red-600" />,
        color: "text-red-600"
      },
      {
        title: "Net Amount",
        description: "Income minus expenses",
        value: (
          <div className={`text-2xl font-bold ${stats.netAmount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {stats.netAmount >= 0 ? '+$' : '-$'}
            <NumberTicker 
              value={Math.abs(stats.netAmount)} 
              className={stats.netAmount >= 0 ? 'text-green-600' : 'text-red-600'}
              delay={0.8}
              decimalPlaces={2}
            />
          </div>
        ),
        icon: <DollarSign className={`w-6 h-6 ${stats.netAmount >= 0 ? 'text-green-600' : 'text-red-600'}`} />,
        color: stats.netAmount >= 0 ? 'text-green-600' : 'text-red-600'
      }
    ];
  }, [stats]);

  const renderMainDiv = () => (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* <SimplifiedSparkles className="absolute inset-0 z-0 opacity-20" aria-hidden="true" /> */}
      <div className="relative z-10 p-4 sm:p-6 max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Hero Header */}
        <header aria-labelledby="dashboard-title">
          <BackgroundGradient className="rounded-3xl mb-6 sm:mb-8">
            <div className="p-4 sm:p-8 text-center">
              <h1 id="dashboard-title">
                <TextGenerateEffect
                  words="Financial Dashboard"
                  className="text-2xl sm:text-4xl md:text-5xl font-bold text-white mb-4"
                />
              </h1>
              <p className="text-lg sm:text-xl text-gray-200 mb-6 px-2" aria-describedby="dashboard-summary">
                <span id="dashboard-summary">Comprehensive overview of {stats.totalTransactions.toLocaleString()} transactions with AI-powered insights</span>
              </p>
              <Link 
                href="/upload" 
                className="inline-flex items-center px-6 py-3 bg-white/20 backdrop-blur-sm text-white font-semibold rounded-full hover:bg-white/30 transition-all duration-300"
                aria-label="Upload more financial data files"
              >
                <Upload className="w-4 h-4 mr-2" aria-hidden="true" />
                Upload More Data
              </Link>
            </div>
          </BackgroundGradient>
        </header>

        {/* Enhanced Stats Cards */}
        <HoverEffect items={statsCards} className="mb-6 sm:mb-8" />

      {/* Charts Row */}
      <section aria-labelledby="charts-section">
        <h2 id="charts-section" className="sr-only">Financial Data Visualization</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Category Breakdown */}
          <article aria-labelledby="category-chart-title">
            <BackgroundGradient className="rounded-2xl p-1">
          <Suspense fallback={
            <div className="bg-white rounded-xl p-4 sm:p-6 h-full">
              <div className="animate-pulse">
                <div className="h-6 bg-gray-200 rounded w-48 mb-4"></div>
                <ChartSkeleton />
              </div>
            </div>
          }>
            <BackgroundBeams className="bg-white rounded-xl p-4 sm:p-6 h-full">
              <div className="relative z-10">
                <h3 id="category-chart-title" className="text-lg font-semibold text-gray-900 mb-4">
                  Expenses by Category
                </h3>
                {stats.categoryBreakdown.length > 0 ? (
                  <div className="h-[300px]">
                    <Suspense fallback={<ChartSkeleton />}>
                      <AnimatedPieChart 
                        data={stats.categoryBreakdown}
                        colors={COLORS}
                      />
                    </Suspense>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-gray-500">
                    No expense data available
                  </div>
                )}
              </div>
            </BackgroundBeams>
          </Suspense>
        </BackgroundGradient>
          </article>

        {/* Top Categories List */}
        <article aria-labelledby="category-list-title">
          <BackgroundGradient className="rounded-2xl p-1">
          <Suspense fallback={
            <div className="bg-white rounded-xl p-4 sm:p-6 h-full">
              <div className="animate-pulse">
                <div className="h-6 bg-gray-200 rounded w-48 mb-4"></div>
                <div className="space-y-4">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="flex justify-between items-center">
                      <div className="flex items-center space-x-3">
                        <div className="w-4 h-4 bg-gray-200 rounded-full"></div>
                        <div className="h-4 bg-gray-200 rounded w-24"></div>
                      </div>
                      <div className="h-4 bg-gray-200 rounded w-16"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          }>
            <BackgroundBeams className="bg-white rounded-xl p-4 sm:p-6 h-full">
            <div className="relative z-10">
              <h3 id="category-list-title" className="text-lg font-semibold text-gray-900 mb-4">
                Top Expense Categories
              </h3>
              <div className="space-y-4">
                {stats.categoryBreakdown.slice(0, 8).map((category, index) => {
                  const percentage = (category.amount / stats.totalExpenses) * 100;
                  return (
                    <div key={category.category} className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div 
                          className="w-4 h-4 rounded-full" 
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        ></div>
                        <div>
                          <p className="font-medium text-sm">{category.category}</p>
                          <p className="text-xs text-gray-500">{category.count} transactions</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">
                          $<NumberTicker 
                            value={category.amount} 
                            className="font-semibold"
                            delay={0.2 * index}
                            decimalPlaces={0}
                          />
                        </p>
                        <p className="text-xs text-gray-500">
                          <NumberTicker 
                            value={percentage} 
                            className="text-xs text-gray-500"
                            delay={0.3 * index}
                            decimalPlaces={1}
                          />%
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </BackgroundBeams>
          </Suspense>
        </BackgroundGradient>
          </article>
        </div>
      </section>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Recent Transactions */}
        <BackgroundGradient className="rounded-2xl p-1">
          <div className="bg-white rounded-xl p-4 sm:p-6 h-full">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Recent Transactions
            </h3>
            <Link href="/transactions" className="text-blue-600 hover:text-blue-700 text-sm font-medium">
              View all →
            </Link>
          </div>
          
          <div className="space-y-3">
            {stats.recentTransactions.map((transaction, index) => (
              <div key={transaction.transaction_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="font-medium text-sm">{transaction.cleaned_description}</p>
                    <div className="flex items-center space-x-2">
                      <p className="text-xs text-gray-500">{transaction.category}</p>
                      {transaction.is_recurring && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          Recurring
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className={`font-semibold ${
                  transaction.is_income ? 'text-green-600' : 'text-red-600'
                }`}>
                  {transaction.is_income ? '+' : '-'}{formatCurrency(Math.abs(transaction.amount))}
                </span>
              </div>
            ))}
          </div>
          </div>
        </BackgroundGradient>

        {/* Quick Insights */}
        <BackgroundGradient className="rounded-2xl p-1">
          <div className="bg-white rounded-xl p-4 sm:p-6 h-full">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Quick Insights
            </h3>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">
                  Average expense: {stats.categoryBreakdown.reduce((sum, cat) => sum + cat.count, 0) > 0 
                    ? formatCurrency(stats.totalExpenses / stats.categoryBreakdown.reduce((sum, cat) => sum + cat.count, 0))
                    : formatCurrency(0)}
                </p>
                <p className="text-xs text-gray-600">
                  {stats.categoryBreakdown.reduce((sum, cat) => sum + cat.count, 0)} actual spending transactions (excludes transfers)
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg">
              <Receipt className="w-5 h-5 text-green-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">
                  Top category: {stats.categoryBreakdown[0]?.category || 'N/A'}
                </p>
                <p className="text-xs text-gray-600">
                  {formatCurrency(stats.categoryBreakdown[0]?.amount || 0)} in expenses
                </p>
              </div>
            </div>

            {transactions.filter(t => t.is_recurring).length > 0 && (
              <div className="flex items-center space-x-3 p-3 bg-purple-50 rounded-lg">
                <CreditCard className="w-5 h-5 text-purple-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {transactions.filter(t => t.is_recurring).length} recurring transactions detected
                  </p>
                  <p className="text-xs text-gray-600">
                    <Link href="/subscriptions" className="text-purple-600 hover:text-purple-700">
                      Manage subscriptions →
                    </Link>
                  </p>
                </div>
              </div>
            )}
          </div>
          </div>
        </BackgroundGradient>
      </div>

      {/* Quick Actions */}
      <BackgroundGradient className="rounded-2xl p-1">
        <div className="bg-white rounded-xl p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <Link href="/upload" className="btn-outline text-center">
            <Upload className="w-5 h-5 mx-auto mb-2" />
            Upload CSV
          </Link>
          <Link href="/transactions" className="btn-outline text-center">
            <Calendar className="w-5 h-5 mx-auto mb-2" />
            View Transactions
          </Link>
          <Link href="/subscriptions" className="btn-outline text-center">
            <CreditCard className="w-5 h-5 mx-auto mb-2" />
            Manage Subscriptions
          </Link>
          <Link href="/analytics" className="btn-outline text-center">
            <TrendingUp className="w-5 h-5 mx-auto mb-2" />
            View Analytics
          </Link>
        </div>
        </div>
      </BackgroundGradient>
      </div>
    </div>
  );

  return renderMainDiv();
};

export default Dashboard;