'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2, ArrowRight, Eye, BarChart3 } from 'lucide-react';

interface UploadResult {
  success: boolean;
  message: string;
  processed_count?: number;
  duplicate_count?: number;
  error_count?: number;
  errors?: string[];
}

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [accountType, setAccountType] = useState<string>('checking');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);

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
        alert('Please select a CSV file');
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
    if (!file) return;

    setIsUploading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('accountType', accountType);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      setResult(data);
    } catch (error) {
      console.error('Upload error:', error);
      setResult({
        success: false,
        message: 'Failed to upload file. Please try again.',
      });
    } finally {
      setIsUploading(false);
    }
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
              {[
                { value: 'checking', label: 'Checking Account', icon: '🏦' },
                { value: 'savings', label: 'Savings Account', icon: '💰' },
                { value: 'credit_card', label: 'Credit Card', icon: '💳' },
                { value: 'investment', label: 'Investment Account', icon: '📈' }
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setAccountType(option.value)}
                  className={`p-3 rounded-lg border-2 text-left transition-colors ${
                    accountType === option.value
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700'
                  }`}
                >
                  <div className="text-lg mb-1">{option.icon}</div>
                  <div className="text-sm font-medium">{option.label}</div>
                </button>
              ))}
            </div>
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
                    disabled={isUploading}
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

          {/* AI-Powered Features */}
          <div className="mt-8 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-6 border border-blue-100">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                <span className="text-2xl">🤖</span>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                AI-Powered CSV Processing
              </h3>
              <p className="text-gray-600">
                Our intelligent system automatically handles any bank CSV format without configuration
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg p-4 border border-blue-200">
                <div className="flex items-center mb-3">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                    <span className="text-green-600 font-semibold">✓</span>
                  </div>
                  <h4 className="font-medium text-gray-900">Universal Compatibility</h4>
                </div>
                <p className="text-sm text-gray-600">
                  Works with CSV files from Chase, Bank of America, Wells Fargo, Amex, Citi, credit unions, and more
                </p>
              </div>
              
              <div className="bg-white rounded-lg p-4 border border-blue-200">
                <div className="flex items-center mb-3">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
                    <span className="text-purple-600 font-semibold">⚡</span>
                  </div>
                  <h4 className="font-medium text-gray-900">Smart Categorization</h4>
                </div>
                <p className="text-sm text-gray-600">
                  Automatically categorizes transactions using our database of 450+ merchants and AI analysis
                </p>
              </div>
              
              <div className="bg-white rounded-lg p-4 border border-blue-200">
                <div className="flex items-center mb-3">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-3">
                    <span className="text-orange-600 font-semibold">🎯</span>
                  </div>
                  <h4 className="font-medium text-gray-900">Duplicate Detection</h4>
                </div>
                <p className="text-sm text-gray-600">
                  Prevents duplicate transactions and shows you exactly what was processed vs. skipped
                </p>
              </div>
              
              <div className="bg-white rounded-lg p-4 border border-blue-200">
                <div className="flex items-center mb-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                    <span className="text-blue-600 font-semibold">📊</span>
                  </div>
                  <h4 className="font-medium text-gray-900">Instant Analytics</h4>
                </div>
                <p className="text-sm text-gray-600">
                  Get immediate insights into your spending patterns, trends, and subscription detection
                </p>
              </div>
            </div>
          </div>
        </div>
    </div>
  );
}