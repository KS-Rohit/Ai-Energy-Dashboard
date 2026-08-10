/**
 * AI Energy Dashboard - Alerts Page Logic
 * Self-contained module (mirrors the structure of reports.js /
 * analytics.js). Every query is scoped to #page-alerts so
 * nothing outside the Alerts page is touched or affected.
 */

(function () {
  'use strict';

  var charts = {};
  var initialized = false;
  var activeFilter = 'all';

  /* ─────────────────────────────
     Severity tab filtering (All / Critical / Warning / Info / Resolved)
     "Resolved" tab filters by status rather than severity, matching
     the reference UI where Resolved is a status-based view.
     ───────────────────────────── */
  function applyFilters() {
    var page = document.getElementById('page-alerts');
    if (!page) return;
    var searchInput = page.querySelector('#al-search-input');
    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var rows = page.querySelectorAll('#al-table-body tr');
    var visibleCount = 0;

    rows.forEach(function (row) {
      var severity = row.getAttribute('data-severity');
      var status = row.getAttribute('data-status');
      var matchesFilter =
        activeFilter === 'all' ||
        (activeFilter === 'resolved' ? status === 'resolved' : severity === activeFilter);
      var matchesSearch = !query || row.textContent.toLowerCase().indexOf(query) !== -1;

      var visible = matchesFilter && matchesSearch;
      row.classList.toggle('al-row-hidden', !visible);
      if (visible) visibleCount++;
    });

    var showingEl = page.querySelector('#al-showing-text');
    if (showingEl) {
      if (query || activeFilter !== 'all') {
        showingEl.textContent = 'Showing ' + visibleCount + ' of 32 alerts';
      } else {
        showingEl.textContent = 'Showing 1 to 10 of 32 alerts';
      }
    }
  }

  function initTabs() {
    var page = document.getElementById('page-alerts');
    if (!page) return;
    page.querySelectorAll('.al-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        page.querySelectorAll('.al-tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        activeFilter = tab.getAttribute('data-filter');
        applyFilters();
      });
    });
  }

  function initSearch() {
    var page = document.getElementById('page-alerts');
    if (!page) return;
    var input = page.querySelector('#al-search-input');
    if (!input) return;
    input.addEventListener('input', applyFilters);

    var box = page.querySelector('#al-search-box');
    var toggle = page.querySelector('#al-search-toggle');
    if (!box || !toggle) return;

    function expand() {
      box.classList.add('al-search-expanded');
      input.focus();
    }
    function collapse() {
      if (!input.value.trim()) {
        box.classList.remove('al-search-expanded');
      }
    }

    toggle.addEventListener('click', function () {
      if (box.classList.contains('al-search-expanded')) {
        collapse();
      } else {
        expand();
      }
    });

    document.addEventListener('click', function (e) {
      if (!box.contains(e.target)) collapse();
    });
  }

  /* ─────────────────────────────
     Pagination (visual/UI interaction — the reference table's
     32-alert dataset is paged 10/page; this wires the control
     states without altering data outside the Alerts section)
     ───────────────────────────── */
  function initPagination() {
    var page = document.getElementById('page-alerts');
    if (!page) return;
    var pagBtns = page.querySelectorAll('.al-page-btn[data-page-num]');
    var prevBtn = page.querySelector('#al-prev-page');
    var nextBtn = page.querySelector('#al-next-page');

    function setActivePage(num) {
      pagBtns.forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-page-num') === String(num));
      });
      if (prevBtn) prevBtn.disabled = num <= 1;
      if (nextBtn) nextBtn.disabled = num >= pagBtns.length;
    }

    pagBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActivePage(btn.getAttribute('data-page-num'));
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        var current = page.querySelector('.al-page-btn.active');
        var num = current ? parseInt(current.getAttribute('data-page-num'), 10) : 1;
        if (num > 1) setActivePage(num - 1);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        var current = page.querySelector('.al-page-btn.active');
        var num = current ? parseInt(current.getAttribute('data-page-num'), 10) : 1;
        if (num < pagBtns.length) setActivePage(num + 1);
      });
    }
  }

  /* ─────────────────────────────
     Filter / date-range buttons — visual click feedback only,
     no backend wired yet (mirrors rp-export-item pattern)
     ───────────────────────────── */
  function initToolbarButtons() {
    var page = document.getElementById('page-alerts');
    if (!page) return;
    ['#al-daterange-btn', '#al-summary-range-btn', '#al-trend-range-btn'].forEach(function (sel) {
      var btn = page.querySelector(sel);
      if (!btn) return;
      btn.addEventListener('click', function () {
        btn.classList.add('al-btn-clicked');
        setTimeout(function () { btn.classList.remove('al-btn-clicked'); }, 250);
      });
    });
  }

  /* ─────────────────────────────
     Chart.js shared helpers (same visual theme as reports.js)
     ───────────────────────────── */
  function tooltipTheme() {
    return {
      backgroundColor: '#0d1321',
      borderColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      titleColor: '#f8fafc',
      bodyColor: '#94a3b8',
      padding: 10,
      displayColors: true,
      boxPadding: 4
    };
  }

  function baseGridOptions() {
    return {
      grid: { color: 'rgba(255,255,255,0.04)', drawTicks: false },
      ticks: { color: '#64748b', font: { size: 9 } },
      border: { color: 'rgba(255,255,255,0.06)' }
    };
  }

  /* ─────────────────────────────
     Alerts Summary — donut chart (Critical / Warning / Info / Resolved)
     ───────────────────────────── */
  function buildSummaryDonut() {
    var canvas = document.getElementById('al-summary-donut');
    if (!canvas || typeof Chart === 'undefined') return;
    var ctx = canvas.getContext('2d');
    charts.donut = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Critical', 'Warning', 'Info', 'Resolved'],
        datasets: [{
          data: [5, 12, 10, 15],
          backgroundColor: ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e'],
          borderColor: '#0d1321',
          borderWidth: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: Object.assign(tooltipTheme(), {
            callbacks: {
              label: function (ctx) { return ctx.label + ': ' + ctx.parsed; }
            }
          })
        }
      }
    });
  }

  /* ─────────────────────────────
     Alert Trend — 7-day multi-line chart
     ───────────────────────────── */
  function buildTrendChart() {
    var canvas = document.getElementById('al-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = ['24 Jul', '25 Jul', '26 Jul', '27 Jul', '28 Jul', '29 Jul', '30 Jul'];

    var ctx = canvas.getContext('2d');
    charts.trend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Critical',
            data: [2, 3, 2, 4, 3, 2, 5],
            borderColor: '#ef4444',
            backgroundColor: 'rgba(239,68,68,0.08)',
            borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: false
          },
          {
            label: 'Warning',
            data: [6, 8, 7, 10, 9, 8, 12],
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245,158,11,0.08)',
            borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: false
          },
          {
            label: 'Info',
            data: [4, 5, 6, 5, 7, 8, 10],
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.08)',
            borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: false
          },
          {
            label: 'Resolved',
            data: [8, 9, 11, 10, 12, 13, 15],
            borderColor: '#22c55e',
            backgroundColor: 'rgba(34,197,94,0.08)',
            borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: tooltipTheme() },
        scales: {
          x: Object.assign(baseGridOptions(), { grid: { display: false } }),
          y: Object.assign(baseGridOptions(), { min: 0, max: 20, ticks: { color: '#64748b', font: { size: 9 }, stepSize: 5 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Recent Notification cards — clicking one jumps the filter
     to that alert's severity and scrolls the table into view
     ───────────────────────────── */
  function initNotifClicks() {
    var page = document.getElementById('page-alerts');
    if (!page) return;
    var map = { critical: 'critical', warning: 'warning', resolved: 'resolved' };
    page.querySelectorAll('.al-notif-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var iconEl = item.querySelector('.al-notif-icon');
        var kind = null;
        ['critical', 'warning', 'resolved'].forEach(function (k) {
          if (iconEl.classList.contains(k)) kind = k;
        });
        var filter = map[kind] || 'all';
        var tab = page.querySelector('.al-tab[data-filter="' + filter + '"]');
        if (tab) tab.click();
        var tablePanel = page.querySelector('.al-table-panel');
        if (tablePanel) tablePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ─────────────────────────────
     Init / Teardown (page can be revisited via router)
     ───────────────────────────── */
  function destroyCharts() {
    Object.keys(charts).forEach(function (key) {
      if (charts[key]) {
        charts[key].destroy();
        charts[key] = null;
      }
    });
  }

  function buildAllCharts() {
    destroyCharts();
    buildSummaryDonut();
    buildTrendChart();
  }

  function initAlerts() {
    var page = document.getElementById('page-alerts');
    if (!page) return;

    initTabs();
    initSearch();
    initPagination();
    initToolbarButtons();
    initNotifClicks();
    buildAllCharts();
    initialized = true;
  }

  // Rebuild charts each time the Alerts page becomes active
  // (canvas sizing is unreliable while a parent is display:none) —
  // same approach used by reports.js / analytics.js.
  window.addEventListener('pagechange', function (e) {
    if (e.detail && e.detail.page === 'alerts') {
      requestAnimationFrame(function () {
        if (!initialized) {
          initAlerts();
        } else {
          buildAllCharts();
        }
      });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.getElementById('page-alerts') &&
        document.getElementById('page-alerts').classList.contains('active')) {
        initAlerts();
      }
    });
  } else if (document.getElementById('page-alerts') &&
    document.getElementById('page-alerts').classList.contains('active')) {
    initAlerts();
  }
})();
