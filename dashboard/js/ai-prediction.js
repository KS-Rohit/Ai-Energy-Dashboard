/**
 * AI Energy Dashboard - AI Prediction Page Logic
 * Forecast chart w/ confidence band, model comparison, confidence gauge,
 * mini forecast charts, sparklines, feature importance bars.
 */

(function () {
  'use strict';

  var charts = {};
  var initialized = false;

  /* ─────────────────────────────
     Animated Counters (self-contained copy)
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
    var page = document.getElementById('page-ai-prediction');
    if (!page) return;
    page.querySelectorAll('.kpi-number[data-target]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-target'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      animateCounter(el, target, decimals);
    });
    page.querySelectorAll('.bill-box-value[data-target]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-target'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '2', 10);
      var prefix = el.getAttribute('data-prefix') || '';
      var start = 0;
      var startTime = null;
      var duration = 1500;
      function step(ts) {
        if (!startTime) startTime = ts;
        var progress = Math.min((ts - startTime) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        var value = start + (target - start) * eased;
        el.textContent = prefix + value.toFixed(decimals);
        if (progress < 1) requestAnimationFrame(step);
        else el.textContent = prefix + target.toFixed(decimals);
      }
      requestAnimationFrame(step);
    });
  }

  /* ─────────────────────────────
     Sparklines (mini bill charts)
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
    var height = 26;
    var paths = buildSparkPath(values, width, height);
    var gradId = 'bill-spark-' + Math.random().toString(36).slice(2, 8);

    svgEl.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svgEl.setAttribute('preserveAspectRatio', 'none');
    svgEl.innerHTML =
      '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="currentColor" stop-opacity="0.4"/>' +
      '<stop offset="100%" stop-color="currentColor" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<path class="spark-fill" d="' + paths.fill + '" fill="url(#' + gradId + ')"/>' +
      '<path class="spark-line" d="' + paths.line + '"/>';
  }

  function initBillSparklines() {
    var actualVals = [21.4, 22.1, 21.8, 23.0, 22.6, 24.1, 23.4, 24.75];
    var predictedVals = [23.6, 24.0, 25.1, 24.6, 26.0, 25.4, 26.9, 26.9];
    var actualEl = document.getElementById('bill-spark-actual');
    var predictedEl = document.getElementById('bill-spark-predicted');
    if (actualEl) renderSparkline(actualEl, actualVals);
    if (predictedEl) renderSparkline(predictedEl, predictedVals);
  }

  /* ─────────────────────────────
     Model comparison bars
     ───────────────────────────── */
  function initModelBars() {
    var page = document.getElementById('page-ai-prediction');
    if (!page) return;
    var bars = page.querySelectorAll('.model-bar-fill[data-fill]');
    setTimeout(function () {
      bars.forEach(function (bar) {
        bar.style.width = bar.getAttribute('data-fill') + '%';
      });
    }, 150);
  }

  /* ─────────────────────────────
     Feature importance bars
     ───────────────────────────── */
  function initFeatureBars() {
    var page = document.getElementById('page-ai-prediction');
    if (!page) return;
    var bars = page.querySelectorAll('.feature-bar-fill[data-fill]');
    setTimeout(function () {
      bars.forEach(function (bar) {
        bar.style.width = bar.getAttribute('data-fill') + '%';
      });
    }, 150);
  }

  /* ─────────────────────────────
     Confidence semi-circle gauge
     ───────────────────────────── */
  function polarPoint(cx, cy, r, angleDeg) {
    var rad = (Math.PI / 180) * angleDeg;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function describeArc(cx, cy, r, startAngle, endAngle) {
    var start = polarPoint(cx, cy, r, startAngle);
    var end = polarPoint(cx, cy, r, endAngle);
    var largeArcFlag = (endAngle - startAngle) > 180 ? 1 : 0;
    return ['M', start.x.toFixed(2), start.y.toFixed(2),
      'A', r, r, 0, largeArcFlag, 1, end.x.toFixed(2), end.y.toFixed(2)].join(' ');
  }

  function initConfidenceGauge() {
    var wrap = document.getElementById('confidence-gauge-wrap');
    if (!wrap) return;
    var svg = wrap.querySelector('svg');
    var fillPath = wrap.querySelector('.confidence-fill');
    var trackPath = wrap.querySelector('.confidence-track');
    var value = parseFloat(wrap.getAttribute('data-value')) / 100;

    var cx = 74, cy = 82, r = 62;
    var startAngle = 180, endAngle = 360;
    var valueEndAngle = startAngle + (endAngle - startAngle) * value;

    trackPath.setAttribute('d', describeArc(cx, cy, r, startAngle, endAngle));
    var fullFillD = describeArc(cx, cy, r, startAngle, valueEndAngle);
    fillPath.setAttribute('d', fullFillD);

    var len = fillPath.getTotalLength ? fillPath.getTotalLength() : 200;
    fillPath.style.strokeDasharray = len;
    fillPath.style.strokeDashoffset = len;
    requestAnimationFrame(function () {
      fillPath.style.transition = 'stroke-dashoffset 1.3s cubic-bezier(0.4,0,0.2,1)';
      fillPath.style.strokeDashoffset = 0;
    });
  }

  /* ─────────────────────────────
     "Now" marker plugin for the 24H forecast chart
     ───────────────────────────── */
  var nowMarkerPlugin = {
    id: 'nowMarker',
    afterDraw: function (chart) {
      var idx = chart.config.options.plugins.nowMarker && chart.config.options.plugins.nowMarker.index;
      if (idx === undefined || idx === null) return;
      var xScale = chart.scales.x;
      var yScale = chart.scales.y;
      if (!xScale || !yScale) return;
      var x = xScale.getPixelForValue(idx);
      var ctx = chart.ctx;
      var top = yScale.top;
      var bottom = yScale.bottom;

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.strokeStyle = 'rgba(59,130,246,0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      var label = 'Now';
      ctx.font = '600 10.5px Inter, sans-serif';
      var textW = ctx.measureText(label).width;
      var padX = 8, boxH = 18;
      var boxW = textW + padX * 2;
      var boxY = bottom - boxH / 2;

      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x - boxW / 2, boxY, boxW, boxH, 4);
      } else {
        ctx.rect(x - boxW / 2, boxY, boxW, boxH);
      }
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, boxY + boxH / 2 + 0.5);
      ctx.restore();
    }
  };

  /* ─────────────────────────────
     Chart.js shared defaults helper
     ───────────────────────────── */
  function baseGridOptions() {
    return {
      grid: { color: 'rgba(255,255,255,0.04)', drawTicks: false },
      ticks: { color: '#64748b', font: { size: 10 } },
      border: { color: 'rgba(255,255,255,0.06)' }
    };
  }

  /* ─────────────────────────────
     Section 4: Energy Forecast — Next 24 Hours
     ───────────────────────────── */
  function buildForecastChart() {
    var canvas = document.getElementById('energy-forecast-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    var labels = ['12 AM', '', '', '03 AM', '', '', '06 AM', '', '', '09 AM', '', '',
      '12 PM', '', '', '03 PM', '', '', '06 PM', '', '', '09 PM', '', '', '12 AM'];

    var actual = [2.05, 2.35, 2.6, 2.4, 2.55, 2.7, 2.5, 2.65, 2.85, 3.0,
      null, null, null, null, null, null, null, null, null, null, null, null, null, null, null];

    var predicted = [null, null, null, null, null, null, null, null, null, 3.0,
      2.85, 3.15, 3.55, 3.35, 3.65, 4.05, 4.45, 4.6, 4.35, 4.0, 3.7, 3.4, 3.15, 2.9, 2.75];

    var upper = [null, null, null, null, null, null, null, null, null, 3.3,
      3.25, 3.65, 4.15, 4.05, 4.35, 4.75, 5.15, 5.35, 5.05, 4.65, 4.3, 3.95, 3.65, 3.35, 3.2];

    var lower = [null, null, null, null, null, null, null, null, null, 2.7,
      2.45, 2.65, 2.95, 2.7, 2.95, 3.35, 3.75, 3.9, 3.65, 3.35, 3.1, 2.85, 2.65, 2.45, 2.3];

    var ctx = canvas.getContext('2d');

    charts.forecast = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Upper Bound',
            data: upper,
            borderColor: '#d946ef',
            borderDash: [5, 4],
            borderWidth: 1.5,
            pointRadius: 0,
            fill: false,
            tension: 0.35,
            spanGaps: true
          },
          {
            label: 'Lower Bound',
            data: lower,
            borderColor: '#f43f5e',
            borderDash: [5, 4],
            borderWidth: 1.5,
            pointRadius: 0,
            fill: false,
            tension: 0.35,
            spanGaps: true
          },
          {
            label: 'Predicted (LSTM)',
            data: predicted,
            borderColor: '#22d3ee',
            backgroundColor: 'rgba(34,211,238,0.08)',
            borderWidth: 2.5,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointBackgroundColor: '#22d3ee',
            fill: false,
            tension: 0.35,
            spanGaps: true
          },
          {
            label: 'Actual',
            data: actual,
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56,189,248,0.1)',
            borderWidth: 2.5,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointBackgroundColor: '#38bdf8',
            fill: false,
            tension: 0.35,
            spanGaps: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        animation: { duration: 900, easing: 'easeOutQuart' },
        layout: { padding: { bottom: 2 } },
        plugins: {
          legend: { display: false },
          nowMarker: { index: 9 },
          tooltip: {
            backgroundColor: '#0d1321',
            borderColor: 'rgba(255,255,255,0.1)',
            borderWidth: 1,
            titleColor: '#f8fafc',
            bodyColor: '#94a3b8',
            padding: 10,
            displayColors: true,
            boxPadding: 4
          }
        },
        scales: {
          x: baseGridOptions(),
          y: Object.assign(baseGridOptions(), {
            min: 0,
            max: 6,
            ticks: { color: '#64748b', font: { size: 10 }, stepSize: 1 }
          })
        }
      },
      plugins: [nowMarkerPlugin]
    });
  }

  function initForecastToggles() {
    var buttons = document.querySelectorAll('.ai-toggle-btn');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        buttons.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        if (charts.forecast) {
          charts.forecast.update();
        }
      });
    });
  }

  /* ─────────────────────────────
     Section: 7 Day Forecast (bar)
     ───────────────────────────── */
  function build7DayChart() {
    var canvas = document.getElementById('forecast-7day-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = ['30 Jul\nWed', '31 Jul\nThu', '01 Aug\nFri', '02 Aug\nSat', '03 Aug\nSun', '04 Aug\nMon', '05 Aug\nTue'];
    var data = [3.12, 3.28, 3.45, 3.05, 3.61, 3.72, 3.40];

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 160);
    gradient.addColorStop(0, 'rgba(34,211,238,0.9)');
    gradient.addColorStop(1, 'rgba(6,182,212,0.35)');

    charts.day7 = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: gradient,
          borderRadius: 5,
          maxBarThickness: 26
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 900, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0d1321', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
            titleColor: '#f8fafc', bodyColor: '#94a3b8', padding: 8
          },
          datalabels: false
        },
        scales: {
          x: {
            grid: { display: false, drawTicks: false },
            ticks: { color: '#64748b', font: { size: 9 } },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          y: {
            display: true,
            min: 0, max: 10,
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#64748b', font: { size: 9 }, stepSize: 2 },
            border: { display: false }
          }
        }
      }
    });
  }

  /* ─────────────────────────────
     Section: Monthly Forecast (line/area, cyan)
     ───────────────────────────── */
  function buildMonthlyChart() {
    var canvas = document.getElementById('forecast-monthly-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var data = [94.6, 103.8, 112.3, 118.7, 124.5, 130.8];

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 160);
    gradient.addColorStop(0, 'rgba(34,211,238,0.35)');
    gradient.addColorStop(1, 'rgba(34,211,238,0)');

    charts.monthly = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          borderColor: '#22d3ee',
          backgroundColor: gradient,
          borderWidth: 2.5,
          pointRadius: 3,
          pointBackgroundColor: '#0d1321',
          pointBorderColor: '#22d3ee',
          pointBorderWidth: 2,
          pointHoverRadius: 5,
          tension: 0.4,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 900, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0d1321', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
            titleColor: '#f8fafc', bodyColor: '#94a3b8', padding: 8
          }
        },
        scales: {
          x: {
            grid: { display: false, drawTicks: false },
            ticks: { color: '#64748b', font: { size: 9 } },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          y: {
            min: 0, max: 200,
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#64748b', font: { size: 9 }, stepSize: 40 },
            border: { display: false }
          }
        }
      }
    });
  }

  /* ─────────────────────────────
     Section: Predicted Cost (Monthly, purple area)
     ───────────────────────────── */
  function buildCostChart() {
    var canvas = document.getElementById('predicted-cost-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var data = [756, 830, 898, 950, 996, 1046];

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 160);
    gradient.addColorStop(0, 'rgba(168,85,247,0.4)');
    gradient.addColorStop(1, 'rgba(168,85,247,0)');

    charts.cost = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          borderColor: '#a855f7',
          backgroundColor: gradient,
          borderWidth: 2.5,
          pointRadius: 3,
          pointBackgroundColor: '#0d1321',
          pointBorderColor: '#a855f7',
          pointBorderWidth: 2,
          pointHoverRadius: 5,
          tension: 0.4,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 900, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0d1321', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
            titleColor: '#f8fafc', bodyColor: '#94a3b8', padding: 8
          }
        },
        scales: {
          x: {
            grid: { display: false, drawTicks: false },
            ticks: { color: '#64748b', font: { size: 9 } },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          y: {
            min: 0, max: 2000,
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#64748b', font: { size: 9 }, stepSize: 400 },
            border: { display: false }
          }
        }
      }
    });
  }

  /* ─────────────────────────────
     Section: Predicted Peak Load (orange area)
     ───────────────────────────── */
  function buildPeakLoadChart() {
    var canvas = document.getElementById('predicted-peakload-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    var labels = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'];
    var data = [298, 315, 328, 305, 338, 345, 320];

    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 0, 160);
    gradient.addColorStop(0, 'rgba(245,158,11,0.4)');
    gradient.addColorStop(1, 'rgba(245,158,11,0)');

    charts.peakLoad = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          borderColor: '#f59e0b',
          backgroundColor: gradient,
          borderWidth: 2.5,
          pointRadius: 3,
          pointBackgroundColor: '#0d1321',
          pointBorderColor: '#f59e0b',
          pointBorderWidth: 2,
          pointHoverRadius: 5,
          tension: 0.4,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 900, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0d1321', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
            titleColor: '#f8fafc', bodyColor: '#94a3b8', padding: 8
          }
        },
        scales: {
          x: {
            grid: { display: false, drawTicks: false },
            ticks: { color: '#64748b', font: { size: 9 } },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          y: {
            min: 0, max: 500,
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#64748b', font: { size: 9 }, stepSize: 100 },
            border: { display: false }
          }
        }
      }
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
    buildForecastChart();
    build7DayChart();
    buildMonthlyChart();
    buildCostChart();
    buildPeakLoadChart();
  }

  function initAiPrediction() {
    var page = document.getElementById('page-ai-prediction');
    if (!page) return;

    initCounters();
    initBillSparklines();
    initModelBars();
    initFeatureBars();
    initConfidenceGauge();
    initForecastToggles();
    buildAllCharts();
    initialized = true;
  }

  // Rebuild charts each time the AI Prediction page becomes active
  // (canvas sizing is unreliable while a parent is display:none).
  window.addEventListener('pagechange', function (e) {
    if (e.detail && e.detail.page === 'ai-prediction') {
      requestAnimationFrame(function () {
        if (!initialized) {
          initAiPrediction();
        } else {
          buildAllCharts();
        }
      });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.getElementById('page-ai-prediction') &&
        document.getElementById('page-ai-prediction').classList.contains('active')) {
        initAiPrediction();
      }
    });
  } else if (document.getElementById('page-ai-prediction') &&
    document.getElementById('page-ai-prediction').classList.contains('active')) {
    initAiPrediction();
  }
})();
