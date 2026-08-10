/**
 * AI Energy Dashboard - Analytics Page Logic
 * Self-contained module (mirrors the structure of live-monitor.js /
 * ai-prediction.js). Every query is scoped to #page-analytics so
 * nothing outside the Analytics page is touched or affected.
 */

(function () {
  'use strict';

  var charts = {};
  var initialized = false;

  /* ─────────────────────────────
     Animated Counters (self-contained copy, same easing as other pages)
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
    var page = document.getElementById('page-analytics');
    if (!page) return;
    page.querySelectorAll('.kpi-number[data-target]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-target'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      animateCounter(el, target, decimals);
    });
  }

  /* ─────────────────────────────
     Utility: seeded-ish random walk data (for sparklines)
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

  /* ─────────────────────────────
     Sparklines (inline SVG path build — same technique as other pages)
     ───────────────────────────── */
  function buildSparkPath(values, width, height) {
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var range = max - min || 1;
    var step = width / (values.length - 1);

    var points = values.map(function (v, i) {
      var x = i * step;
      var y = height - ((v - min) / range) * (height - 4) - 2;
      return [x, y];
    });

    var linePath = 'M' + points.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' L');
    var fillPath = linePath + ' L' + width + ',' + height + ' L0,' + height + ' Z';
    return { line: linePath, fill: fillPath };
  }

  function renderSparkline(svgEl, values) {
    if (!svgEl) return;
    var width = 100;
    var height = 28;
    var paths = buildSparkPath(values, width, height);
    var gradId = 'an-spark-' + Math.random().toString(36).slice(2, 8);

    svgEl.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svgEl.setAttribute('preserveAspectRatio', 'none');
    svgEl.innerHTML =
      '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="currentColor" stop-opacity="0.45"/>' +
      '<stop offset="100%" stop-color="currentColor" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<path class="spark-fill" d="' + paths.fill + '" fill="url(#' + gradId + ')" style="color:var(--kpi-accent)"/>' +
      '<path class="spark-line" d="' + paths.line + '"/>';
  }

  function initSparklines() {
    var page = document.getElementById('page-analytics');
    if (!page) return;
    page.querySelectorAll('.kpi-sparkline[data-base]').forEach(function (svgEl) {
      var base = parseFloat(svgEl.getAttribute('data-base'));
      var variance = parseFloat(svgEl.getAttribute('data-variance'));
      var values = genSeries(base, variance, 16);
      renderSparkline(svgEl, values);
    });
  }

  /* ─────────────────────────────
     Efficiency ring gauge (Efficiency Score KPI card)
     ───────────────────────────── */
  function initEfficiencyGauge() {
    var page = document.getElementById('page-analytics');
    if (!page) return;
    page.querySelectorAll('[data-gauge-fraction]').forEach(function (el) {
      var fraction = parseFloat(el.getAttribute('data-gauge-fraction'));
      var circumference = parseFloat(el.getAttribute('data-circumference'));
      var offset = circumference * (1 - Math.max(0, Math.min(1, fraction)));
      requestAnimationFrame(function () {
        el.style.strokeDashoffset = offset;
      });
    });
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

  function dayLabels(count) {
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var labels = [];
    var start = new Date(2025, 5, 30);
    for (var i = 0; i < count; i++) {
      var d = new Date(start.getTime() + i * 86400000);
      labels.push(d.getDate() + ' ' + months[d.getMonth()]);
    }
    return labels;
  }

  /* ─────────────────────────────
     Doughnut center-text plugin
     ───────────────────────────── */
  var centerTextPlugin = {
    id: 'anCenterText',
    afterDraw: function () { /* center text is rendered via absolutely
      positioned HTML (.an-doughnut-center) instead of canvas text,
      so charts stay crisp at any DPI — this plugin is a no-op hook
      kept for possible future canvas-based labelling. */ }
  };

  /* ─────────────────────────────
     Section: Energy Consumption (large bar chart, Daily/Weekly/Monthly)
     ───────────────────────────── */
  var energyDatasets = {
    daily: {
      labels: dayLabels(31),
      data: [2.1, 2.3, 1.9, 2.6, 3.1, 2.8, 2.4, 2.7, 3.3, 3.6, 2.9, 2.5, 3.0, 3.4,
        3.8, 4.1, 3.6, 3.2, 2.9, 2.6, 3.1, 2.89, 3.5, 3.9, 4.2, 3.7, 3.3, 2.8, 2.5, 2.2, 2.6],
      highlightIndex: 21
    },
    weekly: {
      labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5'],
      data: [17.8, 19.4, 21.2, 20.1, 18.9],
      highlightIndex: 2
    },
    monthly: {
      labels: ['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
      data: [68.4, 74.2, 79.8, 82.5, 76.3, 78.45],
      highlightIndex: 5
    }
  };

  var energyCalloutPlugin = {
    id: 'energyCallout',
    afterDraw: function (chart) {
      var idx = chart.config.options.plugins.energyCallout && chart.config.options.plugins.energyCallout.index;
      if (idx === undefined || idx === null) return;
      var meta = chart.getDatasetMeta(0);
      var bar = meta.data[idx];
      if (!bar) return;
      var ctx = chart.ctx;
      var label = chart.data.labels[idx];
      var value = chart.data.datasets[0].data[idx];
      var line1 = String(label);
      var line2 = 'Energy : ' + Number(value).toFixed(2) + ' kWh';

      ctx.save();
      ctx.font = '600 11px Inter, sans-serif';
      var w1 = ctx.measureText(line1).width;
      ctx.font = '600 11.5px Inter, sans-serif';
      var w2 = ctx.measureText(line2).width;
      var boxW = Math.max(w1, w2) + 28;
      var boxH = 52;
      var x = Math.min(Math.max(bar.x - boxW / 2, 6), chart.width - boxW - 6);
      var y = Math.max(bar.y - boxH - 14, 6);

      ctx.fillStyle = '#0d1321';
      ctx.strokeStyle = 'rgba(59,130,246,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, boxW, boxH, 8);
      } else {
        ctx.rect(x, y, boxW, boxH);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(line1, x + 14, y + 10);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 10.5px Inter, sans-serif';
      ctx.fillText(line2, x + 14, y + 28);

      ctx.beginPath();
      ctx.moveTo(x + boxW / 2 - 5, y + boxH);
      ctx.lineTo(x + boxW / 2 + 5, y + boxH);
      ctx.lineTo(x + boxW / 2, y + boxH + 6);
      ctx.closePath();
      ctx.fillStyle = '#0d1321';
      ctx.fill();

      ctx.restore();
    }
  };

  function buildEnergyChart(range) {
    var canvas = document.getElementById('an-energy-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var set = energyDatasets[range] || energyDatasets.daily;

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 280);
    gradient.addColorStop(0, 'rgba(59,130,246,0.95)');
    gradient.addColorStop(1, 'rgba(59,130,246,0.25)');

    if (charts.energy) {
      charts.energy.destroy();
    }

    charts.energy = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: set.labels,
        datasets: [{
          data: set.data,
          backgroundColor: gradient,
          hoverBackgroundColor: '#60a5fa',
          borderRadius: 4,
          maxBarThickness: 22
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        layout: { padding: { top: 60 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0d1321', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
            titleColor: '#f8fafc', bodyColor: '#94a3b8', padding: 10
          }
        },
        scales: {
          x: {
            grid: { display: false, drawTicks: false },
            ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 10 },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          y: {
            min: 0, max: 5,
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#64748b', font: { size: 10 }, stepSize: 1 },
            border: { display: false }
          }
        }
      }
    });
  }

  function initEnergyTabs() {
    var page = document.getElementById('page-analytics');
    if (!page) return;
    var buttons = page.querySelectorAll('.an-energy-toggle .ai-toggle-btn');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        buttons.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        buildEnergyChart(btn.getAttribute('data-range'));
      });
    });
  }

  /* ─────────────────────────────
     Section: Energy Distribution + Cost Breakdown (Doughnuts)
     ───────────────────────────── */
  function buildDoughnut(canvasId, values, colors, cutout) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;
    var ctx = canvas.getContext('2d');
    return new Chart(ctx, {
      type: 'doughnut',
      data: {
        datasets: [{
          data: values,
          backgroundColor: colors,
          borderColor: '#0d1321',
          borderWidth: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: cutout || '72%',
        animation: { duration: 900, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0d1321', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
            titleColor: '#f8fafc', bodyColor: '#94a3b8', padding: 8
          }
        }
      }
    });
  }

  function buildDoughnuts() {
    charts.energyDist = buildDoughnut(
      'an-energy-distribution-chart',
      [23.6, 31.2, 15.4, 8.25],
      ['#f43f5e', '#3b82f6', '#a855f7', '#22c55e']
    );
    charts.costBreakdown = buildDoughnut(
      'an-cost-breakdown-chart',
      [226.35, 241.80, 112.75, 46.70],
      ['#f43f5e', '#3b82f6', '#a855f7', '#22c55e']
    );
  }

  /* ─────────────────────────────
     Section: Peak vs Off-Peak Analysis (dual area chart)
     ───────────────────────────── */
  function buildPeakOffPeakChart() {
    var canvas = document.getElementById('an-peak-offpeak-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var peak = genSeries(4.6, 1.1, 31);
    var offPeak = genSeries(2.3, 0.7, 31);

    var ctx = canvas.getContext('2d');
    var peakGrad = ctx.createLinearGradient(0, 0, 0, 200);
    peakGrad.addColorStop(0, 'rgba(244,63,94,0.35)');
    peakGrad.addColorStop(1, 'rgba(244,63,94,0)');
    var offGrad = ctx.createLinearGradient(0, 0, 0, 200);
    offGrad.addColorStop(0, 'rgba(34,197,94,0.3)');
    offGrad.addColorStop(1, 'rgba(34,197,94,0)');

    charts.peakOffPeak = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Peak', data: peak, borderColor: '#f43f5e', backgroundColor: peakGrad,
            borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true
          },
          {
            label: 'Off-Peak', data: offPeak, borderColor: '#22c55e', backgroundColor: offGrad,
            borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme() },
        scales: {
          x: Object.assign(baseGridOptions(), { grid: { display: false }, ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 } }),
          y: Object.assign(baseGridOptions(), { min: 0, max: 6, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 1.5 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Section: Voltage Trend (single blue line)
     ───────────────────────────── */
  function buildVoltageTrendChart() {
    var canvas = document.getElementById('an-voltage-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var data = genSeries(228, 8, 31);

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(59,130,246,0.3)');
    gradient.addColorStop(1, 'rgba(59,130,246,0)');

    charts.voltageTrend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data, borderColor: '#3b82f6', backgroundColor: gradient,
          borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme() },
        scales: {
          x: Object.assign(baseGridOptions(), { grid: { display: false }, ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 } }),
          y: Object.assign(baseGridOptions(), { min: 200, max: 250, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 10 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Section: Power Trend (single yellow line)
     ───────────────────────────── */
  function buildPowerTrendChart() {
    var canvas = document.getElementById('an-power-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var data = genSeries(180, 55, 31);

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(234,179,8,0.32)');
    gradient.addColorStop(1, 'rgba(234,179,8,0)');

    charts.powerTrend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data, borderColor: '#eab308', backgroundColor: gradient,
          borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme() },
        scales: {
          x: Object.assign(baseGridOptions(), { grid: { display: false }, ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 } }),
          y: Object.assign(baseGridOptions(), { min: 0, max: 350, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 70 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Section: Daily Energy Comparison (grouped bar)
     ───────────────────────────── */
  function buildDailyComparisonChart() {
    var canvas = document.getElementById('an-daily-comparison-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var current = [2.1, 2.3, 1.9, 2.6, 3.1, 2.8, 2.4, 2.7, 3.3, 3.6, 2.9, 2.5, 3.0, 3.4,
      3.8, 4.1, 3.6, 3.2, 2.9, 2.6, 3.1, 2.89, 3.5, 3.9, 4.2, 3.7, 3.3, 2.8, 2.5, 2.2, 2.6];
    var previous = current.map(function (v) { return Math.max(0.4, v - 0.3 + (Math.random() - 0.5) * 0.6); });

    var ctx = canvas.getContext('2d');
    charts.dailyComparison = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          { label: 'This Period', data: current, backgroundColor: '#3b82f6', borderRadius: 3, maxBarThickness: 9 },
          { label: 'Previous Period', data: previous, backgroundColor: 'rgba(148,163,184,0.35)', borderRadius: 3, maxBarThickness: 9 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme() },
        scales: {
          x: {
            grid: { display: false, drawTicks: false },
            ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 10 },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          y: Object.assign(baseGridOptions(), { min: 0, max: 5, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 1 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Section: Efficiency Trend (single green line)
     ───────────────────────────── */
  function buildEfficiencyTrendChart() {
    var canvas = document.getElementById('an-efficiency-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = dayLabels(31);
    var data = genSeries(80, 6, 31).map(function (v) { return Math.min(100, Math.max(0, v)); });

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(34,197,94,0.32)');
    gradient.addColorStop(1, 'rgba(34,197,94,0)');

    charts.efficiencyTrend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data, borderColor: '#22c55e', backgroundColor: gradient,
          borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipTheme() },
        scales: {
          x: Object.assign(baseGridOptions(), { grid: { display: false }, ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 } }),
          y: Object.assign(baseGridOptions(), { min: 0, max: 100, ticks: { color: '#64748b', font: { size: 10 }, stepSize: 25 } })
        }
      }
    });
  }

  /* ─────────────────────────────
     Filter row (Today / Yesterday / 7 Days / ... ) — visual toggle only
     ───────────────────────────── */
  function initFilterTabs() {
    var page = document.getElementById('page-analytics');
    if (!page) return;
    var buttons = page.querySelectorAll('.an-filter-btn');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        buttons.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
      });
    });
  }

  function initDropdown() {
    var page = document.getElementById('page-analytics');
    if (!page) return;
    var btn = page.querySelector('.an-dropdown-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      btn.classList.toggle('active');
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
    buildEnergyChart('daily');
    buildDoughnuts();
    buildPeakOffPeakChart();
    buildVoltageTrendChart();
    buildPowerTrendChart();
    buildDailyComparisonChart();
    buildEfficiencyTrendChart();
  }

  function initAnalytics() {
    var page = document.getElementById('page-analytics');
    if (!page) return;

    initCounters();
    initSparklines();
    initEfficiencyGauge();
    initEnergyTabs();
    initFilterTabs();
    initDropdown();
    buildAllCharts();
    initialized = true;
  }

  // Rebuild charts each time the Analytics page becomes active
  // (canvas sizing is unreliable while a parent is display:none) —
  // same approach used by ai-prediction.js.
  window.addEventListener('pagechange', function (e) {
    if (e.detail && e.detail.page === 'analytics') {
      requestAnimationFrame(function () {
        if (!initialized) {
          initAnalytics();
        } else {
          buildAllCharts();
        }
      });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.getElementById('page-analytics') &&
        document.getElementById('page-analytics').classList.contains('active')) {
        initAnalytics();
      }
    });
  } else if (document.getElementById('page-analytics') &&
    document.getElementById('page-analytics').classList.contains('active')) {
    initAnalytics();
  }
})();
