/**
 * AI Energy Dashboard - Reports Page Logic
 * Self-contained module (mirrors the structure of analytics.js /
 * ai-prediction.js). Every query is scoped to #page-reports so
 * nothing outside the Reports page is touched or affected.
 */

(function () {
  'use strict';

  var charts = {};
  var initialized = false;

  /* ─────────────────────────────
     Animated Counters (same easing as analytics.js)
     ───────────────────────────── */
  function animateCounter(el, target, decimals, duration) {
    if (!el) return;
    var start = 0;
    var startTime = null;
    decimals = decimals || 0;
    duration = duration || 1400;

    function step(ts) {
      if (!startTime) startTime = ts;
      var progress = Math.min((ts - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var value = start + (target - start) * eased;
      el.textContent = value.toFixed(decimals);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = target.toFixed(decimals);
      }
    }
    requestAnimationFrame(step);
  }

  function initCounters() {
    var page = document.getElementById('page-reports');
    if (!page) return;
    page.querySelectorAll('.kpi-number[data-target]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-target'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      animateCounter(el, target, decimals);
    });
  }

  /* ─────────────────────────────
     Utility: seeded-ish random walk data
     ───────────────────────────── */
  function genSeries(base, variance, points) {
    var arr = [];
    var v = base;
    for (var i = 0; i < points; i++) {
      v += (Math.random() - 0.5) * variance;
      v = Math.max(base - variance * 2.5, Math.min(base + variance * 2.5, v));
      arr.push(v);
    }
    return arr;
  }

  function dayLabels(count) {
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var labels = [];
    var start = new Date(2025, 6, 1);
    for (var i = 0; i < count; i++) {
      var d = new Date(start.getTime() + i * 86400000);
      labels.push(d.getDate() + ' ' + months[d.getMonth()]);
    }
    return labels;
  }

  /* ─────────────────────────────
     Chart.js shared helpers
     ───────────────────────────── */
  function baseGridOptions() {
    return {
      grid: { color: 'rgba(255,255,255,0.04)', drawTicks: false },
      ticks: { color: '#64748b', font: { size: 10 } },
      border: { color: 'rgba(255,255,255,0.06)' }
    };
  }

  function tooltipTheme(prefix, suffix) {
    return {
      backgroundColor: '#0d1321',
      borderColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      titleColor: '#f8fafc',
      bodyColor: '#94a3b8',
      padding: 10,
      displayColors: true,
      boxPadding: 4,
      callbacks: prefix || suffix ? {
        label: function (ctx) {
          var v = ctx.parsed.y;
          return (prefix || '') + Number(v).toFixed(2) + (suffix || '');
        }
      } : undefined
    };
  }

  /* ─────────────────────────────
     Daily Energy Consumption (bar chart)
     ───────────────────────────── */
  function buildDailyConsumptionChart() {
    var canvas = document.getElementById('rp-daily-consumption-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var data = [2.1, 2.3, 1.9, 2.6, 3.1, 2.8, 2.4, 2.7, 3.3, 3.6, 2.9, 2.5, 3.0, 3.4,
      3.8, 4.1, 3.6, 3.2, 2.9, 2.6, 3.1, 2.89, 3.5, 3.28, 4.2, 3.7, 3.3, 2.8, 2.5, 2.2, 2.6];

    var ctx = canvas.getContext('2d');
    charts.dailyConsumption = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: '#3b82f6',
          hoverBackgroundColor: '#60a5fa',
          borderRadius: 3,
          maxBarThickness: 9
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme('', ' kWh') },
        scales: {
          x: {
            grid: { display: false, drawTicks: false },
            ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          y: Object.assign(baseGridOptions(), { min: 0, max: 5, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 1 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Energy Trend (line chart, cyan)
     ───────────────────────────── */
  function buildEnergyTrendChart() {
    var canvas = document.getElementById('rp-energy-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var data = genSeries(2.6, 0.9, 31);

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(6,182,212,0.32)');
    gradient.addColorStop(1, 'rgba(6,182,212,0)');

    charts.energyTrend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data, borderColor: '#06b6d4', backgroundColor: gradient,
          borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme('', ' kWh') },
        scales: {
          x: Object.assign(baseGridOptions(), { grid: { display: false }, ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 } }),
          y: Object.assign(baseGridOptions(), { min: 0, max: 5, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 1 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Cost Trend (line chart, purple)
     ───────────────────────────── */
  function buildCostTrendChart() {
    var canvas = document.getElementById('rp-cost-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var data = genSeries(21, 8, 31).map(function (v) { return Math.max(2, v); });

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(168,85,247,0.32)');
    gradient.addColorStop(1, 'rgba(168,85,247,0)');

    charts.costTrend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data, borderColor: '#a855f7', backgroundColor: gradient,
          borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme('₹', '') },
        scales: {
          x: Object.assign(baseGridOptions(), { grid: { display: false }, ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 } }),
          y: Object.assign(baseGridOptions(), { min: 0, max: 50, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 10 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Energy Distribution (doughnut)
     ───────────────────────────── */
  function buildDistributionChart() {
    var canvas = document.getElementById('rp-distribution-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    var ctx = canvas.getContext('2d');
    charts.distribution = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Peak (6AM - 10AM)', 'Day (10AM - 6PM)', 'Evening (6PM - 10PM)', 'Night (10PM - 6AM)'],
        datasets: [{
          data: [23.6, 31.2, 15.4, 8.25],
          backgroundColor: ['#f43f5e', '#3b82f6', '#a855f7', '#22c55e'],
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
          tooltip: {
            backgroundColor: '#0d1321',
            borderColor: 'rgba(255,255,255,0.1)',
            borderWidth: 1,
            titleColor: '#f8fafc',
            bodyColor: '#94a3b8',
            padding: 10,
            callbacks: {
              label: function (ctx) { return ctx.label + ': ' + ctx.parsed + ' kWh'; }
            }
          }
        }
      }
    });
  }

  /* ─────────────────────────────
     Report generation buttons (visual + feedback only —
     no backend export is connected in this phase)
     ───────────────────────────── */
  function initGenerateButtons() {
    var page = document.getElementById('page-reports');
    if (!page) return;
    page.querySelectorAll('.rp-gen-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var original = btn.textContent;
        btn.textContent = 'Generating…';
        btn.disabled = true;
        setTimeout(function () {
          btn.textContent = 'Generated ✓';
          setTimeout(function () {
            btn.textContent = original;
            btn.disabled = false;
          }, 1400);
        }, 900);
      });
    });
  }

  /* ─────────────────────────────
     Refresh Preview button
     ───────────────────────────── */
  function initRefreshPreview() {
    var page = document.getElementById('page-reports');
    if (!page) return;
    var btn = page.querySelector('#rp-refresh-preview');
    if (!btn) return;
    btn.addEventListener('click', function () {
      btn.classList.add('rp-spinning');
      setTimeout(function () { btn.classList.remove('rp-spinning'); }, 700);
    });
  }

  /* ─────────────────────────────
     Export Report items (visual click feedback only —
     interaction feels functional, no backend wired yet)
     ───────────────────────────── */
  function initExportItems() {
    var page = document.getElementById('page-reports');
    if (!page) return;
    page.querySelectorAll('.rp-export-item').forEach(function (item) {
      item.addEventListener('click', function () {
        item.classList.add('rp-export-clicked');
        setTimeout(function () { item.classList.remove('rp-export-clicked'); }, 900);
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
    buildDailyConsumptionChart();
    buildEnergyTrendChart();
    buildCostTrendChart();
    buildDistributionChart();
  }

  function initReports() {
    var page = document.getElementById('page-reports');
    if (!page) return;

    initCounters();
    initGenerateButtons();
    initRefreshPreview();
    initExportItems();
    buildAllCharts();
    initialized = true;
  }

  // Rebuild charts each time the Reports page becomes active
  // (canvas sizing is unreliable while a parent is display:none) —
  // same approach used by analytics.js / ai-prediction.js.
  window.addEventListener('pagechange', function (e) {
    if (e.detail && e.detail.page === 'reports') {
      requestAnimationFrame(function () {
        if (!initialized) {
          initReports();
        } else {
          buildAllCharts();
        }
      });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.getElementById('page-reports') &&
        document.getElementById('page-reports').classList.contains('active')) {
        initReports();
      }
    });
  } else if (document.getElementById('page-reports') &&
    document.getElementById('page-reports').classList.contains('active')) {
    initReports();
  }
})();
