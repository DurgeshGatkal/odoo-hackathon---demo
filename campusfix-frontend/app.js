// ——— CampusFix Frontend — vanilla JS, no build step —
// Calls EXISTING backend endpoints from campusfix_complaint/controllers/main.py.
// Three endpoints require the Odoo session cookie (auth='user'); all fetch()
// calls use credentials: 'include' so the session cookie is sent automatically.
// If a call returns 403 or an empty/unauthorized response, the user is told
// to log into Odoo first (link to /web/login) rather than failing silently.
// Public endpoints (/campusfix/api/complaints, /campusfix/api/complaint POST)
// work without logging in.

(() => {
  'use strict';

  // ---------- DOM helpers ----------
  function qs(s, root = document) { return root.querySelector(s); }
  function qsa(s, root = document) { return root.querySelectorAll(s); }
  function escapeHtml(t) {
    if (typeof t !== 'string') return t;
    return t.replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[c]));
  }

  // ---------- Helpers: fetch with credentials ----------
  // Wraps fetch() so every call automatically includes the Odoo session cookie.
  // If the response is 403 Forbidden, it shows a friendly "log in" banner with a
  // link to /web/login and returns null. For other non-200 responses it logs and
  // returns null. On 200 OK it returns the parsed JSON.
  async function fetchWithAuth(url, options = {}) {
    const defaultOpts = {
      credentials: 'include', // send Odoo session cookie
      headers: { 'Content-Type': 'application/json' },
      ...options,
    };
    try {
      const resp = await fetch(url, defaultOpts);
      // If 403 Forbidden – show login banner and stop here
      if (resp.status === 403) {
        showLoginNeeded(url);
        return null;
      }
      if (!resp.ok) {
        // Other non-200 – read error for console, return null
        const errText = await resp.text();
        console.error('fetchWithAuth non-200:', resp.status, errText);
        return null;
      }
      // OK 200 – parse JSON
      const data = await resp.json();
      return data;
    } catch (ex) {
      console.error('fetchWithAuth network error:', ex);
      return null;
    }
  }

  // Show a persistent "log in to Odoo" banner above the tab content
  function showLoginNeeded(originUrl) {
    // Remove any prior login banner
    const prior = qs('#login-banner');
    if (prior) prior.remove();

    const banner = document.createElement('div');
    banner.id = 'login-banner';
    banner.style = `
      margin: 1rem auto;
      padding: 0.75rem;
      background: #f8d7da;
      color: #721c24;
      border-radius: 6px;
      border: 1px solid #f5c6cb;
      max-width: 600px;
      font-size: 0.875rem;
      text-align: center;
    `;
    banner.innerHTML = [
      'To see the Dashboard and add resolution notes, ',
      '<a href="/web/login" target="_blank" rel="noopener">log in to Odoo</a>',
      ' and then reload this page.',
      '</br>',
      'You can still submit new complaints and view resolved ones without logging in.'
    ].join('');

    // Insert after the header or at the top of the tab content
    const header = qs('header') || document.body;
    const target = qs('.tab-content') || header;
    target.insertBefore(banner, target.firstChild);
  }

  // ---------- 1. Dashboard stats ----------
  // Fetches GET /campusfix/api/stats and populates the Dashboard count boxes.
  // If the user is not logged in, shows the login banner and keeps the Dashboard
  // pane hidden, but does NOT break the public views.
  async function initDashboardStats() {
    const statsData = await fetchWithAuth('/campusfix/api/stats');
    if (statsData) {
      // User is logged in – populate count boxes
      const map = {
        new: qs('#stat-open'),
        open: qs('#stat-open'),
        in_progress: qs('#stat-in-progress'),
        resolved: qs('#stat-resolved'),
      };
      Object.entries(statsData || {}).forEach(([key, val]) => {
        const el = map[key];
        if (el) {
          el.textContent = typeof val === 'number' ? val : 0;
        }
      });
      // Show "Logged in" indicator
      const loggedIn = qs('#logged-in-indicator');
      if (loggedIn) loggedIn.remove();
      const indicator = document.createElement('div');
      indicator.id = 'logged-in-indicator';
      indicator.style = 'margin: 1rem auto; padding: 0.5rem 0.75rem; background: #d4edda; color: #155724; border-radius: 4px; font-size: 0.875rem;';
      indicator.textContent = 'Logged in';
      const header = qs('header') || document.body;
      header.insertBefore(indicator, qs('.tab-content') || document.body.firstChild);

      // Enable the Dashboard tab and ensure its pane is visible
      qsa('.tab-pane').forEach(p => {
        p.classList.remove('active');
        p.hidden = true;
      });
      qs('.tab-pane#dashboard-pane')?.classList.add('active');
      qsa('.tab-pane#dashboard-pane > *').forEach(el => el.hidden = false);
      qsa('.tab-btn').forEach(btn => btn.removeAttribute('hidden'));
      qsa('.tab-btn[data-tab="dashboard"]')[0]?.classList.add('active');
    } else {
      // User is NOT logged in – ensure login banner is shown (showLoginNeeded
      // already inserted it, but we make sure the Dashboard stays hidden)
      qs('.tab-pane#dashboard-pane')?.classList.add('hidden');
      qsa('.tab-btn').forEach(btn => btn.setAttribute('hidden', 'true'));
      // Ensure the "Logged in" indicator is removed if it was there
      const existing = qs('#logged-in-indicator');
      if (existing) existing.remove();
    }
  }

  // ---------- 2. Resolved Complaints (public endpoint) ----------
  async function loadResolvedComplaints() {
    const list = qs('#resolved-list');
    if (!list) return;
    list.innerHTML = '<p class="note">Loading complaints from backend…</p>';
    try {
      const resp = await fetch('/campusfix/api/complaints', { credentials: 'include' });
      if (resp.status === 200) {
        const complaints = await resp.json();
        if (!complaints || complaints.length === 0) {
          list.innerHTML = '<p class="note">No resolved complaints yet.</p>';
          return;
        }
        const rows = complaints.map(c => `
          <div class="complaint-item" data-id="${c.id}" role="button" tabindex="0"
            aria-label="View complaint: ${escapeHtml(c.subject)} — ${c.state}">
            <h4>${escapeHtml(c.subject)}</h4>
            <p><strong>Category:</strong> ${escapeHtml(c.category || '—')}</p>
            <p><strong>Location:</strong> ${escapeHtml(c.location || '—')}</p>
            <p class="meta"><strong>Status:</strong> ${escapeHtml(c.state)} • ${new Date(c.create_date).toLocaleDateString()}</p>
          </div>
        `).join('');
        list.innerHTML = rows;
      } else {
        const errText = await resp.text();
        list.innerHTML = `<p class="note" style="color:#b00">Backend error ${resp.status}: ${errText || 'unknown'}</p>`;
        console.error('loadResolvedComplaints resp non-200:', resp.status, errText);
      }
    } catch (ex) {
      console.error('loadResolvedComplaints network error:', ex);
      list.innerHTML = '<p class="note" style="color:#b00">Network error while loading complaints.</p>';
    }
  }

  // ---------- 3. Submit new complaint (public endpoint) ----------
  async function submitNewComplaint(formEl) {
    const subject = qs('#subject', formEl).value.trim();
    const description = qs('#description', formEl).value.trim();
    const category = qs('#category', formEl).value.trim();
    const location = qs('#location', formEl).value.trim();

    if (!subject || subject.length < 5) {
      alert('Subject must be at least 5 characters (backend enforces this too).');
      return;
    }

    const payload = { subject, description: description || '', category: category || undefined, location: location || undefined };

    try {
      const resp = await fetch('/campusfix/api/complaint', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (resp.ok) {
        const result = await resp.json();
        alert(`Complaint submitted! Reference: ${result.name || result.id}`);
        formEl.reset();
        loadResolvedComplaints(); // refresh the public list
        return true;
      }

      // Non-200 from backend – try to read error message
      let errMsg = 'Unknown error';
      try {
        const errJson = await resp.json();
        errMsg = errJson.error || errJson.message || JSON.stringify(errJson);
      } catch (_) {
        try { errMsg = await resp.text(); } catch (_2) { errMsg = 'Could not read error response'; }
      }

      // Show inline error below the form
      const errorContainer = qs('#submit-error', formEl.parentElement);
      if (errorContainer) {
        errorContainer.textContent = `Backend error ${resp.status}: ${errMsg}`;
        errorContainer.style.display = 'block';
      } else {
        const fallback = document.createElement('div');
        fallback.id = 'submit-error';
        fallback.style = 'margin-top:0.5rem;color:#b00;font-size:0.875rem;display:block;';
        fallback.textContent = `Backend error ${resp.status}: ${errMsg}`;
        formEl.parentElement.insertBefore(fallback, formEl.nextSibling);
      }
      alert('Submission failed: ' + errMsg);
      return false;
    } catch (networkEx) {
      console.error('submitNewComplaint network error:', networkEx);
      alert('Network error while submitting the complaint.');
      return false;
    }
  }

  // ---------- 4. Complaint Detail (user-auth endpoint) ----------
  async function loadComplaintDetail(complaintId) {
    const detail = await fetchWithAuth(`/campusfix/api/complaint/${complaintId}`);
    if (!detail) return; // login-needed already shown by fetchWithAuth

    const detailPanel = qs('#detail-panel');
    const statusEl = qs('#detail-status');
    const resolutionForm = qs('#resolution-form'); // hidden by default

    if (!detailPanel || !statusEl) return;

    // Populate the detail panel
    detailPanel.innerHTML = `
      <p><strong>Subject:</strong> ${escapeHtml(detail.subject || '—')}</p>
      <p><strong>Category:</strong> ${escapeHtml(detail.category || '—')}</p>
      <p><strong>Location:</strong> ${escapeHtml(detail.location || '—')}</p>
      <p><strong>Created:</strong> ${new Date(detail.create_date).toLocaleString()}</p>
      <p><strong>State:</strong> ${escapeHtml(detail.state)}</p>
      ${detail.resolution_note ? `<p><strong>Resolution Note:</strong> ${escapeHtml(detail.resolution_note)}</p>` : ''}
    `;
    statusEl.textContent = `Detail for complaint #${detail.id}`;

    // Show resolution-note form only if the user has permission (staff/admin).
    // Heuristic: if the backend returned a resolution_note, treat user as permitted.
    if (detail.resolution_note !== undefined) {
      resolutionForm.removeAttribute('hidden');
    } else {
      resolutionForm.setAttribute('hidden', 'true');
    }

    // Scroll into view
    const detailPane = qs('#detail-pane');
    if (detailPane) detailPane.scrollInto({ behavior: 'smooth' });
  }

  // ---------- 5. Submit resolution note (user-auth endpoint) ----------
  async function submitResolutionNote(formEl) {
    const complaintId = qs('#complaint-id', formEl)?.value || formEl.dataset.complaintId;
    const note = qs('#resolution-note', formEl).value.trim();

    if (!complaintId) {
      alert('Complaint ID is missing.');
      return;
    }
    if (!note) {
      alert('Please enter a resolution note.');
      return;
    }

    const payload = { complaint_id: complaintId, resolution_note: note };

    try {
      const resp = await fetch('/campusfix/api/resolution', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (resp.status === 403) {
        showLoginNeeded('/campusfix/api/resolution');
        return;
      }

      if (!resp.ok) {
        const errText = await resp.text();
        console.error('submitResolutionNote error:', resp.status, errText);
        alert('Failed to save resolution note. ' + (errText ? `Backend said: ${errText}` : ''));
        return;
      }

      alert('Resolution note saved.');
      // Optionally reload the detail view
      // loadComplaintDetail(complaintId);
    } catch (ex) {
      console.error('submitResolutionNote network error:', ex);
      alert('Network error while saving the resolution note.');
    }
  }

  // ---------- Initialization ----------
  // 1. Auth check + dashboard stats on page load
  initDashboardStats();

  // 2. Resolved complaints list (public endpoint – works whether logged in or not)
  loadResolvedComplaints();

  // 3. Submit complaint form → calls submitNewComplaint (public endpoint)
  const submitForm = qs('#complaint-form');
  if (submitForm) {
    submitForm.addEventListener('submit', e => {
      e.preventDefault();
      // Clear any prior error banner before re-submitting
      const prior = qs('#submit-error');
      if (prior) prior.remove();
      submitNewComplaint(submitForm);
    });
  }

  // 4. Expose fetchComplaintDetail for use from the UI (complaint rows can call it)
  window.fetchComplaintDetail = loadComplaintDetail;

  // 5. Expose submitResolutionNote for the resolution-form handler
  window.submitResolutionNote = submitResolutionNote;

  // 6. Tab switching
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (btn) {
      // Remove active class from all buttons
      qsa('.tab-btn').forEach(b => b.classList.remove('active'));
      // Add active class to clicked button
      btn.classList.add('active');

      // Remove active class from all panes
      qsa('.tab-pane').forEach(p => {
        p.classList.remove('active');
        p.hidden = true;
      });
      // Show the pane corresponding to the clicked button
      const tabName = btn.dataset.tab;
      const targetPane = qs(`#${tabName}-pane`);
      if (targetPane) {
        targetPane.classList.add('active');
        targetPane.hidden = false;
      }
    }
  });
})();