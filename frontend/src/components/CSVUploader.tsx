'use client';

import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2, CreditCard, Wallet, PiggyBank, TrendingUp, Plus } from 'lucide-react';
import { uploadAPI, accountsAPI, jobsAPI } from '../utils/api';
import { formatFileSize } from '../utils/formatters';
import toast from 'react-hot-toast';

interface CSVUploaderProps {
  onUploadComplete?: (result: any) => void;
  className?: string;
}

interface BankFormat {
  bank: string;
  name: string;
  description: string;
  required_columns: string[];
}

interface Account {
  account_id: string;
  account_name: string;
  account_type: string;
  bank_name: string;
  last_four?: string;
  is_active: boolean;
}

interface AccountFormData {
  account_name: string;
  account_type: string;
  bank_name: string;
  last_four: string;
}

const ACCOUNT_TYPE_OPTIONS = [
  { value: 'checking', label: 'Checking', icon: Wallet },
  { value: 'savings', label: 'Savings', icon: PiggyBank },
  { value: 'credit_card', label: 'Credit Card', icon: CreditCard },
  { value: 'investment', label: 'Investment', icon: TrendingUp },
];

const CSVUploader: React.FC<CSVUploaderProps> = ({ onUploadComplete, className = '' }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [selectedBank, setSelectedBank] = useState('');
  const [selectedAccountType, setSelectedAccountType] = useState('checking');
  const [selectedAccount, setSelectedAccount] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [showNewAccountForm, setShowNewAccountForm] = useState(false);
  const [newAccountForm, setNewAccountForm] = useState<AccountFormData>({
    account_name: '',
    account_type: 'checking',
    bank_name: '',
    last_four: '',
  });
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [supportedFormats, setSupportedFormats] = useState<BankFormat[]>([]);

  // Job tracking state
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string>('');
  const [progress, setProgress] = useState<number>(0);
  const [useAsyncUpload, setUseAsyncUpload] = useState(true);

  React.useEffect(() => {
    const fetchFormats = async () => {
      try {
        const response = await uploadAPI.getSupportedFormats();
        setSupportedFormats(response.data || []);
      } catch (error) {
        console.error('Failed to fetch supported formats:', error);
      }
    };
    fetchFormats();
  }, []);

  React.useEffect(() => {
    const fetchAccounts = async () => {
      try {
        const response = await accountsAPI.getAccounts({ type: selectedAccountType });
        setAccounts(response.data || []);
      } catch (error) {
        console.error('Failed to fetch accounts:', error);
      }
    };
    fetchAccounts();
  }, [selectedAccountType]);

  // Poll job status when we have an active job
  React.useEffect(() => {
    if (!currentJobId) return;

    const pollJobStatus = async () => {
      try {
        const response = await jobsAPI.getJobStatus(currentJobId);
        const job = response.data;

        setJobStatus(job.status);
        setProgress(job.progress || 0);

        if (job.status === 'completed') {
          setIsUploading(false);
          setCurrentJobId(null);
          setUploadResult(job.result);

          if (job.result?.success) {
            toast.success(job.result.message || 'Upload completed successfully');
            onUploadComplete?.(job.result);
          } else {
            toast.error(job.result?.message || 'Upload failed');
          }
        } else if (job.status === 'failed') {
          setIsUploading(false);
          setCurrentJobId(null);
          const error = job.error || 'Upload failed';
          toast.error(error);
          setUploadResult({
            success: false,
            message: error,
            errors: [error]
          });
        }
      } catch (error) {
        console.error('Failed to poll job status:', error);
      }
    };

    // Poll immediately, then every 2 seconds
    pollJobStatus();
    const interval = setInterval(pollJobStatus, 2000);

    return () => clearInterval(interval);
  }, [currentJobId, onUploadComplete]);

  const handleCreateAccount = async () => {
    try {
      const response = await accountsAPI.createAccount(newAccountForm);
      const newAccount = response.data;
      setAccounts([...accounts, newAccount]);
      setSelectedAccount(newAccount.account_id);
      setShowNewAccountForm(false);
      setNewAccountForm({
        account_name: '',
        account_type: selectedAccountType,
        bank_name: '',
        last_four: '',
      });
      toast.success('Account created successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to create account');
    }
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    
    if (!selectedBank) {
      toast.error('Please select a bank format first');
      return;
    }

    if (!selectedAccount) {
      toast.error('Please select an account');
      return;
    }

    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast.error('Please upload a CSV file');
      return;
    }

    if (file.size > 50 * 1024 * 1024) { // 50MB limit
      toast.error('File size must be less than 50MB');
      return;
    }

    setIsUploading(true);
    setUploadResult(null);
    setProgress(0);
    setJobStatus('');

    try {
      // Use async upload for files larger than 1MB or if explicitly selected
      const shouldUseAsync = useAsyncUpload || file.size > 1024 * 1024;

      if (shouldUseAsync) {
        // Start background job
        const result = await uploadAPI.uploadCSV(file, selectedBank, selectedAccountType, selectedAccount);

        if (result.success && result.jobId) {
          setCurrentJobId(result.jobId);
          setJobStatus('pending');
          toast.success('Upload started! Processing in background...');
          // Job polling will take over from here
        } else {
          throw new Error(result.message || 'Failed to start upload job');
        }
      } else {
        // Use synchronous upload for small files
        const result = await uploadAPI.uploadCSVSync(file, selectedBank, selectedAccountType, selectedAccount);
        setUploadResult(result);
        setIsUploading(false);

        if (result.success) {
          toast.success(result.message);
          onUploadComplete?.(result);
        } else {
          toast.error(result.message);
        }
      }
    } catch (error: any) {
      setIsUploading(false);
      setCurrentJobId(null);
      toast.error(error.message || 'Upload failed');
      setUploadResult({
        success: false,
        message: error.message || 'Upload failed',
        errors: [error.message]
      });
    }
  }, [selectedBank, selectedAccountType, selectedAccount, onUploadComplete, useAsyncUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/csv': ['.csv'],
    },
    maxFiles: 1,
    disabled: isUploading || !selectedBank || !selectedAccount,
  });

  const resetUpload = () => {
    setUploadResult(null);
    setSelectedBank('');
    setSelectedAccount('');
    setSelectedAccountType('checking');
    setCurrentJobId(null);
    setJobStatus('');
    setProgress(0);
    setIsUploading(false);
  };

  const cancelUpload = async () => {
    if (currentJobId) {
      try {
        await jobsAPI.cancelJob(currentJobId);
        toast.success('Upload cancelled');
      } catch (error) {
        console.error('Failed to cancel job:', error);
      }
    }
    resetUpload();
  };

  const getAccountIcon = (type: string) => {
    const option = ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === type);
    return option ? option.icon : Wallet;
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Bank Format Selection */}
      <div>
        <label className="label mb-3">
          Select Bank Format
        </label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {supportedFormats.map((format) => (
            <button
              key={format.bank}
              type="button"
              onClick={() => setSelectedBank(format.bank)}
              className={`p-4 border rounded-lg text-left transition-all duration-300 ${
                selectedBank === format.bank
                  ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary/20 shadow-md'
                  : 'finance-card hover:border-primary/30'
              }`}
            >
              <div className="font-medium">{format.name}</div>
              <div className="text-sm text-gray-600 mt-1">{format.description}</div>
              <div className="text-xs text-gray-500 mt-2">
                Required: {format.required_columns.join(', ')}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Account Type Selection */}
      <div>
        <label className="label mb-3">
          Account Type
        </label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {ACCOUNT_TYPE_OPTIONS.map((option) => {
            const IconComponent = option.icon;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setSelectedAccountType(option.value);
                  setSelectedAccount('');
                }}
                className={`p-3 border rounded-lg text-left transition-all duration-300 ${
                  selectedAccountType === option.value
                    ? 'border-purple-400 bg-purple-50 dark:bg-purple-900/20 text-purple-900 dark:text-purple-100 shadow-md shadow-purple-200/50 dark:shadow-purple-900/30'
                    : 'finance-card hover:border-purple-200 dark:hover:border-purple-800'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <IconComponent className="w-4 h-4" />
                  <span className="font-medium text-sm">{option.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upload Mode Selection */}
      <div>
        <label className="label mb-3">
          Upload Mode
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setUseAsyncUpload(true)}
            className={`p-3 border rounded-lg text-left transition-all duration-300 ${
              useAsyncUpload
                ? 'border-purple-400 bg-purple-50 dark:bg-purple-900/20 text-purple-900 dark:text-purple-100 shadow-md shadow-purple-200/50 dark:shadow-purple-900/30'
                : 'finance-card hover:border-purple-200 dark:hover:border-purple-800'
            }`}
          >
            <div className="font-medium text-sm">Background Processing</div>
            <div className="text-xs text-gray-600 mt-1">Recommended for large files (>1MB)</div>
          </button>
          <button
            type="button"
            onClick={() => setUseAsyncUpload(false)}
            className={`p-3 border rounded-lg text-left transition-all duration-300 ${
              !useAsyncUpload
                ? 'border-purple-400 bg-purple-50 dark:bg-purple-900/20 text-purple-900 dark:text-purple-100 shadow-md shadow-purple-200/50 dark:shadow-purple-900/30'
                : 'finance-card hover:border-purple-200 dark:hover:border-purple-800'
            }`}
          >
            <div className="font-medium text-sm">Instant Processing</div>
            <div className="text-xs text-gray-600 mt-1">For small files only</div>
          </button>
        </div>
      </div>

      {/* Account Selection */}
      <div>
        <label className="label mb-3">
          Select Account
        </label>
        
        {accounts.length === 0 ? (
          <div className="text-center py-6 border-2 border-dashed border-gray-200 rounded-lg">
            <CreditCard className="w-8 h-8 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600 mb-3">No {ACCOUNT_TYPE_OPTIONS.find(opt => opt.value === selectedAccountType)?.label.toLowerCase()} accounts found</p>
            <button
              onClick={() => {
                setNewAccountForm({
                  ...newAccountForm,
                  account_type: selectedAccountType,
                });
                setShowNewAccountForm(true);
              }}
              className="btn-outline btn-sm"
            >
              <Plus className="w-4 h-4 mr-1" />
              Create New Account
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3">
              {accounts.map((account) => {
                const IconComponent = getAccountIcon(account.account_type);
                return (
                  <button
                    key={account.account_id}
                    type="button"
                    onClick={() => setSelectedAccount(account.account_id)}
                    className={`p-3 border rounded-lg text-left transition-all duration-300 ${
                      selectedAccount === account.account_id
                        ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary/20 shadow-lg'
                        : 'finance-card hover:border-primary/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <IconComponent className="w-5 h-5 text-gray-500" />
                        <div>
                          <div className="font-medium">{account.account_name}</div>
                          <div className="text-sm text-gray-600">{account.bank_name}</div>
                        </div>
                      </div>
                      {account.last_four && (
                        <div className="text-sm text-gray-500 font-mono">
                          ****{account.last_four}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            
            <button
              onClick={() => {
                setNewAccountForm({
                  ...newAccountForm,
                  account_type: selectedAccountType,
                });
                setShowNewAccountForm(true);
              }}
              className="w-full p-3 border-2 border-dashed border-gray-200 rounded-lg text-gray-600 hover:border-gray-300 hover:text-gray-700 transition-colors"
            >
              <Plus className="w-4 h-4 mx-auto mb-1" />
              <span className="text-sm">Add Another Account</span>
            </button>
          </div>
        )}
      </div>

      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-all duration-300 ${
          isDragActive
            ? 'border-primary bg-primary/10 shadow-lg ring-2 ring-primary/20'
            : selectedBank && selectedAccount
            ? 'finance-card border-dashed hover:border-primary/40'
            : 'border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50'
        } ${!selectedBank || !selectedAccount || isUploading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
      >
        <input {...getInputProps()} />
        
        <div className="flex flex-col items-center space-y-4">
          {isUploading ? (
            <Loader2 className="w-12 h-12 text-primary animate-spin" />
          ) : (
            <Upload className={`w-12 h-12 ${selectedBank ? 'text-gray-400' : 'text-gray-300'}`} />
          )}
          
          <div>
            {isUploading ? (
              <div className="space-y-3">
                <p className="text-lg font-medium text-gray-900">
                  {currentJobId ? 'Processing in background...' : 'Processing CSV file...'}
                </p>
                {currentJobId && (
                  <div className="space-y-2">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>
                        {jobStatus === 'pending' && 'Queued for processing...'}
                        {jobStatus === 'processing' && `Processing... ${progress}%`}
                        {jobStatus === 'completed' && 'Completed!'}
                        {jobStatus === 'failed' && 'Failed'}
                      </span>
                      <span>{progress}%</span>
                    </div>
                    <button
                      onClick={cancelUpload}
                      className="text-sm text-red-600 hover:text-red-700 underline"
                    >
                      Cancel Upload
                    </button>
                  </div>
                )}
              </div>
            ) : !selectedBank ? (
              <p className="text-lg font-medium text-gray-500">Select a bank format first</p>
            ) : !selectedAccount ? (
              <p className="text-lg font-medium text-gray-500">Select an account</p>
            ) : isDragActive ? (
              <p className="text-lg font-medium text-primary">Drop the CSV file here...</p>
            ) : (
              <>
                <p className="text-lg font-medium text-gray-900">
                  Drop your CSV file here, or click to select
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  Supports {selectedBank.toUpperCase()} format • Max 50MB
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {useAsyncUpload ? 'Will process in background' : 'Will process immediately'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Upload Result */}
      {uploadResult && (
        <div className={`card border-l-4 ${
          uploadResult.success ? 'border-l-green-500 bg-green-50' : 'border-l-red-500 bg-red-50'
        }`}>
          <div className="flex items-start space-x-3">
            {uploadResult.success ? (
              <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
            )}
            
            <div className="flex-1">
              <h3 className={`font-medium ${
                uploadResult.success ? 'text-green-800' : 'text-red-800'
              }`}>
                {uploadResult.success ? 'Upload Successful' : 'Upload Failed'}
              </h3>
              
              <p className={`text-sm mt-1 ${
                uploadResult.success ? 'text-green-700' : 'text-red-700'
              }`}>
                {uploadResult.message}
              </p>

              {uploadResult.success && (
                <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-green-600 font-medium">Processed:</span>
                    <span className="ml-1">{uploadResult.processed_count || 0}</span>
                  </div>
                  <div>
                    <span className="text-yellow-600 font-medium">Duplicates:</span>
                    <span className="ml-1">{uploadResult.duplicate_count || 0}</span>
                  </div>
                  <div>
                    <span className="text-red-600 font-medium">Errors:</span>
                    <span className="ml-1">{uploadResult.error_count || 0}</span>
                  </div>
                </div>
              )}

              {uploadResult.errors && uploadResult.errors.length > 0 && (
                <div className="mt-3">
                  <p className="text-sm font-medium text-red-800 mb-2">Errors:</p>
                  <ul className="text-sm text-red-700 space-y-1 max-h-32 overflow-y-auto">
                    {uploadResult.errors.slice(0, 10).map((error: string, index: number) => (
                      <li key={index} className="flex items-start space-x-2">
                        <span className="text-red-500">•</span>
                        <span>{error}</span>
                      </li>
                    ))}
                    {uploadResult.errors.length > 10 && (
                      <li className="text-red-600 italic">
                        ... and {uploadResult.errors.length - 10} more errors
                      </li>
                    )}
                  </ul>
                </div>
              )}

              <button
                onClick={resetUpload}
                className="mt-4 btn-sm btn-outline"
              >
                Upload Another File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Format Requirements */}
      {selectedBank && !uploadResult && (
        <div className="card bg-blue-50">
          <div className="flex items-start space-x-3">
            <FileText className="w-5 h-5 text-blue-600 mt-0.5" />
            <div>
              <h3 className="font-medium text-blue-800 mb-2">
                {supportedFormats.find(f => f.bank === selectedBank)?.name} Format Requirements
              </h3>
              <div className="text-sm text-blue-700 space-y-1">
                <p>Your CSV file should include these columns:</p>
                <ul className="list-disc list-inside ml-2 space-y-0.5">
                  {supportedFormats
                    .find(f => f.bank === selectedBank)
                    ?.required_columns.map((column, index) => (
                      <li key={index}>{column}</li>
                    ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Creation Modal */}
      {showNewAccountForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-gray-900">
                  Create New Account
                </h2>
                <button
                  onClick={() => {
                    setShowNewAccountForm(false);
                    setNewAccountForm({
                      account_name: '',
                      account_type: selectedAccountType,
                      bank_name: '',
                      last_four: '',
                    });
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="label">Account Name</label>
                  <input
                    type="text"
                    value={newAccountForm.account_name}
                    onChange={(e) => setNewAccountForm({ ...newAccountForm, account_name: e.target.value })}
                    className="input"
                    placeholder="e.g., Chase Freedom Checking"
                    required
                  />
                </div>

                <div>
                  <label className="label">Account Type</label>
                  <select
                    value={newAccountForm.account_type}
                    onChange={(e) => setNewAccountForm({ ...newAccountForm, account_type: e.target.value })}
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
                    value={newAccountForm.bank_name}
                    onChange={(e) => setNewAccountForm({ ...newAccountForm, bank_name: e.target.value })}
                    className="input"
                    placeholder="e.g., Chase Bank"
                    required
                  />
                </div>

                <div>
                  <label className="label">Last 4 Digits (Optional)</label>
                  <input
                    type="text"
                    value={newAccountForm.last_four}
                    onChange={(e) => setNewAccountForm({ ...newAccountForm, last_four: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    className="input"
                    placeholder="1234"
                    maxLength={4}
                  />
                </div>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewAccountForm(false);
                      setNewAccountForm({
                        account_name: '',
                        account_type: selectedAccountType,
                        bank_name: '',
                        last_four: '',
                      });
                    }}
                    className="btn-outline flex-1"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleCreateAccount}
                    className="btn-primary flex-1"
                    disabled={!newAccountForm.account_name || !newAccountForm.bank_name}
                  >
                    Create Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CSVUploader;