'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2, ArrowRight, Eye, BarChart3, CreditCard, Wallet, PiggyBank, TrendingUp } from 'lucide-react';
import { uploadAPI, accountsAPI } from '@/utils/api';
import toast from 'react-hot-toast';

interface UploadResult {
  success: boolean;
  message: string;
  processed_count?: number;
  duplicate_count?: number;
  error_count?: number;
  errors?: string[];
}

interface Account {
  account_id: string;
  account_name: string;
  account_type: string;
  bank_name: string;
  is_active: boolean;
}

const ACCOUNT_TYPE_OPTIONS = [
  { value: 'checking', label: 'Checking', icon: Wallet },
  { value: 'savings', label: 'Savings', icon: PiggyBank },
  { value: 'credit_card', label: 'Credit Card', icon: CreditCard },
  { value: 'investment', label: 'Investment', icon: TrendingUp },
];

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [accountType, setAccountType] = useState<string>('checking');
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);

  useEffect(() => {
    fetchAccounts();
  }, [accountType]);

  const fetchAccounts = async () => {
    try {
      const response = await accountsAPI.getAccounts({ type: accountType });
      setAccounts(response.data || []);
      setSelectedAccount(''); // Reset selection when type changes
    } catch (error) {
      console.error('Failed to fetch accounts:', error);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const selectedFile = files[0];
      if (selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv')) {
        setFile(selectedFile);
        setResult(null);
      } else {
        toast.error('Please select a CSV file');
      }
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error('Please select a file');
      return;
    }

    if (!selectedAccount) {
      toast.error('Please select an account');
      return;
    }

    setIsUploading(true);
    setResult(null);

    try {
      const uploadResult = await uploadAPI.uploadCSV(file, 'auto', accountType, selectedAccount);
      setResult(uploadResult);
      
      if (uploadResult.success) {
        toast.success(uploadResult.message);
      } else {
        toast.error(uploadResult.message);
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      const errorResult = {
        success: false,
        message: error.message || 'Failed to upload file. Please try again.',
        errors: [error.message]
      };
      setResult(errorResult);
      toast.error(errorResult.message);
    } finally {
      setIsUploading(false);
    }
  };

  const getAccountIcon = (type: string) => {
    const option = ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === type);
    const IconComponent = option ? option.icon : Wallet;
    return <IconComponent className="w-4 h-4" />;
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="text-center mb-8">
          <Upload className="mx-auto h-12 w-12 text-blue-600" />
          <h1 className="text-3xl font-bold text-gray-900 mt-4">Upload CSV File</h1>
          <p className="text-gray-600 mt-2">
            Upload your bank or credit card transaction CSV file to automatically categorize and analyze your spending.
          </p>
        </div>

        {/* Account Type Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Select Account Type
          </label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {ACCOUNT_TYPE_OPTIONS.map((option) => {
              const IconComponent = option.icon;
              return (
                <button
                  key={option.value}
                  onClick={() => setAccountType(option.value)}
                  className={`p-3 rounded-lg border-2 text-left transition-colors ${
                    accountType === option.value
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700'
                  }`}
                >
                  <IconComponent className="w-5 h-5 mb-1" />
                  <div className="text-sm font-medium">{option.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Account Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Select Account
          </label>
          {accounts.length > 0 ? (
            <select
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Choose an account...</option>
              {accounts.map((account) => (
                <option key={account.account_id} value={account.account_id}>
                  {account.account_name} - {account.bank_name}
                  {account.account_type !== accountType && ` (${account.account_type})`}
                </option>
              ))}
            </select>
          ) : (
            <div className="text-center p-4 border-2 border-dashed border-gray-300 rounded-lg">
              <p className="text-gray-600 mb-3">
                No {ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === accountType)?.label.toLowerCase()} accounts found.
              </p>
              <button
                onClick={() => router.push('/accounts')}
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
              >
                Create Account First
                <ArrowRight className="w-4 h-4 ml-2" />
              </button>
            </div>
          )}
        </div>

        {/* Upload Area */}
        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            isDragging
              ? 'border-blue-400 bg-blue-50'
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          {file ? (
            <div className="space-y-4">
              <FileText className="mx-auto h-16 w-16 text-green-600" />
              <div>
                <p className="text-lg font-medium text-gray-900">{file.name}</p>
                <p className="text-gray-500">
                  {(file.size / 1024).toFixed(1)} KB • CSV File
                </p>
              </div>
              <div className="flex justify-center space-x-4">
                <button
                  onClick={handleUpload}
                  disabled={isUploading || !selectedAccount}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                      Processing...
                    </>
                  ) : (
                    'Upload & Process'
                  )}
                </button>
                <button
                  onClick={() => {
                    setFile(null);
                    setResult(null);
                  }}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Upload className="mx-auto h-16 w-16 text-gray-400" />
              <div>
                <p className="text-xl font-medium text-gray-900">
                  Drop your CSV file here, or{' '}
                  <label className="text-blue-600 hover:text-blue-500 cursor-pointer">
                    browse
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleFileSelect}
                      className="sr-only"
                    />
                  </label>
                </p>
                <p className="text-gray-500 mt-2">
                  🤖 AI automatically detects any bank CSV format - no configuration needed!
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Results */}
        {result && (
          <div className="mt-8">
            <div
              className={`rounded-lg p-6 ${
                result.success
                  ? 'bg-green-50 border border-green-200'
                  : 'bg-red-50 border border-red-200'
              }`}
            >
              <div className="flex items-start">
                {result.success ? (
                  <CheckCircle className="h-6 w-6 text-green-600 mt-0.5 mr-3" />
                ) : (
                  <AlertCircle className="h-6 w-6 text-red-600 mt-0.5 mr-3" />
                )}
                <div className="flex-1">
                  <h3
                    className={`text-lg font-medium ${
                      result.success ? 'text-green-800' : 'text-red-800'
                    }`}
                  >
                    {result.success ? 'Upload Successful!' : 'Upload Failed'}
                  </h3>
                  <p
                    className={`mt-1 ${
                      result.success ? 'text-green-700' : 'text-red-700'
                    }`}
                  >
                    {result.message}
                  </p>
                  
                  {result.success && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white rounded-lg p-4 border border-green-200">
                        <div className="text-2xl font-bold text-green-600">
                          {result.processed_count || 0}
                        </div>
                        <div className="text-sm text-gray-600">Transactions Processed</div>
                      </div>
                      <div className="bg-white rounded-lg p-4 border border-green-200">
                        <div className="text-2xl font-bold text-green-600">
                          {result.duplicate_count || 0}
                        </div>
                        <div className="text-sm text-gray-600">Duplicates Skipped</div>
                      </div>
                      <div className="bg-white rounded-lg p-4 border border-green-200">
                        <div className="text-2xl font-bold text-green-600">
                          {result.error_count || 0}
                        </div>
                        <div className="text-sm text-gray-600">Errors</div>
                      </div>
                    </div>
                  )}

                  {result.success && result.processed_count && result.processed_count > 0 && (
                    <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="text-sm font-medium text-blue-800 mb-3">
                        🎉 Your transactions have been processed! What would you like to do next?
                      </h4>
                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() => router.push('/transactions')}
                          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          View Transactions
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </button>
                        <button
                          onClick={() => router.push('/analytics')}
                          className="inline-flex items-center px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
                        >
                          <BarChart3 className="w-4 h-4 mr-2" />
                          View Analytics
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </button>
                        <button
                          onClick={() => {
                            setFile(null);
                            setResult(null);
                          }}
                          className="inline-flex items-center px-4 py-2 bg-gray-600 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition-colors"
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          Upload Another File
                        </button>
                      </div>
                    </div>
                  )}

                  {result.errors && result.errors.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-red-800 mb-2">
                        Errors encountered:
                      </h4>
                      <ul className="text-sm text-red-700 space-y-1">
                        {result.errors.slice(0, 5).map((error, index) => (
                          <li key={index} className="flex items-start">
                            <span className="mr-2">•</span>
                            <span>{error}</span>
                          </li>
                        ))}
                        {result.errors.length > 5 && (
                          <li className="text-red-600 font-medium">
                            ... and {result.errors.length - 5} more errors
                          </li>
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}