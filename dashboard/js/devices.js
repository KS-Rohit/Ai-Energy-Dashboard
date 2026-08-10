/**
 * AI Energy Dashboard - Devices Page Logic
 * KPI counters, progress bar fills, and lightweight interactions.
 * Self-contained: only touches elements inside #page-devices.
 */

(function () {
  'use strict';

  var initialized = false;

  /* ─────────────────────────────
     Animated Counters
     ───────────────────────────── */
  function animateCounter(el, target, decimals, duration) {
    if (!el) return;
    var start = 0;
    var startTime = null;
    decimals = decimals || 0;
    duration = duration || 1200;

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

  function initCounters(page) {
    page.querySelectorAll('.dv-kpi-number[data-target]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-target'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      animateCounter(el, target, decimals);
    });
  }

  /* ─────────────────────────────
     Progress / Health Bar Fills
     ───────────────────────────── */
  function initBars(page) {
    requestAnimationFrame(function () {
      page.querySelectorAll('.dv-progress-fill[data-value]').forEach(function (el) {
        var val = parseFloat(el.getAttribute('data-value')) || 0;
        el.style.width = val + '%';
      });
      page.querySelectorAll('.dv-health-bar-fill[data-value]').forEach(function (el) {
        var val = parseFloat(el.getAttribute('data-value')) || 0;
        el.style.width = val + '%';
      });
    });
  }

  /* ─────────────────────────────
     Interactions
     ───────────────────────────── */
  function initInteractions(page) {
    var addBtn = page.querySelector('#dv-add-device-btn');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        console.log('Add New Device clicked');
      });
    }

    page.querySelectorAll('.dv-future-add').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        console.log('Add future device:', btn.closest('.dv-future-card').dataset.device);
      });
    });

    page.querySelectorAll('.dv-menu-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        console.log('Device menu clicked');
      });
    });
  }

  /* ─────────────────────────────
     Init
     ───────────────────────────── */
  function initDevices() {
    var page = document.getElementById('page-devices');
    if (!page) return;

    initCounters(page);
    initBars(page);
    if (!initialized) {
      initInteractions(page);
    }
    initialized = true;
  }

  window.addEventListener('pagechange', function (e) {
    if (e.detail && e.detail.page === 'devices') {
      requestAnimationFrame(initDevices);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      var page = document.getElementById('page-devices');
      if (page && page.classList.contains('active')) {
        initDevices();
      }
    });
  } else {
    var page = document.getElementById('page-devices');
    if (page && page.classList.contains('active')) {
      initDevices();
    }
  }
})();
