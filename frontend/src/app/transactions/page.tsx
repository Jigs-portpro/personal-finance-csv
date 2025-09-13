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
  Receipt,
  Wallet,
  PiggyBank,
  Filter,
  Edit,
  Check,
  X,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { transactionsAPI } from '@/utils/api';

interface Transaction {
  transaction_id: string;
  date: string;
  amount: number;
  original_description: string;
  cleaned_description: string;
  category: string;
  subcategory: string;
  account_type: string;
  account_id: string;
  account_name?: string;
  bank_name?: string;
  is_income: boolean;
  is_recurring: boolean;
  merchant_id?: string;
  created_at: string;
}

interface CategoryData {
  category: string;
  subcategories: string[];
}

interface FilterOptions {
  categories: string[];
  accounts: Array<{
    account_id: string;
    account_name: string;
    account_type: string;
  }>;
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

const getAccountIcon = (type: string) => {
  switch (type) {
    case 'checking':
      return <Wallet className="h-4 w-4 text-blue-600" />;
    case 'savings':
      return <PiggyBank className="h-4 w-4 text-green-600" />;
    case 'credit_card':
      return <CreditCard className="h-4 w-4 text-purple-600" />;
    case 'investment':
      return <TrendingUp className="h-4 w-4 text-yellow-600" />;
    default:
      return <Wallet className="h-4 w-4 text-gray-600" />;
  }
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({ categories: [], accounts: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [stats, setStats] = useState({
    total: 0,
    income: 0,
    expenses: 0,
    net: 0
  });
  const [selectedTransactions, setSelectedTransactions] = useState<string[]>([]);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [bulkEditCategory, setBulkEditCategory] = useState('');
  const [bulkEditSubcategory, setBulkEditSubcategory] = useState('');
  const [bulkEditDescription, setBulkEditDescription] = useState('');
  const [categoriesData, setCategoriesData] = useState<CategoryData[]>([]);
  const [bulkEditLoading, setBulkEditLoading] = useState(false);

  const columns: ColumnDef<Transaction>[] = [
    {
      id: 'select',
      header: ({ table }) => (
        <input
          type="checkbox"
          checked={table.getIsAllPageRowsSelected()}
          onChange={(e) => {
            table.toggleAllPageRowsSelected(!!e.target.checked);
            handleSelectAll(!!e.target.checked);
          }}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selectedTransactions.includes(row.original.transaction_id)}
          onChange={(e) => handleSelectTransaction(row.original.transaction_id, e.target.checked)}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
      ),
      enableSorting: false,
    },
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
        <div className="max-w-xs">
          <div className="font-medium text-gray-900 truncate">{cleaned}</div>
          {original !== cleaned && (
            <div className="text-xs text-gray-500 truncate" title={original}>
              {original}
            </div>
          )}
          {isRecurring && (
            <span className="inline-flex items-center px-2 py-1 mt-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
              🔄 Recurring
            </span>
          )}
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
          <div>
            <div className={cn(
              'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
              getCategoryColor(category)
            )}>
              {category}
            </div>
            {subcategory && (
              <div className="text-xs text-gray-500 mt-1">{subcategory}</div>
            )}
          </div>
        </div>
      );
    },
    filterFn: 'includesString',
  },
  {
    accessorKey: 'account_name',
    header: 'Account',
    cell: ({ row }) => {
      const accountName = row.getValue('account_name') as string;
      const accountType = row.original.account_type;
      const bankName = row.original.bank_name;
      
      return (
        <div className="flex items-center space-x-2">
          {getAccountIcon(accountType)}
          <div>
            <div className="font-medium text-gray-900">
              {accountName || `${accountType.replace('_', ' ')}`}
            </div>
            {bankName && (
              <div className="text-xs text-gray-500">{bankName}</div>
            )}
          </div>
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

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      const [transactionsResponse, filterOptionsResponse, categoriesResponse] = await Promise.all([
        transactionsAPI.getTransactions({ limit: 10000 }),
        transactionsAPI.getFilterOptions(),
        transactionsAPI.getFixedCategories()
      ]);
      
      if (transactionsResponse.success) {
        const txns = transactionsResponse.data;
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
      }
      
      if (filterOptionsResponse.success) {
        setFilterOptions(filterOptionsResponse.data);
      }
      
      if (categoriesResponse.success) {
        setCategoriesData(categoriesResponse.data.categories);
      }
      
    } catch (err: any) {
      setError(err.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  // Handle bulk edit functions
  const handleBulkUpdateCategory = async () => {
    if (!bulkEditCategory || !bulkEditSubcategory) {
      alert('Please select both category and subcategory');
      return;
    }

    try {
      setBulkEditLoading(true);
      const response = await transactionsAPI.bulkUpdateCategory(selectedTransactions, bulkEditCategory, bulkEditSubcategory);
      
      if (response.success) {
        alert(`Successfully updated ${response.data.modified_count} transactions`);
        await fetchData(); // Refresh data
        setSelectedTransactions([]);
        setShowBulkEdit(false);
        setBulkEditCategory('');
        setBulkEditSubcategory('');
      }
    } catch (error: any) {
      alert(`Error updating transactions: ${error.message}`);
    } finally {
      setBulkEditLoading(false);
    }
  };

  const handleBulkUpdateDescription = async () => {
    if (!bulkEditDescription.trim()) {
      alert('Please enter a description');
      return;
    }

    try {
      setBulkEditLoading(true);
      const response = await transactionsAPI.bulkUpdateDescription(selectedTransactions, bulkEditDescription.trim());
      
      if (response.success) {
        alert(`Successfully updated descriptions for ${response.data.modified_count} transactions`);
        await fetchData(); // Refresh data
        setSelectedTransactions([]);
        setShowBulkEdit(false);
        setBulkEditDescription('');
      }
    } catch (error: any) {
      alert(`Error updating descriptions: ${error.message}`);
    } finally {
      setBulkEditLoading(false);
    }
  };

  const handleSelectTransaction = (transactionId: string, isSelected: boolean) => {
    if (isSelected) {
      setSelectedTransactions(prev => [...prev, transactionId]);
    } else {
      setSelectedTransactions(prev => prev.filter(id => id !== transactionId));
    }
  };

  const handleSelectAll = (isSelected: boolean) => {
    if (isSelected) {
      setSelectedTransactions(filteredTransactions.map(t => t.transaction_id));
    } else {
      setSelectedTransactions([]);
    }
  };

  const getSubcategoriesForCategory = (category: string): string[] => {
    const categoryData = categoriesData.find(c => c.category === category);
    return categoryData ? categoryData.subcategories : [];
  };

  // Filter transactions based on selected filters
  const filteredTransactions = transactions.filter((transaction) => {
    if (selectedCategory && transaction.category !== selectedCategory) return false;
    if (selectedAccount && transaction.account_id !== selectedAccount) return false;
    return true;
  });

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
              <p className="text-2xl font-bold text-green-600">+{formatCurrency(stats.income)}</p>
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
              <p className="text-2xl font-bold text-red-600">-{formatCurrency(stats.expenses)}</p>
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
              <p className={`text-2xl font-bold ${stats.net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {stats.net >= 0 ? '+' : '-'}{formatCurrency(Math.abs(stats.net))}
              </p>
            </div>
            <div className={`p-3 rounded-full ${stats.net >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
              <DollarSign className={`w-6 h-6 ${stats.net >= 0 ? 'text-green-600' : 'text-red-600'}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Filters:</span>
          </div>
          
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">All Categories</option>
            {filterOptions.categories.map((category) => (
              <option key={category} value={category}>
                {getCategoryIcon(category)} {category}
              </option>
            ))}
          </select>

          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">All Accounts</option>
            {filterOptions.accounts.map((account) => (
              <option key={account.account_id} value={account.account_id}>
                {account.account_name || `${account.account_type.replace('_', ' ')}`}
              </option>
            ))}
          </select>

          {(selectedCategory || selectedAccount) && (
            <button
              onClick={() => {
                setSelectedCategory('');
                setSelectedAccount('');
              }}
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Bulk Edit Actions */}
      {selectedTransactions.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-blue-900">
                {selectedTransactions.length} transaction{selectedTransactions.length > 1 ? 's' : ''} selected
              </h3>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowBulkEdit(!showBulkEdit)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                <Edit className="w-4 h-4" />
                Bulk Edit
              </button>
              <button
                onClick={() => setSelectedTransactions([])}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Clear Selection
              </button>
            </div>
          </div>

          {showBulkEdit && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-blue-200">
              {/* Bulk Category Update */}
              <div className="space-y-4">
                <h4 className="font-semibold text-blue-900">Update Category</h4>
                <div className="space-y-3">
                  <select
                    value={bulkEditCategory}
                    onChange={(e) => {
                      setBulkEditCategory(e.target.value);
                      setBulkEditSubcategory('');
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Select Category</option>
                    {categoriesData.map((categoryData) => (
                      <option key={categoryData.category} value={categoryData.category}>
                        {categoryData.category}
                      </option>
                    ))}
                  </select>

                  <select
                    value={bulkEditSubcategory}
                    onChange={(e) => setBulkEditSubcategory(e.target.value)}
                    disabled={!bulkEditCategory}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                  >
                    <option value="">Select Subcategory</option>
                    {getSubcategoriesForCategory(bulkEditCategory).map((subcategory) => (
                      <option key={subcategory} value={subcategory}>
                        {subcategory}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={handleBulkUpdateCategory}
                    disabled={!bulkEditCategory || !bulkEditSubcategory || bulkEditLoading}
                    className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {bulkEditLoading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Updating...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Update Categories
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Bulk Description Update */}
              <div className="space-y-4">
                <h4 className="font-semibold text-blue-900">Update Description</h4>
                <div className="space-y-3">
                  <input
                    type="text"
                    value={bulkEditDescription}
                    onChange={(e) => setBulkEditDescription(e.target.value)}
                    placeholder="Enter new description..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />

                  <button
                    onClick={handleBulkUpdateDescription}
                    disabled={!bulkEditDescription.trim() || bulkEditLoading}
                    className="w-full px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {bulkEditLoading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Updating...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Update Descriptions
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transactions Table */}
      <div className="bg-white rounded-lg shadow-sm border">
        <div className="px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">
            {filteredTransactions.length === transactions.length 
              ? 'All Transactions' 
              : `Filtered Transactions (${filteredTransactions.length} of ${transactions.length})`
            }
          </h2>
        </div>
        <DataTable columns={columns} data={filteredTransactions} />
      </div>
    </div>
  );
}