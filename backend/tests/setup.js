import mongoose from 'mongoose';
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Mock OpenAI API calls in tests to avoid cost and API limits
jest.mock('../src/utils/openai.js', () => ({
  default: {
    categorizeTransaction: jest.fn(),
    categorizeMerchant: jest.fn(),
    detectAnomalies: jest.fn(),
    generateCompletion: jest.fn()
  }
}));

// Test database connection
let testDbConnection;

beforeAll(async () => {
  const testDbUri = process.env.MONGODB_TEST_URI || 'mongodb://localhost:27017/personal-finance-test';

  testDbConnection = await mongoose.connect(testDbUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  console.log('✅ Connected to test database');
});

afterAll(async () => {
  if (testDbConnection) {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    console.log('✅ Test database cleaned up');
  }
});

// Clean up between tests
afterEach(async () => {
  // Clear all collections but keep the database structure
  const collections = mongoose.connection.collections;

  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

// Global test timeout
jest.setTimeout(30000);

// Suppress console logs during tests unless VERBOSE=true
if (process.env.VERBOSE !== 'true') {
  console.log = jest.fn();
  console.warn = jest.fn();
  console.error = jest.fn();
}