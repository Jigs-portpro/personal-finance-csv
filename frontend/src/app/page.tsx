'use client';

import * as React from 'react';
import { useState, useEffect, useMemo } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  CreditCard, 
  Calendar,
  Upload,
  ArrowRight,
  Receipt,
  Activity,
  Target,
  BarChart3,
  PieChart,
  ExternalLink,
  RefreshCcw
} from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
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

interface FinanceCard {
  title: string;
  description: string;
  value?: string;
  count?: number;
  status: 'Active' | 'Pending' | 'Completed';
  updated: string;
  icon: React.ReactNode;
  link: string;
}

const Dashboard = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasData, setHasData] = useState(false);

  // Create finance cards that mimic the knowledge base design
  const financeCards: FinanceCard[] = useMemo(() => {
    if (!stats) return [];
    
    return [
      {
        title: "Account Overview",
        description: `Your financial accounts overview with ${stats.totalTransactions.toLocaleString()} total transactions across all connected accounts and cards.`,
        count: stats.totalTransactions,
        status: 'Active',
        updated: new Date().toLocaleDateString(),
        icon: <CreditCard className="h-5 w-5" />,
        link: "/accounts"
      },
      {
        title: "Transaction Analytics",
        description: `Comprehensive transaction analysis with smart categorization and spending pattern recognition across all your financial data.`,
        count: Math.floor(stats.totalExpenses),
        status: 'Active', 
        updated: new Date().toLocaleDateString(),
        icon: <BarChart3 className="h-5 w-5" />,
        link: "/transactions"
      },
      {
        title: "Income Tracking",
        description: `Track and analyze your income sources with detailed breakdowns and trend analysis to understand your earning patterns.`,
        count: Math.floor(stats.totalIncome),
        status: 'Active',
        updated: new Date().toLocaleDateString(),
        icon: <TrendingUp className="h-5 w-5" />,
        link: "/analytics"
      },
      {
        title: "Budget Management",
        description: `Intelligent budget tracking and expense categorization with AI-powered insights to help you manage your finances better.`,
        count: stats.categoryBreakdown.length,
        status: 'Active',
        updated: new Date().toLocaleDateString(),
        icon: <Target className="h-5 w-5" />,
        link: "/analytics"
      },
      {
        title: "Recurring Payments",
        description: `Monitor and manage your recurring payments, subscriptions, and automatic transactions to avoid unexpected charges.`,
        count: transactions.filter(t => t.is_recurring).length,
        status: transactions.filter(t => t.is_recurring).length > 0 ? 'Active' : 'Pending',
        updated: new Date().toLocaleDateString(),
        icon: <RefreshCcw className="h-5 w-5" />,
        link: "/subscriptions"
      },
      {
        title: "Financial Reports",
        description: `Generate detailed financial reports and export your data in various formats for accounting and tax preparation purposes.`,
        count: 946,
        status: 'Active',
        updated: new Date().toLocaleDateString(),
        icon: <Receipt className="h-5 w-5" />,
        link: "/analytics"
      }
    ];
  }, [stats, transactions]);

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
      <div className="space-y-6">
        <div className="animate-pulse grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 bg-gray-800/50 rounded-lg border border-gray-700"></div>
          ))}
        </div>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
        <div className="text-center">
          <Upload className="w-16 h-16 text-emerald-400 mx-auto mb-4 animate-pulse" />
          <h2 className="text-2xl font-semibold text-white mb-2">Welcome to Finance Hub</h2>
          <p className="text-gray-400 mb-6 max-w-md">
            Get started by uploading your bank CSV files to see intelligent categorization and insights with AI-powered analysis.
          </p>
          <Link 
            href="/upload" 
            className="inline-flex items-center px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg transition-colors duration-200"
          >
            Upload Your First CSV
            <ArrowRight className="w-4 h-4 ml-2" />
          </Link>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <p className="text-gray-400">Processing your transaction data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Finance Dashboard</h1>
          <p className="text-gray-400 mt-1">Monitor your financial health and insights</p>
        </div>
        <button className="glass-button px-4 py-2 text-sm text-blue-400 hover:text-blue-300 rounded-lg">
          + New Module
        </button>
      </div>

      {/* Quick Stats Overview - Now at top with glassmorphism */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="finance-card group">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
              <DollarSign className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Total Income</p>
              <p className="text-xl font-bold text-white">{formatCurrency(stats.totalIncome)}</p>
            </div>
          </div>
          <div className="absolute bottom-0 left-[15%] right-[15%] w-[70%] mx-auto h-[2px] bg-emerald-500 shadow-[0_0_10px_2px_rgba(16,185,129,0.4)] dark:shadow-[0_0_20px_5px_rgba(16,185,129,0.7)] opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
        
        <div className="finance-card group">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-lg bg-red-500/20 flex items-center justify-center border border-red-500/30">
              <TrendingDown className="h-5 w-5 text-red-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Total Expenses</p>
              <p className="text-xl font-bold text-white">{formatCurrency(stats.totalExpenses)}</p>
            </div>
          </div>
          <div className="absolute bottom-0 left-[15%] right-[15%] w-[70%] mx-auto h-[2px] bg-red-500 shadow-[0_0_10px_2px_rgba(239,68,68,0.4)] dark:shadow-[0_0_20px_5px_rgba(239,68,68,0.7)] opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
        
        <div className="finance-card group">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/20 flex items-center justify-center border border-blue-500/30">
              <Receipt className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Transactions</p>
              <p className="text-xl font-bold text-white">{stats.totalTransactions.toLocaleString()}</p>
            </div>
          </div>
          <div className="absolute bottom-0 left-[15%] right-[15%] w-[70%] mx-auto h-[2px] bg-blue-500 shadow-[0_0_10px_2px_rgba(59,130,246,0.4)] dark:shadow-[0_0_20px_5px_rgba(59,130,246,0.7)] opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
        
        <div className="finance-card group">
          <div className="flex items-center space-x-3">
            <div className={`h-10 w-10 rounded-lg ${stats.netAmount >= 0 ? 'bg-emerald-500/20 border-emerald-500/30' : 'bg-red-500/20 border-red-500/30'} flex items-center justify-center border`}>
              {stats.netAmount >= 0 ? 
                <TrendingUp className="h-5 w-5 text-emerald-400" /> :
                <TrendingDown className="h-5 w-5 text-red-400" />
              }
            </div>
            <div>
              <p className="text-sm text-gray-400">Net Balance</p>
              <p className={`text-xl font-bold ${stats.netAmount >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {stats.netAmount >= 0 ? '+' : ''}{formatCurrency(stats.netAmount)}
              </p>
            </div>
          </div>
          <div className={`absolute bottom-0 left-[15%] right-[15%] w-[70%] mx-auto h-[2px] ${stats.netAmount >= 0 ? 'bg-emerald-500 shadow-[0_0_10px_2px_rgba(16,185,129,0.4)] dark:shadow-[0_0_20px_5px_rgba(16,185,129,0.7)]' : 'bg-red-500 shadow-[0_0_10px_2px_rgba(239,68,68,0.4)] dark:shadow-[0_0_20px_5px_rgba(239,68,68,0.7)]'} opacity-0 group-hover:opacity-100 transition-opacity`} />
        </div>
      </div>

      {/* Finance Module Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {financeCards.map((card, index) => (
          <Link key={card.title} href={card.link}>
            <div className="finance-card group cursor-pointer relative overflow-hidden">
              {/* Card Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="text-blue-400 group-hover:text-blue-300 transition-colors">
                    {card.icon}
                  </div>
                  <h3 className="text-lg font-semibold text-white group-hover:text-blue-400 transition-colors">
                    {card.title}
                  </h3>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <ExternalLink className="h-4 w-4 text-gray-400" />
                </div>
              </div>

              {/* Card Description */}
              <p className="text-gray-400 text-sm mb-6 leading-relaxed">
                {card.description}
              </p>

              {/* Card Footer */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-4">
                  <span className="text-gray-500">Updated: {card.updated}</span>
                </div>
                <div className="flex items-center space-x-3">
                  {card.count && (
                    <div className="flex items-center space-x-1">
                      <div className="h-2 w-2 rounded-full bg-orange-400" />
                      <span className="text-orange-400 font-medium">{card.count.toLocaleString()}</span>
                    </div>
                  )}
                  <span className={`px-2 py-1 rounded-full text-xs font-medium border ${
                    card.status === 'Active' 
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                      : card.status === 'Pending'
                      ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
                      : 'bg-gray-500/20 text-gray-400 border-gray-500/30'
                  }`}>
                    {card.status}
                  </span>
                </div>
              </div>

              {/* Hover neon line effect */}
              <div className="absolute bottom-0 left-[15%] right-[15%] w-[70%] mx-auto h-[2px] bg-blue-500 shadow-[0_0_10px_2px_rgba(59,130,246,0.4)] dark:shadow-[0_0_20px_5px_rgba(59,130,246,0.7)] opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;