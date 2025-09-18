'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2, ArrowRight, Eye, BarChart3, CreditCard, Wallet, PiggyBank, TrendingUp } from 'lucide-react';
import { uploadAPI, accountsAPI, jobsAPI } from '@/utils/api';
import toast from 'react-hot-toast';

interface UploadResult {
  success: boolean;
  message: string;
  processed_count?: number;
  duplicate_count?: number;
  error_count?: number;
  errors?: string[];
  duplicates?: Array<{
    new_transaction: {
      date: string;
      amount: number;
      description: string;
      account_type: string;
    };
    existing_transaction: {
      date: string;
      amount: number;
      description: string;
      account_type: string;
      transaction_id: string;
    };
  }>;
  jobId?: string;
  estimatedDuration?: number;
  checkStatusUrl?: string;
}

interface JobStatus {
  id: string;
  type: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  result?: any;
  error?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  estimatedDuration?: number;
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
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [isPolling, setIsPolling] = useState(false);

  useEffect(() => {
    fetchAccounts();
  }, [accountType]);

  // Poll job status when a job is in progress
  useEffect(() => {
    let pollInterval: NodeJS.Timeout;

    if (isPolling && jobStatus?.id) {
      pollInterval = setInterval(async () => {
        try {
          const response = await jobsAPI.getJobStatus(jobStatus.id);
          const updatedJobStatus = response.data;
          setJobStatus(updatedJobStatus);

          // Stop polling when job is complete
          if (['completed', 'failed', 'cancelled'].includes(updatedJobStatus.status)) {
            setIsPolling(false);
            setIsUploading(false);

            if (updatedJobStatus.status === 'completed' && updatedJobStatus.result) {
              const finalResult = {
                success: true,
                message: updatedJobStatus.result.message || 'Upload completed successfully',
                processed_count: updatedJobStatus.result.stats?.processed_count || 0,
                duplicate_count: updatedJobStatus.result.stats?.duplicate_count || 0,
                error_count: updatedJobStatus.result.stats?.error_count || 0,
                errors: updatedJobStatus.result.stats?.errors || []
              };
              setResult(finalResult);
              toast.success(finalResult.message);
            } else if (updatedJobStatus.status === 'failed') {
              const errorResult = {
                success: false,
                message: updatedJobStatus.error || 'Upload failed',
                errors: [updatedJobStatus.error || 'Unknown error']
              };
              setResult(errorResult);
              toast.error(errorResult.message);
            }
          }
        } catch (error: any) {
          console.error('Error polling job status:', error);
          setIsPolling(false);
          setIsUploading(false);
          toast.error('Failed to check upload progress');
        }
      }, 2000); // Poll every 2 seconds
    }

    return () => {
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [isPolling, jobStatus?.id]);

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
    setJobStatus(null);

    try {
      // Start background job
      const uploadResult = await uploadAPI.uploadCSV(file, 'auto', accountType, selectedAccount);

      if (uploadResult.success && uploadResult.jobId) {
        // Job created successfully, start polling
        const initialJobStatus: JobStatus = {
          id: uploadResult.jobId,
          type: 'csv_upload',
          status: 'pending',
          progress: 0,
          createdAt: new Date().toISOString(),
          estimatedDuration: uploadResult.estimatedDuration
        };

        setJobStatus(initialJobStatus);
        setIsPolling(true);
        toast.success('Upload started! Processing in background...');
      } else {
        // Fallback to error handling
        setResult(uploadResult);
        toast.error(uploadResult.message || 'Failed to start upload');
        setIsUploading(false);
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
      setIsUploading(false);
    }
  };

  const getAccountIcon = (type: string) => {
    const option = ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === type);
    const IconComponent = option ? option.icon : Wallet;
    return <IconComponent className="w-4 h-4" />;
  };

  return (
    <div className="min-h-screen bg-black neon-grid p-6">
      <div className="max-w-4xl mx-auto">
        {/* Page Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Upload CSV File</h1>
            <p className="text-gray-300 mt-2">
              Upload your bank or credit card transaction CSV file to automatically categorize and analyze your spending.
            </p>
          </div>
          <Upload className="h-12 w-12 text-cyan-400" />
        </div>

        <div className="finance-card">

        {/* Account Type Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-200 mb-3">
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
                      ? 'border-cyan-500 bg-cyan-900/30 text-cyan-300'
                      : 'border-gray-600 hover:border-gray-500 text-gray-300'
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
          <label className="block text-sm font-medium text-gray-200 mb-3">
            Select Account
          </label>
          {accounts.length > 0 ? (
            <select
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="w-full p-3 border border-gray-600 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 bg-gray-800/50 text-white"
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
            <div className="text-center p-4 border-2 border-dashed border-gray-600 rounded-lg">
              <p className="text-gray-300 mb-3">
                No {ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === accountType)?.label.toLowerCase()} accounts found.
              </p>
              <button
                onClick={() => router.push('/accounts')}
                className="glow-button-secondary glow-button-sm inline-flex items-center"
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
              ? 'border-cyan-400 bg-cyan-900/20'
              : 'border-gray-600 hover:border-gray-500'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          {file ? (
            <div className="space-y-4">
              <FileText className="mx-auto h-16 w-16 text-green-600" />
              <div>
                <p className="text-lg font-medium text-white">{file.name}</p>
                <p className="text-gray-400">
                  {(file.size / 1024).toFixed(1)} KB • CSV File
                </p>
              </div>
              <div className="flex justify-center space-x-4">
                <button
                  onClick={handleUpload}
                  disabled={isUploading || !selectedAccount}
                  className="glow-button-primary inline-flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                      {jobStatus?.status === 'pending' ? 'Starting...' :
                       jobStatus?.status === 'processing' ? `Processing... ${jobStatus.progress}%` :
                       'Processing...'}
                    </>
                  ) : (
                    'Upload & Process'
                  )}
                </button>
                <button
                  onClick={() => {
                    setFile(null);
                    setResult(null);
                    setJobStatus(null);
                    setIsPolling(false);
                    setIsUploading(false);
                  }}
                  className="glow-button-ghost inline-flex items-center"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Upload className="mx-auto h-16 w-16 text-gray-500" />
              <div>
                <p className="text-xl font-medium text-white">
                  Drop your CSV file here, or{' '}
                  <label className="text-cyan-400 hover:text-cyan-300 cursor-pointer">
                    browse
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleFileSelect}
                      className="sr-only"
                    />
                  </label>
                </p>
                <p className="text-gray-400 mt-2">
                  🤖 AI automatically detects any bank CSV format - no configuration needed!
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Progress Tracking */}
        {isUploading && jobStatus && (
          <div className="mt-8">
            <div className="finance-card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-white">Processing Upload</h3>
                <div className="text-sm text-gray-300">
                  {jobStatus.status === 'pending' && '⏳ Queued for processing'}
                  {jobStatus.status === 'processing' && '⚡ Processing transactions'}
                  {jobStatus.status === 'completed' && '✅ Processing complete'}
                  {jobStatus.status === 'failed' && '❌ Processing failed'}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mb-4">
                <div className="flex justify-between text-sm text-gray-300 mb-2">
                  <span>Progress</span>
                  <span>{jobStatus.progress}%</span>
                </div>
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div
                    className="bg-cyan-500 h-2 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${jobStatus.progress}%` }}
                  ></div>
                </div>
              </div>

              {/* Status Information */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                  <div className="text-white font-medium">Status</div>
                  <div className="text-gray-300 capitalize">{jobStatus.status}</div>
                </div>
                <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                  <div className="text-white font-medium">Started</div>
                  <div className="text-gray-300">
                    {jobStatus.startedAt
                      ? new Date(jobStatus.startedAt).toLocaleTimeString()
                      : 'Not started'}
                  </div>
                </div>
                <div className="text-center p-3 bg-gray-800/50 rounded-lg">
                  <div className="text-white font-medium">Estimated Time</div>
                  <div className="text-gray-300">
                    {jobStatus.estimatedDuration
                      ? `${Math.round(jobStatus.estimatedDuration / 1000)}s`
                      : 'Calculating...'}
                  </div>
                </div>
              </div>

              {/* Processing Message */}
              <div className="mt-4 p-4 bg-cyan-900/20 border border-cyan-500/30 rounded-lg">
                <p className="text-cyan-300 text-sm">
                  🤖 Your CSV file is being processed in the background. You can continue using the app while we:
                </p>
                <ul className="list-disc list-inside text-cyan-400 text-sm mt-2 space-y-1">
                  <li>Parse and validate transaction data</li>
                  <li>Detect duplicates and skip them</li>
                  <li>Apply AI-powered categorization</li>
                  <li>Link transactions to merchants</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="mt-8">
            <div
              className={`rounded-lg p-6 ${
                result.success
                  ? 'bg-green-900/20 border border-green-500/30'
                  : 'bg-red-900/20 border border-red-500/30'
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
                      result.success ? 'text-green-300' : 'text-red-300'
                    }`}
                  >
                    {result.success ? 'Upload Successful!' : 'Upload Failed'}
                  </h3>
                  <p
                    className={`mt-1 ${
                      result.success ? 'text-green-400' : 'text-red-400'
                    }`}
                  >
                    {result.message}
                  </p>
                  
                  {result.success && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-gray-800/60 rounded-lg p-4 border border-green-500/30">
                        <div className="text-2xl font-bold text-green-600">
                          {result.processed_count || 0}
                        </div>
                        <div className="text-sm text-gray-300">Transactions Processed</div>
                      </div>
                      <div className="bg-gray-800/60 rounded-lg p-4 border border-green-500/30">
                        <div className="text-2xl font-bold text-green-600">
                          {result.duplicate_count || 0}
                        </div>
                        <div className="text-sm text-gray-300">Duplicates Skipped</div>
                      </div>
                      <div className="bg-gray-800/60 rounded-lg p-4 border border-green-500/30">
                        <div className="text-2xl font-bold text-green-600">
                          {result.error_count || 0}
                        </div>
                        <div className="text-sm text-gray-300">Errors</div>
                      </div>
                    </div>
                  )}

                  {result.duplicates && result.duplicates.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-yellow-300 mb-2">
                        🔍 Duplicate Transactions Found:
                      </h4>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {result.duplicates.map((dup, index) => (
                          <div key={index} className="bg-gray-800/40 border border-yellow-500/30 rounded-lg p-3 text-sm">
                            <div className="text-yellow-300 font-medium mb-1">
                              Duplicate #{index + 1}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <div className="text-gray-400 text-xs">Trying to upload:</div>
                                <div className="text-white">
                                  {dup.new_transaction.date} • ${Math.abs(dup.new_transaction.amount).toFixed(2)}
                                </div>
                                <div className="text-gray-300 truncate">
                                  {dup.new_transaction.description}
                                </div>
                                <div className="text-gray-400 text-xs">
                                  {dup.new_transaction.account_type}
                                </div>
                              </div>
                              <div>
                                <div className="text-gray-400 text-xs">Matches existing:</div>
                                <div className="text-white">
                                  {dup.existing_transaction.date} • ${Math.abs(dup.existing_transaction.amount).toFixed(2)}
                                </div>
                                <div className="text-gray-300 truncate">
                                  {dup.existing_transaction.description}
                                </div>
                                <div className="text-gray-400 text-xs">
                                  {dup.existing_transaction.account_type} • ID: {dup.existing_transaction.transaction_id.slice(0, 8)}...
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.success && result.processed_count && result.processed_count > 0 && (
                    <div className="mt-6 bg-cyan-900/20 border border-cyan-500/30 rounded-lg p-4">
                      <h4 className="text-sm font-medium text-cyan-300 mb-3">
                        🎉 Your transactions have been processed! What would you like to do next?
                      </h4>
                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() => router.push('/transactions')}
                          className="glow-button-secondary inline-flex items-center"
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          View Transactions
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </button>
                        <button
                          onClick={() => router.push('/analytics')}
                          className="glow-button-success inline-flex items-center"
                        >
                          <BarChart3 className="w-4 h-4 mr-2" />
                          View Analytics
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </button>
                        <button
                          onClick={() => {
                            setFile(null);
                            setResult(null);
                            setJobStatus(null);
                            setIsPolling(false);
                            setIsUploading(false);
                          }}
                          className="glow-button-ghost inline-flex items-center"
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          Upload Another File
                        </button>
                      </div>
                    </div>
                  )}

                  {result.errors && result.errors.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-red-300 mb-2">
                        Errors encountered:
                      </h4>
                      <ul className="text-sm text-red-400 space-y-1">
                        {result.errors.slice(0, 5).map((error, index) => (
                          <li key={index} className="flex items-start">
                            <span className="mr-2">•</span>
                            <span>{error}</span>
                          </li>
                        ))}
                        {result.errors.length > 5 && (
                          <li className="text-red-300 font-medium">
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
    </div>
  );
}