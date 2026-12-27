/**
 * Shared MallCine Frontend API & Auth Utilities
 * Uses Fetch API against /api/v1 endpoints and keeps JWT session token in session/local storage.
 */
const API_BASE = '/api/v1';

function getToken() {
  return localStorage.getItem('mallcine_token');
}

function getStoredUser() {
  try {
    const raw = localStorage.getItem('mallcine_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveAuth(token, user) {
  localStorage.setItem('mallcine_token', token);
  localStorage.setItem('mallcine_user', JSON.stringify(user));
}

function clearAuth() {
  localStorage.removeItem('mallcine_token');
  localStorage.removeItem('mallcine_user');
}

async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json();
    if (!response.ok) {
      const err = new Error(data.message || 'Request failed');
      err.status = response.status;
      err.data = data.data;
      throw err;
    }
    return data;
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response;
}

function showAlert(elementId, message, type = 'error') {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert-${type} show`;
}

function hideAlert(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.className = 'alert';
  el.textContent = '';
}

function formatDate(dateInput) {
  if (!dateInput) return 'N/A';
  return new Date(dateInput).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function statusPillClass(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'CONFIRMED' || s === 'SUCCESS' || s === 'NOW_SHOWING' || s === 'ACTIVE') return 'pill-green';
  if (s === 'PENDING' || s === 'UPCOMING') return 'pill-yellow';
  if (s === 'CANCELLED' || s === 'FAILED' || s === 'REFUNDED') return 'pill-red';
  return 'pill-gray';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Animated SVG Micro-Icons (Signal/WiFi, Time/Clock, Hourglass, Search, Download, Payment).
 */
function animIcon(type) {
  switch (type) {
    case 'signal':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="vertical-align:middle;">
        <path class="anim-signal-arc-3" d="M2 8.5a15 15 0 0 1 20 0"/>
        <path class="anim-signal-arc-2" d="M5.5 12.5a10 10 0 0 1 13 0"/>
        <path class="anim-signal-arc-1" d="M9 16.5a5 5 0 0 1 6 0"/>
        <circle cx="12" cy="19.5" r="1.2" fill="currentColor"/>
      </svg>`;
    case 'clock':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="vertical-align:middle;">
        <circle cx="12" cy="12" r="9"/>
        <line class="anim-clock-hand" x1="12" y1="12" x2="12" y2="7"/>
        <line x1="12" y1="12" x2="15.5" y2="14"/>
      </svg>`;
    case 'hourglass':
      return `<span class="anim-hourglass"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;">
        <path d="M5 4h14M5 20h14M7 4v3a5 5 0 0 0 5 5 5 5 0 0 0 5-5V4M7 20v-3a5 5 0 0 1 5-5 5 5 0 0 1 5 5v3"/>
      </svg></span>`;
    case 'search':
      return `<svg class="anim-icon-search" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" style="vertical-align:middle;">
        <circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/>
      </svg>`;
    case 'download':
      return `<svg class="anim-icon-download" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;">
        <path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16"/>
      </svg>`;
    case 'pay':
      return `<svg class="anim-icon-pay" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="vertical-align:middle;">
        <circle cx="12" cy="12" r="9"/>
        <path d="M9.5 9.5c0-1.1 1.1-2 2.5-2s2.5.9 2.5 2-1.1 2-2.5 2-2.5.9-2.5 2 1.1 2 2.5 2 2.5-.9 2.5-2M12 6.5v11"/>
      </svg>`;
    default:
      return '';
  }
}

/**
 * Animated Glass Loader Box supporting Ring, Dots, Ripple, Ball, Time, Signal modes.
 */
function animLoader(type = 'ring', label = 'Loading...') {
  let graphic = '<span class="anim-ring"></span>';
  if (type === 'dots') graphic = '<span class="anim-dots"><span></span><span></span><span></span></span>';
  if (type === 'ripple') graphic = '<span class="anim-ripple"><span class="anim-ripple-core"></span></span>';
  if (type === 'ball') graphic = '<span class="anim-ball-wrap"><span class="anim-ball"></span></span>';
  if (type === 'time') graphic = animIcon('clock');
  if (type === 'signal') graphic = animIcon('signal');

  return `<div class="glass-loader-box">${graphic}<span>${escapeHtml(label)}</span></div>`;
}

/**
 * Toggles an inline spinning ring inside any action button during async API calls.
 */
function setButtonLoading(btn, isLoading, loadingText = 'Processing...') {
  if (!btn) return;
  if (isLoading) {
    if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="anim-ring anim-ring-sm"></span> <span>${escapeHtml(loadingText)}</span>`;
  } else {
    btn.disabled = false;
    if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
  }
}

/**
 * Automatically wraps page content inside the floating `.app-shell` container
 * so every page renders inside the unified dark frosted-glass studio frame.
 */
function ensureAppShell() {
  if (document.querySelector('.app-shell')) return;
  const shell = document.createElement('div');
  shell.className = 'app-shell';
  while (document.body.firstChild) {
    shell.appendChild(document.body.firstChild);
  }
  document.body.appendChild(shell);
}

/**
 * Renders the shared customer navigation bar and loads mall branding.
 */
async function initNavbar(activePage = '') {
  ensureAppShell();
  const navContainer = document.getElementById('navbar');
  if (!navContainer) return;

  const user = getStoredUser();

  navContainer.innerHTML = `
    <div class="navbar">
      <div class="container navbar-inner">
        <a href="/index.html" class="brand">
          <span class="brand-badge">MALLCINE</span>
          <span id="navMallName">Cinema Multiplex</span>
        </a>
        <div class="nav-links">
          <a href="/index.html" class="${activePage === 'home' ? 'active' : ''}">Home</a>
          <a href="/movies.html" class="${activePage === 'movies' ? 'active' : ''}">Movies</a>
          <a href="/halls.html" class="${activePage === 'halls' ? 'active' : ''}">3 Halls</a>
          ${user ? `<a href="/bookings.html" class="${activePage === 'bookings' ? 'active' : ''}">My Bookings</a>` : ''}
          ${user && user.role === 'admin'
            ? `<a href="/admin/dashboard.html">Admin Dashboard</a>`
            : `<a href="/admin/login.html">Admin Portal</a>`}
        </div>
        <div class="nav-actions">
          <span class="pill pill-green" title="Live Atlas Sync" style="display:inline-flex; align-items:center; gap:5px;">
            ${animIcon('signal')} Live
          </span>
          ${
            user
              ? `<span class="pill">${escapeHtml(user.name)} (${escapeHtml(user.role)})</span>
                 <button class="btn btn-outline btn-sm" id="logoutBtn">Logout</button>`
              : `<a href="/login.html" class="btn btn-outline btn-sm">Login</a>
                 <a href="/register.html" class="btn btn-primary btn-sm">Register</a>`
          }
        </div>
      </div>
    </div>
  `;

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearAuth();
      window.location.href = '/index.html';
    });
  }

  try {
    const res = await apiRequest('/mall');
    const mallNameEl = document.getElementById('navMallName');
    const footerMallEl = document.getElementById('footerMallInfo');
    if (mallNameEl && res.data.mallName) {
      mallNameEl.textContent = res.data.mallName;
    }
    if (footerMallEl) {
      const hasRealAddress = res.data.mallAddress && !res.data.mallAddress.startsWith('[');
      footerMallEl.textContent = hasRealAddress
        ? `${res.data.mallName} • ${res.data.mallAddress} • 3 Fixed Cinema Halls`
        : `${res.data.mallName} • Single Mall Multiplex • 3 Fixed Cinema Halls`;
    }
    window.MALLCINE_INFO = res.data;
  } catch {
    // Non-blocking branding fallback
  }
}
