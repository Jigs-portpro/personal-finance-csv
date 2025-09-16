import mongoose from 'mongoose';
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Test database connection
let testDbConnection;

// Global test setup - these functions are available globally in Jest
global.beforeAll(async () => {
  const testDbUri = process.env.MONGODB_TEST_URI || 'mongodb://localhost:27017/personal-finance-test';

  testDbConnection = await mongoose.connect(testDbUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  console.log('✅ Connected to test database');
});

global.afterAll(async () => {
  if (testDbConnection) {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    console.log('✅ Test database cleaned up');
  }
});

// Clean up between tests
global.afterEach(async () => {
  // Clear all collections but keep the database structure
  const collections = mongoose.connection.collections;

  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

// Suppress console logs during tests unless VERBOSE=true
if (process.env.VERBOSE !== 'true') {
  global.console = {
    ...console,
    log: () => {},
    warn: () => {},
    error: () => {}
  };
}