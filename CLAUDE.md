# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture Overview

This is a **monorepo** personal finance application with intelligent transaction categorization:

- **Backend**: Node.js + Express API with MongoDB/Mongoose, OpenAI integration, and smart categorization
- **Frontend**: Next.js 14 with App Router, Tailwind CSS, and ShadCN/Radix UI components  
- **Shared**: TypeScript types shared across backend/frontend

### Key Architectural Concepts

**Smart Transaction Categorization**: The system uses a multi-tier approach:
1. Account-aware categorization for transfers, credit card payments, P2P transactions
2. AI-powered categorization via OpenAI GPT-3.5-turbo
3. Fuzzy string matching for merchant identification
4. Fallback keyword-based classification

**Multi-Account Support**: Designed to handle multiple account types (checking, savings, credit cards) with proper transaction relationship tracking to avoid double-counting transfers.

**Real-time Dashboard**: Uses client-side filtering to exclude "Transfers" category from spending analysis while showing credit card payments in "Bills & Utilities".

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

### Smart Categorization Rules (in `categorization.service.js`)
- Credit card payments from bank accounts → "Bills & Utilities / Credit Card Payment"
- P2P payments (Zelle, Venmo) → "Transfers / P2P Payments Sent/Received"
- Internal transfers → "Transfers / Internal Transfers" 
- Insurance payments → "Bills & Utilities / Life Insurance" or "Auto/Property Insurance"
- ATM withdrawals → "Transfers / ATM/Cash Withdrawal"

### Frontend Dashboard Logic
- Excludes `category === 'Transfers'` from spending/income analysis
- Uses backend categorization directly (no longer applies client-side filtering)
- Credit card payments appear as meaningful "Bills & Utilities" expenses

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

Supports multiple bank formats with auto-detection:
- **Chase**: Transaction Date, Description, Amount, Type
- **American Express**: Date, Description, Amount  
- **Citibank**: Date, Description, Debit, Credit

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