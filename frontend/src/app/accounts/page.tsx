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
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Accounts</h1>
            <p className="text-muted-foreground mt-2">Manage your financial accounts</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="glass-button px-4 py-2 rounded-lg text-sm font-medium flex items-center space-x-2 hover:scale-105 transition-transform"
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
              <div key={account.account_id} className="finance-card">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className={`p-2 rounded-lg ${getAccountTypeColor(account.account_type)}`}>
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground">{account.account_name}</h3>
                      <p className="text-sm text-muted-foreground">{account.bank_name}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleEdit(account)}
                      className="p-2 text-muted-foreground hover:text-blue-600 rounded-lg hover:bg-blue-50/50 transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(account)}
                      className="p-2 text-muted-foreground hover:text-red-600 rounded-lg hover:bg-red-50/50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Account Type</span>
                    <span className={`text-xs px-2 py-1 rounded-full ${getAccountTypeColor(account.account_type)}`}>
                      {ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === account.account_type)?.label}
                    </span>
                  </div>
                  
                  {account.last_four && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Last 4 Digits</span>
                      <span className="text-sm font-mono text-foreground">****{account.last_four}</span>
                    </div>
                  )}
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Current Balance</span>
                    <span className="text-lg font-semibold text-foreground">
                      {formatCurrency(account.current_balance || 0)}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      account.is_active 
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' 
                        : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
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
          <div className="finance-card text-center py-12">
            <CreditCard className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No accounts found</h3>
            <p className="text-muted-foreground mb-4">Get started by adding your first financial account</p>
            <button
              onClick={() => setShowForm(true)}
              className="glass-button px-4 py-2 rounded-lg text-sm font-medium hover:scale-105 transition-transform"
            >
              Add Your First Account
            </button>
          </div>
        )}

        {/* Account Form Modal */}
        {showForm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="finance-card max-w-md w-full max-h-[90vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-foreground">
                  {editingAccount ? 'Edit Account' : 'Add New Account'}
                </h2>
                <button
                  onClick={() => {
                    setShowForm(false);
                    setEditingAccount(null);
                    resetForm();
                  }}
                  className="text-muted-foreground hover:text-foreground transition-colors text-2xl leading-none"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Account Name</label>
                  <input
                    type="text"
                    value={formData.account_name}
                    onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground placeholder-muted-foreground"
                    placeholder="e.g., Chase Freedom Checking"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Account Type</label>
                  <select
                    value={formData.account_type}
                    onChange={(e) => setFormData({ ...formData, account_type: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground"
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
                  <label className="block text-sm font-medium text-foreground mb-2">Bank Name</label>
                  <input
                    type="text"
                    value={formData.bank_name}
                    onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground placeholder-muted-foreground"
                    placeholder="e.g., Chase Bank"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Last 4 Digits (Optional)</label>
                  <input
                    type="text"
                    value={formData.last_four}
                    onChange={(e) => setFormData({ ...formData, last_four: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground placeholder-muted-foreground"
                    placeholder="1234"
                    maxLength={4}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Opening Balance</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.opening_balance}
                    onChange={(e) => setFormData({ ...formData, opening_balance: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground placeholder-muted-foreground"
                    placeholder="0.00"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Notes (Optional)</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground placeholder-muted-foreground resize-none"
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
                    className="glass-button px-4 py-2 rounded-lg text-sm font-medium flex-1 border border-gray-300 dark:border-zinc-700"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="glass-button px-4 py-2 rounded-lg text-sm font-medium flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    {editingAccount ? 'Update Account' : 'Create Account'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AccountsPage;