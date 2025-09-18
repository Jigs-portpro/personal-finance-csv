'use client';

import { useState, useEffect } from 'react';
import { ArrowLeft, Search, Filter, Edit, Trash2, Merge, Users, Building, CheckCircle, AlertCircle, Star, Upload, FileText, X } from 'lucide-react';
import Link from 'next/link';
import { merchantsAPI } from '@/utils/api';
import { getAllCategories, getSubcategoriesForCategory } from '@/config/categories';
import toast from 'react-hot-toast';

interface Merchant {
  merchant_id: string;
  clean_name: string;
  original_names: string[];
  category: string;
  subcategory: string;
  confidence_score: number;
  user_verified: boolean;
  classification_method: string;
  transaction_count?: number;
  created_at: string;
  updated_at: string;
}

interface PaginationInfo {
  current_page: number;
  total_pages: number;
  total_count: number;
  per_page: number;
}

export default function MerchantsPage() {
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo>({
    current_page: 1,
    total_pages: 1,
    total_count: 0,
    per_page: 50
  });
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedMerchants, setSelectedMerchants] = useState<string[]>([]);
  const [editingMerchant, setEditingMerchant] = useState<Merchant | null>(null);
  const [mergeMode, setMergeMode] = useState(false);

  // Upload state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadText, setUploadText] = useState('');
  const [uploadFormat, setUploadFormat] = useState<'csv' | 'json'>('json');
  const [isUploading, setIsUploading] = useState(false);

  const categories = getAllCategories();

  useEffect(() => {
    fetchMerchants();
  }, [pagination.current_page, search, categoryFilter]);

  // Debounced search effect - only search after 3+ characters
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      if (searchInput.length >= 3 || searchInput.length === 0) {
        setSearch(searchInput);
      }
    }, 300);

    return () => clearTimeout(debounceTimer);
  }, [searchInput]);

  const fetchMerchants = async () => {
    try {
      setLoading(true);
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8010';
      const params = new URLSearchParams({
        page: pagination.current_page.toString(),
        limit: pagination.per_page.toString(),
        ...(search && { search }),
        ...(categoryFilter && { category: categoryFilter })
      });

      const response = await fetch(`${baseUrl}/api/merchants?${params}`);
      const data = await response.json();

      if (data.success) {
        setMerchants(data.data.merchants || data.data);
        setPagination(data.pagination || data.data.pagination);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to fetch merchants');
      console.error('Merchants fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMerchantUpdate = async (merchantId: string, updates: Partial<Merchant>) => {
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8010';
      const response = await fetch(`${baseUrl}/api/merchants/${merchantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });

      const data = await response.json();
      if (data.success) {
        await fetchMerchants();
        setEditingMerchant(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to update merchant');
      console.error('Update error:', err);
    }
  };

  const handleMergeSelected = async () => {
    if (selectedMerchants.length < 2) {
      setError('Select at least 2 merchants to merge');
      return;
    }

    const primary = selectedMerchants[0];
    const secondary = selectedMerchants.slice(1);

    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8010';
      const response = await fetch(`${baseUrl}/api/merchants/merge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primary_id: primary,
          secondary_ids: secondary
        })
      });

      const data = await response.json();
      if (data.success) {
        await fetchMerchants();
        setSelectedMerchants([]);
        setMergeMode(false);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to merge merchants');
      console.error('Merge error:', err);
    }
  };

  const handleDeleteMerchant = async (merchantId: string) => {
    if (!confirm('Are you sure? This will unlink all associated transactions.')) return;

    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8010';
      const response = await fetch(`${baseUrl}/api/merchants/${merchantId}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      if (data.success) {
        await fetchMerchants();
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to delete merchant');
      console.error('Delete error:', err);
    }
  };

  const toggleMerchantSelection = (merchantId: string) => {
    setSelectedMerchants(prev =>
      prev.includes(merchantId)
        ? prev.filter(id => id !== merchantId)
        : [...prev, merchantId]
    );
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 90) return 'text-green-400';
    if (score >= 70) return 'text-yellow-400';
    return 'text-red-400';
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadFile(file);

      // Auto-detect format from file extension
      if (file.name.endsWith('.json')) {
        setUploadFormat('json');
      } else if (file.name.endsWith('.csv')) {
        setUploadFormat('csv');
      }

      // Read file content for preview
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setUploadText(content.substring(0, 1000)); // Show first 1000 chars for preview
      };
      reader.readAsText(file);
    }
  };

  const parseCSV = (csvText: string) => {
    const lines = csvText.trim().split('\n');
    if (lines.length < 2) {
      throw new Error('CSV must have at least a header row and one data row');
    }

    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    const merchants = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
      if (values.length < headers.length) continue;

      const merchant: any = {};
      headers.forEach((header, index) => {
        merchant[header] = values[index];
      });

      // Convert string booleans
      if (merchant.user_verified === 'true' || merchant.user_verified === 'True') {
        merchant.user_verified = true;
      } else if (merchant.user_verified === 'false' || merchant.user_verified === 'False') {
        merchant.user_verified = false;
      }

      // Convert confidence score to number
      if (merchant.confidence_score) {
        merchant.confidence_score = parseInt(merchant.confidence_score);
      }

      // Parse original_names if it's a string (support pipe-separated values)
      if (merchant.original_names && typeof merchant.original_names === 'string') {
        try {
          // First try JSON parsing
          merchant.original_names = JSON.parse(merchant.original_names);
        } catch {
          // If JSON parsing fails, try pipe-separated values
          if (merchant.original_names.includes('|')) {
            merchant.original_names = merchant.original_names.split('|').map(name => name.trim()).filter(name => name.length > 0);
          } else {
            // Single value
            merchant.original_names = [merchant.original_names];
          }
        }
      }

      // Parse match_patterns if it's a string (support pipe-separated values)
      if (merchant.match_patterns && typeof merchant.match_patterns === 'string') {
        try {
          // First try JSON parsing
          merchant.match_patterns = JSON.parse(merchant.match_patterns);
        } catch {
          // If JSON parsing fails, try pipe-separated values
          if (merchant.match_patterns.includes('|')) {
            merchant.match_patterns = merchant.match_patterns.split('|').map(pattern => pattern.trim()).filter(pattern => pattern.length > 0);
          } else {
            // Single value
            merchant.match_patterns = [merchant.match_patterns];
          }
        }
      }

      merchants.push(merchant);
    }

    return merchants;
  };

  const handleUploadSubmit = async () => {
    try {
      setIsUploading(true);
      let merchants;

      if (uploadFile) {
        // Parse file content
        const fileContent = await uploadFile.text();

        if (uploadFormat === 'csv') {
          merchants = parseCSV(fileContent);
        } else {
          merchants = JSON.parse(fileContent);
        }
      } else if (uploadText.trim()) {
        // Parse text input
        if (uploadFormat === 'csv') {
          merchants = parseCSV(uploadText);
        } else {
          merchants = JSON.parse(uploadText);
        }
      } else {
        throw new Error('Please provide either a file or text input');
      }

      // Ensure merchants is an array
      if (!Array.isArray(merchants)) {
        throw new Error('Data must be an array of merchants');
      }

      const response = await merchantsAPI.uploadMerchants(merchants, uploadFormat);

      if (response.success) {
        toast.success(`Successfully processed ${response.data.total_processed} merchants: ${response.data.created} created, ${response.data.updated} updated`);

        if (response.data.errors.length > 0) {
          toast.error(`${response.data.errors.length} errors occurred during upload`);
          console.error('Upload errors:', response.data.errors);
        }

        // Reset form and refresh data
        setShowUploadModal(false);
        setUploadFile(null);
        setUploadText('');
        fetchMerchants();
      } else {
        toast.error(response.message || 'Upload failed');
        if (response.errors) {
          console.error('Validation errors:', response.errors);
        }
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen py-8 bg-black neon-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="finance-card mx-auto max-w-md">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400 mx-auto"></div>
              <p className="mt-4 text-gray-300">Loading merchants...</p>
            </div>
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
            <h1 className="text-3xl font-bold text-white">Merchant Management</h1>
            <p className="text-gray-300 mt-1">
              {pagination.total_count} merchants • Manage, edit, and merge duplicate merchants
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setShowUploadModal(true)}
              className="glow-button glow-button-sm flex items-center space-x-2"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Merchants</span>
            </button>
            <button
              onClick={() => setMergeMode(!mergeMode)}
              className={`px-4 py-2 rounded-lg transition-colors ${
                mergeMode
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              <Merge className="w-4 h-4 mr-2 inline" />
              {mergeMode ? 'Exit Merge Mode' : 'Merge Mode'}
            </button>
            <Building className="h-12 w-12 text-cyan-400" />
          </div>
        </div>

        {error && (
          <div className="mb-6 finance-card border-red-500/30 bg-red-900/20">
            <div className="flex items-center">
              <AlertCircle className="w-5 h-5 text-red-400 mr-3" />
              <p className="text-red-300">{error}</p>
              <button
                onClick={() => setError(null)}
                className="ml-auto text-red-400 hover:text-red-300"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="mb-6 finance-card">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-64">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search merchants..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
            <div className="min-w-48">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="">All Categories</option>
                {categories.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Merge Actions */}
        {mergeMode && selectedMerchants.length > 0 && (
          <div className="mb-6 finance-card border-purple-500/30 bg-purple-900/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-300">
                  {selectedMerchants.length} merchants selected for merging
                </p>
                <p className="text-sm text-gray-400">
                  First selected merchant will be the primary (kept)
                </p>
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => setSelectedMerchants([])}
                  className="px-4 py-2 bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Clear Selection
                </button>
                <button
                  onClick={handleMergeSelected}
                  disabled={selectedMerchants.length < 2}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Merge Selected
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Merchants Table */}
        <div className="finance-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-gray-600">
                <tr>
                  {mergeMode && (
                    <th className="text-left py-3 px-4 text-gray-300 font-medium">Select</th>
                  )}
                  <th className="text-left py-3 px-4 text-gray-300 font-medium">Merchant</th>
                  <th className="text-left py-3 px-4 text-gray-300 font-medium">Category</th>
                  <th className="text-left py-3 px-4 text-gray-300 font-medium">Confidence</th>
                  <th className="text-left py-3 px-4 text-gray-300 font-medium">Transactions</th>
                  <th className="text-left py-3 px-4 text-gray-300 font-medium">Status</th>
                  <th className="text-left py-3 px-4 text-gray-300 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {merchants.map((merchant) => (
                  <tr key={merchant.merchant_id} className="border-b border-gray-700 hover:bg-gray-800/50">
                    {mergeMode && (
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedMerchants.includes(merchant.merchant_id)}
                          onChange={() => toggleMerchantSelection(merchant.merchant_id)}
                          className="w-4 h-4 text-purple-600 bg-gray-800 border-gray-600 rounded focus:ring-purple-500"
                        />
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div>
                        <div className="font-medium text-white">{merchant.clean_name}</div>
                        {merchant.original_names.length > 0 && (
                          <div className="text-sm text-gray-400">
                            Also: {merchant.original_names.slice(0, 2).join(', ')}
                            {merchant.original_names.length > 2 && ` +${merchant.original_names.length - 2} more`}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <div className="text-white">{merchant.category}</div>
                        <div className="text-sm text-gray-400">{merchant.subcategory}</div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center">
                        <span className={`font-medium ${getConfidenceColor(merchant.confidence_score)}`}>
                          {merchant.confidence_score}%
                        </span>
                        {merchant.user_verified && (
                          <CheckCircle className="w-4 h-4 text-green-400 ml-2" />
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-white">{merchant.transaction_count || 0}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2">
                        {merchant.user_verified ? (
                          <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-green-900/50 text-green-300 rounded-full">
                            <Star className="w-3 h-3 mr-1" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-700 text-gray-300 rounded-full">
                            {merchant.classification_method}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setEditingMerchant(merchant)}
                          className="p-1 text-gray-400 hover:text-cyan-400 transition-colors"
                          title="Edit merchant"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteMerchant(merchant.merchant_id)}
                          className="p-1 text-gray-400 hover:text-red-400 transition-colors"
                          title="Delete merchant"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.total_pages > 1 && (
            <div className="border-t border-gray-600 px-4 py-3 flex justify-between items-center">
              <div className="text-sm text-gray-400">
                Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to{' '}
                {Math.min(pagination.current_page * pagination.per_page, pagination.total_count)} of{' '}
                {pagination.total_count} merchants
              </div>
              <div className="flex space-x-2">
                {Array.from({ length: Math.min(5, pagination.total_pages) }, (_, i) => {
                  const page = i + Math.max(1, pagination.current_page - 2);
                  if (page > pagination.total_pages) return null;

                  return (
                    <button
                      key={page}
                      onClick={() => setPagination(prev => ({ ...prev, current_page: page }))}
                      className={`px-3 py-1 rounded ${
                        page === pagination.current_page
                          ? 'bg-cyan-600 text-white'
                          : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Edit Modal */}
        {editingMerchant && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="finance-card max-w-md w-full mx-4">
              <h3 className="text-lg font-medium text-white mb-4">Edit Merchant</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Clean Name</label>
                  <input
                    type="text"
                    value={editingMerchant.clean_name}
                    onChange={(e) => setEditingMerchant({...editingMerchant, clean_name: e.target.value})}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Category</label>
                  <select
                    value={editingMerchant.category}
                    onChange={(e) => setEditingMerchant({
                      ...editingMerchant,
                      category: e.target.value,
                      subcategory: '' // Reset subcategory when category changes
                    })}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {categories.map(category => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Subcategory</label>
                  <select
                    value={editingMerchant.subcategory}
                    onChange={(e) => setEditingMerchant({...editingMerchant, subcategory: e.target.value})}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="">Select Subcategory</option>
                    {getSubcategoriesForCategory(editingMerchant.category).map((subcategory) => (
                      <option key={subcategory} value={subcategory}>
                        {subcategory}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="user_verified"
                    checked={editingMerchant.user_verified}
                    onChange={(e) => setEditingMerchant({...editingMerchant, user_verified: e.target.checked})}
                    className="w-4 h-4 text-cyan-600 bg-gray-800 border-gray-600 rounded focus:ring-cyan-500"
                  />
                  <label htmlFor="user_verified" className="ml-2 text-sm text-gray-300">
                    Mark as verified
                  </label>
                </div>
              </div>
              <div className="flex justify-end space-x-2 mt-6">
                <button
                  onClick={() => setEditingMerchant(null)}
                  className="px-4 py-2 bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleMerchantUpdate(editingMerchant.merchant_id, {
                    clean_name: editingMerchant.clean_name,
                    category: editingMerchant.category,
                    subcategory: editingMerchant.subcategory,
                    user_verified: editingMerchant.user_verified
                  })}
                  className="px-4 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Upload Modal */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="finance-card max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold text-white">Upload Merchants</h3>
                <button
                  onClick={() => {
                    setShowUploadModal(false);
                    setUploadFile(null);
                    setUploadText('');
                  }}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-6">
                {/* Format Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Format</label>
                  <div className="flex space-x-4">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="format"
                        value="json"
                        checked={uploadFormat === 'json'}
                        onChange={(e) => setUploadFormat(e.target.value as 'json' | 'csv')}
                        className="mr-2"
                      />
                      <span className="text-white">JSON</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="format"
                        value="csv"
                        checked={uploadFormat === 'csv'}
                        onChange={(e) => setUploadFormat(e.target.value as 'json' | 'csv')}
                        className="mr-2"
                      />
                      <span className="text-white">CSV</span>
                    </label>
                  </div>
                </div>

                {/* File Upload */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Upload File ({uploadFormat.toUpperCase()})
                  </label>
                  <div className="border-2 border-dashed border-gray-600 rounded-lg p-6 text-center">
                    <input
                      type="file"
                      accept={uploadFormat === 'json' ? '.json' : '.csv'}
                      onChange={handleFileUpload}
                      className="hidden"
                      id="file-upload"
                    />
                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer flex flex-col items-center space-y-2"
                    >
                      <FileText className="w-12 h-12 text-gray-400" />
                      <span className="text-white">
                        {uploadFile ? uploadFile.name : `Click to select ${uploadFormat.toUpperCase()} file`}
                      </span>
                      <span className="text-gray-400 text-sm">
                        Or paste your data in the text area below
                      </span>
                    </label>
                  </div>
                </div>

                {/* Text Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Or Paste {uploadFormat.toUpperCase()} Data
                  </label>
                  <textarea
                    value={uploadText}
                    onChange={(e) => setUploadText(e.target.value)}
                    placeholder={uploadFormat === 'json'
                      ? `[\n  {\n    "clean_name": "Starbucks",\n    "category": "Food & Dining",\n    "subcategory": "Coffee/Cafe",\n    "confidence_score": 95,\n    "original_names": ["STARBUCKS", "SBX"],\n    "match_patterns": ["starbucks", "sbx"]\n  }\n]`
                      : `clean_name,category,subcategory,confidence_score,original_names,match_patterns\nStarbucks,Food & Dining,Coffee/Cafe,95,STARBUCKS|SBX|STARBUCK,starbucks|sbx`
                    }
                    className="w-full h-40 px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white font-mono text-sm focus:border-cyan-400 focus:outline-none resize-none"
                  />
                </div>

                {/* Expected Format Info */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <h4 className="text-white font-medium mb-2">Expected Fields:</h4>
                  <div className="text-sm text-gray-300 space-y-1">
                    <p><strong>Required:</strong> clean_name, category, subcategory</p>
                    <p><strong>Optional:</strong> merchant_id, original_names, confidence_score, user_verified, classification_method, match_patterns</p>
                    <p className="text-cyan-400 mt-2">
                      💡 <strong>For CSV:</strong> Use pipe-separated values for original_names and match_patterns (e.g., "STARBUCKS|SBX|STARBUCK")
                    </p>
                    <p className="text-cyan-400">
                      💡 <strong>For JSON:</strong> Use arrays for original_names and match_patterns (e.g., ["STARBUCKS", "SBX"])
                    </p>
                    <p className="text-yellow-400 mt-2">
                      ⚠️ Categories and subcategories must match the predefined options in the system
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end space-x-3 pt-4 border-t border-gray-700">
                  <button
                    onClick={() => {
                      setShowUploadModal(false);
                      setUploadFile(null);
                      setUploadText('');
                    }}
                    className="px-4 py-2 bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors"
                    disabled={isUploading}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUploadSubmit}
                    disabled={isUploading || (!uploadFile && !uploadText.trim())}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
                  >
                    {isUploading && (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    )}
                    <Upload className="w-4 h-4" />
                    <span>{isUploading ? 'Uploading...' : 'Upload Merchants'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}