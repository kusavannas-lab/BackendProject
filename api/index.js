const mongoose = require('mongoose');
const app = require('../student_contributions/01_Backend_Development/app');
const { connectDB } = require('../student_contributions/02_Database_Management/db');

let dbPromise = null;

async function ensureDatabase() {
  if (mongoose.connection.readyState === 1) {
    return;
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
    console.error('[Vercel API Error]', err.message);
    return res.status(500).json({
      success: false,
      message: 'Database connection failed. Check MONGODB_URI, JWT_SECRET, and MongoDB Atlas Network Access (0.0.0.0/0).'
    });
  }
};
