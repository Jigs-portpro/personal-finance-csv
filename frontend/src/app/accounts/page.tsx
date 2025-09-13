'use client';

import React, { useState, useEffect } from 'react';
import { Plus, CreditCard, Wallet, PiggyBank, TrendingUp, Edit, Trash2, DollarSign } from 'lucide-react';
import { accountsAPI } from '@/utils/api';
import { formatCurrency } from '@/utils/formatters';
import toast from 'react-hot-toast';

interface Account {
  account_id: string;
  account_name: string;
  account_type: string;
  bank_name: string;
  last_four?: string;
  is_active: boolean;
  opening_balance?: number;
  current_balance?: number;
  created_at: string;
  updated_at: string;
}

interface AccountFormData {
  account_name: string;
  account_type: string;
  bank_name: string;
  last_four: string;
  opening_balance: number;
  notes: string;
}

const ACCOUNT_TYPE_OPTIONS = [
  { value: 'checking', label: 'Checking', icon: Wallet },
  { value: 'savings', label: 'Savings', icon: PiggyBank },
  { value: 'credit_card', label: 'Credit Card', icon: CreditCard },
  { value: 'investment', label: 'Investment', icon: TrendingUp },
];

const AccountsPage: React.FC = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [formData, setFormData] = useState<AccountFormData>({
    account_name: '',
    account_type: 'checking',
    bank_name: '',
    last_four: '',
    opening_balance: 0,
    notes: '',
  });

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const response = await accountsAPI.getAccounts();
      setAccounts(response.data || []);
    } catch (error: any) {
      toast.error('Failed to fetch accounts');
      console.error('Error fetching accounts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingAccount) {
        await accountsAPI.updateAccount(editingAccount.account_id, formData);
        toast.success('Account updated successfully');
      } else {
        await accountsAPI.createAccount(formData);
        toast.success('Account created successfully');
      }
      
      setShowForm(false);
      setEditingAccount(null);
      resetForm();
      fetchAccounts();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save account');
    }
  };

  const handleEdit = (account: Account) => {
    setEditingAccount(account);
    setFormData({
      account_name: account.account_name,
      account_type: account.account_type,
      bank_name: account.bank_name,
      last_four: account.last_four || '',
      opening_balance: account.opening_balance || 0,
      notes: '',
    });
    setShowForm(true);
  };

  const handleDelete = async (account: Account) => {
    if (!confirm(`Are you sure you want to deactivate "${account.account_name}"?`)) {
      return;
    }
    
    try {
      await accountsAPI.deleteAccount(account.account_id);
      toast.success('Account deactivated successfully');
      fetchAccounts();
    } catch (error: any) {
      toast.error(error.message || 'Failed to deactivate account');
    }
  };

  const resetForm = () => {
    setFormData({
      account_name: '',
      account_type: 'checking',
      bank_name: '',
      last_four: '',
      opening_balance: 0,
      notes: '',
    });
  };

  const getAccountIcon = (type: string) => {
    const option = ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === type);
    return option ? option.icon : Wallet;
  };

  const getAccountTypeColor = (type: string) => {
    const colors = {
      checking: 'bg-blue-100 text-blue-800',
      savings: 'bg-green-100 text-green-800',
      credit_card: 'bg-purple-100 text-purple-800',
      investment: 'bg-orange-100 text-orange-800',
    };
    return colors[type as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Accounts</h1>
          <p className="text-gray-600 mt-2">Manage your financial accounts</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="btn-primary flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add Account</span>
        </button>
      </div>

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {accounts.map((account) => {
          const IconComponent = getAccountIcon(account.account_type);
          return (
            <div key={account.account_id} className="card hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-lg ${getAccountTypeColor(account.account_type)}`}>
                    <IconComponent className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{account.account_name}</h3>
                    <p className="text-sm text-gray-600">{account.bank_name}</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleEdit(account)}
                    className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(account)}
                    className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Account Type</span>
                  <span className={`text-xs px-2 py-1 rounded-full ${getAccountTypeColor(account.account_type)}`}>
                    {ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === account.account_type)?.label}
                  </span>
                </div>
                
                {account.last_four && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Last 4 Digits</span>
                    <span className="text-sm font-mono">****{account.last_four}</span>
                  </div>
                )}
                
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Current Balance</span>
                  <span className="text-lg font-semibold text-gray-900">
                    {formatCurrency(account.current_balance || 0)}
                  </span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Status</span>
                  <span className={`text-xs px-2 py-1 rounded-full ${
                    account.is_active 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {account.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {accounts.length === 0 && (
        <div className="text-center py-12">
          <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No accounts found</h3>
          <p className="text-gray-600 mb-4">Get started by adding your first financial account</p>
          <button
            onClick={() => setShowForm(true)}
            className="btn-primary"
          >
            Add Your First Account
          </button>
        </div>
      )}

      {/* Account Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-gray-900">
                  {editingAccount ? 'Edit Account' : 'Add New Account'}
                </h2>
                <button
                  onClick={() => {
                    setShowForm(false);
                    setEditingAccount(null);
                    resetForm();
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="label">Account Name</label>
                  <input
                    type="text"
                    value={formData.account_name}
                    onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                    className="input"
                    placeholder="e.g., Chase Freedom Checking"
                    required
                  />
                </div>

                <div>
                  <label className="label">Account Type</label>
                  <select
                    value={formData.account_type}
                    onChange={(e) => setFormData({ ...formData, account_type: e.target.value })}
                    className="input"
                    required
                  >
                    {ACCOUNT_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label">Bank Name</label>
                  <input
                    type="text"
                    value={formData.bank_name}
                    onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                    className="input"
                    placeholder="e.g., Chase Bank"
                    required
                  />
                </div>

                <div>
                  <label className="label">Last 4 Digits (Optional)</label>
                  <input
                    type="text"
                    value={formData.last_four}
                    onChange={(e) => setFormData({ ...formData, last_four: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    className="input"
                    placeholder="1234"
                    maxLength={4}
                  />
                </div>

                <div>
                  <label className="label">Opening Balance</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.opening_balance}
                    onChange={(e) => setFormData({ ...formData, opening_balance: parseFloat(e.target.value) || 0 })}
                    className="input"
                    placeholder="0.00"
                  />
                </div>

                <div>
                  <label className="label">Notes (Optional)</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="input"
                    rows={3}
                    placeholder="Any additional notes about this account..."
                  />
                </div>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setEditingAccount(null);
                      resetForm();
                    }}
                    className="btn-outline flex-1"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary flex-1">
                    {editingAccount ? 'Update Account' : 'Create Account'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountsPage;