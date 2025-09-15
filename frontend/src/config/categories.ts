// Fixed category and subcategory definitions
// Frontend copy of backend categories for consistency

export const CATEGORIES = {
  'Income': {
    subcategories: [
      'Salary',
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
      'Refunds',
      'Other Income'
    ],
    is_income: true
  },
  
  'Food & Dining': {
    subcategories: [
      'Groceries',
      'Restaurants',
      'Fast Food',
      'Coffee & Tea', 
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
      'Gas & Fuel',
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
      'Auto/Property Insurance',
      'Credit Card Payment',
      'Insurance',
      'Internet',
      'Life Insurance',
      'Other',
      'Utilities',
      'Electric',
      'Gas/Heat',
      'Water/Sewer',
      'Phone/Mobile',
      'Cable/Streaming',
      'Trash/Recycling',
      'HOA Fees',
      'Other Utilities'
    ],
    is_income: false
  },

  'Housing': {
    subcategories: [
      'Rent/Mortgage',
      'Property Tax',
      'Home Maintenance',
      'Home Improvement',
      'Furniture',
      'Home Decor',
      'Lawn/Garden',
      'Other Housing'
    ],
    is_income: false
  },

  'Healthcare': {
    subcategories: [
      'Pharmacy',
      'Doctor Visits',
      'Dental Care', 
      'Vision Care',
      'Prescriptions',
      'Health Insurance',
      'Medical Equipment',
      'Mental Health',
      'Alternative Medicine',
      'Other Medical'
    ],
    is_income: false
  },

  'Shopping & Personal': {
    subcategories: [
      'Clothing',
      'Personal Care',
      'Beauty/Cosmetics',
      'Household Items',
      'Electronics',
      'Books/Media',
      'Gifts',
      'Other Shopping'
    ],
    is_income: false
  },

  'Entertainment & Recreation': {
    subcategories: [
      'Movies/Theater',
      'Sports/Recreation',
      'Hobbies',
      'Gaming',
      'Music/Concerts',
      'Vacation/Travel',
      'Gym/Fitness',
      'Other Entertainment'
    ],
    is_income: false
  },

  'Travel': {
    subcategories: [
      'Flights',
      'Hotels',
      'Car Rental',
      'Other Travel'
    ],
    is_income: false
  },

  'Education': {
    subcategories: [
      'Tuition',
      'Tuition/Fees',
      'Books/Supplies',
      'Student Loans',
      'Online Courses',
      'Professional Development',
      'Other Education'
    ],
    is_income: false
  },

  'Pets': {
    subcategories: [
      'Pet Food',
      'Veterinary Care',
      'Pet Insurance',
      'Pet Supplies',
      'Pet Grooming',
      'Pet Boarding',
      'Other Pet Expenses'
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
      'Insurance',
      'Other',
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
      'ATM/Cash Withdrawal',
      'Bank Transfer',
      'College Savings Plan',
      'Internal Transfers',
      'P2P Payments Received',
      'P2P Payments Sent',
      'Internal Transfer',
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
      'Other',
      'Uncategorized'
    ],
    is_income: false
  }
};

// Helper functions
export const getAllCategories = (): string[] => Object.keys(CATEGORIES);

export const getSubcategoriesForCategory = (category: string): string[] => {
  return (CATEGORIES as any)[category]?.subcategories || [];
};

export const isValidCategory = (category: string): boolean => {
  return category in CATEGORIES;
};

export const isValidSubcategory = (category: string, subcategory: string): boolean => {
  return (CATEGORIES as any)[category]?.subcategories.includes(subcategory) || false;
};

export const isIncomeCategory = (category: string): boolean => {
  return (CATEGORIES as any)[category]?.is_income || false;
};

export const getDefaultSubcategory = (category: string): string => {
  const subcategories = (CATEGORIES as any)[category]?.subcategories;
  return subcategories ? subcategories[subcategories.length - 1] : 'Uncategorized'; // Return 'Other' option
};

export default CATEGORIES;