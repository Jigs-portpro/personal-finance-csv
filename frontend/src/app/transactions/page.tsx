'use client';

import { useState, useEffect } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/ui/data-table';
import { 
  Calendar, 
  DollarSign, 
  Tag, 
  ArrowUpRight, 
  ArrowDownLeft,
  TrendingUp,
  CreditCard,
  Receipt
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Transaction {
  transaction_id: string;
  date: string;
  amount: number;
  original_description: string;
  cleaned_description: string;
  category: string;
  subcategory: string;
  account_type: string;
  is_income: boolean;
  is_recurring: boolean;
  merchant_id?: string;
  created_at: string;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(Math.abs(amount));
};

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

const getCategoryIcon = (category: string) => {
  const iconMap: Record<string, any> = {
    'Food & Dining': '🍽️',
    'Transportation': '🚗',
    'Shopping': '🛍️',
    'Entertainment': '🎬',
    'Bills & Utilities': '💡',
    'Healthcare': '🏥',
    'Travel': '✈️',
    'Education': '📚',
    'Personal Care': '💄',
    'Income': '💰',
    'Transfers': '🔄',
    'Technology': '💻',
    'Financial Services': '🏦',
    'Other': '📋'
  };
  return iconMap[category] || '📋';
};

const getCategoryColor = (category: string) => {
  const colorMap: Record<string, string> = {
    'Food & Dining': 'bg-orange-100 text-orange-800',
    'Transportation': 'bg-blue-100 text-blue-800',
    'Shopping': 'bg-purple-100 text-purple-800',
    'Entertainment': 'bg-pink-100 text-pink-800',
    'Bills & Utilities': 'bg-yellow-100 text-yellow-800',
    'Healthcare': 'bg-red-100 text-red-800',
    'Travel': 'bg-indigo-100 text-indigo-800',
    'Education': 'bg-green-100 text-green-800',
    'Personal Care': 'bg-teal-100 text-teal-800',
    'Income': 'bg-emerald-100 text-emerald-800',
    'Transfers': 'bg-gray-100 text-gray-800',
    'Technology': 'bg-cyan-100 text-cyan-800',
    'Financial Services': 'bg-slate-100 text-slate-800',
    'Other': 'bg-neutral-100 text-neutral-800'
  };
  return colorMap[category] || 'bg-gray-100 text-gray-800';
};

const columns: ColumnDef<Transaction>[] = [
  {
    accessorKey: 'date',
    header: 'Date',
    cell: ({ row }) => {
      const date = row.getValue('date') as string;
      return (
        <div className="flex items-center space-x-2">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="font-medium">{formatDate(date)}</span>
        </div>
      );
    },
    sortingFn: 'datetime',
  },
  {
    accessorKey: 'cleaned_description',
    header: 'Description',
    cell: ({ row }) => {
      const cleaned = row.getValue('cleaned_description') as string;
      const original = row.original.original_description;
      const isRecurring = row.original.is_recurring;
      
      return (
        <div className="min-w-0">
          <div className="flex items-center space-x-2">
            <p className="font-medium text-gray-900 truncate">{cleaned}</p>
            {isRecurring && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Recurring
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 truncate mt-1">{original}</p>
        </div>
      );
    },
    filterFn: 'includesString',
  },
  {
    accessorKey: 'category',
    header: 'Category',
    cell: ({ row }) => {
      const category = row.getValue('category') as string;
      const subcategory = row.original.subcategory;
      
      return (
        <div className="flex items-center space-x-2">
          <span className="text-lg">{getCategoryIcon(category)}</span>
          <div className="min-w-0">
            <span className={cn(
              'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
              getCategoryColor(category)
            )}>
              {category}
            </span>
            <p className="text-xs text-gray-500 mt-1 truncate">{subcategory}</p>
          </div>
        </div>
      );
    },
    filterFn: 'includesString',
  },
  {
    accessorKey: 'account_type',
    header: 'Account',
    cell: ({ row }) => {
      const accountType = row.getValue('account_type') as string;
      const getAccountIcon = (type: string) => {
        switch (type) {
          case 'checking':
            return <CreditCard className="h-4 w-4 text-blue-600" />;
          case 'savings':
            return <DollarSign className="h-4 w-4 text-green-600" />;
          case 'credit_card':
            return <CreditCard className="h-4 w-4 text-red-600" />;
          case 'investment':
            return <TrendingUp className="h-4 w-4 text-purple-600" />;
          default:
            return <Receipt className="h-4 w-4 text-gray-600" />;
        }
      };
      
      return (
        <div className="flex items-center space-x-2">
          {getAccountIcon(accountType)}
          <span className="capitalize text-sm font-medium">
            {accountType.replace('_', ' ')}
          </span>
        </div>
      );
    },
    filterFn: 'includesString',
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ row }) => {
      const amount = row.getValue('amount') as number;
      const isIncome = row.original.is_income;
      
      return (
        <div className="flex items-center space-x-2">
          {isIncome ? (
            <ArrowUpRight className="h-4 w-4 text-green-600" />
          ) : (
            <ArrowDownLeft className="h-4 w-4 text-red-600" />
          )}
          <span className={cn(
            'font-semibold',
            isIncome ? 'text-green-600' : 'text-red-600'
          )}>
            {isIncome ? '+' : '-'}{formatCurrency(amount)}
          </span>
        </div>
      );
    },
    sortingFn: 'alphanumeric',
  },
];

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    income: 0,
    expenses: 0,
    net: 0
  });

  useEffect(() => {
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    try {
      const response = await fetch('/api/transactions?limit=10000');
      const data = await response.json();
      
      if (data.success) {
        const txns = data.data;
        setTransactions(txns);
        
        // Calculate stats
        const income = txns.filter((t: Transaction) => t.is_income).reduce((sum: number, t: Transaction) => sum + Math.abs(t.amount), 0);
        const expenses = txns.filter((t: Transaction) => !t.is_income).reduce((sum: number, t: Transaction) => sum + Math.abs(t.amount), 0);
        
        setStats({
          total: txns.length,
          income,
          expenses,
          net: income - expenses
        });
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to fetch transactions');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-64"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="h-96 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Transactions</h1>
        <p className="text-gray-600 mt-2">
          View, search, and analyze all your imported transactions
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="stats-card neutral">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Transactions</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total.toLocaleString()}</p>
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
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.income)}</p>
            </div>
            <div className="p-3 bg-green-100 rounded-full">
              <ArrowUpRight className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="stats-card negative">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Expenses</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.expenses)}</p>
            </div>
            <div className="p-3 bg-red-100 rounded-full">
              <ArrowDownLeft className="w-6 h-6 text-red-600" />
            </div>
          </div>
        </div>

        <div className={`stats-card ${stats.net >= 0 ? 'positive' : 'negative'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Net Amount</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.net >= 0 ? '+' : '-'}{formatCurrency(Math.abs(stats.net))}
              </p>
            </div>
            <div className={`p-3 rounded-full ${stats.net >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
              <DollarSign className={`w-6 h-6 ${stats.net >= 0 ? 'text-green-600' : 'text-red-600'}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="card">
        {transactions.length === 0 ? (
          <div className="text-center py-12">
            <DollarSign className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No transactions found</h3>
            <p className="text-gray-600 mb-4">
              Upload a CSV file to see your transactions here
            </p>
          </div>
        ) : (
          <DataTable columns={columns} data={transactions} />
        )}
      </div>
    </div>
  );
}