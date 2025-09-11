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
  ArrowRight
} from 'lucide-react';
import { analyticsAPI } from '../utils/api';
import { formatCurrency, formatPercentage, getCategoryColor } from '../utils/formatters';
import Link from 'next/link';

interface DashboardData {
  total_spending: number;
  total_income: number;
  net_change: number;
  spending_trends: any[];
  category_breakdown: any[];
  recent_transactions: any[];
  active_subscriptions: any;
  anomalies: any[];
}

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState(30); // Default 30 days

  useEffect(() => {
    fetchDashboardData();
  }, [dateRange]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - dateRange);

      const response = await analyticsAPI.getDashboardData(
        startDate.toISOString().split('T')[0],
        endDate.toISOString().split('T')[0]
      );

      if (response.success) {
        setDashboardData(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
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

  if (!dashboardData) {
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

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#84CC16', '#F97316'];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Financial overview for the last {dateRange} days
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(parseInt(e.target.value))}
            className="input"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last year</option>
          </select>
          
          <Link href="/upload" className="btn-primary">
            <Upload className="w-4 h-4 mr-2" />
            Upload CSV
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="stats-card positive">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Income</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(dashboardData.total_income)}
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
              <p className="text-sm text-gray-600">Total Spending</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(dashboardData.total_spending)}
              </p>
            </div>
            <div className="p-3 bg-red-100 rounded-full">
              <TrendingDown className="w-6 h-6 text-red-600" />
            </div>
          </div>
        </div>

        <div className={`stats-card ${dashboardData.net_change >= 0 ? 'positive' : 'negative'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Net Change</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(dashboardData.net_change)}
              </p>
            </div>
            <div className={`p-3 rounded-full ${
              dashboardData.net_change >= 0 ? 'bg-green-100' : 'bg-red-100'
            }`}>
              <DollarSign className={`w-6 h-6 ${
                dashboardData.net_change >= 0 ? 'text-green-600' : 'text-red-600'
              }`} />
            </div>
          </div>
        </div>

        <div className="stats-card neutral">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Active Subscriptions</p>
              <p className="text-2xl font-bold text-gray-900">
                {dashboardData.active_subscriptions?.count || 0}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {formatCurrency(dashboardData.active_subscriptions?.total_monthly_cost || 0)}/mo
              </p>
            </div>
            <div className="p-3 bg-blue-100 rounded-full">
              <CreditCard className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending Trends */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Spending Trends
          </h3>
          {dashboardData.spending_trends.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dashboardData.spending_trends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="period" />
                <YAxis tickFormatter={(value) => `$${value}`} />
                <Tooltip 
                  formatter={(value: any) => [formatCurrency(value), 'Amount']}
                />
                <Line 
                  type="monotone" 
                  dataKey="spending" 
                  stroke="#3B82F6" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              No spending data available
            </div>
          )}
        </div>

        {/* Category Breakdown */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Spending by Category
          </h3>
          {dashboardData.category_breakdown.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={dashboardData.category_breakdown.slice(0, 8)}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="amount"
                  label={({ category, percentage }) => `${category} (${percentage}%)`}
                >
                  {dashboardData.category_breakdown.slice(0, 8).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => [formatCurrency(value), 'Amount']} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              No category data available
            </div>
          )}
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
            <Link href="/transactions" className="text-primary-600 hover:text-primary-700 text-sm">
              View all →
            </Link>
          </div>
          
          <div className="space-y-3">
            {dashboardData.recent_transactions.slice(0, 5).map((transaction, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="font-medium text-sm">{transaction.cleaned_description}</p>
                    <p className="text-xs text-gray-500">{transaction.category}</p>
                  </div>
                </div>
                <span className={`font-semibold ${
                  transaction.is_income ? 'text-green-600' : 'text-gray-900'
                }`}>
                  {formatCurrency(Math.abs(transaction.amount))}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Anomalies and Alerts */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Anomalies & Alerts
            </h3>
            <Link href="/transactions?filter=anomalies" className="text-primary-600 hover:text-primary-700 text-sm">
              View all →
            </Link>
          </div>
          
          {dashboardData.anomalies.length > 0 ? (
            <div className="space-y-3">
              {dashboardData.anomalies.slice(0, 5).map((anomaly, index) => (
                <div key={index} className="flex items-start space-x-3 p-3 bg-yellow-50 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      {anomaly.transaction.cleaned_description}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      {anomaly.flags[0]?.description}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(Math.abs(anomaly.transaction.amount))}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              <p>No anomalies detected</p>
            </div>
          )}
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