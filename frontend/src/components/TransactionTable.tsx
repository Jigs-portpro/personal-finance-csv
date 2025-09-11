'use client';

import React, { useState, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  ArrowUpDown, 
  Filter,
  Search,
  Calendar,
  DollarSign,
  Tag,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { 
  formatAmount, 
  formatDate, 
  getCategoryColor,
  getCategoryIcon,
  getConfidenceColor,
  formatConfidence,
  getAnomalySeverityColor
} from '../utils/formatters';

interface Transaction {
  transaction_id: string;
  date: string;
  amount: number;
  original_description: string;
  cleaned_description: string;
  merchant_id?: any;
  category: string;
  subcategory: string;
  is_income: boolean;
  is_recurring: boolean;
  anomaly_flags: any[];
  created_at: string;
}

interface TransactionTableProps {
  transactions: Transaction[];
  isLoading?: boolean;
  pagination?: {
    current_page: number;
    total_pages: number;
    total_count: number;
    per_page: number;
  };
  onPageChange?: (page: number) => void;
  onSort?: (field: string, order: 'asc' | 'desc') => void;
  onFilter?: (filters: any) => void;
  onTransactionUpdate?: (transactionId: string) => void;
  showFilters?: boolean;
}

const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions,
  isLoading = false,
  pagination,
  onPageChange,
  onSort,
  onFilter,
  onTransactionUpdate,
  showFilters = true,
}) => {
  const [sortField, setSortField] = useState<string>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    start_date: '',
    end_date: '',
    category: '',
    amount_min: '',
    amount_max: '',
    is_income: '',
    is_recurring: '',
  });

  const handleSort = (field: string) => {
    const newOrder = sortField === field && sortOrder === 'asc' ? 'desc' : 'asc';
    setSortField(field);
    setSortOrder(newOrder);
    onSort?.(field, newOrder);
  };

  const handleFilterChange = (key: string, value: any) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFilter?.(newFilters);
  };

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    // In a real implementation, you'd debounce this
    onFilter?.({ ...filters, search: term });
  };

  const clearFilters = () => {
    setFilters({
      start_date: '',
      end_date: '',
      category: '',
      amount_min: '',
      amount_max: '',
      is_income: '',
      is_recurring: '',
    });
    setSearchTerm('');
    onFilter?.({});
  };

  const categories = [
    'Food & Dining',
    'Transportation',
    'Shopping',
    'Entertainment',
    'Bills & Utilities',
    'Healthcare',
    'Travel',
    'Education',
    'Personal Care',
    'Income',
    'Transfers',
    'Other'
  ];

  const filteredTransactions = useMemo(() => {
    if (!searchTerm) return transactions;
    
    return transactions.filter(transaction =>
      transaction.original_description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.cleaned_description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.subcategory.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [transactions, searchTerm]);

  const SortButton: React.FC<{ field: string; children: React.ReactNode }> = ({ field, children }) => (
    <button
      onClick={() => handleSort(field)}
      className="flex items-center space-x-1 hover:text-primary-600 transition-colors"
    >
      <span>{children}</span>
      <ArrowUpDown className={`w-3 h-3 ${
        sortField === field ? 'text-primary-600' : 'text-gray-400'
      }`} />
    </button>
  );

  if (isLoading) {
    return (
      <div className="card">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-12 bg-gray-100 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <h2 className="text-xl font-semibold text-gray-900">
          Transactions
          {pagination && (
            <span className="text-sm font-normal text-gray-500 ml-2">
              ({pagination.total_count} total)
            </span>
          )}
        </h2>

        {showFilters && (
          <div className="flex items-center space-x-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search transactions..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="input pl-9 w-64"
              />
            </div>
            
            <button
              onClick={() => setShowFilterPanel(!showFilterPanel)}
              className={`btn-outline ${showFilterPanel ? 'bg-primary-50 border-primary-300' : ''}`}
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
            </button>

            {Object.values(filters).some(v => v) && (
              <button
                onClick={clearFilters}
                className="btn-secondary text-xs"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter Panel */}
      {showFilterPanel && (
        <div className="card bg-gray-50">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div>
              <label className="label text-xs">Start Date</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => handleFilterChange('start_date', e.target.value)}
                className="input text-sm"
              />
            </div>
            
            <div>
              <label className="label text-xs">End Date</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => handleFilterChange('end_date', e.target.value)}
                className="input text-sm"
              />
            </div>
            
            <div>
              <label className="label text-xs">Category</label>
              <select
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
                className="input text-sm"
              >
                <option value="">All Categories</option>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="label text-xs">Min Amount</label>
              <input
                type="number"
                step="0.01"
                value={filters.amount_min}
                onChange={(e) => handleFilterChange('amount_min', e.target.value)}
                className="input text-sm"
                placeholder="0.00"
              />
            </div>
            
            <div>
              <label className="label text-xs">Max Amount</label>
              <input
                type="number"
                step="0.01"
                value={filters.amount_max}
                onChange={(e) => handleFilterChange('amount_max', e.target.value)}
                className="input text-sm"
                placeholder="999999"
              />
            </div>
            
            <div>
              <label className="label text-xs">Type</label>
              <select
                value={filters.is_income}
                onChange={(e) => handleFilterChange('is_income', e.target.value)}
                className="input text-sm"
              >
                <option value="">All Types</option>
                <option value="true">Income</option>
                <option value="false">Expense</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>
                  <SortButton field="date">Date</SortButton>
                </th>
                <th>Description</th>
                <th>
                  <SortButton field="category">Category</SortButton>
                </th>
                <th>
                  <SortButton field="amount">Amount</SortButton>
                </th>
                <th>Merchant</th>
                <th>Flags</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-500">
                    No transactions found
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((transaction) => (
                  <tr key={transaction.transaction_id} className="group">
                    <td className="font-medium">
                      <div className="flex items-center space-x-2">
                        <Calendar className="w-3 h-3 text-gray-400" />
                        <span>{formatDate(transaction.date, 'MMM dd')}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {formatDate(transaction.date, 'yyyy')}
                      </div>
                    </td>
                    
                    <td>
                      <div className="max-w-xs">
                        <div className="font-medium text-sm truncate">
                          {transaction.cleaned_description}
                        </div>
                        {transaction.original_description !== transaction.cleaned_description && (
                          <div className="text-xs text-gray-500 truncate">
                            {transaction.original_description}
                          </div>
                        )}
                      </div>
                    </td>
                    
                    <td>
                      <div className="flex items-center space-x-2">
                        <span className="text-lg">
                          {getCategoryIcon(transaction.category)}
                        </span>
                        <div>
                          <div className={`text-xs px-2 py-1 rounded-full ${getCategoryColor(transaction.category)}`}>
                            {transaction.category}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {transaction.subcategory}
                          </div>
                        </div>
                      </div>
                    </td>
                    
                    <td>
                      <div className="text-right">
                        <div className={`font-semibold ${
                          transaction.is_income ? 'text-green-600' : 'text-gray-900'
                        }`}>
                          {formatAmount(transaction.amount)}
                        </div>
                        {transaction.is_recurring && (
                          <div className="flex items-center justify-end space-x-1 mt-1">
                            <RefreshCw className="w-3 h-3 text-blue-500" />
                            <span className="text-xs text-blue-600">Recurring</span>
                          </div>
                        )}
                      </div>
                    </td>
                    
                    <td>
                      {transaction.merchant_id ? (
                        <div>
                          <div className="font-medium text-sm">
                            {transaction.merchant_id.clean_name}
                          </div>
                          <div className={`text-xs ${getConfidenceColor(transaction.merchant_id.confidence_score)}`}>
                            {formatConfidence(transaction.merchant_id.confidence_score)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-sm">Unknown</span>
                      )}
                    </td>
                    
                    <td>
                      <div className="flex items-center space-x-1">
                        {transaction.anomaly_flags.map((flag, index) => (
                          <div
                            key={index}
                            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              getAnomalySeverityColor(flag.severity)
                            }`}
                            title={flag.description}
                          >
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            {flag.type}
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && pagination.total_pages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Showing{' '}
                <span className="font-medium">
                  {((pagination.current_page - 1) * pagination.per_page) + 1}
                </span>
                {' '}-{' '}
                <span className="font-medium">
                  {Math.min(pagination.current_page * pagination.per_page, pagination.total_count)}
                </span>
                {' '}of{' '}
                <span className="font-medium">{pagination.total_count}</span>
                {' '}results
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => onPageChange?.(pagination.current_page - 1)}
                  disabled={pagination.current_page <= 1}
                  className="btn-outline btn-sm disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                <div className="flex items-center space-x-1">
                  {Array.from({ length: Math.min(5, pagination.total_pages) }, (_, i) => {
                    let pageNum;
                    if (pagination.total_pages <= 5) {
                      pageNum = i + 1;
                    } else if (pagination.current_page <= 3) {
                      pageNum = i + 1;
                    } else if (pagination.current_page >= pagination.total_pages - 2) {
                      pageNum = pagination.total_pages - 4 + i;
                    } else {
                      pageNum = pagination.current_page - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => onPageChange?.(pageNum)}
                        className={`btn-sm ${
                          pagination.current_page === pageNum
                            ? 'btn-primary'
                            : 'btn-outline'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => onPageChange?.(pagination.current_page + 1)}
                  disabled={pagination.current_page >= pagination.total_pages}
                  className="btn-outline btn-sm disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TransactionTable;