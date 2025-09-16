'use client';

import { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Moon,
  Sun,
  Monitor,
  Palette,
  Eye,
  Database,
  Download,
  Upload,
  Bell,
  Shield,
  User,
  Smartphone,
  Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { transactionsAPI, merchantsAPI } from '@/utils/api';

type Theme = 'light' | 'dark' | 'system';

export default function SettingsPage() {
  const [currentTheme, setCurrentTheme] = useState<Theme>('dark');
  const [notifications, setNotifications] = useState({
    transactions: true,
    budgets: true,
    anomalies: true,
    recurring: false
  });

  useEffect(() => {
    // Load theme from localStorage on mount
    const savedTheme = localStorage.getItem('theme') as Theme;
    if (savedTheme) {
      setCurrentTheme(savedTheme);
    } else {
      // Default to system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setCurrentTheme(prefersDark ? 'dark' : 'light');
    }
  }, []);

  const handleThemeChange = (theme: Theme) => {
    setCurrentTheme(theme);
    localStorage.setItem('theme', theme);
    
    // Apply theme to document
    const root = document.documentElement;
    if (theme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', prefersDark);
    } else {
      root.classList.toggle('dark', theme === 'dark');
    }
    
    toast.success(`Theme switched to ${theme}`);
  };

  const handleNotificationChange = (key: string, value: boolean) => {
    setNotifications(prev => ({ ...prev, [key]: value }));
    toast.success('Notification preferences updated');
  };

  const handleDeleteAllTransactions = async () => {
    if (!window.confirm('Are you sure you want to delete ALL transactions? This action cannot be undone.')) {
      return;
    }

    try {
      const result = await transactionsAPI.deleteAllTransactions();
      toast.success(result.message);
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete transactions');
    }
  };

  const handleDeleteAllMerchants = async () => {
    if (!window.confirm('Are you sure you want to delete ALL merchants? This will reset all transaction categories. This action cannot be undone.')) {
      return;
    }

    try {
      const result = await merchantsAPI.deleteAllMerchants();
      toast.success(result.message);
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete merchants');
    }
  };

  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun, description: 'Light mode with bright colors' },
    { value: 'dark', label: 'Dark', icon: Moon, description: 'Dark mode for low-light environments' },
    { value: 'system', label: 'System', icon: Monitor, description: 'Follow system preference' }
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Settings</h1>
          <p className="text-gray-300 mt-2">Customize your personal finance experience</p>
        </div>
        <SettingsIcon className="h-12 w-12 text-cyan-400" />
      </div>

      {/* Appearance Settings */}
      <div className="finance-card">
        <div className="flex items-center space-x-3 mb-6">
          <Palette className="h-5 w-5 text-purple-400" />
          <h2 className="text-xl font-semibold text-white">Appearance</h2>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-3">Theme Preference</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const isSelected = currentTheme === option.value;
                
                return (
                  <button
                    key={option.value}
                    onClick={() => handleThemeChange(option.value as Theme)}
                    className={`p-4 rounded-lg border transition-all duration-200 text-left ${
                      isSelected
                        ? 'border-purple-400 bg-purple-600/20 ring-1 ring-purple-400/50'
                        : 'border-gray-700 bg-gray-800/30 hover:border-gray-600 hover:bg-gray-800/50'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                        isSelected ? 'bg-purple-600/30' : 'bg-gray-700/50'
                      }`}>
                        <Icon className={`h-4 w-4 ${isSelected ? 'text-purple-400' : 'text-gray-400'}`} />
                      </div>
                      <div>
                        <div className={`font-medium ${isSelected ? 'text-purple-400' : 'text-white'}`}>
                          {option.label}
                        </div>
                        <div className="text-xs text-gray-400">{option.description}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div className="finance-card">
        <div className="flex items-center space-x-3 mb-6">
          <Bell className="h-5 w-5 text-green-400" />
          <h2 className="text-xl font-semibold text-white">Notifications</h2>
        </div>

        <div className="space-y-4">
          {[
            { key: 'transactions', label: 'New Transactions', description: 'Get notified when new transactions are imported' },
            { key: 'budgets', label: 'Budget Alerts', description: 'Alerts when you exceed budget limits' },
            { key: 'anomalies', label: 'Anomaly Detection', description: 'Unusual transaction patterns and spending' },
            { key: 'recurring', label: 'Recurring Reminders', description: 'Reminders for upcoming recurring payments' }
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between p-3 rounded-lg bg-gray-800/30 border border-gray-700">
              <div>
                <div className="text-white font-medium">{item.label}</div>
                <div className="text-xs text-gray-400">{item.description}</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifications[item.key as keyof typeof notifications]}
                  onChange={(e) => handleNotificationChange(item.key, e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
              </label>
            </div>
          ))}
        </div>
      </div>

      {/* Data & Privacy */}
      <div className="finance-card">
        <div className="flex items-center space-x-3 mb-6">
          <Database className="h-5 w-5 text-blue-400" />
          <h2 className="text-xl font-semibold text-white">Data & Privacy</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button className="p-4 rounded-lg border border-gray-700 bg-gray-800/30 hover:border-gray-600 hover:bg-gray-800/50 transition-all duration-200 text-left">
            <div className="flex items-center space-x-3">
              <Download className="h-4 w-4 text-blue-400" />
              <div>
                <div className="text-white font-medium">Export Data</div>
                <div className="text-xs text-gray-400">Download all your financial data</div>
              </div>
            </div>
          </button>

          <button className="p-4 rounded-lg border border-gray-700 bg-gray-800/30 hover:border-gray-600 hover:bg-gray-800/50 transition-all duration-200 text-left">
            <div className="flex items-center space-x-3">
              <Upload className="h-4 w-4 text-green-400" />
              <div>
                <div className="text-white font-medium">Import Data</div>
                <div className="text-xs text-gray-400">Import financial data from other sources</div>
              </div>
            </div>
          </button>

          <button
            onClick={handleDeleteAllTransactions}
            className="p-4 rounded-lg border border-red-700 bg-red-900/30 hover:border-red-600 hover:bg-red-800/50 transition-all duration-200 text-left"
          >
            <div className="flex items-center space-x-3">
              <Trash2 className="h-4 w-4 text-red-400" />
              <div>
                <div className="text-red-300 font-medium">Delete All Transactions</div>
                <div className="text-xs text-red-400">Remove all transaction records</div>
              </div>
            </div>
          </button>

          <button
            onClick={handleDeleteAllMerchants}
            className="p-4 rounded-lg border border-red-700 bg-red-900/30 hover:border-red-600 hover:bg-red-800/50 transition-all duration-200 text-left"
          >
            <div className="flex items-center space-x-3">
              <Trash2 className="h-4 w-4 text-red-400" />
              <div>
                <div className="text-red-300 font-medium">Delete All Merchants</div>
                <div className="text-xs text-red-400">Remove all merchant records & reset categories</div>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Account Settings */}
      <div className="finance-card">
        <div className="flex items-center space-x-3 mb-6">
          <User className="h-5 w-5 text-emerald-400" />
          <h2 className="text-xl font-semibold text-white">Account</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button className="p-4 rounded-lg border border-gray-700 bg-gray-800/30 hover:border-gray-600 hover:bg-gray-800/50 transition-all duration-200 text-left">
            <div className="flex items-center space-x-3">
              <Shield className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="text-white font-medium">Security</div>
                <div className="text-xs text-gray-400">Change password and security settings</div>
              </div>
            </div>
          </button>

          <button className="p-4 rounded-lg border border-gray-700 bg-gray-800/30 hover:border-gray-600 hover:bg-gray-800/50 transition-all duration-200 text-left">
            <div className="flex items-center space-x-3">
              <Smartphone className="h-4 w-4 text-purple-400" />
              <div>
                <div className="text-white font-medium">Connected Devices</div>
                <div className="text-xs text-gray-400">Manage devices and sessions</div>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* About */}
      <div className="finance-card">
        <div className="text-center space-y-2">
          <div className="text-white font-medium">Personal Finance Dashboard</div>
          <div className="text-sm text-gray-400">Built with Next.js & Tailwind CSS</div>
          <div className="text-xs text-gray-500">Version 1.0.0</div>
        </div>
      </div>
    </div>
  );
}