/**
 * MallCine Admin Dashboard Controller Script
 */
(function () {
  ensureAppShell();
  const user = getStoredUser();
  if (!getToken() || !user || user.role !== 'admin') {
    window.location.href = '/admin/login.html';
    return;
  }

  document.getElementById('adminBadge').textContent = `${user.name} (Admin)`;
  document.getElementById('adminLogoutBtn').addEventListener('click', () => {
    clearAuth();
    window.location.href = '/admin/login.html';
  });

  // Section Navigation
  const navButtons = document.querySelectorAll('.admin-nav-btn');
  const sections = document.querySelectorAll('.admin-section');

  function switchSection(sectionKey) {
    hideAlert('adminAlert');
    navButtons.forEach((b) => b.classList.toggle('active', b.dataset.section === sectionKey));
    sections.forEach((s) => {
      s.style.display = s.id === `sec-${sectionKey}` ? 'block' : 'none';
    });

    if (sectionKey === 'overview') loadOverview();
    if (sectionKey === 'movies') loadMoviesAdmin();
    if (sectionKey === 'halls') loadHallsAdmin();
    if (sectionKey === 'shows') loadShowsAdmin();
    if (sectionKey === 'bookings') loadBookingsAdmin();
    if (sectionKey === 'customers') loadCustomersAdmin();
    if (sectionKey === 'payments') loadPaymentsAdmin();
    if (sectionKey === 'reports') loadReportsAdmin();
  }

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchSection(btn.dataset.section));
  });

  // Load mall name
  apiRequest('/mall').then((res) => {
    document.getElementById('adminMallTitle').textContent = `${res.data.mallName} • Admin`;
  }).catch(() => {});

  // 1. Overview
  async function loadOverview() {
    document.getElementById('statsGrid').innerHTML = animLoader('ring', 'Loading live dashboard metrics...');
    const exportBtn = document.getElementById('exportCsvBtn');
    if (exportBtn) exportBtn.innerHTML = `${animIcon('download')} <span>Export CSV (Stream)</span>`;
    try {
      const res = await apiRequest('/admin/dashboard');
      const d = res.data;

      const cards = [
        { label: 'Total Customers', value: d.totalCustomers },
        { label: 'Total Movies', value: d.totalMovies },
        { label: 'Cinema Halls (Fixed)', value: d.totalHalls },
        { label: 'Total Shows', value: d.totalShows },
        { label: 'Total Bookings', value: d.totalBookings },
        { label: 'Confirmed Bookings', value: d.confirmedBookings },
        { label: 'Cancelled Bookings', value: d.cancelledBookings },
        { label: 'Simulated Revenue', value: formatCurrency(d.totalSimulatedRevenue) }
      ];

      document.getElementById('statsGrid').innerHTML = cards.map((c) => `
        <div class="stat-card">
          <div class="stat-label">${escapeHtml(c.label)}</div>
          <div class="stat-value">${escapeHtml(c.value)}</div>
        </div>
      `).join('');

      const maxHallRev = Math.max(1, ...(d.hallBreakdown || []).map((h) => h.revenue));
      document.getElementById('hallChart').innerHTML = (d.hallBreakdown || []).length
        ? d.hallBreakdown.map((h) => `
            <div class="chart-bar-row">
              <span>${escapeHtml(h.hallName)}</span>
              <div class="chart-bar-track"><div class="chart-bar-fill" style="width:${Math.round((h.revenue / maxHallRev) * 100)}%"></div></div>
              <strong>${formatCurrency(h.revenue)}</strong>
            </div>
          `).join('')
        : '<p class="section-subtitle">No confirmed hall bookings yet.</p>';

      const maxMovieRev = Math.max(1, ...(d.movieBreakdown || []).map((m) => m.revenue));
      document.getElementById('movieChart').innerHTML = (d.movieBreakdown || []).length
        ? d.movieBreakdown.map((m) => `
            <div class="chart-bar-row">
              <span>${escapeHtml(m.title)}</span>
              <div class="chart-bar-track"><div class="chart-bar-fill" style="width:${Math.round((m.revenue / maxMovieRev) * 100)}%"></div></div>
              <strong>${formatCurrency(m.revenue)}</strong>
            </div>
          `).join('')
        : '<p class="section-subtitle">No confirmed movie revenue yet.</p>';
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  // 2. Movie Management
  let cachedMovies = [];

  async function loadMoviesAdmin() {
    try {
      const res = await apiRequest('/movies?status=all&limit=50');
      cachedMovies = res.data.movies || [];
      document.getElementById('moviesTableBody').innerHTML = cachedMovies.map((m) => `
        <tr>
          <td><strong>${escapeHtml(m.title)}</strong></td>
          <td>${escapeHtml(m.language)}</td>
          <td>${escapeHtml(m.genre)}</td>
          <td>${m.duration} min</td>
          <td><span class="pill ${statusPillClass(m.status)}">${escapeHtml(m.status)}</span></td>
          <td style="display:flex; gap:8px;">
            <button class="btn btn-outline btn-sm" onclick="window.__editMovie('${m._id}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="window.__deactivateMovie('${m._id}')">Deactivate</button>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  window.__editMovie = (id) => {
    const m = cachedMovies.find((item) => item._id === id);
    if (!m) return;
    document.getElementById('editMovieId').value = m._id;
    document.getElementById('movieFormTitle').textContent = `Edit Movie: ${m.title}`;
    document.getElementById('mTitle').value = m.title;
    document.getElementById('mGenre').value = m.genre;
    document.getElementById('mLanguage').value = m.language;
    document.getElementById('mDuration').value = m.duration;
    document.getElementById('mReleaseDate').value = m.releaseDate ? m.releaseDate.slice(0, 10) : '';
    document.getElementById('mRating').value = m.rating || 'UA';
    document.getElementById('mStatus').value = m.status;
    document.getElementById('mCast').value = (m.cast || []).join(', ');
    document.getElementById('mDescription').value = m.description;
  };

  window.__deactivateMovie = async (id) => {
    if (!confirm('Deactivate this movie?')) return;
    try {
      await apiRequest(`/movies/${id}`, { method: 'DELETE' });
      showAlert('adminAlert', 'Movie deactivated successfully.', 'success');
      loadMoviesAdmin();
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  };

  document.getElementById('resetMovieBtn').addEventListener('click', () => {
    document.getElementById('movieForm').reset();
    document.getElementById('editMovieId').value = '';
    document.getElementById('movieFormTitle').textContent = 'Add New Movie';
  });

  document.getElementById('movieForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert('adminAlert');
    const editId = document.getElementById('editMovieId').value;
    const formData = new FormData();
    formData.append('title', document.getElementById('mTitle').value.trim());
    formData.append('genre', document.getElementById('mGenre').value.trim());
    formData.append('language', document.getElementById('mLanguage').value.trim());
    formData.append('duration', document.getElementById('mDuration').value);
    formData.append('releaseDate', document.getElementById('mReleaseDate').value);
    formData.append('rating', document.getElementById('mRating').value.trim());
    formData.append('status', document.getElementById('mStatus').value);
    formData.append('cast', document.getElementById('mCast').value.trim());
    formData.append('description', document.getElementById('mDescription').value.trim());

    const posterFile = document.getElementById('mPoster').files[0];
    if (posterFile) {
      formData.append('poster', posterFile);
    }

    try {
      if (editId) {
        await apiRequest(`/movies/${editId}`, { method: 'PUT', body: formData });
        showAlert('adminAlert', 'Movie updated successfully.', 'success');
      } else {
        await apiRequest('/movies', { method: 'POST', body: formData });
        showAlert('adminAlert', 'Movie created successfully.', 'success');
      }
      document.getElementById('resetMovieBtn').click();
      loadMoviesAdmin();
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  });

  // 3. Hall Management (3 Fixed Halls)
  async function loadHallsAdmin() {
    try {
      const res = await apiRequest('/halls');
      const halls = res.data.halls || [];
      document.getElementById('adminHallsGrid').innerHTML = halls.map((h) => `
        <div class="card">
          <div class="card-body">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <span class="pill pill-red">Fixed Hall #${h.hallNumber}</span>
              <span class="pill">${h.totalSeats} seats</span>
            </div>
            <form onsubmit="return window.__saveHall(event, '${h._id}')">
              <div class="form-group">
                <label>Hall Name</label>
                <input type="text" id="hName-${h._id}" value="${escapeHtml(h.hallName)}" required />
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                <div class="form-group">
                  <label>Rows (1-20)</label>
                  <input type="number" id="hRows-${h._id}" value="${h.rows}" min="1" max="20" required />
                </div>
                <div class="form-group">
                  <label>Seats / Row (1-26)</label>
                  <input type="number" id="hCols-${h._id}" value="${h.seatsPerRow}" min="1" max="26" required />
                </div>
                <div class="form-group">
                  <label>Premium Back Rows</label>
                  <input type="number" id="hPremRows-${h._id}" value="${h.premiumRows}" min="0" max="20" required />
                </div>
                <div class="form-group">
                  <label>Premium Multiplier</label>
                  <input type="number" step="0.1" id="hPremMult-${h._id}" value="${h.premiumMultiplier}" min="1" max="5" required />
                </div>
              </div>
              <div class="form-group">
                <label>Status</label>
                <select id="hActive-${h._id}">
                  <option value="true" ${h.isActive ? 'selected' : ''}>Active</option>
                  <option value="false" ${!h.isActive ? 'selected' : ''}>Inactive</option>
                </select>
              </div>
              <button type="submit" class="btn btn-primary btn-sm" style="width:100%;">Update Hall ${h.hallNumber} Configuration</button>
            </form>
          </div>
        </div>
      `).join('');
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  window.__saveHall = async (event, hallId) => {
    event.preventDefault();
    hideAlert('adminAlert');
    try {
      await apiRequest(`/halls/${hallId}`, {
        method: 'PUT',
        body: JSON.stringify({
          hallName: document.getElementById(`hName-${hallId}`).value.trim(),
          rows: Number(document.getElementById(`hRows-${hallId}`).value),
          seatsPerRow: Number(document.getElementById(`hCols-${hallId}`).value),
          premiumRows: Number(document.getElementById(`hPremRows-${hallId}`).value),
          premiumMultiplier: Number(document.getElementById(`hPremMult-${hallId}`).value),
          isActive: document.getElementById(`hActive-${hallId}`).value === 'true'
        })
      });
      showAlert('adminAlert', 'Hall configuration updated successfully.', 'success');
      loadHallsAdmin();
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
    return false;
  };

  // 4. Show Management
  async function loadShowsAdmin() {
    try {
      const [moviesRes, hallsRes, showsRes] = await Promise.all([
        apiRequest('/movies?status=all&limit=50'),
        apiRequest('/halls'),
        apiRequest('/shows?status=all')
      ]);

      const activeMovies = (moviesRes.data.movies || []).filter((m) => m.status !== 'inactive');
      document.getElementById('sMovie').innerHTML = activeMovies
        .map((m) => `<option value="${m._id}">${escapeHtml(m.title)} (${m.duration}m)</option>`)
        .join('');

      document.getElementById('sHall').innerHTML = (hallsRes.data.halls || [])
        .map((h) => `<option value="${h._id}">${escapeHtml(h.hallName)}</option>`)
        .join('');

      const shows = showsRes.data.shows || [];
      document.getElementById('showsTableBody').innerHTML = shows.map((s) => `
        <tr>
          <td><strong>${escapeHtml(s.movie ? s.movie.title : 'N/A')}</strong></td>
          <td>${escapeHtml(s.hall ? s.hall.hallName : 'N/A')}</td>
          <td>${formatDate(s.showDate)}</td>
          <td>${escapeHtml(s.startTime)} - ${escapeHtml(s.endTime)}</td>
          <td>${formatCurrency(s.ticketPrice)}</td>
          <td><span class="pill ${statusPillClass(s.status)}">${escapeHtml(s.status)}</span></td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="window.__updateShowPrice('${s._id}', ${s.ticketPrice})">Price</button>
            <button class="btn btn-danger btn-sm" onclick="window.__deleteShow('${s._id}')">Cancel/Del</button>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  document.getElementById('showForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert('adminAlert');
    try {
      await apiRequest('/shows', {
        method: 'POST',
        body: JSON.stringify({
          movie: document.getElementById('sMovie').value,
          hall: document.getElementById('sHall').value,
          showDate: document.getElementById('sDate').value,
          startTime: document.getElementById('sStartTime').value,
          ticketPrice: Number(document.getElementById('sPrice').value)
        })
      });
      showAlert('adminAlert', 'Show scheduled successfully.', 'success');
      loadShowsAdmin();
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  });

  window.__updateShowPrice = async (id, currentPrice) => {
    const nextPrice = prompt('Enter new base ticket price (₹):', currentPrice);
    if (!nextPrice) return;
    try {
      await apiRequest(`/shows/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ ticketPrice: Number(nextPrice) })
      });
      showAlert('adminAlert', 'Show ticket price updated.', 'success');
      loadShowsAdmin();
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  };

  window.__deleteShow = async (id) => {
    if (!confirm('Cancel or delete this show?')) return;
    try {
      await apiRequest(`/shows/${id}`, { method: 'DELETE' });
      showAlert('adminAlert', 'Show updated/removed successfully.', 'success');
      loadShowsAdmin();
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  };

  // 5. Bookings
  async function loadBookingsAdmin() {
    const status = document.getElementById('bStatus').value;
    const search = document.getElementById('bSearch').value.trim();
    const q = new URLSearchParams({ status });
    if (search) q.set('search', search);

    try {
      const res = await apiRequest(`/admin/bookings?${q.toString()}`);
      const bookings = res.data.bookings || [];
      document.getElementById('bookingsTableBody').innerHTML = bookings.map((b) => `
        <tr>
          <td><strong>${escapeHtml(b.bookingId)}</strong></td>
          <td>${escapeHtml(b.user ? b.user.name : 'N/A')}<br><small class="section-subtitle">${escapeHtml(b.user ? b.user.email : '')}</small></td>
          <td>${escapeHtml(b.movie ? b.movie.title : 'N/A')}</td>
          <td>${escapeHtml(b.hall ? b.hall.hallName : 'N/A')}</td>
          <td>${escapeHtml((b.selectedSeats || []).join(', '))}</td>
          <td>${formatCurrency(b.totalAmount)}</td>
          <td><span class="pill ${statusPillClass(b.bookingStatus)}">${escapeHtml(b.bookingStatus)}</span></td>
          <td>
            ${['PENDING', 'CONFIRMED'].includes(b.bookingStatus)
              ? `<button class="btn btn-danger btn-sm" onclick="window.__adminCancelBooking('${b.bookingId}')">Cancel</button>`
              : '-'}
          </td>
        </tr>
      `).join('');
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  document.getElementById('bFilterBtn').addEventListener('click', loadBookingsAdmin);

  window.__adminCancelBooking = async (bookingId) => {
    if (!confirm(`Cancel booking ${bookingId}?`)) return;
    try {
      await apiRequest(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: 'Cancelled by administrator' })
      });
      showAlert('adminAlert', `Booking ${bookingId} cancelled.`, 'success');
      loadBookingsAdmin();
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  };

  // 6. Customers
  async function loadCustomersAdmin() {
    try {
      const res = await apiRequest('/admin/customers');
      const customers = res.data.customers || [];
      document.getElementById('customersTableBody').innerHTML = customers.map((c) => `
        <tr>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td>${escapeHtml(c.email)}</td>
          <td>${escapeHtml(c.phone)}</td>
          <td>${c.totalBookings}</td>
          <td>${c.confirmedBookings}</td>
          <td>${formatCurrency(c.totalSpent)}</td>
          <td>${formatDate(c.createdAt)}</td>
        </tr>
      `).join('');
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  // 7. Payments
  async function loadPaymentsAdmin() {
    try {
      const res = await apiRequest('/admin/payments');
      const payments = res.data.payments || [];
      document.getElementById('paymentsTableBody').innerHTML = payments.map((p) => `
        <tr>
          <td><code>${escapeHtml(p.transactionId)}</code></td>
          <td>${escapeHtml(p.booking ? p.booking.bookingId : 'N/A')}</td>
          <td>${escapeHtml(p.user ? p.user.name : 'N/A')}</td>
          <td>${escapeHtml(p.paymentMethod)}</td>
          <td>${formatCurrency(p.amount)}</td>
          <td><span class="pill ${statusPillClass(p.paymentStatus)}">${escapeHtml(p.paymentStatus)}</span></td>
          <td>${formatDate(p.paymentDate)}</td>
        </tr>
      `).join('');
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  // 8. Reports & CSV Stream Export
  function buildReportQuery() {
    const q = new URLSearchParams();
    q.set('status', document.getElementById('rStatus').value);
    const fromDate = document.getElementById('rFromDate').value;
    const toDate = document.getElementById('rToDate').value;
    if (fromDate) q.set('fromDate', fromDate);
    if (toDate) q.set('toDate', toDate);
    return q.toString();
  }

  async function loadReportsAdmin() {
    try {
      const res = await apiRequest(`/admin/reports?${buildReportQuery()}`);
      const { summary, bookings } = res.data;

      document.getElementById('reportSummary').innerHTML = `
        <div class="stat-card"><div class="stat-label">Matching Bookings</div><div class="stat-value">${summary.totalCount}</div></div>
        <div class="stat-card"><div class="stat-label">Confirmed</div><div class="stat-value">${summary.confirmedCount}</div></div>
        <div class="stat-card"><div class="stat-label">Cancelled</div><div class="stat-value">${summary.cancelledCount}</div></div>
        <div class="stat-card"><div class="stat-label">Seats Sold</div><div class="stat-value">${summary.totalSeats}</div></div>
        <div class="stat-card"><div class="stat-label">Confirmed Revenue</div><div class="stat-value">${formatCurrency(summary.confirmedRevenue)}</div></div>
      `;

      document.getElementById('reportsTableBody').innerHTML = bookings.map((b) => `
        <tr>
          <td><strong>${escapeHtml(b.bookingId)}</strong></td>
          <td>${escapeHtml(b.user ? b.user.name : 'N/A')}</td>
          <td>${escapeHtml(b.movie ? b.movie.title : 'N/A')}</td>
          <td>${escapeHtml(b.hall ? b.hall.hallName : 'N/A')}</td>
          <td>${escapeHtml((b.selectedSeats || []).join(', '))}</td>
          <td>${formatCurrency(b.totalAmount)}</td>
          <td><span class="pill ${statusPillClass(b.bookingStatus)}">${escapeHtml(b.bookingStatus)}</span></td>
          <td>${formatDate(b.createdAt)}</td>
        </tr>
      `).join('');
    } catch (err) {
      showAlert('adminAlert', err.message);
    }
  }

  document.getElementById('generateReportBtn').addEventListener('click', loadReportsAdmin);

  document.getElementById('exportCsvBtn').addEventListener('click', async () => {
    hideAlert('adminAlert');
    const btn = document.getElementById('exportCsvBtn');
    setButtonLoading(btn, true, 'Streaming CSV...');
    try {
      const response = await fetch(`/api/v1/admin/reports/export?${buildReportQuery()}`, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      if (!response.ok) {
        throw new Error('Failed to export CSV report.');
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mallcine-bookings-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showAlert('adminAlert', err.message);
    } finally {
      setButtonLoading(btn, false);
      btn.innerHTML = `${animIcon('download')} <span>Export CSV (Stream)</span>`;
    }
  });

  // Initial view
  loadOverview();
})();
