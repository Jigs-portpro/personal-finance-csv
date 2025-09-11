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
  classification_method: 'openai' | 'fuzzy_match' | 'exact_match' | 'manual';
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
  method: 'openai' | 'fuzzy_match' | 'exact_match';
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
  'Other'
] as const;

export const SUBCATEGORIES = {
  'Food & Dining': ['Restaurants', 'Fast Food', 'Groceries', 'Coffee & Tea', 'Alcohol & Bars'],
  'Transportation': ['Gas & Fuel', 'Parking', 'Public Transportation', 'Ride Share', 'Auto Insurance'],
  'Shopping': ['Clothing', 'Electronics', 'Home Improvement', 'Online Shopping', 'Department Stores'],
  'Entertainment': ['Movies & TV', 'Music', 'Games', 'Sports', 'Hobbies'],
  'Bills & Utilities': ['Phone', 'Internet', 'Electricity', 'Gas', 'Water', 'Insurance'],
  'Healthcare': ['Doctor', 'Pharmacy', 'Dental', 'Vision', 'Medical Insurance'],
  'Travel': ['Flights', 'Hotels', 'Rental Cars', 'Travel Insurance', 'Vacation'],
  'Education': ['Tuition', 'Books & Supplies', 'Online Courses', 'Training'],
  'Personal Care': ['Hair Care', 'Cosmetics', 'Gym & Fitness', 'Spa & Massage'],
  'Income': ['Salary', 'Freelance', 'Investment', 'Refunds', 'Bonus'],
  'Transfers': ['Bank Transfer', 'Credit Card Payment', 'Savings', 'Investment Transfer'],
  'Other': ['Fees', 'Taxes', 'Donations', 'Gifts', 'Miscellaneous']
} as const;

export type Category = typeof CATEGORIES[number];
export type Subcategory = typeof SUBCATEGORIES[keyof typeof SUBCATEGORIES][number];