'use client';

import React, { useState, useEffect } from 'react';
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
      <div className="p-8">
        <div className="text-center py-12">
          <Upload className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            Welcome to Personal Finance Tracker
          </h2>
          <p className="text-gray-600 mb-6">
            Get started by uploading your bank CSV files to see intelligent categorization and insights.
          </p>
          <Link href="/upload" className="btn-primary btn-lg">
            Upload Your First CSV
            <ArrowRight className="w-5 h-5 ml-2" />
          </Link>
        </div>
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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Financial overview with {stats.totalTransactions.toLocaleString()} transactions
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          <Link href="/upload" className="btn-primary">
            <Upload className="w-4 h-4 mr-2" />
            Upload More Data
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="stats-card neutral">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Transactions</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.totalTransactions.toLocaleString()}
              </p>
            </div>
            <div className="p-3 bg-blue-100 rounded-full">
              <Receipt className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="stats-card positive">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Income</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(stats.totalIncome)}
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-full">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="stats-card negative">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Expenses</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(stats.totalExpenses)}
              </p>
            </div>
            <div className="p-3 bg-red-100 rounded-full">
              <TrendingDown className="w-6 h-6 text-red-600" />
            </div>
          </div>
        </div>

        <div className={`stats-card ${stats.netAmount >= 0 ? 'positive' : 'negative'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Net Amount</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.netAmount >= 0 ? '+' : ''}{formatCurrency(stats.netAmount)}
              </p>
            </div>
            <div className={`p-3 rounded-full ${
              stats.netAmount >= 0 ? 'bg-green-100' : 'bg-red-100'
            }`}>
              <DollarSign className={`w-6 h-6 ${
                stats.netAmount >= 0 ? 'text-green-600' : 'text-red-600'
              }`} />
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Expenses by Category
          </h3>
          {stats.categoryBreakdown.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={stats.categoryBreakdown}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="amount"
                  label={({ category, amount }) => `${category}: ${formatCurrency(amount)}`}
                >
                  {stats.categoryBreakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => [formatCurrency(value), 'Amount']} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              No expense data available
            </div>
          )}
        </div>

        {/* Top Categories List */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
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
                    <p className="font-semibold">{formatCurrency(category.amount)}</p>
                    <p className="text-xs text-gray-500">{percentage.toFixed(1)}%</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="card">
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

        {/* Quick Insights */}
        <div className="card">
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
      </div>

      {/* Quick Actions */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
    </div>
  );
};

export default Dashboard;