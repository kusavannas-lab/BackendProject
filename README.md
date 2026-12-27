# MallCine — Single Mall Movie Ticket Booking System

MallCine is a full-stack, database-driven Movie Ticket Booking Web Application built for **one specific shopping mall** containing **exactly three permanent cinema halls** (`Hall 1`, `Hall 2`, and `Hall 3`).

---

## 1. Key Architecture & Highlights

- **Single Mall, 3 Fixed Cinema Halls**: Automatically creates and enforces 3 halls (`hallNumber` 1, 2, 3) on database startup via [`config/db.js`](file:///d:/2nd year/Backend-Project-Antygravity/config/db.js) and [`models/Hall.js`](file:///d:/2nd year/Backend-Project-Antygravity/models/Hall.js). Creating a 4th hall or deleting an existing hall is blocked with `403 Forbidden` and a Mongoose schema guard.
- **Atomic Seat Reservation**: [`models/SeatReservation.js`](file:///d:/2nd year/Backend-Project-Antygravity/models/SeatReservation.js) enforces a unique compound index `{ show: 1, seatNumber: 1 }` so two customers can never book the same physical seat for the same show, while allowing the same seat to be booked across different shows.
- **Backend-Verified Pricing & Lifecycle**: [`services/bookingService.js`](file:///d:/2nd year/Backend-Project-Antygravity/services/bookingService.js) computes Regular and Premium seat pricing strictly on the backend, manages `PENDING → CONFIRMED` (plus `FAILED`, `CANCELLED`, `EXPIRED`) transitions, and releases seats automatically when payments fail, bookings expire, or eligible bookings are cancelled.
- **Simulated Payments Only**: [`services/paymentService.js`](file:///d:/2nd year/Backend-Project-Antygravity/services/paymentService.js) provides a simulated checkout (`SUCCESS` or `FAIL`) without collecting real payment card data.
- **Multer Poster Uploads**: [`middleware/uploadMiddleware.js`](file:///d:/2nd year/Backend-Project-Antygravity/middleware/uploadMiddleware.js) validates image MIME types/extensions (`.jpg`, `.jpeg`, `.png`, `.webp`), enforces a 3 MB limit, and stores safe randomized filenames in `uploads/posters/`.
- **Node.js Streams CSV Export**: [`services/reportService.js`](file:///d:/2nd year/Backend-Project-Antygravity/services/reportService.js) pipes a Mongoose `.cursor()` through a Node.js `Transform` stream directly into the HTTP response for memory-efficient admin CSV downloads.

---

## 2. Project Structure

```text
mallcine/
├── config/
│   ├── db.js                  # MongoDB connection & 3-hall auto-initialization
│   └── mallConfig.js          # Single mall & 3-hall configurable settings
├── controllers/               # Route handlers (auth, user, movie, hall, show, booking, payment, report)
├── middleware/                # JWT auth, admin guard, express-validator, Multer upload, error handler
├── models/                    # Mongoose schemas (User, Movie, Hall, Show, Booking, SeatReservation, Payment)
├── routes/                    # /api/v1 Express routers
├── services/                  # Business logic (booking lifecycle, simulated payment, CSV streams)
├── scripts/
│   └── seedAdmin.js           # Idempotent seeder for 3 halls, admin user, 7 movies, and shows
├── public/                    # Customer pages + /admin/ dashboard + css/styles.css + js/
├── postman/
│   └── MallCine.postman_collection.json
├── tests/
│   └── api.test.js            # Automated 20-case API test suite
├── uploads/posters/           # Uploaded movie poster images
├── .env.example
├── package.json
└── server.js
```

---

## 3. Installation Instructions

1. Ensure **Node.js (v18+)** is installed.
2. Install dependencies:
   ```bash
   npm install
   ```

---

## 4. MongoDB Atlas Setup Instructions

1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, allow your current IP address (or `0.0.0.0/0` for development testing).
4. Click **Connect → Drivers**, copy the `mongodb+srv://...` connection string, and paste it into your `.env` file as `MONGODB_URI`.

---

## 5. Environment Configuration

Copy `.env.example` to `.env` and update the values:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/mallcine?retryWrites=true&w=majority
JWT_SECRET=your_long_random_secret_key_at_least_32_chars
JWT_EXPIRES_IN=1d

ADMIN_NAME=MallCine Administrator
ADMIN_EMAIL=admin@mallcine.com
ADMIN_PASSWORD=ChangeMeAdmin@123

MALL_NAME=MJR Square Mall
MALL_ADDRESS=[UPDATE_MALL_ADDRESS_IN_ENV]
HALL_1_NAME=Hall 1 - Grand IMAX (Demo)
HALL_2_NAME=Hall 2 - Dolby Atmos (Demo)
HALL_3_NAME=Hall 3 - Executive Lounge (Demo)
```

> **Note:** Never commit `.env` to version control.

---

## 6. Seed Data & Starting the Server

1. Seed the database (initializes the 3 fixed halls, initial administrator account, 7 sample movies, and upcoming shows):
   ```bash
   npm run seed
   ```
2. Start the server:
   ```bash
   npm start
   ```
   For development auto-reload:
   ```bash
   npm run dev
   ```
3. Open the application in your browser:
   - Customer Website: `http://localhost:5000/index.html`
   - Admin Login: `http://localhost:5000/admin/login.html`

---

## 7. Admin Login Setup

There is **no public admin registration endpoint**. The administrator account is created exclusively by `scripts/seedAdmin.js` using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.

1. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`.
2. Run `npm run seed`.
3. Log in at `http://localhost:5000/admin/login.html` (or via `POST /api/v1/auth/login`).

---

## 8. Postman API Testing Examples

Import `postman/MallCine.postman_collection.json` into Postman. Key requests:

- **Register Customer**: `POST /api/v1/auth/register`
- **Login**: `POST /api/v1/auth/login` → copy `data.token` into Bearer Token auth
- **Browse Movies**: `GET /api/v1/movies?search=Solaris&language=English`
- **Inspect 3 Halls**: `GET /api/v1/halls`
- **Verify 4th Hall Blocked**: `POST /api/v1/halls` (with admin token) → returns `403 Forbidden`
- **Check Show Seats**: `GET /api/v1/shows/:id/seats`
- **Book Seats**: `POST /api/v1/bookings` with `{ "showId": "...", "selectedSeats": ["A1", "E1"] }`
- **Simulate Payment**: `POST /api/v1/payments/:bookingId/process` with `{ "paymentMethod": "SIMULATED_UPI", "simulateOutcome": "SUCCESS" }`
- **Stream CSV Report (Admin)**: `GET /api/v1/admin/reports/export?status=CONFIRMED`

---

## 9. Complete Project Workflow (Presentation Guide)

1. **Startup & Hall Initialization**: `server.js` connects to MongoDB via `config/db.js`, which runs `ensureThreeHalls()` to guarantee exactly 3 halls exist (`Hall 1`, `Hall 2`, `Hall 3`).
2. **Authentication & RBAC**: `authController.js` hashes passwords using `bcrypt` and signs JWTs. `authMiddleware.js` verifies tokens; `adminMiddleware.js` restricts `/api/v1/admin/*` and write routes on movies/halls/shows to `role === 'admin'`.
3. **Movie & Non-Overlapping Show Scheduling**: Admins upload posters via `multer` and schedule shows in one of the 3 halls. `showController.js` checks time overlaps on the same hall and rejects conflicts with `409 Conflict`.
4. **Seat Selection & Atomic Locking**: Customers view seat availability (`green` available, `red` booked/held). Submitting seats calls `bookingService.createPendingBooking()`, which recalculates prices on the backend and inserts `SeatReservation` locks protected by a unique `{ show, seatNumber }` index.
5. **Simulated Payment & Lifecycle**: `paymentService.processSimulatedPayment()` marks the booking `CONFIRMED` on `SUCCESS` or marks it `FAILED` and deletes `SeatReservation` locks on `FAIL`.
6. **Admin Analytics & Streams**: `reportService.js` aggregates MongoDB revenue stats and streams filtered booking reports directly as CSV using Node.js `Transform` streams.
