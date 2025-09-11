'use client';

import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { uploadAPI } from '../utils/api';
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

const CSVUploader: React.FC<CSVUploaderProps> = ({ onUploadComplete, className = '' }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [selectedBank, setSelectedBank] = useState('');
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [supportedFormats, setSupportedFormats] = useState<BankFormat[]>([]);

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

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    
    if (!selectedBank) {
      toast.error('Please select a bank format first');
      return;
    }

    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast.error('Please upload a CSV file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      toast.error('File size must be less than 10MB');
      return;
    }

    setIsUploading(true);
    setUploadResult(null);

    try {
      const result = await uploadAPI.uploadCSV(file, selectedBank);
      setUploadResult(result);
      
      if (result.success) {
        toast.success(result.message);
        onUploadComplete?.(result);
      } else {
        toast.error(result.message);
      }
    } catch (error: any) {
      toast.error(error.message || 'Upload failed');
      setUploadResult({
        success: false,
        message: error.message || 'Upload failed',
        errors: [error.message]
      });
    } finally {
      setIsUploading(false);
    }
  }, [selectedBank, onUploadComplete]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/csv': ['.csv'],
    },
    maxFiles: 1,
    disabled: isUploading || !selectedBank,
  });

  const resetUpload = () => {
    setUploadResult(null);
    setSelectedBank('');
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
              className={`p-4 border rounded-lg text-left transition-colors ${
                selectedBank === format.bank
                  ? 'border-primary-500 bg-primary-50 text-primary-700'
                  : 'border-gray-200 hover:border-gray-300 bg-white'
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

      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragActive
            ? 'border-primary-500 bg-primary-50'
            : selectedBank
            ? 'border-gray-300 hover:border-gray-400'
            : 'border-gray-200 bg-gray-50'
        } ${!selectedBank || isUploading ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <input {...getInputProps()} />
        
        <div className="flex flex-col items-center space-y-4">
          {isUploading ? (
            <Loader2 className="w-12 h-12 text-primary-600 animate-spin" />
          ) : (
            <Upload className={`w-12 h-12 ${selectedBank ? 'text-gray-400' : 'text-gray-300'}`} />
          )}
          
          <div>
            {isUploading ? (
              <p className="text-lg font-medium text-gray-900">Processing CSV file...</p>
            ) : !selectedBank ? (
              <p className="text-lg font-medium text-gray-500">Select a bank format first</p>
            ) : isDragActive ? (
              <p className="text-lg font-medium text-primary-600">Drop the CSV file here...</p>
            ) : (
              <>
                <p className="text-lg font-medium text-gray-900">
                  Drop your CSV file here, or click to select
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  Supports {selectedBank.toUpperCase()} format • Max 10MB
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
    </div>
  );
};

export default CSVUploader;