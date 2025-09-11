import { format, parseISO, formatDistanceToNow, differenceInDays } from 'date-fns';

export const formatCurrency = (amount: number, currency = 'USD'): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

export const formatAmount = (amount: number): string => {
  const absAmount = Math.abs(amount);
  const formatted = formatCurrency(absAmount);
  return amount < 0 ? `-${formatted}` : formatted;
};

export const formatDate = (date: string | Date, formatString = 'MMM dd, yyyy'): string => {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  return format(dateObj, formatString);
};

export const formatDateShort = (date: string | Date): string => {
  return formatDate(date, 'MM/dd/yy');
};

export const formatDateTime = (date: string | Date): string => {
  return formatDate(date, 'MMM dd, yyyy HH:mm');
};

export const formatRelativeTime = (date: string | Date): string => {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  return formatDistanceToNow(dateObj, { addSuffix: true });
};

export const formatPercentage = (value: number, decimals = 1): string => {
  return `${value.toFixed(decimals)}%`;
};

export const formatNumber = (value: number, decimals = 0): string => {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

export const formatLargeNumber = (value: number): string => {
  if (value >= 1e9) {
    return `${(value / 1e9).toFixed(1)}B`;
  }
  if (value >= 1e6) {
    return `${(value / 1e6).toFixed(1)}M`;
  }
  if (value >= 1e3) {
    return `${(value / 1e3).toFixed(1)}K`;
  }
  return formatNumber(value);
};

export const formatFrequency = (frequency: string, interval = 1): string => {
  const frequencies: Record<string, string> = {
    daily: interval === 1 ? 'Daily' : `Every ${interval} days`,
    weekly: interval === 1 ? 'Weekly' : `Every ${interval} weeks`,
    monthly: interval === 1 ? 'Monthly' : `Every ${interval} months`,
    quarterly: interval === 1 ? 'Quarterly' : `Every ${interval} quarters`,
    yearly: interval === 1 ? 'Yearly' : `Every ${interval} years`,
  };
  
  return frequencies[frequency] || frequency;
};

export const formatConfidence = (confidence: number): string => {
  if (confidence >= 95) return 'Very High';
  if (confidence >= 85) return 'High';
  if (confidence >= 70) return 'Medium';
  if (confidence >= 50) return 'Low';
  return 'Very Low';
};

export const getConfidenceColor = (confidence: number): string => {
  if (confidence >= 95) return 'text-green-600';
  if (confidence >= 85) return 'text-blue-600';
  if (confidence >= 70) return 'text-yellow-600';
  if (confidence >= 50) return 'text-orange-600';
  return 'text-red-600';
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
};

export const formatTransactionType = (isIncome: boolean): string => {
  return isIncome ? 'Income' : 'Expense';
};

export const getTransactionTypeColor = (isIncome: boolean): string => {
  return isIncome ? 'text-green-600' : 'text-red-600';
};

export const formatAnomalySeverity = (severity: string): string => {
  const severities: Record<string, string> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
  };
  
  return severities[severity] || severity;
};

export const getAnomalySeverityColor = (severity: string): string => {
  const colors: Record<string, string> = {
    low: 'text-yellow-600 bg-yellow-50',
    medium: 'text-orange-600 bg-orange-50',
    high: 'text-red-600 bg-red-50',
  };
  
  return colors[severity] || 'text-gray-600 bg-gray-50';
};

export const formatDaysUntil = (date: string | Date): string => {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  const days = differenceInDays(dateObj, new Date());
  
  if (days < 0) {
    return `${Math.abs(days)} days overdue`;
  }
  if (days === 0) {
    return 'Today';
  }
  if (days === 1) {
    return 'Tomorrow';
  }
  return `${days} days`;
};

export const getCategoryIcon = (category: string): string => {
  const icons: Record<string, string> = {
    'Food & Dining': '🍽️',
    'Transportation': '🚗',
    'Shopping': '🛍️',
    'Entertainment': '🎬',
    'Bills & Utilities': '💡',
    'Healthcare': '🏥',
    'Travel': '✈️',
    'Education': '📚',
    'Personal Care': '💅',
    'Income': '💰',
    'Transfers': '💸',
    'Debt Payments': '💳',
    'Other': '📋',
  };
  
  return icons[category] || '📋';
};

export const getCategoryColor = (category: string): string => {
  const colors: Record<string, string> = {
    'Food & Dining': 'bg-orange-100 text-orange-800',
    'Transportation': 'bg-blue-100 text-blue-800',
    'Shopping': 'bg-purple-100 text-purple-800',
    'Entertainment': 'bg-pink-100 text-pink-800',
    'Bills & Utilities': 'bg-yellow-100 text-yellow-800',
    'Healthcare': 'bg-red-100 text-red-800',
    'Travel': 'bg-green-100 text-green-800',
    'Education': 'bg-indigo-100 text-indigo-800',
    'Personal Care': 'bg-teal-100 text-teal-800',
    'Income': 'bg-emerald-100 text-emerald-800',
    'Transfers': 'bg-gray-100 text-gray-800',
    'Debt Payments': 'bg-rose-100 text-rose-800',
    'Other': 'bg-slate-100 text-slate-800',
  };
  
  return colors[category] || 'bg-gray-100 text-gray-800';
};

export const formatClassificationMethod = (method: string): string => {
  const methods: Record<string, string> = {
    openai: 'AI Categorized',
    fuzzy_match: 'Pattern Match',
    exact_match: 'Exact Match',
    manual: 'User Verified',
    fallback: 'Default',
    keyword: 'Keyword Match',
  };
  
  return methods[method] || method;
};

export const getMethodColor = (method: string): string => {
  const colors: Record<string, string> = {
    openai: 'bg-blue-100 text-blue-800',
    fuzzy_match: 'bg-green-100 text-green-800',
    exact_match: 'bg-emerald-100 text-emerald-800',
    manual: 'bg-purple-100 text-purple-800',
    fallback: 'bg-gray-100 text-gray-800',
    keyword: 'bg-yellow-100 text-yellow-800',
  };
  
  return colors[method] || 'bg-gray-100 text-gray-800';
};