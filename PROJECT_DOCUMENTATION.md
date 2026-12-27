# MallCine — Complete Technical Documentation Report

## 1. Project Overview

### Project Name
**MallCine** — Single Mall Three-Hall Movie Ticket Booking System (`package.json` name: `mallcine`, version `1.0.0`).

### Main Purpose
MallCine is a full-stack, database-driven cinema ticket booking web application built specifically for **one shopping mall** operating **exactly three permanent cinema halls** (`Hall 1`, `Hall 2`, and `Hall 3`). It enables customers to browse movies, view live seat availability across the three halls, reserve and book tickets using simulated payments, and manage their booking history, while providing a dedicated administrator portal for catalog, hall, show, booking, customer, payment, and streaming CSV report management.

### Problems It Solves
1. **Single-Mall Scope Control**: Prevents multi-theatre sprawl by enforcing a single-mall configuration and permanently locking the cinema count to exactly 3 halls at both the API (`403 Forbidden`) and Mongoose schema (`Hall` `pre('save')` hook + `enum: [1, 2, 3]`) levels.
2. **Double-Booking & Race Conditions**: Prevents two customers from booking the same seat for the same show through backend-enforced validation and a unique compound database index (`{ show: 1, seatNumber: 1 }`) on `SeatReservation`, while allowing the same physical seat to be booked across different shows.
3. **Price & Availability Tampering**: Never trusts seat prices or availability submitted by the browser; seat pricing (`Regular` vs. `Premium`) and availability are recalculated exclusively on the backend (`services/bookingService.js`).
4. **Show Schedule Conflicts**: Prevents overlapping showtimes inside the same cinema hall (`controllers/showController.js`).
5. **Memory-Efficient Admin Reporting**: Uses Node.js `Transform` streams piped from a Mongoose cursor (`services/reportService.js`) to export booking CSV reports without loading large datasets into memory at once.

### Target Users
- **Customers**: Mall visitors registering/logging in to search/filter movies, inspect show timings across the 3 halls, pick seats on an interactive seat map, complete simulated checkout, print/view e-tickets, and cancel eligible bookings.
- **Mall Administrator**: A single privileged role (seeded via CLI script, with public admin registration disabled) responsible for managing movies, uploading posters, configuring the 3 halls' seating dimensions, scheduling non-overlapping shows, monitoring bookings/customers/payments, and exporting CSV reports.

### Main Objectives
- Demonstrate practical Backend Development Fundamentals using Node.js, Express.js (CommonJS), MongoDB/Mongoose, JWT authentication, bcrypt hashing, role-based access control, request validation, Multer file uploads, asynchronous error handling, and Node.js Streams.
- Deliver a responsive, interactive browser frontend connected directly to `/api/v1` REST endpoints via the browser `Fetch API` without using `localStorage` as a database replacement.

---

## 2. Technology Stack

### Frontend Technologies
- **HTML5** (13 static pages under `public/` and `public/admin/`)
- **CSS3** (`public/css/styles.css` implementing a full-screen Liquid Glass UI with `backdrop-filter`, CSS variables, CSS Grid/Flexbox, keyframe animations, and responsive media queries)
- **Vanilla JavaScript (ES6+)** (`public/js/api.js`, `public/js/admin.js`, and page-level `<script>` blocks)
- **Browser Fetch API** for REST API communication and streaming CSV blob downloads
- **Inline SVG** for custom movie poster fallbacks (`public/images/*.svg`) and animated micro-icons

### Backend Technologies
- **Runtime**: Node.js (tested on Node `v26.14.0`, CommonJS modules)
- **Web Framework**: Express.js (`express` `^4.21.2`)
- **Database ODM**: Mongoose (`mongoose` `^8.9.5`)
- **Authentication & Cryptography**: `bcrypt` (`^5.1.1`), `jsonwebtoken` (`^9.0.2`), built-in `crypto`
- **Security & Middleware**: `helmet` (`^8.0.0`), `cors` (`^2.8.5`), `express-rate-limit` (`^7.5.0`), `express-validator` (`^7.2.1`), `morgan` (`^1.10.0`)
- **File Uploads**: `multer` (`^1.4.5-lts.1`)
- **Streams & Configuration**: Node.js `stream` (`Transform`), `os`, `dotenv` (`^16.4.7`)

### Database
- **MongoDB** (configured for **MongoDB Atlas** via `MONGODB_URI`, and tested locally in CI/test mode with `mongodb-memory-server` `^10.1.4`)

### APIs and External Services
- **Internal REST API**: Versioned under `/api/v1`
- **External Services**: Only MongoDB Atlas for database hosting. No external payment gateway, email/SMTP provider, SMS API, or AI API is connected. (Static Google Maps URL is stored as optional configuration metadata in `MALL_MAPS_URL`.)

### Development & Testing Tools
- `nodemon` (`^3.1.9`) for development auto-reload (`npm run dev`)
- `mongodb-memory-server` (`^10.1.4`) + Node `assert` (`tests/api.test.js`) for automated API integration testing (`npm test`)
- **Postman Collection** (`postman/MallCine.postman_collection.json`) for manual/interactive API testing

---

## 3. Complete Project Structure

```text
Backend-Project-Antygravity/
├── config/
│   ├── db.js                          # MongoDB connection & automatic 3-hall initialization
│   └── mallConfig.js                  # Mall metadata, 3-hall defaults & seat layout generator
├── controllers/
│   ├── authController.js              # Register, login, and /auth/me handlers
│   ├── bookingController.js           # Create, list, view, cancel, and admin-list bookings
│   ├── hallController.js              # Get 3 halls, update layout, 403 block on add/delete
│   ├── movieController.js             # Movie CRUD, search/filter, and Multer poster path handling
│   ├── paymentController.js           # Simulated payment processing & payment record queries
│   ├── reportController.js            # Public /mall info, admin dashboard stats, reports, CSV stream
│   ├── showController.js              # Show CRUD, hall time-overlap checks, seat availability
│   └── userController.js              # Customer profile get/update, user bookings, admin customer list
├── middleware/
│   ├── adminMiddleware.js             # Role-based guard restricting routes to role === 'admin'
│   ├── authMiddleware.js              # Bearer JWT verification & req.user attachment
│   ├── errorMiddleware.js             # 404 unmatched API handler & global JSON error formatter
│   ├── uploadMiddleware.js            # Multer diskStorage, MIME/extension filter, 3 MB size cap
│   └── validationMiddleware.js        # express-validator error collector returning 400 JSON
├── models/
│   ├── Booking.js                     # Booking lifecycle, selectedSeats, seatDetails, totalAmount
│   ├── Hall.js                        # 3-hall schema (enum [1,2,3], pre-save count guard)
│   ├── Movie.js                       # Movie catalog schema and search/filter indexes
│   ├── Payment.js                     # Simulated payment schema
│   ├── SeatReservation.js             # Atomic seat lock collection with unique { show, seatNumber }
│   ├── Show.js                        # Show schedule schema referencing Movie & Hall
│   └── User.js                        # User schema with bcrypt pre-save password hashing
├── postman/
│   └── MallCine.postman_collection.json # Importable Postman v2.1 API test collection
├── public/
│   ├── admin/
│   │   ├── dashboard.html             # Single-page admin portal (8 management sections)
│   │   ├── index.html                 # Meta-refresh redirect to /admin/dashboard.html
│   │   └── login.html                 # Dedicated administrator login page
│   ├── css/
│   │   └── styles.css                 # Full-screen Liquid Glass theme, responsive layout, animations
│   ├── images/
│   │   ├── default-poster.svg         # Fallback movie poster SVG
│   │   └── poster-*.svg (7 files)     # Custom SVG posters for the 7 seeded sample movies
│   ├── js/
│   │   ├── admin.js                   # Admin dashboard Fetch API logic & CSV blob downloader
│   │   └── api.js                     # Shared auth storage, Fetch wrapper, navbar, animated icons/loaders
│   ├── booking-confirmation.html      # Printable e-ticket confirmation page
│   ├── bookings.html                  # Customer upcoming & past/cancelled bookings page
│   ├── halls.html                     # Three cinema halls overview and upcoming showtimes
│   ├── index.html                     # Customer home page (hero, search, movies, 3 halls)
│   ├── login.html                     # Customer login page
│   ├── movie-details.html             # Movie synopsis, cast, and grouped showtimes
│   ├── movies.html                    # Searchable & filterable movie catalog
│   ├── payment.html                   # Simulated payment checkout (SUCCESS / FAIL testing)
│   ├── register.html                  # Customer registration page
│   └── seats.html                     # Two-column interactive seat booking studio
├── routes/
│   ├── authRoutes.js                  # /api/v1/auth/* routes + validation
│   ├── bookingRoutes.js               # /api/v1/bookings/* routes + validation
│   ├── hallRoutes.js                  # /api/v1/halls/* routes + 4th hall 403 block
│   ├── movieRoutes.js                 # /api/v1/movies/* routes + Multer upload + validation
│   ├── paymentRoutes.js               # /api/v1/payments/* routes + validation
│   ├── reportRoutes.js                # /api/v1/admin/* protected admin routes
│   ├── showRoutes.js                  # /api/v1/shows/* routes + validation
│   └── userRoutes.js                  # /api/v1/users/* routes + validation
├── scripts/
│   └── seedAdmin.js                   # Idempotent DB seeder (3 halls, admin, 7 movies, 36 shows)
├── services/
│   ├── bookingService.js              # Expiry cleanup, backend pricing, atomic seat lock, cancel logic
│   ├── paymentService.js              # Simulated payment state transitions & seat release
│   └── reportService.js               # Dashboard aggregations, report summaries & CSV Transform stream
├── tests/
│   └── api.test.js                    # 17-group (20-scenario) automated API suite via MongoMemoryServer
├── uploads/
│   └── posters/                       # Disk storage destination for Multer poster uploads
├── utils/
│   ├── AppError.js                    # Custom operational error with HTTP statusCode
│   └── asyncHandler.js                # Async controller wrapper forwarding errors to Express next()
├── .env                               # Local environment configuration (gitignored)
├── .env.example                       # Environment template without real credentials
├── .gitignore                         # Ignores node_modules, .env, uploads/posters/*, logs
├── app.js                             # Express app configuration & middleware/route mounting
├── package.json                       # Dependencies and npm scripts (start, dev, seed, test)
├── package-lock.json                  # Dependency lockfile
├── README.md                          # Quickstart, Atlas setup, Postman, and presentation guide
└── server.js                          # HTTP entry point (loads .env, connects DB, binds 0.0.0.0:PORT)
```

*(Note: The root directory also currently contains a local archive file `backend project.zip` and 4 uploaded image files inside `uploads/posters/` from testing.)*

### Entry Points & Configuration Files
- **Application Entry Point**: `server.js` loads `.env`, invokes `connectDB()`, and starts `app.listen(PORT, HOST)` (defaulting `HOST` to `0.0.0.0` and `PORT` to `5000`), printing both Local and IPv4 LAN Network URLs.
- **Express App Module**: `app.js` exports the configured Express instance cleanly without binding a port so `tests/api.test.js` can bind ephemeral ports during testing.
- **Database Seeder Entry Point**: `scripts/seedAdmin.js` exports `seedDatabase()` and self-executes when run directly via `npm run seed`.

---

## 4. Frontend Details

### All Pages & Screens
#### Customer Pages (`public/`)
1. **`index.html` (Home Page)**: Displays mall branding, hero search bar, a quick preview card of the 3 fixed halls, Currently Showing movie grid, Upcoming Movies grid, and Three Cinema Halls section.
2. **`register.html` (Register Page)**: Centered Liquid Glass card with Full Name, Email, Phone Number, Password, and Confirm Password (`POST /api/v1/auth/register`).
3. **`login.html` (Customer Login Page)**: Centered Liquid Glass card with Email and Password (`POST /api/v1/auth/login`), supporting `?redirect=` return URLs after login from seat selection.
4. **`movies.html` (Movies Catalog Page)**: Search input (`title`), Language dropdown (`English`, `Hindi`, `Telugu`, `Tamil`, `Kannada`), Genre dropdown (`Action`, `Sci-Fi`, `Drama`, `Thriller`, `Comedy`, `Mystery`, `Historical`), and Status dropdown (`All Active`, `Now Showing`, `Upcoming`).
5. **`movie-details.html` (Movie Details Page)**: Displays full poster, language/genre/duration/rating/status pills, full synopsis, release date, cast list, and upcoming active showtimes grouped by date.
6. **`halls.html` (Three Cinema Halls Page)**: Displays all 3 fixed halls with seat capacity, active status, and up to 8 upcoming showtimes per hall with direct booking buttons.
7. **`seats.html` (Two-Column Interactive Seat Booking Studio)**:
   - Top horizontal date selector strip (`date-strip`) populated from the movie's upcoming shows.
   - Left panel (`studio-left`): Movie poster, synopsis, Rating/Genre/Premium stats, showtime pills (`time-grid`), removable selected-ticket chips (`ticket-chips-grid`), live total amount, and `Buy` button.
   - Right panel (`studio-right`): `Live Seat Sync` signal pill, `10m Hold` hourglass pill, curved `SCREEN` arc, dual row-labelled (`A`, `B`, ...) interactive seat map (`seat-grid-wrapper`), and `Selected / Available / Booked` legend.
8. **`payment.html` (Simulated Payment Page)**: Displays booking summary (`bookingId`, movie, hall, date/time, seats, status, total amount), simulated payment method dropdown (`SIMULATED_UPI`, `SIMULATED_CARD`, `SIMULATED_NETBANKING`, `SIMULATED_WALLET`), `Confirm Simulated Payment` button, and `Simulate Payment Failure` button.
9. **`booking-confirmation.html` (Ticket Confirmation Page)**: Displays `MALLCINE E-TICKET`, booking status badge, unique `MC-...` Booking ID, hall, show date/time, seats, amount paid, simulated transaction ID, `Print Ticket` button (`window.print()`), and link to `My Bookings`.
10. **`bookings.html` (My Bookings Page)**: Separates Upcoming Bookings (`PENDING`/`CONFIRMED` with future `startDateTime`) and Previous/Past/Cancelled Bookings, with `View Ticket`, `Pay Now` (for `PENDING`), and `Cancel Booking` actions.

#### Administrator Pages (`public/admin/`)
1. **`admin/index.html`**: Immediately redirects to `/admin/dashboard.html`.
2. **`admin/login.html`**: Admin-only login form rejecting non-admin tokens on the client side before saving session state.
3. **`admin/dashboard.html`** (powered by `public/js/admin.js`): Sidebar-driven single-page dashboard containing 8 sections:
   - **Dashboard Overview**: 8 KPI stat cards + horizontal bar charts for Revenue by Hall and Top Movies by Simulated Revenue.
   - **Movie Management**: Add/Edit movie form (including `multipart/form-data` poster upload), Clear button, and table with Edit & Deactivate actions.
   - **Hall Management (3 Fixed)**: Individual configuration cards for Hall 1, Hall 2, and Hall 3 allowing updates to `hallName`, `rows`, `seatsPerRow`, `premiumRows`, `premiumMultiplier`, and `isActive`.
   - **Show Management**: Schedule show form (movie, one of 3 halls, date, 24h start time, base price) + shows table with quick ticket price update (`prompt`) and Cancel/Delete actions.
   - **Booking Management**: Search by `MC-...` Booking ID, filter by status, and admin cancel action.
   - **Customer Management**: Table of registered customers with `totalBookings`, `confirmedBookings`, `totalSpent`, and join date.
   - **Payment Management**: Table of simulated payment transactions (`transactionId`, `bookingId`, customer, method, amount, status, date).
   - **Reports & CSV Export**: Filter by status and `fromDate`/`toDate`, preview summary KPIs + rows, and download streamed CSV via Fetch blob (`Export CSV (Stream)`).

### UI Components, Navigation & Design System
- **App Shell & Navbar (`public/js/api.js`)**: `ensureAppShell()` dynamically wraps page content inside `<div class="app-shell">` on load. `initNavbar(activePage)` renders the sticky frosted glass navbar with `MALLCINE` pill badge, dynamically loaded mall name (`GET /api/v1/mall`), segmented pill links (`Home`, `Movies`, `3 Halls`, `My Bookings` when logged in, `Admin Dashboard` or `Admin Portal`), animated `Live` signal pill, and auth buttons.
- **Design System (`public/css/styles.css`)**: Full-screen **Liquid Glass** aesthetic over a warm-pearl/pastel caustic radial-gradient backdrop (`--studio-backdrop`) using translucent frosted panels (`backdrop-filter: blur(26px) saturate(160%)`), bright white inner specular rims (`--liquid-rim`), dark slate typography (`#141824` / `#525b6e`), glossy violet-indigo primary buttons (`#7154f6`), aqua-teal secondary buttons/available seats (`#54c1cb`), and clear frosted white outline buttons.

### Responsive Design & Animations
- **Responsive Breakpoints**: At `<= 960px`, `.hero-grid`, `.filter-bar`, `.admin-layout`, and `.booking-studio` collapse from multi-column grids to single-column layouts, and `.admin-sidebar` switches to a wrapped horizontal button bar.
- **Animations (`public/css/styles.css` & `public/js/api.js`)**:
  - Ambient background gradient drift (`liquidBackdropDrift`)
  - Staggered entrance transitions (`fadeSlideUp`) on hero, forms, movie cards, stat cards, and hall cards
  - Glossy sheen sweep (`sheenSweep`) on `.btn-primary:hover`
  - Interactive `seatPop` and `chipSlideIn` transitions on seat selection, plus `screenGlowPulse` on the cinema screen arc
  - Reusable animated loaders (`animLoader` supporting `'ring'`, `'dots'`, `'ripple'`, `'ball'`, `'time'`, `'signal'`) and inline button spinners (`setButtonLoading`)
  - Animated SVG micro-icons (`animIcon` for `'signal'`, `'clock'`, `'hourglass'`, `'search'`, `'download'`, `'pay'`)
  - `prefers-reduced-motion: reduce` media query disabling animations for accessibility

---

## 5. Backend Architecture

### Server Configuration (`server.js`, `app.js`, `config/`)
- `server.js` loads `.env`, invokes `connectDB()` (`config/db.js`), and binds Express to `HOST` (`0.0.0.0`) and `PORT` (`5000`).
- `app.js` applies:
  - `helmet({ contentSecurityPolicy: false })` (CSP disabled to permit inline `<script>` and `style=""` attributes in static HTML pages)
  - `cors()` (open CORS)
  - `morgan('dev')` when `NODE_ENV !== 'test'`
  - `express-rate-limit` on `/api`: 500 requests per 15-minute window per IP
  - `express.json({ limit: '1mb' })` and `express.urlencoded({ extended: true })`
  - Static serving for `/uploads` and `public/`
  - Route mounting under `/api/v1`
  - `notFoundHandler` for unmatched `/api/*` routes and global `errorHandler`

### Middleware (`middleware/`)
- **`authMiddleware.js` (`protect`)**: Extracts `Bearer <token>` from `Authorization` header, verifies via `jwt.verify(token, process.env.JWT_SECRET)`, loads user from MongoDB excluding `password`, attaches `req.user`, or forwards `401` `AppError`.
- **`adminMiddleware.js` (`requireAdmin`)**: Verifies `req.user` exists (`401`) and `req.user.role === 'admin'` (`403`).
- **`validationMiddleware.js` (`validateRequest`)**: Inspects `express-validator` results and returns `400` JSON with `{ success: false, message, errors }`.
- **`uploadMiddleware.js` (`uploadPoster`)**: Uses `multer.diskStorage` saving to `uploads/posters/` with filename `poster-<timestamp>-<16hex><ext>`, filtering strictly to MIME types `image/jpeg`, `image/jpg`, `image/png`, `image/webp` and matching extensions, with a `3 MB` file size cap.
- **`errorMiddleware.js` (`notFoundHandler`, `errorHandler`)**: Translates Mongoose `CastError` (`400`), Mongoose `ValidationError` (`400`), MongoDB duplicate key `11000` (`409`), `MulterError` (`400`), JWT errors (`401`), and custom `AppError` into uniform `{ success: false, message }` JSON without returning stack traces.

### Routes & Controllers
- `routes/authRoutes.js` → `controllers/authController.js`: `register`, `login`, `getMe`.
- `routes/userRoutes.js` → `controllers/userController.js`: `getProfile`, `updateProfile`, `getUserBookings` (+ `getAllCustomersAdmin` mounted in `reportRoutes.js`).
- `routes/movieRoutes.js` → `controllers/movieController.js`: `getMovies`, `getMovieById`, `createMovie`, `updateMovie`, `deleteMovie`.
- `routes/hallRoutes.js` → `controllers/hallController.js`: `getHalls`, `getHallById`, `updateHall`, `forbidHallCreationOrDeletion`.
- `routes/showRoutes.js` → `controllers/showController.js`: `getShows`, `getShowById`, `getShowSeats`, `createShow`, `updateShow`, `deleteShow`.
- `routes/bookingRoutes.js` → `controllers/bookingController.js`: `createBooking`, `getMyBookings`, `getBookingById`, `cancelBooking` (+ `getAllBookingsAdmin` mounted in `reportRoutes.js`).
- `routes/paymentRoutes.js` → `controllers/paymentController.js`: `processPayment`, `getPaymentByBooking` (+ `getAllPaymentsAdmin` mounted in `reportRoutes.js`).
- `routes/reportRoutes.js` → `controllers/reportController.js` + admin handlers: `dashboard`, `bookings`, `customers`, `payments`, `reports`, `reports/export`.

### Services & Business Logic (`services/`)
- **`bookingService.js`**:
  - `generateBookingId()`: Generates `MC-YYYYMMDD-<6_HEX>`.
  - `calculateSeatPrice(show, seatDef, hall)`: `show.ticketPrice` for `Regular`; `Math.round(show.ticketPrice * (hall.premiumMultiplier || 1.4))` for `Premium`.
  - `releaseExpiredReservations(showId)`: Marks `PENDING` bookings with `expiresAt <= now` as `EXPIRED` and deletes their `SeatReservation` documents.
  - `getShowSeatsWithAvailability(showId)`: Releases expired holds, combines `hall.seatLayout` with active `SeatReservation` records, and returns per-seat pricing and `'available' | 'held' | 'booked'` status.
  - `createPendingBooking({ userId, showId, seatNumbers })`: Validates active show/hall/movie and future `startDateTime`, caps at 10 seats per booking, validates seat codes against `hall.seatLayout`, computes `totalAmount`, inserts `Booking` (`PENDING`) with `expiresAt = now + BOOKING_EXPIRY_MINUTES`, and atomically inserts `SeatReservation` docs. Duplicate key `11000` rolls back the pending booking and throws `409 Conflict`.
  - `cancelBooking({ identifier, userId, isAdmin, reason })`: Enforces ownership (unless admin), rejects `CANCELLED`/`FAILED`/`EXPIRED`, enforces a **30-minute cutoff before `show.startDateTime`** for customer-cancelled `CONFIRMED` bookings, marks `CANCELLED`, deletes `SeatReservation` locks, and updates any `SUCCESS` payment to `REFUNDED`.
- **`paymentService.js`**:
  - `processSimulatedPayment({ identifier, userId, paymentMethod, simulateOutcome })`: Enforces booking ownership, verifies `PENDING` status and non-expiry, generates `SIM-TXN-<timestamp>-<8_HEX>`, and either marks booking `FAILED` + deletes `SeatReservation` locks (`FAIL`) or creates a `SUCCESS` payment, marks booking `CONFIRMED`, and updates `SeatReservation` status to `CONFIRMED` with `expiresAt: null` (`SUCCESS`).
- **`reportService.js`**:
  - `getDashboardStats()`: Runs parallel `Promise.all` counts and MongoDB aggregations (`$lookup`, `$unwind`, `$group`) for revenue, hall breakdown, and top 6 movies.
  - `getBookingReport(queryParams)`: Filters by `status`, single `date`, or `fromDate`/`toDate` and returns summary totals + populated rows.
  - `streamBookingsCsv(res, queryParams)`: Streams a Mongoose `.lean().cursor()` through a `Transform` stream (`createCsvTransformStream`) with RFC-4180 CSV escaping directly to the HTTP `res` stream (`Content-Type: text/csv; charset=utf-8`).

### Authentication and Authorization
- **Registration**: Always forces `role: 'customer'` in `authController.js` regardless of request body.
- **JWT**: Signed with `process.env.JWT_SECRET` and `process.env.JWT_EXPIRES_IN` (default `'1d'`), payload `{ id, role }`.
- **Route Guards**: Customer booking/payment/profile endpoints require `protect`; booking and payment detail endpoints additionally enforce owner-or-admin checks; all `/api/v1/admin/*` and CUD routes on movies, halls, and shows require `protect` + `requireAdmin`.

---

## 6. Database Architecture

### Database Type
- **MongoDB** (document-oriented NoSQL) accessed via **Mongoose ODM**.

### Collections, Schemas, Relationships & Validation

1. **`users` (`models/User.js`)**
   - Fields: `name` (String, 2–80 chars), `email` (String, unique, lowercase, regex validated), `phone` (String, 7–20 chars), `password` (String, min 6 chars, `select: false`, bcrypt hashed with 10 salt rounds in `pre('save')`), `role` (`'customer' | 'admin'`, default `'customer'`), `createdAt` (Date).
   - Methods: `comparePassword(candidatePassword)`.

2. **`movies` (`models/Movie.js`)**
   - Fields: `title` (String, max 150), `description` (String, max 2000), `genre` (String), `language` (String), `duration` (Number, 1–600 mins), `releaseDate` (Date), `poster` (String, default `'/images/default-poster.svg'`), `cast` (`[String]`), `rating` (String, default `'UA'`), `status` (`'now_showing' | 'upcoming' | 'inactive'`), `timestamps: true`.
   - Indexes: `{ title: 1 }`, `{ genre: 1, language: 1, status: 1 }`, `{ status: 1, releaseDate: -1 }`. *(Avoids MongoDB `text` index because a `text` index collides with the `language` field for non-stemmer values like `'Telugu'` or `'Hindi'`.)*

3. **`halls` (`models/Hall.js`)**
   - Fields: `hallNumber` (Number, unique, `enum: [1, 2, 3]`), `hallName` (String), `totalSeats` (Number, min 1), `rows` (Number, 1–20), `seatsPerRow` (Number, 1–26), `premiumRows` (Number, default 2), `premiumMultiplier` (Number, default 1.4), `seatLayout` (Array of `{ seatNumber, rowNumber, rowLabel, seatInRow, category: 'Regular'|'Premium', priceCategory: 'Regular'|'Premium' }`), `isActive` (Boolean), `timestamps: true`.
   - Integrity Guard: `pre('save')` rejects creating a new hall if `countDocuments() >= 3`.

4. **`shows` (`models/Show.js`)**
   - Fields: `movie` (ObjectId → `Movie`), `hall` (ObjectId → `Hall`), `showDate` (Date), `startTime` (String `HH:MM`), `endTime` (String `HH:MM`), `startDateTime` (Date), `endDateTime` (Date), `ticketPrice` (Number, min 1), `status` (`'active' | 'cancelled' | 'completed'`), `timestamps: true`.
   - Indexes: `{ hall: 1, showDate: 1, startDateTime: 1 }`, `{ movie: 1, status: 1, startDateTime: 1 }`.

5. **`bookings` (`models/Booking.js`)**
   - Fields: `bookingId` (String, unique `MC-YYYYMMDD-XXXXXX`), `user` (ObjectId → `User`), `movie` (ObjectId → `Movie`), `hall` (ObjectId → `Hall`), `show` (ObjectId → `Show`), `selectedSeats` (`[String]`, non-empty validated), `seatDetails` (Array of `{ seatNumber, category, price }`), `totalAmount` (Number, min 0), `bookingStatus` (`'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED' | 'EXPIRED'`), `expiresAt` (Date), `cancelledAt` (Date), `cancellationReason` (String), `createdAt` (Date).
   - Indexes: `{ user: 1, createdAt: -1 }`, `{ show: 1, bookingStatus: 1 }`, `{ bookingStatus: 1, expiresAt: 1 }`.

6. **`seatreservations` (`models/SeatReservation.js`)**
   - Fields: `show` (ObjectId → `Show`), `seatNumber` (String), `booking` (ObjectId → `Booking`), `status` (`'PENDING' | 'CONFIRMED'`), `expiresAt` (Date), `timestamps: true`.
   - Indexes: Unique `{ show: 1, seatNumber: 1 }`, `{ booking: 1 }`, `{ status: 1, expiresAt: 1 }`.

7. **`payments` (`models/Payment.js`)**
   - Fields: `booking` (ObjectId → `Booking`), `user` (ObjectId → `User`), `amount` (Number), `paymentMethod` (`'SIMULATED_CARD' | 'SIMULATED_UPI' | 'SIMULATED_NETBANKING' | 'SIMULATED_WALLET'`), `transactionId` (String, unique), `paymentStatus` (`'SUCCESS' | 'FAILED' | 'REFUNDED'`), `isSimulated` (Boolean, default `true`), `failureReason` (String), `paymentDate` (Date).
   - Indexes: `{ booking: 1, paymentDate: -1 }`, `{ user: 1, paymentDate: -1 }`.

---

## 7. Complete Feature List

### Existing Features & How They Work
1. **Automatic 3-Hall Initialization**: `connectDB()` runs `ensureThreeHalls()` to upsert Halls 1, 2, and 3 (`40`, `48`, and `50` seats by default) on server startup without duplicating existing halls.
2. **Customer Registration & Login**: Validates inputs, prevents duplicate emails (`409`), hashes passwords via bcrypt, and returns a signed JWT + sanitized user object stored in browser `localStorage`.
3. **Movie Browsing, Search & Filtering**: Case-insensitive regex search on `title`, filter by `language`, `genre`, and `status`, plus pagination (`page`, `limit`).
4. **Movie Details & 3-Hall Schedule Viewing**: Lists upcoming active shows grouped by date on `movie-details.html` and grouped by the 3 halls on `halls.html`.
5. **Interactive Two-Column Seat Booking Studio**: Displays available/selected/booked seats, Regular vs. Premium pricing, date/time switching, removable ticket chips, and atomic seat locking (`POST /api/v1/bookings`).
6. **Automatic Hold Expiry**: Unpaid `PENDING` bookings expire after `BOOKING_EXPIRY_MINUTES` (default 10 mins) and release `SeatReservation` locks lazily on subsequent seat/booking/payment checks.
7. **Simulated Payment Checkout**: Supports both `SUCCESS` and `FAIL` outcomes (`POST /api/v1/payments/:bookingId/process`), confirming seats or immediately releasing them.
8. **Ticket Viewing, Printing & Cancellation**: Customers view/print tickets (`booking-confirmation.html`) and cancel eligible bookings (`PATCH /api/v1/bookings/:id/cancel`), releasing seats and marking successful payments `REFUNDED`.
9. **Admin Movie Management + Poster Upload**: Create, update, and soft-deactivate (or conditional hard-delete via `?hard=true`) movies with Multer image uploads stored under `/uploads/posters/`.
10. **Admin 3-Hall Configuration**: Update hall names, rows (`1–20`), seats per row (`1–26`), premium row count, premium multiplier (`1–5`), and active toggle; creating a 4th hall or deleting a hall returns `403`.
11. **Admin Show Scheduling & Overlap Prevention**: Creates/updates shows and blocks overlapping shows in the same hall (`409 Conflict`).
12. **Admin Monitoring & Analytics**: Live KPIs, hall/movie revenue bar charts, booking search/filter/cancel, customer booking/spend aggregation, simulated payment ledger, JSON report generation, and Node.js Stream CSV export.

### User & Admin Workflows
- **Customer**: Home / Movies / Halls → Movie Details → Seat Selection (`seats.html`) → Login/Register if unauthenticated → Create `PENDING` booking → Simulated Payment (`payment.html`) → Ticket Confirmation (`booking-confirmation.html`) → Manage/Cancel in My Bookings (`bookings.html`).
- **Admin**: Admin Login (`admin/login.html`) → Dashboard Overview → Manage Movies & Posters / Configure 3 Halls / Schedule Non-Overlapping Shows / Monitor Bookings, Customers & Payments / Filter & Stream Export CSV Reports.
- **Super-Admin**: Not applicable; only two roles exist (`customer` and `admin`).

---

## 8. API Documentation

Base Prefix: `/api/v1`  
Standard Success Format: `{ "success": true, "message": "...", "data": { ... } }`  
Standard Error Format: `{ "success": false, "message": "..." }` (plus optional `errors` array on `400` validation failures).

| Method | Endpoint | Auth | Params / Query / Body | Response / Notes |
|---|---|---|---|---|
| `GET` | `/api/v1/health` | Public | — | `200` server timestamp |
| `GET` | `/api/v1/mall` | Public | — | `200` mall name, address, maps URL, 3 halls summary |
| `POST` | `/api/v1/auth/register` | Public | Body: `name`, `email`, `phone`, `password`, `confirmPassword` (opt) | `201` `{ token, user }` (always `customer`); `409` duplicate email |
| `POST` | `/api/v1/auth/login` | Public | Body: `email`, `password` | `200` `{ token, user }`; `401` invalid credentials |
| `GET` | `/api/v1/auth/me` | Bearer JWT | — | `200` `{ user }` |
| `GET` | `/api/v1/users/profile` | Bearer JWT | — | `200` `{ user }` |
| `PUT` | `/api/v1/users/profile` | Bearer JWT | Body: `name` (opt), `phone` (opt), `password` (opt) | `200` updated `{ user }` |
| `GET` | `/api/v1/users/bookings` | Bearer JWT | — | `200` `{ bookings }` for `req.user._id` |
| `GET` | `/api/v1/movies` | Public | Query: `search`, `language`, `genre`, `status`, `page`, `limit` | `200` `{ movies, pagination }` |
| `GET` | `/api/v1/movies/:id` | Public | Param: `id` | `200` `{ movie, shows }` (upcoming active shows) |
| `POST` | `/api/v1/movies` | Admin JWT | Multipart/JSON: `title`, `description`, `genre`, `language`, `duration`, `releaseDate`, `cast` (opt), `rating` (opt), `status` (opt), `poster` file / `posterUrl` | `201` `{ movie }` |
| `PUT` | `/api/v1/movies/:id` | Admin JWT | Param: `id`; Multipart/JSON updatable fields | `200` `{ movie }` |
| `DELETE` | `/api/v1/movies/:id` | Admin JWT | Param: `id`; Query: `hard=true` (opt, only if no bookings exist) | `200` deactivates (`status: 'inactive'`) or deletes |
| `GET` | `/api/v1/halls` | Public | — | `200` `{ mall, halls }` (3 halls + `upcomingShows`) |
| `GET` | `/api/v1/halls/:id` | Public | Param: `id` | `200` `{ hall }` |
| `PUT` | `/api/v1/halls/:id` | Admin JWT | Param: `id`; Body: `hallName`, `rows`, `seatsPerRow`, `premiumRows`, `premiumMultiplier`, `isActive` | `200` `{ hall }` (regenerates `seatLayout`) |
| `POST` | `/api/v1/halls` | Admin JWT | — | `403` blocked (3 fixed halls enforced) |
| `DELETE` | `/api/v1/halls/:id` | Admin JWT | Param: `id` | `403` blocked (3 fixed halls enforced) |
| `GET` | `/api/v1/shows` | Public | Query: `movie`, `hall`, `date`, `status`, `upcoming` | `200` `{ shows }` |
| `GET` | `/api/v1/shows/:id` | Public | Param: `id` | `200` `{ show }` |
| `GET` | `/api/v1/shows/:id/seats` | Public | Param: `id` | `200` `{ show, seats }` with live availability & prices |
| `POST` | `/api/v1/shows` | Admin JWT | Body: `movie`, `hall`, `showDate`, `startTime` (`HH:MM`), `endTime` (opt), `ticketPrice` | `201` `{ show }`; `409` hall time-overlap conflict |
| `PUT` | `/api/v1/shows/:id` | Admin JWT | Param: `id`; Body: `movie`, `hall`, `showDate`, `startTime`, `endTime`, `ticketPrice`, `status` | `200` `{ show }`; `409` overlap conflict |
| `DELETE` | `/api/v1/shows/:id` | Admin JWT | Param: `id` | `200` deletes show or marks `cancelled` if bookings exist |
| `POST` | `/api/v1/bookings` | Bearer JWT | Body: `showId`, `selectedSeats` (array of 1–10 seat codes) | `201` `{ booking }` (`PENDING`); `409` seat conflict |
| `GET` | `/api/v1/bookings/my-bookings` | Bearer JWT | — | `200` `{ bookings }` |
| `GET` | `/api/v1/bookings/:id` | Owner/Admin JWT | Param: `id` (`_id` or `MC-...` `bookingId`) | `200` `{ booking, payment }`; `403` if not owner/admin |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Owner/Admin JWT | Param: `id`; Body: `reason` (opt) | `200` `{ booking }` (`CANCELLED`), seats released |
| `POST` | `/api/v1/payments/:bookingId/process` | Owner JWT | Param: `bookingId`; Body: `paymentMethod`, `simulateOutcome` (`SUCCESS`/`FAIL`) | `200` (`CONFIRMED`) or `402` (`FAILED`, seats released) |
| `GET` | `/api/v1/payments/:bookingId` | Owner/Admin JWT | Param: `bookingId` | `200` `{ payments }` |
| `GET` | `/api/v1/admin/dashboard` | Admin JWT | — | `200` KPI counts, revenue, `hallBreakdown`, `movieBreakdown` |
| `GET` | `/api/v1/admin/bookings` | Admin JWT | Query: `status`, `search`, `page`, `limit` | `200` `{ bookings, pagination }` |
| `GET` | `/api/v1/admin/customers` | Admin JWT | — | `200` `{ customers }` with aggregated booking/spend stats |
| `GET` | `/api/v1/admin/payments` | Admin JWT | Query: `status` | `200` `{ payments }` |
| `GET` | `/api/v1/admin/reports` | Admin JWT | Query: `status`, `date`, `fromDate`, `toDate` | `200` `{ summary, bookings }` |
| `GET` | `/api/v1/admin/reports/export` | Admin JWT | Query: `status`, `date`, `fromDate`, `toDate` | `200` `text/csv` attachment streamed via Node.js `Transform` |

---

## 9. Authentication and Security

- **Registration & Login**: `express-validator` validates email/phone/password length; passwords are never stored in plain text (`bcrypt` 10 rounds) and excluded by default (`select: false` on `User.password`). Public registration strictly hardcodes `role: 'customer'`.
- **Password Management**: Users can update their password via `PUT /api/v1/users/profile` (backend API exists; frontend UI form is not yet built). Forgot-password / reset-password is not implemented.
- **Email Verification**: Not implemented (users can register and log in immediately without verifying email ownership).
- **Roles & Permissions**: Two roles — `customer` and `admin`. `protect` validates JWT signature/expiration; `requireAdmin` enforces `role === 'admin'`; booking/payment controllers validate `booking.user === req.user._id` for non-admin users.
- **HTTP & Input Protections**: `helmet` (with `contentSecurityPolicy: false`), `cors()`, `express-rate-limit` (500 req / 15 min on `/api`), `1mb` JSON payload limit, Multer MIME/extension/3 MB upload restrictions, and error sanitization (no stack traces or secrets returned).

---

## 10. Third-Party Integrations

- **MongoDB Atlas**: Connected via Mongoose (`MONGODB_URI`) for persistent cloud database storage.
- **External APIs / Email / Payment Gateways / AI**: **None integrated.** Payments are explicitly simulated in `services/paymentService.js` (`isSimulated: true`); no Stripe/Razorpay, Nodemailer/SendGrid, SMS, or AI APIs are used.

---

## 11. Current Project Status

### Fully Working Features
- All backend REST endpoints under `/api/v1` (Auth, Users, Movies + Multer poster upload, 3 Fixed Halls, Shows + conflict detection, Seat Availability, Atomic Bookings + 10-min expiry, Simulated Payments, Cancellations, Admin Dashboard, Reports, Streaming CSV Export).
- MongoDB Atlas connection, automatic 3-hall seeding, and idempotent `scripts/seedAdmin.js`.
- All 13 frontend HTML pages (`public/` & `public/admin/`) wired to live backend APIs via `Fetch API`, styled in the full-screen Liquid Glass UI with animations.
- 17-group (20-scenario) automated integration test suite (`tests/api.test.js`) passing against `mongodb-memory-server`.

### Partially Working Features
1. **Customer Profile Management**: Backend `GET /api/v1/users/profile` and `PUT /api/v1/users/profile` endpoints are fully implemented and validated, **but no `public/profile.html` UI page or navbar link exists** for customers to view/edit their profile or change their password in the browser.
2. **Admin Show Editing**: Backend `PUT /api/v1/shows/:id` supports updating `movie`, `hall`, `showDate`, `startTime`, `endTime`, `ticketPrice`, and `status`, **but `public/js/admin.js` only exposes a `prompt()` to edit `ticketPrice`** (no UI form to reschedule a show's date/time or change its hall/movie).
3. **Admin Movie Hard-Deletion**: Backend `DELETE /api/v1/movies/:id?hard=true` exists, whereas the Admin UI button only performs soft deactivation (`status: 'inactive'`).
4. **Live Seat Sync Badge**: `seats.html` displays a `Live Seat Sync` indicator, which refreshes on initial load, show switch, or `409` conflict rather than real-time push updates (no WebSockets/SSE).

### Features Not Implemented
- Email verification and Forgot/Reset password flows
- Real payment gateway integration (Stripe/Razorpay)
- Customer profile edit page (`profile.html`)
- Automated frontend/E2E test scripts (e.g., Playwright/Cypress tests in repo)
- Git repository initialization (`.git` does not exist yet)

### Known Bugs, Errors & Warnings
1. **`seats.html` Movie Summary Card Stale on Show Switch**: In `public/seats.html`, `switchShow(newShowId)` calls `loadShowSeats(false)`. Because `movieSummaryCard` (displaying `show.hall.hallName` and `Premium` price) only renders inside `if (fetchMovieShows && show.movie && show.movie._id)`, switching to a showtime in a different hall or with a different ticket price updates the time pills and seat map correctly, **but the top-left `movieSummaryCard` retains the initial show's hall name and Premium price**.
2. **Hall Layout Change vs. Existing Bookings**: `controllers/hallController.js` (`updateHall`) allows an admin to shrink `rows` or `seatsPerRow` without checking whether active upcoming shows already have `CONFIRMED` or `PENDING` bookings for seat codes that will be removed from `seatLayout`.
3. **Static `favicon.ico` 404**: No `public/favicon.ico` exists, causing browsers to log a `404` request for `/favicon.ico`.
4. **Environment Address Placeholder**: `.env` currently uses `[ENTER_MALL_ADDRESS_IN_ENV]` for `MALL_ADDRESS` (gracefully hidden by `public/js/api.js` and `public/index.html`, though `/api/v1/mall` still returns the placeholder string).
5. **NPM Audit / Deprecated Warnings**: `package.json` uses `multer` `1.4.5-lts.1` (npm reports known `1.x` deprecation/vulnerability advisories recommending `2.x`).

---

## 12. Environment and Installation

### Required Software
- **Node.js** (v18+ recommended; verified on `v26.14.0`) and **npm**
- **MongoDB Atlas** cluster (or local MongoDB instance)

### Dependencies (`package.json`)
- **Production**: `bcrypt`, `cors`, `dotenv`, `express`, `express-rate-limit`, `express-validator`, `helmet`, `jsonwebtoken`, `mongoose`, `morgan`, `multer`
- **Development**: `mongodb-memory-server`, `nodemon`

### Environment Variables (Variable Names Only)
Defined in `.env.example` and read across `server.js`, `config/db.js`, `config/mallConfig.js`, `controllers/authController.js`, `middleware/authMiddleware.js`, and `scripts/seedAdmin.js`:
- `PORT` — HTTP server port (default `5000`)
- `HOST` — Bind interface (default `0.0.0.0`)
- `NODE_ENV` — `development`, `production`, or `test`
- `MONGODB_URI` — MongoDB / MongoDB Atlas connection string
- `JWT_SECRET` — Secret key for signing and verifying JWTs
- `JWT_EXPIRES_IN` — JWT expiration window (default `1d`)
- `ADMIN_NAME` — Seeded admin display name
- `ADMIN_EMAIL` — Seeded admin login email
- `ADMIN_PHONE` — Seeded admin phone number
- `ADMIN_PASSWORD` — Seeded admin password
- `MALL_NAME` — Single mall display name
- `MALL_ADDRESS` — Single mall street address
- `MALL_MAPS_URL` — Optional map link metadata
- `HALL_1_NAME`, `HALL_2_NAME`, `HALL_3_NAME` — Initial display names for the 3 permanent halls
- `BOOKING_EXPIRY_MINUTES` — Pending reservation timeout in minutes (default `10`)

### Installation & Running Steps
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and populate `MONGODB_URI`, `JWT_SECRET`, admin seed values, and mall details.
3. Seed the database (3 fixed halls, admin account, 7 sample movies, upcoming shows):
   ```bash
   npm run seed
   ```
4. Start the server:
   ```bash
   npm start        # Production / standard run
   npm run dev      # Development auto-reload via nodemon
   ```
5. Open `http://localhost:5000/index.html` (or `http://<LAN-IP>:5000/index.html` on the same Wi-Fi) and `http://localhost:5000/admin/login.html`.

---

## 13. Testing and Performance

### Existing Tests
- **`tests/api.test.js` (`npm test`)**: Spins up an ephemeral `MongoMemoryServer`, runs `seedDatabase()` twice (verifying idempotency), starts an HTTP server on an ephemeral port, and executes **17 test groups covering 20 scenarios**: registration & role-injection prevention, duplicate email `409`, customer/admin login, invalid password `401`, JWT auth, admin `403` guard, movie CRUD, 3-hall retrieval & layout update, `403` + Mongoose `pre('save')` block on 4th hall/deletion, show scheduling & `409` overlap detection, seat availability, booking creation & `409` duplicate seat lock, simulated payment fail/success, customer booking isolation `403`, cancellation & seat release, admin reports & streaming CSV export, Multer invalid/valid upload validation, and error handling (`404`/`400`).

### Error Handling
- Controllers use `asyncHandler` (`utils/asyncHandler.js`) so rejected promises never crash the Node.js process and always reach `errorHandler` (`middleware/errorMiddleware.js`), returning uniform `{ success: false, message }` responses.

### Performance Considerations
- **Mongoose Indexes**: Indexes exist on `User.email`, `Movie` (`title`, `genre/language/status`, `status/releaseDate`), `Hall.hallNumber`, `Show` (`hall/showDate/startDateTime`, `movie/status/startDateTime`), `Booking` (`bookingId`, `user/createdAt`, `show/bookingStatus`, `bookingStatus/expiresAt`), `SeatReservation` (`{ show, seatNumber }` unique), and `Payment` (`transactionId`, `booking`, `user`).
- **Node.js Streams**: CSV export pipes a Mongoose `.lean().cursor()` through a `Transform` stream into `res`, keeping memory flat for large booking exports.
- **Lazy Expiry Cleanup**: `releaseExpiredReservations()` runs synchronously during seat-map, booking, and payment calls rather than via a background worker; under high traffic, a periodic cron/TTL job would offload write checks from read paths.

### Potential Security Issues
1. **JWT in `localStorage` + Disabled CSP**: `public/js/api.js` stores JWT tokens in `localStorage`, and `app.js` sets `helmet({ contentSecurityPolicy: false })` because HTML files use inline `<script>` tags. Moving inline scripts to external JS files, enabling strict CSP, or using `HttpOnly` cookies would mitigate XSS token theft.
2. **Global Rate Limiter Only**: `apiLimiter` allows 500 requests per 15 minutes across all `/api` routes without a tighter dedicated rate limiter (e.g., 10 attempts / 15 min) on `/api/v1/auth/login` and `/api/v1/auth/register`.
3. **Permissive CORS (`cors()`)**: Allows requests from any origin; should be restricted to trusted frontend origins in production.
4. **Multer `1.x` Advisories**: Upgrading `multer` to `2.x` resolves known `1.x` security advisories.
5. **Unbounded `GET /api/v1/admin/reports` Query**: Unlike `exportReportsCsv` (streamed) and `getAllBookingsAdmin` (paginated), `getBookingReport()` loads all matching bookings into memory via `.find(filter)`.

---

## 14. Future Improvements

- **Missing Features**: Add `public/profile.html` wired to `GET/PUT /api/v1/users/profile`; add full show editing modal in `admin/dashboard.html`; add email verification and password reset (Nodemailer); add WebSocket/SSE push updates for real-time seat locks across concurrent viewers.
- **Bug & Guard Fixes**: Update `movieSummaryCard` inside `loadShowSeats()` on `seats.html` when `switchShow()` changes halls/prices; block shrinking hall dimensions in `hallController.js` if active bookings reference affected seats; add `public/favicon.ico`.
- **Security Hardening**: Tighten rate limiting on `/api/v1/auth/*`, upgrade `multer` to `2.x`, restrict `cors({ origin })`, remove inline HTML scripts to enable Helmet CSP (or adopt `HttpOnly` cookies), and paginate `GET /api/v1/admin/reports`.
- **Scalability & Deployment**: Replace in-memory `express-rate-limit` store with Redis if running multiple Node instances; move uploaded posters from local disk (`uploads/posters/`) to object storage (S3/Cloudinary) for stateless cloud deployments (Render, Railway, AWS ECS); run behind HTTPS/TLS reverse proxy (Nginx/Cloudflare).

---

## 15. Complete User Journey

### End-to-End Customer Journey
1. **Discovery**: Customer opens `http://localhost:5000/index.html`. `api.js` wraps the page in `.app-shell`, renders the navbar, fetches `GET /api/v1/mall`, and `index.html` fetches `/api/v1/movies` and `/api/v1/halls`.
2. **Browse & Filter**: Customer searches by title or browses `/movies.html` (`GET /api/v1/movies?search=...&language=...&genre=...`) or `/halls.html` (`GET /api/v1/halls`).
3. **Select Show & Seats**: Customer opens `/movie-details.html?id=<movieId>` (`GET /api/v1/movies/:id`), clicks a showtime to open `/seats.html?showId=<showId>` (`GET /api/v1/shows/:id/seats`), picks a date/time, and selects up to 10 green/aqua available seats.
4. **Authentication Gate**: Clicking `Buy` checks `localStorage` for a JWT; if missing, redirects to `/login.html?redirect=...` (or `/register.html`), which calls `POST /api/v1/auth/register` or `POST /api/v1/auth/login` and returns to `seats.html`.
5. **Atomic Reservation**: `seats.html` sends `POST /api/v1/bookings` with `{ showId, selectedSeats }`. Backend validates the active show, computes `Regular`/`Premium` prices, creates a `PENDING` `Booking`, and locks seats in `SeatReservation`.
6. **Simulated Payment**: Browser navigates to `/payment.html?bookingId=MC-...`. Submitting `Confirm Simulated Payment` sends `POST /api/v1/payments/:bookingId/process` (`SUCCESS`), creating a `Payment` record, marking `Booking` and `SeatReservation` as `CONFIRMED`, and redirecting to `/booking-confirmation.html?bookingId=MC-...` for printable e-ticket display. (Choosing `Simulate Payment Failure` marks both `FAILED` and frees the seats.)
7. **History & Cancellation**: On `/bookings.html` (`GET /api/v1/bookings/my-bookings`), customer views upcoming/past bookings and can cancel eligible bookings (`PATCH /api/v1/bookings/:id/cancel`), releasing `SeatReservation` locks and marking payments `REFUNDED`.

### Complete Admin Workflow
1. **Admin Sign-In**: Admin navigates to `/admin/login.html` and signs in using the credentials seeded by `scripts/seedAdmin.js` (`POST /api/v1/auth/login`), receiving a JWT with `role: 'admin'`.
2. **Monitor Dashboard**: `/admin/dashboard.html` fetches `GET /api/v1/admin/dashboard` to render 8 KPI cards and hall/movie revenue charts.
3. **Catalog, Hall & Show Operations**:
   - Uploads posters and creates/edits/deactivates movies (`POST/PUT/DELETE /api/v1/movies`).
   - Configures the 3 fixed halls' dimensions and premium tiers (`PUT /api/v1/halls/:id`).
   - Schedules non-overlapping shows (`POST /api/v1/shows`) and adjusts prices or cancels shows (`PUT/DELETE /api/v1/shows/:id`).
4. **Bookings, Customers, Payments & CSV Reports**: Audits bookings (`GET /api/v1/admin/bookings`), customers (`GET /api/v1/admin/customers`), and simulated payments (`GET /api/v1/admin/payments`), previews filtered reports (`GET /api/v1/admin/reports`), and downloads streamed CSV reports (`GET /api/v1/admin/reports/export`).

### Frontend ↔ Backend ↔ Database Communication Flow
1. **Frontend (`public/*.html` + `public/js/api.js`, `admin.js`)** issues asynchronous `fetch('/api/v1/...')` HTTP requests with `Authorization: Bearer <JWT>` headers (or `FormData` for poster uploads).
2. **Express Pipeline (`app.js` → `routes/*` → `middleware/*`)** applies `helmet`, `cors`, `morgan`, rate limiting, JWT authentication (`protect`), admin role checks (`requireAdmin`), Multer file parsing, and `express-validator` validation.
3. **Controllers & Services (`controllers/*` → `services/*`)** execute business rules (hall 3-count lock, show time-overlap detection, backend ticket pricing, atomic `SeatReservation` locking, simulated payment transitions, and `Transform` CSV streaming).
4. **Mongoose ODM (`models/*`) ↔ MongoDB Atlas** persists and queries documents with schema validation and unique/compound indexes, returning structured `{ success, message, data }` JSON (or streamed `text/csv`) back to the browser UI.
