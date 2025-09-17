import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8010';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.data?.message) {
      error.message = error.response.data.message;
    }
    return Promise.reject(error);
  }
);

export const accountsAPI = {
  getAccounts: async (params?: any) => {
    const response = await api.get('/api/accounts', { params });
    return response.data;
  },
  
  getAccount: async (id: string) => {
    const response = await api.get(`/api/accounts/${id}`);
    return response.data;
  },
  
  createAccount: async (accountData: any) => {
    const response = await api.post('/api/accounts', accountData);
    return response.data;
  },
  
  updateAccount: async (id: string, updates: any) => {
    const response = await api.put(`/api/accounts/${id}`, updates);
    return response.data;
  },
  
  deleteAccount: async (id: string) => {
    const response = await api.delete(`/api/accounts/${id}`);
    return response.data;
  },
  
  getAccountBalance: async (id: string) => {
    const response = await api.get(`/api/accounts/${id}/balance`);
    return response.data;
  },
};

export const uploadAPI = {
  uploadCSV: async (file: File, bank: string, accountType: string, accountId?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('bank', bank);
    formData.append('accountType', accountType);
    if (accountId) {
      formData.append('accountId', accountId);
    }

    const response = await api.post('/api/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  uploadCSVSync: async (file: File, bank: string, accountType: string, accountId?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('bank', bank);
    formData.append('accountType', accountType);
    if (accountId) {
      formData.append('accountId', accountId);
    }

    const response = await api.post('/api/upload/sync', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 300000, // 5 minutes for sync uploads
    });
    return response.data;
  },

  getSupportedFormats: async () => {
    const response = await api.get('/api/upload/formats');
    return response.data;
  },

  getProcessingStats: async () => {
    const response = await api.get('/api/upload/stats');
    return response.data;
  },
};

export const jobsAPI = {
  getJobStatus: async (jobId: string) => {
    const response = await api.get(`/api/jobs/${jobId}`);
    return response.data;
  },

  getAllJobs: async () => {
    const response = await api.get('/api/jobs');
    return response.data;
  },

  cancelJob: async (jobId: string) => {
    const response = await api.delete(`/api/jobs/${jobId}`);
    return response.data;
  },
};

export const transactionsAPI = {
  getTransactions: async (params?: any) => {
    // Add timestamp to prevent caching
    const paramsWithTimestamp = {
      ...params,
      _t: Date.now()
    };
    
    const response = await api.get('/api/transactions', { 
      params: paramsWithTimestamp
    });
    return response.data;
  },
  
  getTransaction: async (id: string) => {
    const response = await api.get(`/api/transactions/${id}`);
    return response.data;
  },
  
  updateTransactionCategory: async (id: string, category: string, subcategory: string) => {
    const response = await api.put(`/api/transactions/${id}/category`, {
      category,
      subcategory,
    });
    return response.data;
  },

  updateTransaction: async (id: string, updates: any) => {
    const response = await api.put(`/api/transactions/${id}`, updates);
    return response.data;
  },
  
  searchTransactions: async (term: string, params?: any) => {
    const response = await api.get(`/api/transactions/search/${term}`, { params });
    return response.data;
  },
  
  getRecurringTransactions: async (params?: any) => {
    const response = await api.get('/api/transactions/recurring/all', { params });
    return response.data;
  },
  
  getAnomalies: async (params?: any) => {
    const response = await api.get('/api/transactions/anomalies/all', { params });
    return response.data;
  },
  
  deleteTransaction: async (id: string) => {
    const response = await api.delete(`/api/transactions/${id}`);
    return response.data;
  },

  deleteAllTransactions: async () => {
    const response = await api.delete('/api/transactions/all');
    return response.data;
  },

  getFilterOptions: async () => {
    const response = await api.get('/api/transactions/filters/options');
    return response.data;
  },

  bulkUpdateCategory: async (transactionIds: string[], category: string, subcategory: string) => {
    const response = await api.put('/api/transactions/bulk/category', {
      transaction_ids: transactionIds,
      category,
      subcategory,
    });
    return response.data;
  },

  bulkUpdateDescription: async (transactionIds: string[], cleanedDescription: string) => {
    const response = await api.put('/api/transactions/bulk/description', {
      transaction_ids: transactionIds,
      cleaned_description: cleanedDescription,
    });
    return response.data;
  },

  getFixedCategories: async () => {
    const response = await api.get('/api/transactions/categories/fixed');
    return response.data;
  },
};

export const merchantsAPI = {
  getMerchants: async (params?: any) => {
    const response = await api.get('/api/merchants', { params });
    return response.data;
  },
  
  getMerchant: async (id: string) => {
    const response = await api.get(`/api/merchants/${id}`);
    return response.data;
  },
  
  updateMerchant: async (id: string, updates: any) => {
    const response = await api.put(`/api/merchants/${id}`, updates);
    return response.data;
  },
  
  getMerchantTransactions: async (id: string, params?: any) => {
    const response = await api.get(`/api/merchants/${id}/transactions`, { params });
    return response.data;
  },
  
  getCategoryStats: async () => {
    const response = await api.get('/api/merchants/categories/stats');
    return response.data;
  },
  
  getLowConfidenceTransactions: async (limit?: number) => {
    const response = await api.get('/api/merchants/confidence/low', {
      params: { limit },
    });
    return response.data;
  },
  
  recategorizeMerchant: async (id: string) => {
    const response = await api.post(`/api/merchants/recategorize/${id}`);
    return response.data;
  },
  
  deleteMerchant: async (id: string) => {
    const response = await api.delete(`/api/merchants/${id}`);
    return response.data;
  },

  deleteAllMerchants: async () => {
    const response = await api.delete('/api/merchants/all');
    return response.data;
  },

  uploadMerchants: async (merchants: any[], format = 'json') => {
    const response = await api.post('/api/merchants/upload', {
      merchants,
      format,
    });
    return response.data;
  },

  getActualSubcategories: async (category?: string) => {
    const response = await api.get('/api/merchants/subcategories/actual', {
      params: category ? { category } : {},
    });
    return response.data;
  },
};

export const analyticsAPI = {
  getDashboardData: async (startDate?: string, endDate?: string) => {
    const response = await api.get('/api/analytics/dashboard', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },
  
  getSpendingTrends: async (startDate: string, endDate: string, granularity?: string) => {
    const response = await api.get('/api/analytics/spending/trends', {
      params: { start_date: startDate, end_date: endDate, granularity },
    });
    return response.data;
  },
  
  getCategoryBreakdown: async (startDate: string, endDate: string) => {
    const response = await api.get('/api/analytics/spending/categories', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },
  
  getTopMerchants: async (startDate: string, endDate: string, limit?: number) => {
    const response = await api.get('/api/analytics/spending/merchants/top', {
      params: { start_date: startDate, end_date: endDate, limit },
    });
    return response.data;
  },
  
  getMonthlyComparison: async (date?: string) => {
    const response = await api.get('/api/analytics/comparison/monthly', {
      params: { date },
    });
    return response.data;
  },
  
  getInsights: async () => {
    const response = await api.get('/api/analytics/insights');
    return response.data;
  },
  
  getPeriodSummary: async (startDate: string, endDate: string) => {
    const response = await api.get('/api/analytics/summary/period', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },
  
  exportData: async (startDate: string, endDate: string, format?: string) => {
    const response = await api.get('/api/analytics/export/data', {
      params: { start_date: startDate, end_date: endDate, format },
    });
    return response.data;
  },
};

export const subscriptionsAPI = {
  getSubscriptions: async (params?: any) => {
    const response = await api.get('/api/subscriptions', { params });
    return response.data;
  },
  
  getSubscription: async (id: string) => {
    const response = await api.get(`/api/subscriptions/${id}`);
    return response.data;
  },
  
  updateSubscriptionStatus: async (id: string, isActive: boolean) => {
    const response = await api.put(`/api/subscriptions/${id}/status`, {
      is_active: isActive,
    });
    return response.data;
  },
  
  updateSubscriptionAmount: async (id: string, amount: number, varianceThreshold?: number) => {
    const response = await api.put(`/api/subscriptions/${id}/amount`, {
      amount,
      variance_threshold: varianceThreshold,
    });
    return response.data;
  },
  
  getSubscriptionTransactions: async (id: string, params?: any) => {
    const response = await api.get(`/api/subscriptions/${id}/transactions`, { params });
    return response.data;
  },
  
  getUpcomingSubscriptions: async (days?: number) => {
    const response = await api.get(`/api/subscriptions/upcoming/${days || 7}`);
    return response.data;
  },
  
  getOverdueSubscriptions: async (days?: number) => {
    const response = await api.get(`/api/subscriptions/overdue/${days || 7}`);
    return response.data;
  },
  
  getSummary: async () => {
    const response = await api.get('/api/subscriptions/summary');
    return response.data;
  },
  
  cancelSubscription: async (id: string) => {
    const response = await api.delete(`/api/subscriptions/${id}`);
    return response.data;
  },
};

export default api;