export interface Merchant {
  merchant_id: string;
  clean_name: string;
  original_names: string[];
  category: string;
  subcategory: string;
  confidence_score: number;
  user_verified: boolean;
  merchant_info: {
    website?: string;
    phone?: string;
    address?: string;
    business_type?: string;
  };
  classification_method: 'openai' | 'fuzzy_match' | 'exact_match' | 'manual' | 'fallback';
  match_patterns: string[];
  created_at: Date;
  updated_at: Date;
}

export interface Transaction {
  transaction_id: string;
  date: Date;
  amount: number;
  original_description: string;
  cleaned_description: string;
  merchant_id?: string;
  category: string;
  subcategory: string;
  account_type: string;
  is_income: boolean;
  is_recurring: boolean;
  recurrence_pattern?: {
    frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
    interval: number;
    next_expected_date?: Date;
  };
  anomaly_flags: AnomalyFlag[];
  created_at: Date;
  updated_at: Date;
}

export interface AnomalyFlag {
  type: 'duplicate' | 'unusual_amount' | 'unusual_merchant' | 'unusual_time';
  severity: 'low' | 'medium' | 'high';
  description: string;
  confidence: number;
}

export interface Subscription {
  subscription_id: string;
  merchant_id: string;
  amount: number;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  interval: number;
  start_date: Date;
  end_date?: Date;
  is_active: boolean;
  last_charged: Date;
  next_expected: Date;
  variance_threshold: number;
  transactions: string[];
  created_at: Date;
  updated_at: Date;
}

export interface CSVTransaction {
  date: string;
  description: string;
  amount: string;
  account_type?: string;
  reference?: string;
  category?: string;
}

export interface CategorizationResult {
  category: string;
  subcategory: string;
  confidence: number;
  method: 'openai' | 'fuzzy_match' | 'exact_match' | 'manual' | 'fallback';
  merchant_id?: string;
}

export interface SpendingTrend {
  period: string;
  amount: number;
  category: string;
  change_percentage: number;
}

export interface CategoryBreakdown {
  category: string;
  amount: number;
  percentage: number;
  transaction_count: number;
  subcategories: {
    name: string;
    amount: number;
    percentage: number;
  }[];
}

export interface DashboardData {
  total_spending: number;
  total_income: number;
  net_change: number;
  spending_trends: SpendingTrend[];
  category_breakdown: CategoryBreakdown[];
  recent_transactions: Transaction[];
  active_subscriptions: Subscription[];
  anomalies: {
    transaction: Transaction;
    flags: AnomalyFlag[];
  }[];
}

export interface UploadResult {
  success: boolean;
  message: string;
  processed_count: number;
  duplicate_count: number;
  error_count: number;
  errors: string[];
}

export interface PaginationParams {
  page: number;
  limit: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface TransactionFilters {
  start_date?: string;
  end_date?: string;
  category?: string;
  subcategory?: string;
  merchant?: string;
  amount_min?: number;
  amount_max?: number;
  is_income?: boolean;
  is_recurring?: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
  pagination?: {
    current_page: number;
    total_pages: number;
    total_count: number;
    per_page: number;
  };
}

export interface MerchantUpdate {
  clean_name?: string;
  category?: string;
  subcategory?: string;
  user_verified?: boolean;
  merchant_info?: Partial<Merchant['merchant_info']>;
}

export interface BankCSVFormat {
  bank: 'chase' | 'amex' | 'citi';
  date_column: string;
  description_column: string;
  amount_column: string;
  account_column?: string;
  reference_column?: string;
  date_format: string;
  amount_format: 'positive_negative' | 'debit_credit' | 'absolute_with_type';
}

export const BANK_FORMATS: Record<string, BankCSVFormat> = {
  chase: {
    bank: 'chase',
    date_column: 'Transaction Date',
    description_column: 'Description',
    amount_column: 'Amount',
    account_column: 'Type',
    date_format: 'MM/dd/yyyy',
    amount_format: 'positive_negative'
  },
  amex: {
    bank: 'amex',
    date_column: 'Date',
    description_column: 'Description',
    amount_column: 'Amount',
    reference_column: 'Reference',
    date_format: 'MM/dd/yyyy',
    amount_format: 'positive_negative'
  },
  citi: {
    bank: 'citi',
    date_column: 'Date',
    description_column: 'Description',
    amount_column: 'Debit',
    account_column: 'Status',
    date_format: 'MM/dd/yyyy',
    amount_format: 'debit_credit'
  }
};

export const CATEGORIES = [
  'Food & Dining',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Bills & Utilities',
  'Healthcare',
  'Travel',
  'Education',
  'Personal Care',
  'Income',
  'Transfers',
  'Technology',
  'Financial Services',
  'Other'
] as const;

// Note: Subcategories are now flexible and AI-generated
// This is kept for backward compatibility but should not be used as restrictive validation
export const SUBCATEGORIES = {
  'Food & Dining': ['Restaurant', 'Fast Food', 'Grocery', 'Coffee Shop', 'Bar', 'Pizza', 'Takeout', 'Bakery', 'Ice Cream'],
  'Transportation': ['Gas Station', 'Rideshare', 'Public Transit', 'Taxi', 'Car Rental', 'Airline', 'Parking', 'Tolls', 'Auto Parts'],
  'Shopping': ['Department Store', 'Clothing', 'Electronics', 'Home Improvement', 'Online Shopping', 'Sporting Goods', 'Books', 'Toys'],
  'Entertainment': ['Movies', 'Streaming Service', 'Music', 'Games', 'Sports Event', 'Concert', 'Theater', 'Hobbies'],
  'Bills & Utilities': ['Electric', 'Gas', 'Water', 'Internet', 'Phone', 'Cable TV', 'Insurance', 'Mortgage', 'Rent'],
  'Healthcare': ['Doctor', 'Dentist', 'Pharmacy', 'Hospital', 'Specialist', 'Physical Therapy', 'Vision Care', 'Lab Tests'],
  'Travel': ['Hotel', 'Flight', 'Car Rental', 'Travel Insurance', 'Luggage', 'Travel Agent', 'Vacation Rental', 'Cruise'],
  'Education': ['Tuition', 'Books', 'School Supplies', 'Training', 'Certification', 'Online Courses', 'Workshops'],
  'Personal Care': ['Hair Salon', 'Spa', 'Gym', 'Fitness', 'Massage', 'Nail Salon', 'Skincare', 'Wellness'],
  'Income': ['Salary', 'Freelance', 'Investment', 'Business Income', 'Rental Income', 'Dividends', 'Interest', 'Refund'],
  'Transfers': ['Bank Transfer', 'Credit Card Payment', 'Savings Transfer', 'Investment Transfer', 'Wire Transfer', 'Payment App'],
  'Technology': ['Software Subscription', 'Cloud Service', 'IT Services', 'Hardware', 'Mobile Apps', 'AI Services', 'Web Hosting'],
  'Financial Services': ['Banking Fees', 'Investment Fees', 'Credit Card Fee', 'Loan Payment', 'Insurance Premium', 'Tax Preparation'],
  'Other': ['Fees', 'Taxes', 'Donations', 'Gifts', 'Government', 'Miscellaneous', 'Unknown']
} as const;

export type Category = typeof CATEGORIES[number];
// Subcategory is now flexible string type since AI can generate any appropriate subcategory
export type Subcategory = string;