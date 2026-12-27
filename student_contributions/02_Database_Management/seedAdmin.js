const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const { connectDB, ensureThreeHalls } = require('./db');
const User = require('./User');
const Movie = require('./Movie');
const Hall = require('./Hall');
const Show = require('./Show');

const SAMPLE_MOVIES = [
  {
    title: 'Solaris Echoes',
    description: 'An orbital communications engineer intercepts a 40-year-old distress signal from a deep-space relay, uncovering a forgotten mission that reshapes humanity\'s future.',
    genre: 'Sci-Fi',
    language: 'English',
    duration: 138,
    releaseDate: new Date(Date.now() - 5 * 86400000),
    poster: '/images/poster-solaris.svg',
    cast: ['Aarav Menon', 'Elena Rostova', 'Marcus Vance'],
    rating: 'UA',
    status: 'now_showing'
  },
  {
    title: 'Deccan Horizon',
    description: 'Set against the rugged plateaus of the Deccan, an idealistic civil engineer battles a ruthless syndicate to restore water to drought-stricken villages.',
    genre: 'Action',
    language: 'Telugu',
    duration: 152,
    releaseDate: new Date(Date.now() - 10 * 86400000),
    poster: '/images/poster-deccan.svg',
    cast: ['Karthik Varma', 'Ananya Reddy', 'Prakash Rao'],
    rating: 'UA',
    status: 'now_showing'
  },
  {
    title: 'Monsoon Raga',
    description: 'Two classical musicians from rival gharanas cross paths during a rainy festival season in Mumbai, discovering harmony across generations of tradition.',
    genre: 'Drama',
    language: 'Hindi',
    duration: 128,
    releaseDate: new Date(Date.now() - 3 * 86400000),
    poster: '/images/poster-monsoon.svg',
    cast: ['Rohan Kapoor', 'Meera Deshmukh', 'Kabir Sethi'],
    rating: 'U',
    status: 'now_showing'
  },
  {
    title: 'Midnight Metro',
    description: 'When the last commuter train stalls inside an underwater tunnel, a night-shift dispatcher must outwit an anonymous hacker holding the passengers hostage.',
    genre: 'Thriller',
    language: 'Tamil',
    duration: 132,
    releaseDate: new Date(Date.now() - 7 * 86400000),
    poster: '/images/poster-metro.svg',
    cast: ['Vikramaditya S', 'Nithya Krishnan', 'Arjun Bala'],
    rating: 'UA',
    status: 'now_showing'
  },
  {
    title: 'Cyber Bazaar',
    description: 'A small-town electronics repair shop accidentally invents an ultra-fast translation chip, sparking a chaotic comedy of startups, investors, and family drama.',
    genre: 'Comedy',
    language: 'Hindi',
    duration: 122,
    releaseDate: new Date(Date.now() - 2 * 86400000),
    poster: '/images/poster-cyber.svg',
    cast: ['Devansh Joshi', 'Sanya Malhotra', 'Paresh Kulkarni'],
    rating: 'U',
    status: 'now_showing'
  },
  {
    title: 'The Glass Observatory',
    description: 'Inside a secluded mountain observatory, a young astronomer pieces together clues hidden in antique star charts left by her late mentor.',
    genre: 'Mystery',
    language: 'English',
    duration: 118,
    releaseDate: new Date(Date.now() + 14 * 86400000),
    poster: '/images/poster-observatory.svg',
    cast: ['Clara Lin', 'Julian Mercer'],
    rating: 'U',
    status: 'upcoming'
  },
  {
    title: 'Kaveri Chronicles',
    description: 'An epic historical portrait of river-port artisans, scholars, and navigators who shaped trade across southern kingdoms.',
    genre: 'Historical',
    language: 'Kannada',
    duration: 145,
    releaseDate: new Date(Date.now() + 21 * 86400000),
    poster: '/images/poster-kaveri.svg',
    cast: ['Rakshith Gowda', 'Shraddha Shetty'],
    rating: 'UA',
    status: 'upcoming'
  }
];

function formatDateTime(dayOffset, hour, minute) {
  const base = new Date();
  base.setDate(base.getDate() + dayOffset);
  base.setHours(0, 0, 0, 0);

  const startDateTime = new Date(base);
  startDateTime.setHours(hour, minute, 0, 0);

  return { showDate: base, startDateTime };
}

/**
 * Idempotently seeds:
 * - 3 fixed cinema halls
 * - 1 initial administrator (from environment variables)
 * - 7 sample movies (now_showing + upcoming)
 * - Non-overlapping sample show schedules for upcoming days
 */
async function seedDatabase({ quiet = false } = {}) {
  await ensureThreeHalls();

  // 1. Seed initial administrator (no public admin registration route exists)
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@mallcine.local').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@MallCine2026';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: process.env.ADMIN_NAME || 'MallCine Administrator',
      email: adminEmail,
      phone: process.env.ADMIN_PHONE || '9000000000',
      password: adminPassword,
      role: 'admin'
    });
    if (!quiet) console.log(`Created admin account: ${admin.email}`);
  } else if (!quiet) {
    console.log(`Admin account already exists: ${admin.email}`);
  }

  // 2. Seed sample movies idempotently
  const moviesByTitle = {};
  for (const movieData of SAMPLE_MOVIES) {
    let movie = await Movie.findOne({ title: movieData.title });
    if (!movie) {
      movie = await Movie.create(movieData);
    }
    moviesByTitle[movie.title] = movie;
  }

  // 3. Seed sample non-overlapping shows across the 3 halls for tomorrow and day+2
  const halls = await Hall.find().sort({ hallNumber: 1 });
  const nowShowingMovies = Object.values(moviesByTitle).filter((m) => m.status === 'now_showing');

  const slots = [
    { hour: 10, min: 30, price: 220 },
    { hour: 14, min: 15, price: 260 },
    { hour: 18, min: 0, price: 320 },
    { hour: 21, min: 30, price: 340 }
  ];

  let showsCreated = 0;
  for (const dayOffset of [1, 2, 3]) {
    for (let hallIdx = 0; hallIdx < halls.length; hallIdx += 1) {
      const hall = halls[hallIdx];
      for (let slotIdx = 0; slotIdx < slots.length; slotIdx += 1) {
        const movie = nowShowingMovies[(hallIdx + slotIdx + dayOffset) % nowShowingMovies.length];
        const slot = slots[slotIdx];
        const { showDate, startDateTime } = formatDateTime(dayOffset, slot.hour, slot.min);
        const endDateTime = new Date(startDateTime.getTime() + movie.duration * 60 * 1000);

        const startTime = `${String(slot.hour).padStart(2, '0')}:${String(slot.min).padStart(2, '0')}`;
        const endTime = `${String(endDateTime.getHours()).padStart(2, '0')}:${String(endDateTime.getMinutes()).padStart(2, '0')}`;

        const exists = await Show.findOne({
          hall: hall._id,
          showDate,
          startTime
        });

        if (!exists) {
          await Show.create({
            movie: movie._id,
            hall: hall._id,
            showDate,
            startTime,
            endTime,
            startDateTime,
            endDateTime,
            ticketPrice: slot.price + hallIdx * 30,
            status: 'active'
          });
          showsCreated += 1;
        }
      }
    }
  }

  if (!quiet) {
    console.log(`Seed complete: 3 halls verified, ${SAMPLE_MOVIES.length} sample movies verified, ${showsCreated} new shows created.`);
  }

  return { admin, halls, moviesCount: Object.keys(moviesByTitle).length, showsCreated };
}

if (require.main === module) {
  connectDB(process.env.MONGODB_URI)
    .then(() => seedDatabase())
    .then(() => mongoose.disconnect())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
