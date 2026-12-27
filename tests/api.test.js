process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_mallcine_verification_suite';
process.env.ADMIN_EMAIL = 'admin@mallcine.test';
process.env.ADMIN_PASSWORD = 'AdminPassword@123';

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../student_contributions/01_Backend_Development/app');
const { connectDB } = require('../student_contributions/02_Database_Management/db');
const { seedDatabase } = require('../student_contributions/02_Database_Management/seedAdmin');
const Hall = require('../student_contributions/02_Database_Management/Hall');

let mongoServer;
let server;
let baseUrl;

async function reqJson(endpoint, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== null) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, body: json };
}

async function runTests() {
  console.log('Starting MongoMemoryServer for MallCine test suite...');
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await connectDB(uri);
  await seedDatabase({ quiet: true });

  // Run seed a second time to verify idempotency (still exactly 3 halls)
  await seedDatabase({ quiet: true });

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
      resolve();
    });
  });

  const results = [];
  async function test(name, fn) {
    try {
      await fn();
      results.push({ name, passed: true });
      console.log(`  [PASS] ${name}`);
    } catch (err) {
      results.push({ name, passed: false, error: err });
      console.error(`  [FAIL] ${name}: ${err.message}`);
    }
  }

  let customerToken;
  let customer2Token;
  let adminToken;
  let halls;
  let createdMovieId;
  let show1Id;
  let show2Id;
  let pendingBookingId;
  let confirmedBookingId;

  // 1. Customer registration + role safety
  await test('1. Customer registration (ignores admin role injection)', async () => {
    const res = await reqJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'Alice Customer',
        email: 'alice@example.com',
        phone: '9876543210',
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'admin'
      }
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.user.role, 'customer');
    assert.ok(res.body.data.token);
    customerToken = res.body.data.token;

    const res2 = await reqJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'Bob Customer',
        email: 'bob@example.com',
        phone: '9876543211',
        password: 'Password123',
        confirmPassword: 'Password123'
      }
    });
    assert.strictEqual(res2.status, 201);
    customer2Token = res2.body.data.token;
  });

  // 2. Duplicate email validation
  await test('2. Duplicate email registration returns 409', async () => {
    const res = await reqJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'Alice Duplicate',
        email: 'alice@example.com',
        phone: '9876543210',
        password: 'Password123'
      }
    });
    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.body.success, false);
  });

  // 3. Customer & Admin login
  await test('3. Customer & Admin login succeed with JWT', async () => {
    const cLogin = await reqJson('/auth/login', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'Password123' }
    });
    assert.strictEqual(cLogin.status, 200);
    assert.ok(cLogin.body.data.token);

    const aLogin = await reqJson('/auth/login', {
      method: 'POST',
      body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
    });
    assert.strictEqual(aLogin.status, 200);
    assert.strictEqual(aLogin.body.data.user.role, 'admin');
    adminToken = aLogin.body.data.token;
  });

  // 4. Invalid password handling
  await test('4. Invalid password returns 401', async () => {
    const res = await reqJson('/auth/login', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'WrongPassword!' }
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.success, false);
  });

  // 5. JWT authentication
  await test('5. JWT auth middleware rejects missing/invalid token and accepts valid token', async () => {
    const unauth = await reqJson('/auth/me');
    assert.strictEqual(unauth.status, 401);

    const invalid = await reqJson('/auth/me', { token: 'invalid.jwt.token' });
    assert.strictEqual(invalid.status, 401);

    const valid = await reqJson('/auth/me', { token: customerToken });
    assert.strictEqual(valid.status, 200);
    assert.strictEqual(valid.body.data.user.email, 'alice@example.com');
  });

  // 6. Admin authorization
  await test('6. Admin routes block customers with 403 and allow admin', async () => {
    const blocked = await reqJson('/admin/dashboard', { token: customerToken });
    assert.strictEqual(blocked.status, 403);

    const allowed = await reqJson('/admin/dashboard', { token: adminToken });
    assert.strictEqual(allowed.status, 200);
    assert.strictEqual(allowed.body.data.totalHalls, 3);
  });

  // 7. Movie CRUD operations
  await test('7. Movie CRUD (Create, List, Search/Filter, Update, Deactivate)', async () => {
    const createRes = await reqJson('/movies', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Test Odyssey',
        description: 'A test sci-fi film for verification.',
        genre: 'Sci-Fi',
        language: 'English',
        duration: 120,
        releaseDate: '2026-12-10',
        status: 'now_showing'
      }
    });
    assert.strictEqual(createRes.status, 201);
    createdMovieId = createRes.body.data.movie._id;

    const searchRes = await reqJson('/movies?search=Odyssey&language=English&genre=Sci-Fi');
    assert.strictEqual(searchRes.status, 200);
    assert.ok(searchRes.body.data.movies.some((m) => m._id === createdMovieId));

    const updateRes = await reqJson(`/movies/${createdMovieId}`, {
      method: 'PUT',
      token: adminToken,
      body: { rating: 'U', duration: 125 }
    });
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateRes.body.data.movie.duration, 125);
  });

  // 8. Hall retrieval & config update
  await test('8. Hall retrieval returns exactly 3 halls & admin can update layout', async () => {
    const res = await reqJson('/halls');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.halls.length, 3);
    halls = res.body.data.halls;

    const upd = await reqJson(`/halls/${halls[0]._id}`, {
      method: 'PUT',
      token: adminToken,
      body: { rows: 5, seatsPerRow: 8, premiumRows: 2 }
    });
    assert.strictEqual(upd.status, 200);
    assert.strictEqual(upd.body.data.hall.totalSeats, 40);
  });

  // 9. Prevention of creating a fourth hall or deleting an existing hall
  await test('9. Creating a 4th hall or deleting a hall is blocked (403 + model guard)', async () => {
    const postRes = await reqJson('/halls', {
      method: 'POST',
      token: adminToken,
      body: { hallNumber: 4, hallName: 'Illegal Hall 4', rows: 5, seatsPerRow: 8 }
    });
    assert.strictEqual(postRes.status, 403);

    const delRes = await reqJson(`/halls/${halls[0]._id}`, {
      method: 'DELETE',
      token: adminToken
    });
    assert.strictEqual(delRes.status, 403);

    let modelErr = null;
    try {
      await Hall.create({ hallNumber: 1, hallName: 'Dup', totalSeats: 10, rows: 2, seatsPerRow: 5 });
    } catch (err) {
      modelErr = err;
    }
    assert.ok(modelErr, 'Mongoose pre-save hook should block creating > 3 halls');
  });

  // 10. Show creation & scheduling conflicts
  await test('10. Show creation & overlapping schedule conflict detection (409)', async () => {
    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

    const s1 = await reqJson('/shows', {
      method: 'POST',
      token: adminToken,
      body: {
        movie: createdMovieId,
        hall: halls[0]._id,
        showDate: futureDate,
        startTime: '14:00',
        ticketPrice: 250
      }
    });
    assert.strictEqual(s1.status, 201);
    show1Id = s1.body.data.show._id;

    // Overlapping show in same hall (14:00 - 16:05 overlaps 15:00)
    const conflict = await reqJson('/shows', {
      method: 'POST',
      token: adminToken,
      body: {
        movie: createdMovieId,
        hall: halls[0]._id,
        showDate: futureDate,
        startTime: '15:00',
        ticketPrice: 250
      }
    });
    assert.strictEqual(conflict.status, 409);

    // Same time in Hall 2 is allowed
    const s2 = await reqJson('/shows', {
      method: 'POST',
      token: adminToken,
      body: {
        movie: createdMovieId,
        hall: halls[1]._id,
        showDate: futureDate,
        startTime: '14:00',
        ticketPrice: 280
      }
    });
    assert.strictEqual(s2.status, 201);
    show2Id = s2.body.data.show._id;
  });

  // 11. Seat availability
  await test('11. Seat availability returns hall seat layout with prices', async () => {
    const res = await reqJson(`/shows/${show1Id}/seats`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.seats.length, 40);
    assert.ok(res.body.data.seats.every((s) => s.status === 'available'));
  });

  // 12 & 13. Booking creation + duplicate seat booking prevention
  await test('12 & 13. Booking creation & duplicate seat prevention (same show 409, different show 201)', async () => {
    const b1 = await reqJson('/bookings', {
      method: 'POST',
      token: customerToken,
      body: { showId: show1Id, selectedSeats: ['A1', 'E1'] } // A1 Regular (250) + E1 Premium (250*1.4=350) = 600
    });
    assert.strictEqual(b1.status, 201);
    assert.strictEqual(b1.body.data.booking.bookingStatus, 'PENDING');
    assert.strictEqual(b1.body.data.booking.totalAmount, 600);
    pendingBookingId = b1.body.data.booking.bookingId;

    // Customer 2 tries booking E1 on same show -> 409 Conflict
    const dup = await reqJson('/bookings', {
      method: 'POST',
      token: customer2Token,
      body: { showId: show1Id, selectedSeats: ['E1', 'E2'] }
    });
    assert.strictEqual(dup.status, 409);

    // Same seat A1 on a DIFFERENT show -> 201 Allowed
    const otherShowBooking = await reqJson('/bookings', {
      method: 'POST',
      token: customer2Token,
      body: { showId: show2Id, selectedSeats: ['A1'] }
    });
    assert.strictEqual(otherShowBooking.status, 201);
  });

  // 14. Simulated payment failure & success
  await test('14. Simulated payment failure releases seats; payment success confirms booking', async () => {
    // Fail payment on pendingBookingId
    const failRes = await reqJson(`/payments/${pendingBookingId}/process`, {
      method: 'POST',
      token: customerToken,
      body: { paymentMethod: 'SIMULATED_CARD', simulateOutcome: 'FAIL' }
    });
    assert.strictEqual(failRes.status, 402);
    assert.strictEqual(failRes.body.data.booking.bookingStatus, 'FAILED');
    assert.strictEqual(failRes.body.data.payment.paymentStatus, 'FAILED');

    // Seats A1, E1 should now be available again
    const b2 = await reqJson('/bookings', {
      method: 'POST',
      token: customerToken,
      body: { showId: show1Id, selectedSeats: ['A1', 'E1'] }
    });
    assert.strictEqual(b2.status, 201);
    confirmedBookingId = b2.body.data.booking.bookingId;

    const okRes = await reqJson(`/payments/${confirmedBookingId}/process`, {
      method: 'POST',
      token: customerToken,
      body: { paymentMethod: 'SIMULATED_UPI', simulateOutcome: 'SUCCESS' }
    });
    assert.strictEqual(okRes.status, 200);
    assert.strictEqual(okRes.body.data.booking.bookingStatus, 'CONFIRMED');
    assert.strictEqual(okRes.body.data.payment.paymentStatus, 'SUCCESS');
  });

  // 15 & 16. Booking history, customer isolation, and cancellation
  await test('15 & 16. Customer isolation (403), booking history, and cancellation releases seats', async () => {
    // Customer 2 cannot view Customer 1's booking
    const forbidden = await reqJson(`/bookings/${confirmedBookingId}`, { token: customer2Token });
    assert.strictEqual(forbidden.status, 403);

    const hist = await reqJson('/bookings/my-bookings', { token: customerToken });
    assert.strictEqual(hist.status, 200);
    assert.ok(hist.body.data.bookings.some((b) => b.bookingId === confirmedBookingId));

    const cancelRes = await reqJson(`/bookings/${confirmedBookingId}/cancel`, {
      method: 'PATCH',
      token: customerToken,
      body: { reason: 'Change of plans' }
    });
    assert.strictEqual(cancelRes.status, 200);
    assert.strictEqual(cancelRes.body.data.booking.bookingStatus, 'CANCELLED');

    // Released seat A1 can now be booked by Customer 2
    const rebook = await reqJson('/bookings', {
      method: 'POST',
      token: customer2Token,
      body: { showId: show1Id, selectedSeats: ['A1'] }
    });
    assert.strictEqual(rebook.status, 201);
  });

  // 17 & 18. Admin reports & streaming CSV export
  await test('17 & 18. Admin reports and streaming CSV export work for admin and block customers', async () => {
    const repRes = await reqJson('/admin/reports', { token: adminToken });
    assert.strictEqual(repRes.status, 200);
    assert.ok(repRes.body.data.summary.totalCount >= 3);

    const custCsv = await reqJson('/admin/reports/export', { token: customerToken });
    assert.strictEqual(custCsv.status, 403);

    const csvRes = await reqJson('/admin/reports/export', { token: adminToken });
    assert.strictEqual(csvRes.status, 200);
    assert.ok(csvRes.headers.get('content-type').includes('text/csv'));
    assert.ok(csvRes.body.startsWith('Booking ID,Customer Name,'));
    assert.ok(csvRes.body.includes(confirmedBookingId));
  });

  // 19. File upload validation
  await test('19. Multer validates poster format (rejects .txt, accepts .png)', async () => {
    const badForm = new FormData();
    badForm.append('title', 'Bad File Movie');
    badForm.append('description', 'Desc');
    badForm.append('genre', 'Drama');
    badForm.append('language', 'English');
    badForm.append('duration', '100');
    badForm.append('releaseDate', '2026-12-15');
    badForm.append('poster', new Blob(['not an image'], { type: 'text/plain' }), 'bad.txt');

    const badRes = await fetch(`${baseUrl}/movies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: badForm
    });
    assert.strictEqual(badRes.status, 400);

    // Minimal valid 1x1 PNG bytes
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const goodForm = new FormData();
    goodForm.append('title', 'Uploaded Poster Movie');
    goodForm.append('description', 'Desc');
    goodForm.append('genre', 'Action');
    goodForm.append('language', 'Hindi');
    goodForm.append('duration', '115');
    goodForm.append('releaseDate', '2026-12-15');
    goodForm.append('poster', new Blob([pngBytes], { type: 'image/png' }), 'poster.png');

    const goodRes = await fetch(`${baseUrl}/movies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: goodForm
    });
    const goodJson = await goodRes.json();
    assert.strictEqual(goodRes.status, 201);
    assert.ok(goodJson.data.movie.poster.startsWith('/uploads/posters/poster-'));

    // Cleanup uploaded test file
    const uploadedPath = path.join(__dirname, '..', goodJson.data.movie.poster);
    if (fs.existsSync(uploadedPath)) fs.unlinkSync(uploadedPath);
  });

  // 20. Error handling + Movie deactivation
  await test('20. Error handling (404, 400 invalid ID) and movie deactivation', async () => {
    const notFound = await reqJson('/nonexistent-endpoint');
    assert.strictEqual(notFound.status, 404);
    assert.strictEqual(notFound.body.success, false);

    const badId = await reqJson('/movies/not-a-valid-object-id');
    assert.strictEqual(badId.status, 400);
    assert.strictEqual(badId.body.success, false);

    const deact = await reqJson(`/movies/${createdMovieId}`, {
      method: 'DELETE',
      token: adminToken
    });
    assert.strictEqual(deact.status, 200);
    assert.strictEqual(deact.body.data.movie.status, 'inactive');
  });

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} test groups passed.`);

  if (server) server.close();
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();

  process.exit(failed.length > 0 ? 1 : 0);
}

runTests().catch(async (err) => {
  console.error('Fatal test runner error:', err);
  if (server) server.close();
  await mongoose.disconnect().catch(() => {});
  if (mongoServer) await mongoServer.stop().catch(() => {});
  process.exit(1);
});
