/**
 * AI Energy Dashboard - Live Monitor Page Logic
 * Animated counters, sparklines, arc gauges, and real-time trends chart
 */

(function () {
  'use strict';

  var trendsChart = null;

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

  /* ─────────────────────────────
     Animated Counters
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
    var counters = document.querySelectorAll('.kpi-number[data-target]');
    counters.forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-target'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      animateCounter(el, target, decimals);
    });
  }

  /* ─────────────────────────────
     Sparklines (inline SVG path build)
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
    var height = 34;
    var paths = buildSparkPath(values, width, height);
    var gradId = 'spark-grad-' + Math.random().toString(36).slice(2, 8);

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
    var sparks = document.querySelectorAll('.kpi-sparkline[data-base]');
    sparks.forEach(function (svgEl) {
      var base = parseFloat(svgEl.getAttribute('data-base'));
      var variance = parseFloat(svgEl.getAttribute('data-variance'));
      var values = genSeries(base, variance, 16);
      renderSparkline(svgEl, values);
    });
  }

  /* ─────────────────────────────
     Arc Gauges (Power Quality trio + Efficiency + Predicted ring)
     ───────────────────────────── */
  function setArcGauge(fillEl, fraction) {
    if (!fillEl) return;
    var circumference = parseFloat(fillEl.getAttribute('data-circumference'));
    var offset = circumference * (1 - Math.max(0, Math.min(1, fraction)));
    requestAnimationFrame(function () {
      fillEl.style.strokeDashoffset = offset;
    });
  }

  function initArcGauges() {
    document.querySelectorAll('[data-gauge-fraction]').forEach(function (el) {
      var fraction = parseFloat(el.getAttribute('data-gauge-fraction'));
      setArcGauge(el, fraction);
    });
  }

  /* ─────────────────────────────
     240° Polar Arc Gauges (Live Power Quality trio)
     ───────────────────────────── */
  function polarPoint(cx, cy, r, angleDeg) {
    var rad = (Math.PI / 180) * angleDeg;
    return {
      x: cx + r * Math.sin(rad),
      y: cy - r * Math.cos(rad)
    };
  }

  function describeArc(cx, cy, r, startAngle, endAngle) {
    var start = polarPoint(cx, cy, r, startAngle);
    var end = polarPoint(cx, cy, r, endAngle);
    var largeArcFlag = (endAngle - startAngle) > 180 ? 1 : 0;
    return [
      'M', start.x.toFixed(2), start.y.toFixed(2),
      'A', r, r, 0, largeArcFlag, 1, end.x.toFixed(2), end.y.toFixed(2)
    ].join(' ');
  }

  function renderPolarGauge(wrapEl) {
    var svg = wrapEl.querySelector('svg');
    if (!svg) return;
    var min = parseFloat(wrapEl.getAttribute('data-min'));
    var max = parseFloat(wrapEl.getAttribute('data-max'));
    var value = parseFloat(wrapEl.getAttribute('data-value'));
    var fraction = Math.max(0, Math.min(1, (value - min) / (max - min)));

    var cx = 66, cy = 78, r = 52;
    var startAngle = 240;
    var sweep = 240;
    var endAngle = startAngle + sweep;
    var valueEndAngle = startAngle + sweep * fraction;

    var trackPath = describeArc(cx, cy, r, startAngle, endAngle);
    var fillPath = describeArc(cx, cy, r, startAngle, valueEndAngle);

    svg.setAttribute('viewBox', '0 0 132 100');
    svg.innerHTML =
      '<path class="arc-track" d="' + trackPath + '"/>' +
      '<path class="arc-fill" d="' + fillPath + '"/>';
  }

  function initPolarGauges() {
    document.querySelectorAll('.arc-gauge-svg-wrap[data-value]').forEach(renderPolarGauge);
  }

  /* ─────────────────────────────
     Real-Time Trends Chart (Chart.js)
     ───────────────────────────── */
  function timeLabelsBack(count, stepSeconds) {
    var labels = [];
    var now = new Date();
    for (var i = count - 1; i >= 0; i--) {
      var t = new Date(now.getTime() - i * stepSeconds * 1000);
      labels.push(t.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit' }));
    }
    return labels;
  }

  function buildTrendsChart() {
    var canvas = document.getElementById('trends-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    var pointCount = 24;
    var labels = timeLabelsBack(pointCount, 15);
    var voltageData = genSeries(230, 8, pointCount);
    var currentData = genSeries(4.6, 1.2, pointCount);
    var powerData = genSeries(1000, 60, pointCount);

    var ctx = canvas.getContext('2d');

    trendsChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Voltage (V)',
            data: voltageData,
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.08)',
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.35,
            fill: true,
            yAxisID: 'yVoltage'
          },
          {
            label: 'Current (A)',
            data: currentData,
            borderColor: '#22c55e',
            backgroundColor: 'rgba(34,197,94,0.06)',
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.35,
            fill: false,
            yAxisID: 'yCurrent'
          },
          {
            label: 'Power (W)',
            data: powerData,
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245,158,11,0.06)',
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.35,
            fill: false,
            yAxisID: 'yPower'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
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
            displayColors: true,
            boxPadding: 4
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255,255,255,0.04)', drawTicks: false },
            ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 6 },
            border: { color: 'rgba(255,255,255,0.06)' }
          },
          yVoltage: {
            position: 'left',
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#3b82f6', font: { size: 10 } },
            border: { display: false },
            title: { display: false }
          },
          yCurrent: {
            position: 'right',
            grid: { display: false },
            ticks: { color: '#22c55e', font: { size: 10 } },
            border: { display: false }
          },
          yPower: {
            position: 'right',
            grid: { display: false },
            ticks: { color: '#f59e0b', font: { size: 10 } },
            border: { display: false },
            display: false
          }
        }
      }
    });
  }

  function initTrendToggles() {
    var buttons = document.querySelectorAll('.trend-toggle-btn');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        buttons.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        if (trendsChart) {
          var pointCount = 24;
          trendsChart.data.datasets[0].data = genSeries(230, 8, pointCount);
          trendsChart.data.datasets[1].data = genSeries(4.6, 1.2, pointCount);
          trendsChart.data.datasets[2].data = genSeries(1000, 60, pointCount);
          trendsChart.update();
        }
      });
    });
  }

  /* ─────────────────────────────
     Live micro-updates (sparkline redraw + gauge nudge)
     ───────────────────────────── */
  function liveNudge() {
    document.querySelectorAll('.kpi-sparkline[data-base]').forEach(function (svgEl) {
      var base = parseFloat(svgEl.getAttribute('data-base'));
      var variance = parseFloat(svgEl.getAttribute('data-variance'));
      var values = genSeries(base, variance, 16);
      renderSparkline(svgEl, values);
    });
  }

  /* ─────────────────────────────
     Init
     ───────────────────────────── */
  function initLiveMonitor() {
    var page = document.getElementById('page-live-monitor');
    if (!page) return;

    initCounters();
    initSparklines();
    initArcGauges();
    initPolarGauges();
    initTrendToggles();
    buildTrendsChart();

    setInterval(liveNudge, 6000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLiveMonitor);
  } else {
    initLiveMonitor();
  }
})();
