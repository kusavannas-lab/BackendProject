const path = require('path');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const authRoutes = require('../03_API_Development/authRoutes');
const userRoutes = require('../03_API_Development/userRoutes');
const movieRoutes = require('../03_API_Development/movieRoutes');
const hallRoutes = require('../03_API_Development/hallRoutes');
const showRoutes = require('../03_API_Development/showRoutes');
const bookingRoutes = require('../03_API_Development/bookingRoutes');
const paymentRoutes = require('../03_API_Development/paymentRoutes');
const reportRoutes = require('../03_API_Development/reportRoutes');
const { getMallInfo } = require('./reportController');
const { notFoundHandler, errorHandler } = require('./errorMiddleware');

const app = express();

// Trust reverse proxy headers (required for express-rate-limit on Render/Railway/etc.)
app.set('trust proxy', 1);

// Security headers (allow inline scripts/styles on static pages while keeping Helmet protections)
app.use(
  helmet({
    contentSecurityPolicy: false
  })
);

app.use(cors());

// HTTP request logging (skip noisy logs during automated test runs)
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiting for API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again later.'
  }
});

app.use('/api', apiLimiter);

// Body parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets: uploaded posters and frontend pages
const uploadsRoot = process.env.VERCEL
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', '..', 'uploads');
app.use('/uploads', express.static(uploadsRoot));
app.use(express.static(path.join(__dirname, '..', '..', 'public')));

// API Routes (/api/v1)
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MallCine API is running',
    data: { timestamp: new Date().toISOString() }
  });
});

app.get('/api/v1/mall', getMallInfo);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/movies', movieRoutes);
app.use('/api/v1/halls', hallRoutes);
app.use('/api/v1/shows', showRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/admin', reportRoutes);

// Catch unmatched API routes with 404 JSON
app.use('/api', notFoundHandler);

// Global error handler
app.use(errorHandler);

module.exports = app;
