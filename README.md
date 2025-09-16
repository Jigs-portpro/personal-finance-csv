# Personal Finance Tracking Application

A comprehensive full-stack personal finance tracking application with intelligent transaction categorization, subscription management, and AI-powered insights.

## 🚀 Features

### Core Functionality
- **Smart CSV Processing**: Robust support for multiple bank formats with proper amount sign interpretation
- **Bank-Specific Logic**: American Express, Chase (Sapphire/Freedom/Checking), Citibank with specialized parsers
- **AI-Powered Categorization**: OpenAI integration with enhanced merchant name cleaning
- **Intelligent Payment Detection**: Automatic detection of payments, returns, and refunds
- **Payment Method Cleaning**: Removes "AplPay", "GooglePay", etc. prefixes from transaction descriptions
- **Transfer-Neutral Accounting**: Credit card payments excluded from income calculations for accurate financial insights

### Analytics & Insights
- **Real-time Dashboard**: Comprehensive financial overview with interactive charts
- **Spending Trends**: Track spending patterns across different time periods
- **Category Breakdown**: Detailed analysis by spending categories
- **Anomaly Detection**: Identify unusual transactions and spending patterns
- **Budget Recommendations**: AI-generated budget suggestions based on spending habits

### User Experience
- **Modern UI**: Clean, responsive design built with Next.js 14 and Tailwind CSS
- **Real-time Updates**: Live data synchronization across all components
- **Interactive Charts**: Recharts integration for beautiful data visualizations
- **Drag-and-Drop Upload**: Intuitive CSV file upload interface

## 🏗️ Architecture

### Monorepo Structure
```
personal-finance-csv/
├── backend/           # Node.js + Express API
│   ├── src/
│   │   ├── models/    # MongoDB schemas
│   │   ├── services/  # Business logic
│   │   ├── routes/    # API endpoints
│   │   ├── utils/     # Utilities
│   │   └── scripts/   # Database seeding
├── frontend/          # Next.js 14 with App Router
│   └── src/
│       ├── app/       # Pages and layouts
│       ├── components/ # Reusable components
│       ├── utils/     # Client utilities
│       └── hooks/     # Custom React hooks
└── shared/            # Shared TypeScript types
    └── types/
```

### Technology Stack

#### Backend
- **Runtime**: Node.js with ES modules
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **AI Integration**: OpenAI GPT-3.5-turbo
- **File Processing**: CSV-parser for transaction imports
- **String Matching**: string-similarity for merchant identification
- **Validation**: Joi for input validation
- **Security**: Helmet, CORS, bcrypt

#### Frontend
- **Framework**: Next.js 14 with App Router
- **Styling**: Tailwind CSS
- **Charts**: Recharts
- **Forms**: React Hook Form with Zod validation
- **State Management**: Zustand
- **HTTP Client**: Axios with React Query
- **UI Components**: Lucide React icons
- **Notifications**: React Hot Toast

#### Data Models
- **Transactions**: Complete transaction records with categorization
- **Merchants**: Merchant database with pattern matching
- **Subscriptions**: Recurring payment tracking
- **Analytics**: Pre-computed insights and trends

## 🛠️ Installation & Setup

### Prerequisites
- Node.js 18+ and npm
- MongoDB 6.0+
- OpenAI API key

### 1. Clone and Install
```bash
git clone <repository-url>
cd personal-finance-csv
npm run install:all
```

### 2. Environment Configuration
Copy and configure environment files:
```bash
# Root level
cp .env.example .env

# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

**Required Environment Variables:**
```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/personal-finance

# OpenAI
OPENAI_API_KEY=your_openai_api_key_here

# JWT (generate a secure secret)
JWT_SECRET=your_jwt_secret_here

# API URLs
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### 3. Database Setup
```bash
# Start MongoDB
mongod

# Seed sample merchant data
npm run seed
```

### 4. Start Development Servers
```bash
# Start both backend and frontend
npm run dev

# Or start individually:
npm run dev:backend    # Backend on :5000
npm run dev:frontend   # Frontend on :3000
```

## 📊 API Documentation

### Upload Endpoints
- `POST /api/upload` - Upload and process CSV files
- `GET /api/upload/formats` - Get supported bank formats
- `GET /api/upload/stats` - Get processing statistics

### Transaction Endpoints
- `GET /api/transactions` - Get paginated transactions with filters
- `GET /api/transactions/:id` - Get specific transaction
- `PUT /api/transactions/:id/category` - Update transaction category
- `GET /api/transactions/search/:term` - Search transactions
- `GET /api/transactions/recurring/all` - Get recurring transactions
- `GET /api/transactions/anomalies/all` - Get anomalous transactions

### Merchant Endpoints
- `GET /api/merchants` - Get merchants with filters
- `GET /api/merchants/:id` - Get specific merchant
- `PUT /api/merchants/:id` - Update merchant information
- `POST /api/merchants/recategorize/:id` - Recategorize with AI
- `GET /api/merchants/confidence/low` - Get low-confidence merchants

### Analytics Endpoints
- `GET /api/analytics/dashboard` - Get dashboard data
- `GET /api/analytics/spending/trends` - Get spending trends
- `GET /api/analytics/spending/categories` - Get category breakdown
- `GET /api/analytics/insights` - Get AI-powered insights
- `GET /api/analytics/comparison/monthly` - Get monthly comparisons

### Subscription Endpoints
- `GET /api/subscriptions` - Get active subscriptions
- `GET /api/subscriptions/summary` - Get subscription summary
- `PUT /api/subscriptions/:id/status` - Update subscription status
- `GET /api/subscriptions/upcoming/:days` - Get upcoming charges

## 💰 CSV File Formats

### Supported Banks

#### Chase Bank
Required columns: `Transaction Date`, `Description`, `Amount`, `Type`
- Date format: MM/dd/yyyy
- Amount format: Positive/negative numbers

#### American Express
Required columns: `Date`, `Description`, `Amount`
- Date format: MM/dd/yyyy
- Amount format: Positive/negative numbers

#### Citibank
Required columns: `Date`, `Description`, `Debit`, `Credit`
- Date format: MM/dd/yyyy
- Amount format: Separate debit/credit columns

### Sample CSV Structure (Chase)
```csv
Transaction Date,Description,Amount,Type
01/15/2024,"STARBUCKS #1234",-5.67,Sale
01/16/2024,"PAYROLL DEPOSIT",2500.00,Credit
```

## 🤖 AI-Powered Features

### Transaction Categorization
The system uses OpenAI's GPT-3.5-turbo for intelligent categorization:
- **High Confidence**: 95%+ accuracy target
- **Fallback Methods**: Fuzzy matching and keyword-based classification
- **Learning System**: Improves accuracy with user corrections
- **Pattern Recognition**: Builds merchant matching patterns

### Anomaly Detection
Advanced algorithms detect:
- **Duplicate Transactions**: Similar amounts and merchants within time windows
- **Unusual Amounts**: Statistical analysis of spending patterns
- **New Merchants**: First-time or rare vendor transactions
- **Time-based Anomalies**: Unusual transaction timing

### Smart Insights
- **Budget Recommendations**: AI-generated category-based budgets
- **Spending Trends**: Statistical analysis of financial patterns
- **Savings Opportunities**: Identification of unused subscriptions and duplicate services

## 📈 Key Features Deep Dive

### Subscription Management
- **Auto-Detection**: Identifies recurring payments from transaction patterns
- **Variance Tracking**: Monitors subscription amount changes
- **Renewal Alerts**: Notifications for upcoming charges
- **Cost Analysis**: Monthly and yearly spending projections

### Merchant Intelligence
- **Name Normalization**: Cleans and standardizes merchant names
- **Pattern Matching**: Regex-based merchant identification
- **Confidence Scoring**: AI-powered accuracy ratings
- **User Verification**: Manual override and learning system

### Financial Analytics
- **Multi-timeframe Analysis**: Daily, weekly, monthly, and yearly views
- **Category Insights**: Detailed spending breakdowns
- **Trend Analysis**: Statistical spending pattern recognition
- **Comparative Analysis**: Month-over-month and year-over-year comparisons

## 🔒 Security Features
- **Input Validation**: Comprehensive Joi-based validation
- **File Size Limits**: 10MB CSV upload limit
- **SQL Injection Protection**: MongoDB ODM protection
- **CORS Configuration**: Restricted cross-origin access
- **Helmet Security**: HTTP security headers

## 🚀 Deployment

### Production Build
```bash
# Build frontend
cd frontend && npm run build

# Production environment
NODE_ENV=production npm start
```

### Environment Considerations
- Set secure JWT secrets in production
- Use MongoDB Atlas or managed database
- Configure proper CORS origins
- Enable HTTPS in production
- Set up proper logging and monitoring

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Development Guidelines
- Follow TypeScript best practices
- Maintain 90%+ test coverage
- Use ESLint and Prettier for code formatting
- Follow conventional commit messages
- Update documentation for new features

## 📝 License

This project is licensed under the MIT License. See `LICENSE` file for details.

## 🙋‍♂️ Support

For support, please open an issue on GitHub or contact the development team.

---

**Built with ❤️ by the Personal Finance Team**