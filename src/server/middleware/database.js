/**
 * Database middleware for container routes
 * Provides database connection to request handlers
 */

import pg from 'pg';

const { Pool } = pg;

// Create database connection pool (shared across Express routes and index.js)
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5433,
  database: process.env.DB_NAME || 'xenostudio',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'xenostudio_password',
  max: Number(process.env.DB_POOL_MAX || 15),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  statement_timeout: Number(process.env.DB_STATEMENT_TIMEOUT_MS || 15000),
});

// Test connection
pool.on('connect', () => {
  console.log('Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  // SECURITY FIX: Do not crash the process on transient DB errors
  // The pool will automatically reconnect on the next query
  console.error('Unexpected error on idle database client:', err.message);
});

/**
 * Database middleware - adds db connection to request object
 */
export const databaseMiddleware = (req, res, next) => {
  req.db = req.previewReadDb || pool;
  next();
};

export { pool };
export default databaseMiddleware;
