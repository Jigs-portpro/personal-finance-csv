// Fixed category and subcategory definitions
// LLM must choose from these exact options - no free-form text allowed

export const CATEGORIES = {
  'Income': {
    subcategories: [
      'Salary/Wages',
      'Freelance/Contract',
      'Unemployment Benefits',
      'Disability Benefits',
      'Social Security',
      'Tax Refund',
      'Investment Dividends',
      'Interest Income',
      'Rental Income',
      'Business Income',
      'Side Hustle',
      'Gifts Received',
      'Refund/Return',
      'Other Income'
    ],
    is_income: true
  },
  
  'Food & Dining': {
    subcategories: [
      'Groceries',
      'Restaurants',
      'Fast Food',
      'Coffee/Cafe', 
      'Bars/Alcohol',
      'Food Delivery',
      'Meal Kits',
      'Catering',
      'Other Food'
    ],
    is_income: false
  },

  'Transportation': {
    subcategories: [
      'Gas/Fuel',
      'Car Payment',
      'Car Insurance',
      'Car Maintenance/Repair',
      'Registration/DMV',
      'Parking',
      'Tolls',
      'Public Transit',
      'Rideshare/Taxi', 
      'Car Rental',
      'Other Transportation'
    ],
    is_income: false
  },

  'Bills & Utilities': {
    subcategories: [
      'Electricity',
      'Gas/Heating',
      'Water/Sewer',
      'Internet',
      'Phone/Mobile',
      'Cable/Streaming',
      'Trash/Recycling',
      'HOA Fees',
      'Property Tax',
      'Home Insurance',
      'Life Insurance',
      'Auto Insurance Payment',
      'Credit Card Payment',
      'Loan Payment',
      'Subscriptions',
      'Other Utilities'
    ],
    is_income: false
  },

  'Housing': {
    subcategories: [
      'Rent/Mortgage',
      'Home Maintenance',
      'Home Improvement', 
      'Furniture',
      'Home Supplies',
      'Garden/Lawn',
      'Security System',
      'Other Housing'
    ],
    is_income: false
  },

  'Shopping': {
    subcategories: [
      'Clothing',
      'Electronics',
      'Home Goods',
      'Personal Items',
      'Gifts',
      'Books/Media',
      'Sporting Goods',
      'Toys/Games',
      'Office Supplies',
      'Other Shopping'
    ],
    is_income: false
  },

  'Healthcare': {
    subcategories: [
      'Doctor Visits',
      'Dentist',
      'Prescription Drugs',
      'Health Insurance',
      'Medical Equipment',
      'Vision Care',
      'Mental Health',
      'Alternative Medicine',
      'Other Healthcare'
    ],
    is_income: false
  },

  'Entertainment': {
    subcategories: [
      'Movies/Theater',
      'Concerts/Events',
      'Sports Events',
      'Gaming',
      'Hobbies',
      'Books/Media',
      'Subscriptions',
      'Other Entertainment'
    ],
    is_income: false
  },

  'Travel': {
    subcategories: [
      'Flights',
      'Hotels',
      'Car Rental',
      'Vacation Expenses',
      'Business Travel',
      'Other Travel'
    ],
    is_income: false
  },

  'Personal Care': {
    subcategories: [
      'Haircare',
      'Skincare/Beauty',
      'Gym/Fitness',
      'Spa/Massage',
      'Other Personal Care'
    ],
    is_income: false
  },

  'Education': {
    subcategories: [
      'Tuition',
      'Books/Supplies',
      'Online Courses',
      'Training/Certification',
      'Other Education'
    ],
    is_income: false
  },

  'Technology': {
    subcategories: [
      'Software/Apps',
      'Hardware',
      'Cloud Services',
      'Domain/Hosting',
      'Other Technology'
    ],
    is_income: false
  },

  'Financial Services': {
    subcategories: [
      'Bank Fees',
      'Investment Fees',
      'Tax Preparation',
      'Financial Advisor',
      'Legal Services',
      'Other Financial'
    ],
    is_income: false
  },

  'Business Expenses': {
    subcategories: [
      'Office Supplies',
      'Equipment',
      'Marketing',
      'Business Meals',
      'Professional Services',
      'Business Insurance',
      'Other Business'
    ],
    is_income: false
  },

  'Transfers': {
    subcategories: [
      'Internal Transfer',
      'P2P Payment Sent',
      'P2P Payment Received', 
      'ATM/Cash Withdrawal',
      'Investment Transfer',
      'Savings Transfer',
      'Credit Card Payment',
      'Loan Payment',
      'Other Transfer'
    ],
    is_income: false // Neutral - doesn't count as income or expense for budgeting
  },

  'Taxes': {
    subcategories: [
      'Federal Income Tax',
      'State Income Tax',
      'Property Tax',
      'Sales Tax',
      'Other Tax'
    ],
    is_income: false
  },

  'Charitable': {
    subcategories: [
      'Religious Donations',
      'Charity Donations',
      'Political Contributions',
      'Other Giving'
    ],
    is_income: false
  },

  'Other': {
    subcategories: [
      'Miscellaneous',
      'Uncategorized'
    ],
    is_income: false
  }
};

// Helper functions
export const getAllCategories = () => Object.keys(CATEGORIES);

export const getSubcategoriesForCategory = (category) => {
  return CATEGORIES[category]?.subcategories || [];
};

export const isValidCategory = (category) => {
  return category in CATEGORIES;
};

export const isValidSubcategory = (category, subcategory) => {
  return CATEGORIES[category]?.subcategories.includes(subcategory) || false;
};

export const isIncomeCategory = (category) => {
  return CATEGORIES[category]?.is_income || false;
};

export const getDefaultSubcategory = (category) => {
  const subcategories = CATEGORIES[category]?.subcategories;
  return subcategories ? subcategories[subcategories.length - 1] : 'Uncategorized'; // Return 'Other' option
};

// Government/Benefits patterns for better recognition
export const GOVERNMENT_PATTERNS = {
  'IDES': { 
    cleanName: 'Unemployment Benefits', 
    category: 'Income', 
    subcategory: 'Unemployment Benefits',
    keywords: ['ides', 'unemployment', 'ui benefits', 'dept of employment security']
  },
  'IRS': {
    cleanName: 'IRS',
    category: 'Income', 
    subcategory: 'Tax Refund',
    keywords: ['irs', 'internal revenue', 'tax refund', 'treasury']
  },
  'SSA': {
    cleanName: 'Social Security',
    category: 'Income',
    subcategory: 'Social Security', 
    keywords: ['ssa', 'social security', 'disability', 'ssdi', 'ssi']
  }
};

export default CATEGORIES;