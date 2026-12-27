/**
 * Single Mall & Three-Hall Configuration
 * All mall details are read from environment variables with clearly labelled
 * demonstration defaults so no real-world details are invented.
 */

function generateSeatLayout(rows, seatsPerRow, premiumRows = 2) {
  const layout = [];
  const safePremiumRows = Math.min(Math.max(0, premiumRows), rows);
  const regularRowCutoff = rows - safePremiumRows;

  for (let r = 1; r <= rows; r += 1) {
    const rowLabel = String.fromCharCode(64 + r); // A, B, C, ...
    const category = r > regularRowCutoff ? 'Premium' : 'Regular';

    for (let s = 1; s <= seatsPerRow; s += 1) {
      layout.push({
        seatNumber: `${rowLabel}${s}`,
        rowNumber: r,
        rowLabel,
        seatInRow: s,
        category,
        priceCategory: category
      });
    }
  }

  return layout;
}

const mallConfig = {
  mallName: process.env.MALL_NAME || 'MJR Square Mall',
  mallAddress: process.env.MALL_ADDRESS || '[CONFIGURABLE MALL ADDRESS - UPDATE IN .env]',
  mallMapsUrl: process.env.MALL_MAPS_URL || '',
  maxHalls: 3,
  bookingExpiryMinutes: Number(process.env.BOOKING_EXPIRY_MINUTES) || 10,
  defaultHalls: [
    {
      hallNumber: 1,
      hallName: process.env.HALL_1_NAME || 'Hall 1 - Grand IMAX (Demo)',
      rows: 5,
      seatsPerRow: 8,
      totalSeats: 40,
      premiumRows: 2,
      premiumMultiplier: 1.4,
      isActive: true
    },
    {
      hallNumber: 2,
      hallName: process.env.HALL_2_NAME || 'Hall 2 - Dolby Atmos (Demo)',
      rows: 6,
      seatsPerRow: 8,
      totalSeats: 48,
      premiumRows: 2,
      premiumMultiplier: 1.4,
      isActive: true
    },
    {
      hallNumber: 3,
      hallName: process.env.HALL_3_NAME || 'Hall 3 - Executive Lounge (Demo)',
      rows: 5,
      seatsPerRow: 10,
      totalSeats: 50,
      premiumRows: 2,
      premiumMultiplier: 1.5,
      isActive: true
    }
  ]
};

module.exports = {
  mallConfig,
  generateSeatLayout
};
