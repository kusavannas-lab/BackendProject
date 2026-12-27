const mongoose = require('mongoose');
const app = require('../student_contributions/01_Backend_Development/app');
const { connectDB } = require('../student_contributions/02_Database_Management/db');

let dbPromise = null;

async function ensureDatabase() {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in Vercel Environment Variables.');
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not set in Vercel Environment Variables.');
  }
  if (!dbPromise) {
    dbPromise = connectDB(process.env.MONGODB_URI).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  await dbPromise;
}

module.exports = async (req, res) => {
  try {
    if (!req.url || !req.url.startsWith('/api/v1/health')) {
      await ensureDatabase();
    }
    return app(req, res);
  } catch (err) {
    // Strip any credentials if a driver error ever echoes a connection string
    const safeMsg = String(err.message || 'Database connection failed').replace(/:\/\/[^@]+@/g, '://***:***@');
    console.error('[Vercel API Error]', safeMsg);
    return res.status(500).json({
      success: false,
      message: safeMsg
    });
  }
};
