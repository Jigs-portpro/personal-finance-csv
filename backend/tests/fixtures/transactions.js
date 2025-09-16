// Test fixture data for transaction categorization testing

export const sampleTransactions = [
  // Transfer transactions (should be account-aware)
  {
    description: 'ZELLE PAYMENT TO JOHN DOE',
    amount: -50.00,
    account_type: 'checking',
    date: '2025-01-15',
    expected: {
      category: 'Transfers',
      subcategory: 'P2P Payment Sent',
      confidence: 90
    }
  },
  {
    description: 'AUTOPAY PAYMENT - CHASE CREDIT CARD',
    amount: -1200.00,
    account_type: 'checking',
    date: '2025-01-15',
    expected: {
      category: 'Transfers',
      subcategory: 'Credit Card Payment',
      confidence: 90
    }
  },
  {
    description: 'TRANSFER TO SAVINGS ACCOUNT',
    amount: -500.00,
    account_type: 'checking',
    date: '2025-01-15',
    expected: {
      category: 'Transfers',
      subcategory: 'Internal Transfer',
      confidence: 95
    }
  },

  // Food & Dining
  {
    description: 'STARBUCKS STORE #1234 CHICAGO IL',
    amount: -5.50,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Food & Dining',
      subcategory: 'Coffee Shops',
      cleanName: 'Starbucks',
      confidence: 85
    }
  },
  {
    description: 'MCDONALD\'S #12345 OAK BROOK IL',
    amount: -12.50,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Food & Dining',
      subcategory: 'Fast Food',
      cleanName: 'McDonald\'s',
      confidence: 90
    }
  },
  {
    description: 'JEWEL OSCO 2346 CAROL STREAM IL',
    amount: -89.32,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Food & Dining',
      subcategory: 'Groceries',
      cleanName: 'Jewel Osco',
      confidence: 85
    }
  },

  // Transportation
  {
    description: 'SHELL OIL 12345 CHICAGO IL',
    amount: -45.00,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Transportation',
      subcategory: 'Gas/Fuel',
      cleanName: 'Shell Gas',
      confidence: 90
    }
  },
  {
    description: 'UBER TRIP CHICAGO IL',
    amount: -25.50,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Transportation',
      subcategory: 'Ride Share',
      cleanName: 'Uber',
      confidence: 95
    }
  },

  // Shopping
  {
    description: 'AMAZON.COM*M82XY4 SEATTLE WA',
    amount: -34.99,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Shopping',
      subcategory: 'Online Shopping',
      cleanName: 'Amazon',
      confidence: 95
    }
  },
  {
    description: 'TARGET T-1234 NAPERVILLE IL',
    amount: -67.44,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Shopping',
      subcategory: 'Department Stores',
      cleanName: 'Target',
      confidence: 90
    }
  },

  // Entertainment
  {
    description: 'SPOTIFY PREMIUM NEW YORK NY',
    amount: -9.99,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Entertainment',
      subcategory: 'Music',
      cleanName: 'Spotify',
      confidence: 95
    }
  },

  // Income
  {
    description: 'ACME CORP PAYROLL DEPOSIT',
    amount: 2500.00,
    account_type: 'checking',
    is_income: true,
    date: '2025-01-15',
    expected: {
      category: 'Income',
      subcategory: 'Salary/Wages',
      cleanName: 'Salary/Wages',
      confidence: 90
    }
  },

  // Edge cases for testing normalization
  {
    description: 'JEWEL OSCO 3346 3346 BLOOMINGDALE IL', // Similar to another Jewel Osco
    amount: -23.45,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Food & Dining',
      subcategory: 'Groceries',
      cleanName: 'Jewel Osco', // Should normalize to same as other Jewel Osco
      confidence: 85
    }
  },
  {
    description: 'GOOGLE *YOUTUBE PREMIUM G.CO/HELPPAY#',
    amount: -11.99,
    account_type: 'credit_card',
    date: '2025-01-15',
    expected: {
      category: 'Entertainment',
      subcategory: 'Video Streaming',
      cleanName: 'YouTube Premium',
      confidence: 85
    }
  }
];

export const mockAIResponses = {
  'STARBUCKS STORE #1234 CHICAGO IL': {
    cleanName: 'Starbucks',
    category: 'Food & Dining',
    subcategory: 'Coffee Shops',
    confidence: 85
  },
  'MCDONALD\'S #12345 OAK BROOK IL': {
    cleanName: 'McDonald\'s',
    category: 'Food & Dining',
    subcategory: 'Fast Food',
    confidence: 90
  },
  'JEWEL OSCO 2346 CAROL STREAM IL': {
    cleanName: 'Jewel Osco',
    category: 'Food & Dining',
    subcategory: 'Groceries',
    confidence: 85
  },
  'SHELL OIL 12345 CHICAGO IL': {
    cleanName: 'Shell Gas',
    category: 'Transportation',
    subcategory: 'Gas/Fuel',
    confidence: 90
  },
  'AMAZON.COM*M82XY4 SEATTLE WA': {
    cleanName: 'Amazon',
    category: 'Shopping',
    subcategory: 'Online Shopping',
    confidence: 95
  },
  'TARGET T-1234 NAPERVILLE IL': {
    cleanName: 'Target',
    category: 'Shopping',
    subcategory: 'Department Stores',
    confidence: 90
  },
  'SPOTIFY PREMIUM NEW YORK NY': {
    cleanName: 'Spotify',
    category: 'Entertainment',
    subcategory: 'Music',
    confidence: 95
  },
  'GOOGLE *YOUTUBE PREMIUM G.CO/HELPPAY#': {
    cleanName: 'YouTube Premium',
    category: 'Entertainment',
    subcategory: 'Video Streaming',
    confidence: 85
  }
};