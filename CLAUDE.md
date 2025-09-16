# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture Overview

This is a **monorepo** personal finance application with intelligent transaction categorization and robust multi-bank CSV support:

- **Backend**: Node.js + Express API with MongoDB/Mongoose, OpenAI integration, and smart categorization
- **Frontend**: Next.js 14 with App Router, Tailwind CSS, and modern glassmorphism UI components
- **Shared**: TypeScript types shared across backend/frontend

### Key Architectural Concepts

**Smart Transaction Categorization**: The system uses a sophisticated multi-tier approach:
1. **Account-aware categorization** for transfers, credit card payments, P2P transactions, returns/refunds
2. **Bank-specific CSV parsing** with proper amount sign interpretation per bank
3. **AI-powered categorization** via OpenAI GPT-3.5-turbo with enhanced prompts
4. **Fuzzy string matching** for merchant identification with payment method cleaning
5. **Fallback keyword-based classification** with comprehensive pattern matching

**Multi-Bank CSV Support**: Robust handling of different bank CSV formats:
- **Amex**: Positive amounts = charges, negative amounts = payments
- **Chase**: Variable formats with description-based payment/return detection
- **Auto-detection**: Smart bank format detection with manual override capability
- **Payment Method Cleaning**: Removes "AplPay", "GooglePay", etc. prefixes from descriptions

**Multi-Account Support**: Designed to handle multiple account types (checking, savings, credit cards) with proper transaction relationship tracking to avoid double-counting transfers.

**Real-time Dashboard**: Uses client-side filtering to exclude "Transfers" category from spending/income analysis while maintaining accurate financial insights.

## Development Commands

### Start Development Servers
```bash
# Both servers (recommended)
npm run dev              # Backend on :8010, Frontend on :3040

# Individual servers
npm run dev:backend      # Backend only on :8010
npm run dev:frontend     # Frontend only on :3040
```

### Database Operations
```bash
# Seed merchant data
npm run seed

# Clear database for fresh uploads
cd backend && node src/scripts/clearDatabase.js

# Individual cleanup scripts
cd backend && npm run clear-transactions
cd backend && npm run clear-merchants

# Clean existing transaction descriptions (remove payment method prefixes)
cd backend && node src/scripts/cleanExistingDescriptions.js

# Remove $0 garbage transactions
cd backend && node src/scripts/cleanupZeroTransactions.js
```

### Build & Type Checking
```bash
# Frontend build
npm run build

# Type checking
cd frontend && npm run type-check
cd frontend && npm run lint
```

## Port Configuration

- **Backend**: Port 8010 (changed from default 5000)
- **Frontend**: Port 3040 (changed from default 3000)
- **API Base URL**: `http://localhost:8010` (configured in frontend utils/api.ts)

## Key Services & Logic

### Transaction Processing Flow
1. **Upload**: CSV files processed through `/api/upload` with bank-specific parsers
2. **Categorization**: `categorization.service.js` applies smart account-aware logic first, then AI/fuzzy matching
3. **Storage**: Transactions stored with merchant relationships via UUID-based foreign keys (not MongoDB ObjectIds)

### Smart Categorization Rules (in `improvedCategorization.service.js`)

**Account-Aware Priority (Highest)**:
- Credit card payments/autopay → "Transfers / Credit Card Payment"
- Returns/refunds (positive amounts on credit cards) → "Income / Refund/Return"
- P2P payments (Zelle, Venmo) → "Transfers / P2P Payments Sent/Received"
- Internal transfers → "Transfers / Internal Transfers"
- Insurance payments → "Bills & Utilities / Life Insurance" or "Auto/Property Insurance"
- ATM withdrawals → "Transfers / ATM/Cash Withdrawal"

**Payment Method Cleaning**:
- Removes: "AplPay", "GooglePay", "SamsungPay", "PayPal", "Venmo", "Zelle", "CashApp"
- Removes: "POS", "ACH", "DEBIT", "CREDIT" prefixes
- Removes: Transaction codes, ID patterns, long number sequences

**Credit Card Transaction Logic**:
- **Regular purchases** → `is_income: false` → RED (expenses)
- **Payments/autopay** → `is_income: true` → GREEN (income to card)
- **Returns/refunds** → `is_income: true` → GREEN (income to card)

### Frontend Dashboard Logic
- **Excludes `category === 'Transfers'`** from all income/expense calculations
- **Transfer-neutral accounting**: Credit card payments don't inflate income totals
- **Accurate financial insights**: Only actual income/expenses counted in totals
- **Consistent UI colors**: RED = expenses, GREEN = income/credits

## Database Schema Notes

### Transaction Model
- Uses UUID strings for `merchant_id` and `transaction_id` (not MongoDB ObjectIds)
- `account_type` field supports: checking, savings, credit_card, investment
- Includes anomaly detection flags and recurrence pattern tracking

### Populate Issues
- Cannot use Mongoose `.populate()` directly due to UUID foreign keys
- Use manual lookups or aggregation `$lookup` with `localField: 'merchant_id'` and `foreignField: 'merchant_id'`

## Environment Setup

**Backend (.env)**:
- `MONGODB_URI=mongodb://localhost:27017/personal-finance`
- `OPENAI_API_KEY=your_key_here`
- `PORT=8010`

**Frontend (.env.local)**:
- `NEXT_PUBLIC_API_URL=http://localhost:8010`

## CSV Upload Formats

Supports multiple bank formats with smart auto-detection and proper amount sign interpretation:

### **Credit Card Formats**
- **American Express**: Date, Description, Amount
  - **Logic**: Positive amounts = charges (expenses), Negative amounts = payments (income)
- **Chase Sapphire/Freedom**: Transaction Date, Description, Amount, Type
  - **Logic**: Description-based detection (payments vs purchases vs returns)
- **Citibank**: Date, Description, Debit, Credit
  - **Logic**: Separate debit/credit columns

### **Bank Account Formats**
- **Chase Checking/Savings**: Date, Description, Amount, Type
  - **Logic**: Positive amounts = deposits (income), Negative amounts = withdrawals (expenses)
- **Wells Fargo**: Date, Description, Amount
- **Bank of America**: Date, Description, Amount

### **Special Transaction Detection**
- **Payments**: Keywords like "payment", "autopay", "thank you"
- **Returns/Refunds**: Keywords like "return", "refund", positive amounts on credit cards
- **P2P Transfers**: Zelle, Venmo, PayPal, Apple Pay, Google Pay patterns

## Common Development Patterns

### Adding New Transaction Categories
1. Update category enum in both `transaction.model.js` and validators
2. Add category mappings in `utils/formatters.ts` (icons/colors)
3. Update smart categorization rules in `categorization.service.js`

### Multi-Account Transaction Handling
- Always check `account_type` when processing transactions
- Credit card payments from bank accounts should be transfers, not expenses
- Payment receipts on credit cards should be excluded from spending analysis

### API Error Handling
- Backend uses Joi validation with detailed error messages
- Frontend API wrapper in `utils/api.ts` handles error response formatting
- All endpoints return `{success: boolean, data: any, message?: string}` format

## Recent Critical Fixes & Improvements

### **Credit Card Transaction Logic (2024)**
Fixed fundamental accounting logic errors in credit card processing:

1. **Amount Sign Interpretation**: Different banks use different CSV conventions
   - Amex: Positive = charges, Negative = payments
   - Chase: Variable formats requiring description-based detection

2. **Transaction Type Detection**:
   - **Payments**: "payment", "autopay", "thank you" → GREEN (income to card)
   - **Returns/Refunds**: "return", "refund", positive amounts → GREEN (income to card)
   - **Regular Purchases**: All other transactions → RED (expenses from card)

3. **Transfer Exclusion**: Credit card payments no longer inflate income totals
   - Dashboard excludes `category === 'Transfers'` from income/expense calculations
   - Maintains accurate financial insights without double-counting

### **Payment Method Cleaning (2024)**
Enhanced merchant name normalization:
- Removes payment method prefixes: "AplPay", "GooglePay", "SamsungPay", etc.
- Cleans transaction codes and ID patterns
- Preserves core merchant names for better categorization

### **UI/UX Improvements (2024)**
- **Consistent page headers** across all pages (no boxed cards around headers)
- **Glow button styles** with purple hover effects matching modern design
- **Glassmorphism design** with consistent card heights and layouts

### **Known Working Banks**
- ✅ **American Express**: Fully supported with proper amount logic
- ✅ **Chase Sapphire/Freedom**: Description-based payment detection
- ✅ **Chase Checking**: Standard bank account logic
- 🚧 **Future**: Citi, Capital One, Wells Fargo (architecture ready)