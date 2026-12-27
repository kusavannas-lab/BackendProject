const mongoose = require('mongoose');
const Hall = require('./Hall');
const { mallConfig, generateSeatLayout } = require('../01_Backend_Development/mallConfig');

/**
 * Ensures the single mall always has its exact three permanent cinema halls.
 * Uses upsert on hallNumber (1, 2, 3) so running multiple times never creates duplicates
 * and never creates a fourth hall.
 */
async function ensureThreeHalls() {
  for (const hallDef of mallConfig.defaultHalls) {
    const existing = await Hall.findOne({ hallNumber: hallDef.hallNumber });
    if (!existing) {
      await Hall.create({
        ...hallDef,
        seatLayout: generateSeatLayout(hallDef.rows, hallDef.seatsPerRow, hallDef.premiumRows)
      });
    }
  }
}

/**
 * Connects to MongoDB Atlas (or configured MONGODB_URI) and initializes the 3 fixed halls.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables.');
  }

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000
  });
  await ensureThreeHalls();
  return conn;
}

module.exports = {
  connectDB,
  ensureThreeHalls
};
