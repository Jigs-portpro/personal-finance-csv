'use client';

import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { 
  Calendar, 
  Tag, 
  ArrowUpRight, 
  ArrowDownLeft,
  TrendingUp,
  CreditCard,
  Receipt,
  Search,
  Download,
  ExternalLink,
  Grid3X3,
  List,
  Filter,
  Edit2,
  X,
  Check,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { transactionsAPI, merchantsAPI } from '@/utils/api';
import { format } from 'date-fns';
import { getAllCategories, getSubcategoriesForCategory } from '@/config/categories';

interface Transaction {
  _id: string;
  transaction_id: string;
  date: string;
  amount: number;
  original_description: string;
  cleaned_description: string;
  merchant_id: string;
  category: string;
  subcategory: string;
  account_id: string;
  account_type: 'checking' | 'savings' | 'credit_card' | 'investment';
  is_income: boolean;
  is_recurring: boolean;
  account_name?: string;
  bank_name?: string;
  anomaly_flags?: Array<{
    type: string;
    severity: string;
    description: string;
    confidence: number;
  }>;
}

interface FilterOptions {
  categories: string[];
  accounts: Array<{
    account_id: string;
    account_name: string;
    account_type: string;
  }>;
}

export default function TransactionsPage() {
  // State management
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [viewMode, setViewMode] = useState<'list' | 'card'>('card');
  
  // Sorting state
  const [sortField, setSortField] = useState<string>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  // Filter options
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    categories: [],
    accounts: []
  });
  
  // Stats state
  const [stats, setStats] = useState({
    total: 0,
    income: 0,
    expenses: 0,
    net: 0
  });
  
  // Bulk edit state
  const [selectedTransactions, setSelectedTransactions] = useState<string[]>([]);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [bulkEditMode, setBulkEditMode] = useState<'category' | 'description'>('category');
  const [bulkEditCategory, setBulkEditCategory] = useState('');
  const [bulkEditSubcategory, setBulkEditSubcategory] = useState('');
  const [bulkEditDescription, setBulkEditDescription] = useState('');
  const [bulkEditActualSubcategories, setBulkEditActualSubcategories] = useState<string[]>([]);
  
  // Individual edit state
  const [editingTransaction, setEditingTransaction] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    description: '',
    category: '',
    subcategory: ''
  });
  
  // Anomaly details state
  const [expandedAnomalies, setExpandedAnomalies] = useState<string[]>([]);

  // Actual subcategories from merchants
  const [actualSubcategories, setActualSubcategories] = useState<string[]>([]);

  // Data fetching
  useEffect(() => {
    fetchTransactions();
  }, [searchTerm, selectedCategory, selectedSubcategory, selectedAccount, currentPage, sortField, sortOrder]);

  useEffect(() => {
    fetchFilterOptions();
  }, []); // Only fetch filter options once on mount

  // Fetch actual subcategories when category changes
  useEffect(() => {
    console.log('🔄 Category changed to:', selectedCategory);
    if (selectedCategory) {
      fetchActualSubcategories(selectedCategory);
    } else {
      setActualSubcategories([]);
      console.log('🔄 Cleared subcategories');
    }
  }, [selectedCategory]);

  // Debounced search effect
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      setSearchTerm(searchInput);
      setCurrentPage(1); // Reset to first page on search
    }, 300);

    return () => clearTimeout(debounceTimer);
  }, [searchInput]);


  const fetchTransactions = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '25',
        ...(searchTerm && { search: searchTerm }),
        ...(selectedCategory && { category: selectedCategory }),
        ...(selectedSubcategory && { subcategory: selectedSubcategory }),
        ...(selectedAccount && { account: selectedAccount }),
        sort_by: sortField,
        sort_order: sortOrder
      });

      const paramsObj = Object.fromEntries(params);
      const response = await transactionsAPI.getTransactions(paramsObj);
      
      if (response.success) {
        setTransactions(response.data);
        setTotalPages(response.pagination?.total_pages || 1);
        setTotalCount(response.pagination?.total_count || 0);
        
        // Use API stats if available, otherwise calculate from current data
        if (response.stats) {
          setStats({
            total: response.stats.total_count || response.pagination?.total_count || 0,
            income: response.stats.total_income || 0,
            expenses: response.stats.total_expenses || 0,
            net: (response.stats.total_income || 0) - (response.stats.total_expenses || 0)
          });
        } else {
          // Fallback to calculating from current page data
          const income = response.data.filter((t: Transaction) => t.is_income && t.category !== 'Transfers').reduce((sum: number, t: Transaction) => sum + Math.abs(t.amount), 0);
          const expenses = response.data.filter((t: Transaction) => !t.is_income && t.category !== 'Transfers').reduce((sum: number, t: Transaction) => sum + Math.abs(t.amount), 0);
          
          setStats({
            total: response.pagination?.total_count || response.data.length,
            income,
            expenses,
            net: income - expenses
          });
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch transactions';
      setError(errorMessage);
      
      if (errorMessage.includes('Too many requests')) {
        toast.error('Server is busy. Please wait a moment and try again.');
        // Retry after 2 seconds
        setTimeout(() => {
          fetchTransactions();
        }, 2000);
      } else {
        toast.error('Failed to load transactions');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFilterOptions = async () => {
    try {
      const response = await transactionsAPI.getFilterOptions();
      if (response.success) {
        setFilterOptions(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch filter options:', err);
    }
  };

  const fetchActualSubcategories = async (category: string) => {
    try {
      console.log('🔍 Fetching subcategories for category:', category);
      const response = await merchantsAPI.getActualSubcategories(category);
      console.log('📋 Subcategories response:', response);
      if (response.success) {
        setActualSubcategories(response.data.subcategories);
        console.log('✅ Set subcategories:', response.data.subcategories);
      } else {
        console.error('❌ Subcategories API returned error:', response);
      }
    } catch (err) {
      console.error('❌ Failed to fetch actual subcategories:', err);
    }
  };

  const handleBulkCategoryUpdate = async () => {
    if (selectedTransactions.length === 0 || !bulkEditCategory || !bulkEditSubcategory) {
      toast.error('Please select transactions and choose a category/subcategory');
      return;
    }

    try {
      const response = await transactionsAPI.bulkUpdateCategory(
        selectedTransactions,
        bulkEditCategory,
        bulkEditSubcategory
      );

      if (response.success) {
        toast.success(`Updated ${response.data.modified_count} transactions`);
        setSelectedTransactions([]);
        setShowBulkEdit(false);
        setBulkEditMode('category');
        setBulkEditCategory('');
        setBulkEditSubcategory('');
        setBulkEditDescription('');
        fetchTransactions();
      }
    } catch (err) {
      toast.error('Failed to update transactions');
    }
  };

  const handleBulkDescriptionUpdate = async () => {
    if (selectedTransactions.length === 0 || !bulkEditDescription.trim()) {
      toast.error('Please select transactions and enter a description');
      return;
    }

    try {
      const response = await transactionsAPI.bulkUpdateDescription(
        selectedTransactions,
        bulkEditDescription.trim()
      );

      if (response.success) {
        toast.success(`Updated descriptions for ${response.data.modified_count} transactions`);
        setSelectedTransactions([]);
        setShowBulkEdit(false);
        setBulkEditMode('category');
        setBulkEditCategory('');
        setBulkEditSubcategory('');
        setBulkEditDescription('');
        fetchTransactions();
      }
    } catch (err) {
      toast.error('Failed to update transaction descriptions');
    }
  };

  const handleEditTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction.transaction_id);
    setEditForm({
      description: transaction.cleaned_description,
      category: transaction.category,
      subcategory: transaction.subcategory
    });
  };

  const handleSaveEdit = async () => {
    if (!editingTransaction) return;

    try {
      const response = await transactionsAPI.updateTransaction(editingTransaction, {
        cleaned_description: editForm.description,
        category: editForm.category,
        subcategory: editForm.subcategory
      });

      if (response.success) {
        toast.success('Transaction updated successfully');
        setEditingTransaction(null);
        setEditForm({ description: '', category: '', subcategory: '' });
        fetchTransactions();
      }
    } catch (err) {
      toast.error('Failed to update transaction');
    }
  };

  const handleCancelEdit = () => {
    setEditingTransaction(null);
    setEditForm({ description: '', category: '', subcategory: '' });
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
    setCurrentPage(1);
  };

  const handleSelectAll = () => {
    if (selectedTransactions.length === transactions.length) {
      setSelectedTransactions([]);
    } else {
      setSelectedTransactions(transactions.map(t => t.transaction_id));
    }
  };

  const toggleAnomalyExpansion = (transactionId: string) => {
    setExpandedAnomalies(prev => 
      prev.includes(transactionId)
        ? prev.filter(id => id !== transactionId)
        : [...prev, transactionId]
    );
  };

  const getAnomalySeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'text-red-400 bg-red-400/10 border-red-400/20';
      case 'medium':
        return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
      case 'low':
        return 'text-blue-400 bg-blue-400/10 border-blue-400/20';
      default:
        return 'text-gray-400 bg-gray-400/10 border-gray-400/20';
    }
  };



  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">⚠️ Error Loading Transactions</div>
          <p className="text-gray-600 dark:text-gray-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Transactions</h1>
          <p className="text-gray-300 mt-2">
            View and manage your financial transactions
          </p>
        </div>
        <Receipt className="h-12 w-12 text-cyan-400" />
      </div>

      {/* Search and Filters */}
      <div className="flex items-center gap-4 flex-wrap">
          {/* Search Input */}
          <div className="relative flex-1 min-w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search transactions..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-lg bg-gray-800/50 py-2 pl-10 pr-4 text-sm text-white placeholder-gray-400 border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
          
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setSelectedSubcategory(''); // Reset subcategory when category changes
              setCurrentPage(1);
            }}
            className="rounded-lg bg-gray-800/50 py-2 px-3 text-sm text-white border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none min-w-48"
          >
            <option value="">All Categories</option>
            {getAllCategories().map((category) => (
              <option key={category} value={category}>
                📁 {category}
              </option>
            ))}
          </select>

          {/* Subcategory Filter - Only show when category is selected */}
          {selectedCategory && (
            <select
              value={selectedSubcategory}
              onChange={(e) => {
                console.log('🏷️ Subcategory changed to:', e.target.value);
                setSelectedSubcategory(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-lg bg-gray-800/50 py-2 px-3 text-sm text-white border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none min-w-48"
            >
              <option value="">All Subcategories</option>
              {actualSubcategories.map((subcategory) => (
                <option key={subcategory} value={subcategory}>
                  📄 {subcategory}
                </option>
              ))}
            </select>
          )}
          {/* Debug info */}
          {selectedCategory && (
            <div className="text-xs text-gray-400">
              Debug: {actualSubcategories.length} subcategories found
            </div>
          )}
          
          {/* Account Filter */}
          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="rounded-lg bg-gray-800/50 py-2 px-3 text-sm text-white border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none min-w-32"
          >
            <option value="">All Accounts</option>
            {filterOptions.accounts.map((account) => (
              <option key={account.account_id} value={account.account_id}>
                {account.account_name} ({account.account_type})
              </option>
            ))}
          </select>

          {/* View Toggle */}
          <div className="flex items-center rounded-lg bg-gray-800/50 p-1">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                console.log('List view clicked');
                setViewMode('list');
              }}
              className={`p-2 rounded-md transition-all duration-200 ${
                viewMode === 'list'
                  ? 'bg-emerald-600/20 text-emerald-400'
                  : 'text-gray-400 hover:text-gray-300'
              }`}
              title="List View"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                console.log('Card view clicked');
                setViewMode('card');
              }}
              className={`p-2 rounded-md transition-all duration-200 ${
                viewMode === 'card'
                  ? 'bg-emerald-600/20 text-emerald-400'
                  : 'text-gray-400 hover:text-gray-300'
              }`}
              title="Card View"
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
          </div>

          {/* Clear All Button */}
          {(searchInput || selectedCategory || selectedAccount) && (
            <button
              onClick={() => {
                setSearchInput('');
                setSearchTerm('');
                setSelectedCategory('');
                setSelectedSubcategory('');
                setSelectedAccount('');
                setCurrentPage(1);
              }}
              className="glow-button-ghost glow-button-sm"
            >
              Clear All
            </button>
          )}

          {/* Select All and Bulk Edit */}
          {transactions.length > 0 && (
            <div className="flex items-center space-x-2">
              <button
                onClick={handleSelectAll}
                className="glow-button-secondary glow-button-sm flex items-center space-x-2"
              >
                <input
                  type="checkbox"
                  checked={selectedTransactions.length === transactions.length && transactions.length > 0}
                  onChange={() => {}}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 pointer-events-none"
                />
                <span>
                  {selectedTransactions.length === transactions.length && transactions.length > 0 
                    ? 'Deselect All' 
                    : `Select All (${transactions.length})`
                  }
                </span>
              </button>
              
              {selectedTransactions.length > 0 && (
                <button
                  onClick={() => setShowBulkEdit(true)}
                  className="glow-button-success glow-button-sm"
                >
                  Edit Selected ({selectedTransactions.length})
                </button>
              )}
            </div>
          )}

          {/* Export Button */}
          <button className="glow-button glow-button-sm flex items-center space-x-2">
            <Download className="h-4 w-4" />
            <span>Export</span>
          </button>
      </div>


      {/* Sort Controls */}
      {transactions.length > 0 && (
        <div className="flex items-center justify-between py-3">
          <div className="flex items-center space-x-4 text-sm text-gray-400">
            <span>Sort by:</span>
            <div className="flex space-x-2">
              <button
                onClick={() => handleSort('date')}
                className={`flex items-center space-x-1 px-3 py-1.5 rounded-md transition-colors ${
                  sortField === 'date'
                    ? 'bg-emerald-600/20 text-emerald-400'
                    : 'hover:bg-gray-700/50 text-gray-400 hover:text-white'
                }`}
              >
                <Calendar className="h-4 w-4" />
                <span>Date</span>
                {sortField === 'date' && (
                  sortOrder === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                )}
              </button>
              
              <button
                onClick={() => handleSort('amount')}
                className={`flex items-center space-x-1 px-3 py-1.5 rounded-md transition-colors ${
                  sortField === 'amount'
                    ? 'bg-emerald-600/20 text-emerald-400'
                    : 'hover:bg-gray-700/50 text-gray-400 hover:text-white'
                }`}
              >
                <span>$</span>
                <span>Amount</span>
                {sortField === 'amount' && (
                  sortOrder === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                )}
              </button>
              
              <button
                onClick={() => handleSort('cleaned_description')}
                className={`flex items-center space-x-1 px-3 py-1.5 rounded-md transition-colors ${
                  sortField === 'cleaned_description'
                    ? 'bg-emerald-600/20 text-emerald-400'
                    : 'hover:bg-gray-700/50 text-gray-400 hover:text-white'
                }`}
              >
                <span>Description</span>
                {sortField === 'cleaned_description' && (
                  sortOrder === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                )}
              </button>
              
              <button
                onClick={() => handleSort('category')}
                className={`flex items-center space-x-1 px-3 py-1.5 rounded-md transition-colors ${
                  sortField === 'category'
                    ? 'bg-emerald-600/20 text-emerald-400'
                    : 'hover:bg-gray-700/50 text-gray-400 hover:text-white'
                }`}
              >
                <Tag className="h-4 w-4" />
                <span>Category</span>
                {sortField === 'category' && (
                  sortOrder === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>
          
          <div className="text-sm text-gray-400">
            {totalCount} transactions{selectedCategory && ` in ${selectedCategory}`}{selectedSubcategory && ` • ${selectedSubcategory}`}
          </div>
        </div>
      )}

      {/* Transactions Display */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-4"></div>
              <p className="text-gray-400">Loading transactions...</p>
            </div>
          </div>
        ) : viewMode === 'card' ? (
          /* Card View */
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {transactions.map((transaction) => (
              <div key={transaction.transaction_id} className="transaction-card">
                {/* Transaction Content */}
                <div className="space-y-3">
                  {/* Header with Amount */}
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0 pr-8">
                      {editingTransaction === transaction.transaction_id ? (
                        <input
                          type="text"
                          value={editForm.description}
                          onChange={(e) => setEditForm({...editForm, description: e.target.value})}
                          className="w-full bg-gray-800/50 text-white text-sm rounded px-2 py-1 border border-gray-600 focus:border-emerald-500 focus:outline-none"
                          autoFocus
                        />
                      ) : (
                        <h3 className="text-sm font-medium text-white truncate" title={transaction.cleaned_description}>
                          {transaction.cleaned_description}
                        </h3>
                      )}
                      <div className="text-xs text-gray-400 mt-1 space-y-1">
                        <p>{format(new Date(transaction.date), "MMM dd, yyyy")}</p>
                        {transaction.original_description && transaction.original_description !== transaction.cleaned_description && (
                          <p className="text-xs text-gray-500 italic" title="Original bank description">
                            {transaction.original_description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right flex items-center space-x-2">
                      <span className={`text-lg font-semibold ${transaction.is_income ? 'text-emerald-400' : 'text-red-400'}`}>
                        ${Math.abs(transaction.amount).toFixed(2)}
                      </span>
                      {editingTransaction === transaction.transaction_id ? (
                        <div className="flex space-x-1">
                          <button
                            onClick={handleSaveEdit}
                            className="p-1 text-emerald-400 hover:text-emerald-300 transition-colors"
                            title="Save"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="p-1 text-red-400 hover:text-red-300 transition-colors"
                            title="Cancel"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleEditTransaction(transaction)}
                          className="p-1 text-gray-400 hover:text-white transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Category and Account */}
                  <div className="flex items-center space-x-4 text-xs">
                    <div className="flex items-center space-x-2">
                      <Tag className="h-3 w-3 text-gray-400" />
                      {editingTransaction === transaction.transaction_id ? (
                        <div className="flex space-x-2">
                          <select
                            value={editForm.category}
                            onChange={(e) => {
                              setEditForm({
                                ...editForm, 
                                category: e.target.value,
                                subcategory: ''
                              });
                            }}
                            className="bg-gray-800/50 text-white text-xs rounded px-1 py-0.5 border border-gray-600 focus:border-emerald-500 focus:outline-none"
                          >
                            <option value="">Select Category</option>
                            {getAllCategories().map((category) => (
                              <option key={category} value={category}>{category}</option>
                            ))}
                          </select>
                          {editForm.category && (
                            <select
                              value={editForm.subcategory}
                              onChange={(e) => setEditForm({...editForm, subcategory: e.target.value})}
                              className="bg-gray-800/50 text-white text-xs rounded px-1 py-0.5 border border-gray-600 focus:border-emerald-500 focus:outline-none"
                            >
                              <option value="">Select Subcategory</option>
                              {getSubcategoriesForCategory(editForm.category).map((subcategory) => (
                                <option key={subcategory} value={subcategory}>{subcategory}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span className="text-white font-medium">{transaction.category}</span>
                          <span className="text-gray-400 ml-1">• {transaction.subcategory}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Account Info */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-xs">
                      <CreditCard className="h-3 w-3 text-gray-400" />
                      <div>
                        <span className="text-gray-300">{transaction.account_name || 'Unknown'}</span>
                        <span className="text-gray-400 ml-2 capitalize">
                          {transaction.account_type?.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    {/* Selection Checkbox - Bottom Right */}
                    <input
                      type="checkbox"
                      checked={selectedTransactions.includes(transaction.transaction_id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedTransactions([...selectedTransactions, transaction.transaction_id]);
                        } else {
                          setSelectedTransactions(selectedTransactions.filter(id => id !== transaction.transaction_id));
                        }
                      }}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </div>

                  {/* Anomaly Flags */}
                  {transaction.anomaly_flags && transaction.anomaly_flags.length > 0 && (
                    <div className="pt-2 border-t border-gray-700/50">
                      <button
                        onClick={() => toggleAnomalyExpansion(transaction.transaction_id)}
                        className="flex items-center space-x-2 text-xs text-yellow-400 hover:text-yellow-300 transition-colors"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        <span>
                          {transaction.anomaly_flags.length} anomal{transaction.anomaly_flags.length === 1 ? 'y' : 'ies'} detected
                        </span>
                        {expandedAnomalies.includes(transaction.transaction_id) ? 
                          <ChevronUp className="h-3 w-3" /> : 
                          <ChevronDown className="h-3 w-3" />
                        }
                      </button>
                      
                      {expandedAnomalies.includes(transaction.transaction_id) && (
                        <div className="mt-2 space-y-2">
                          {transaction.anomaly_flags.map((anomaly, index) => (
                            <div
                              key={index}
                              className={`p-2 rounded-md border text-xs ${getAnomalySeverityColor(anomaly.severity)}`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-medium capitalize">{anomaly.type.replace('_', ' ')}</span>
                                <span className="text-xs opacity-75">
                                  {anomaly.severity} ({anomaly.confidence}% confidence)
                                </span>
                              </div>
                              <p className="opacity-90">{anomaly.description}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Recurring Indicator */}
                  {transaction.is_recurring && (
                    <div className="flex items-center space-x-2">
                      <div className="h-2 w-2 rounded-full bg-blue-400"></div>
                      <span className="text-xs text-blue-400">Recurring transaction</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* List View */
          <div className="finance-card">
            <div className="divide-y divide-gray-700/50">
              {transactions.map((transaction) => (
                <div key={transaction.transaction_id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedTransactions.includes(transaction.transaction_id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedTransactions([...selectedTransactions, transaction.transaction_id]);
                          } else {
                            setSelectedTransactions(selectedTransactions.filter(id => id !== transaction.transaction_id));
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-medium text-white truncate" title={transaction.cleaned_description}>
                            {transaction.cleaned_description}
                          </h3>
                          <span className={`text-lg font-semibold ml-4 ${transaction.is_income ? 'text-emerald-400' : 'text-red-400'}`}>
                            ${Math.abs(transaction.amount).toFixed(2)}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between mt-1">
                          <div className="flex items-center space-x-4 text-xs text-gray-400">
                            <span>{format(new Date(transaction.date), "MMM dd, yyyy")}</span>
                            <span>{transaction.category} • {transaction.subcategory}</span>
                            <span>{transaction.account_name || 'Unknown'}</span>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            {transaction.is_recurring && (
                              <div className="h-2 w-2 rounded-full bg-blue-400" title="Recurring"></div>
                            )}
                            {transaction.anomaly_flags && transaction.anomaly_flags.length > 0 && (
                              <div 
                                className="h-2 w-2 rounded-full bg-yellow-400 cursor-pointer" 
                                title={`${transaction.anomaly_flags.length} anomal${transaction.anomaly_flags.length === 1 ? 'y' : 'ies'} detected - Click to expand`}
                                onClick={() => toggleAnomalyExpansion(transaction.transaction_id)}
                              ></div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Expanded Anomaly Details for List View */}
                  {expandedAnomalies.includes(transaction.transaction_id) && 
                   transaction.anomaly_flags && transaction.anomaly_flags.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-700/50">
                      <div className="space-y-2">
                        {transaction.anomaly_flags.map((anomaly, index) => (
                          <div
                            key={index}
                            className={`p-2 rounded-md border text-xs ${getAnomalySeverityColor(anomaly.severity)}`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium capitalize">{anomaly.type.replace('_', ' ')}</span>
                              <span className="text-xs opacity-75">
                                {anomaly.severity} ({anomaly.confidence}% confidence)
                              </span>
                            </div>
                            <p className="opacity-90">{anomaly.description}</p>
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
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between py-4">
          <div className="text-sm text-gray-400">
            Showing {((currentPage - 1) * 25) + 1} to {Math.min(currentPage * 25, totalCount)} of {totalCount} transactions
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm transition-colors"
            >
              Previous
            </button>
            <span className="px-3 py-1.5 text-sm text-gray-300">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Bulk Edit Modal */}
      {showBulkEdit && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="finance-card max-w-md w-full">
            <h3 className="text-xl font-semibold mb-4 text-white">Edit {selectedTransactions.length} Transactions</h3>
            
            {/* Mode Selection */}
            <div className="mb-4">
              <div className="flex space-x-2 bg-gray-800/50 p-1 rounded-lg">
                <button
                  onClick={() => setBulkEditMode('category')}
                  className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    bulkEditMode === 'category'
                      ? 'bg-emerald-600 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-gray-700'
                  }`}
                >
                  Category
                </button>
                <button
                  onClick={() => setBulkEditMode('description')}
                  className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    bulkEditMode === 'description'
                      ? 'bg-emerald-600 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-gray-700'
                  }`}
                >
                  Description
                </button>
              </div>
            </div>
            
            <div className="space-y-4 mb-6">
              {bulkEditMode === 'category' ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Category</label>
                    <select
                      value={bulkEditCategory}
                      onChange={async (e) => {
                        const category = e.target.value;
                        setBulkEditCategory(category);
                        setBulkEditSubcategory('');

                        // Fetch actual subcategories for bulk edit
                        if (category) {
                          try {
                            const response = await merchantsAPI.getActualSubcategories(category);
                            if (response.success) {
                              setBulkEditActualSubcategories(response.data.subcategories);
                            }
                          } catch (err) {
                            console.error('Failed to fetch bulk edit subcategories:', err);
                          }
                        } else {
                          setBulkEditActualSubcategories([]);
                        }
                      }}
                      className="w-full rounded-lg bg-gray-800/50 py-2 px-3 text-white border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="">Select Category</option>
                      {getAllCategories().map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                  </div>

                  {bulkEditCategory && (
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">Subcategory</label>
                      <select
                        value={bulkEditSubcategory}
                        onChange={(e) => setBulkEditSubcategory(e.target.value)}
                        className="w-full rounded-lg bg-gray-800/50 py-2 px-3 text-white border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      >
                        <option value="">Select Subcategory</option>
                        {bulkEditActualSubcategories.map((subcategory) => (
                          <option key={subcategory} value={subcategory}>{subcategory}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Clean Name</label>
                  <input
                    type="text"
                    value={bulkEditDescription}
                    onChange={(e) => setBulkEditDescription(e.target.value)}
                    placeholder="Enter new description for all selected transactions"
                    className="w-full rounded-lg bg-gray-800/50 py-2 px-3 text-white border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    autoFocus
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    This will replace the clean name for all selected transactions
                  </p>
                </div>
              )}
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowBulkEdit(false);
                  setBulkEditMode('category');
                  setBulkEditCategory('');
                  setBulkEditSubcategory('');
                  setBulkEditDescription('');
                }}
                className="flex-1 px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={bulkEditMode === 'category' ? handleBulkCategoryUpdate : handleBulkDescriptionUpdate}
                disabled={
                  bulkEditMode === 'category'
                    ? !bulkEditCategory || !bulkEditSubcategory
                    : !bulkEditDescription.trim()
                }
                className="flex-1 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
              >
                Update
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}