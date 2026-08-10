/**
 * AI Energy Dashboard - Main Application Logic
 * Clock, notifications, interactions, and dynamic updates
 */

(function() {
  'use strict';

  // Clock & Date
  function updateClock() {
    const now = new Date();

    const timeStr = now.toLocaleTimeString('en-US', {
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    const day = now.getDate();
    const month = now.toLocaleDateString('en-US', { month: 'short' });
    const year = now.getFullYear();
    const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
    const dateStr = `${day} ${month} ${year} | ${weekday}`;

    const timeEl = document.getElementById('clock-time');
    const dateEl = document.getElementById('clock-date');

    if (timeEl) timeEl.textContent = timeStr;
    if (dateEl) dateEl.textContent = dateStr;

    const syncEl = document.getElementById('last-sync');
    if (syncEl) {
      const syncTime = new Date(now.getTime() - 5000);
      const syncStr = syncTime.toLocaleTimeString('en-US', {
        hour12: true,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      syncEl.textContent = syncStr;
    }
  }

  function initNotifications() {
    const btn = document.getElementById('notification-btn');
    if (!btn) return;
    btn.addEventListener('click', function() {
      console.log('Notifications clicked');
    });
  }

  function initDarkMode() {
    const btn = document.getElementById('dark-mode-toggle');
    if (!btn) return;
    btn.addEventListener('click', function() {
      document.body.classList.toggle('light-mode');
    });
  }

  function simulateLiveUpdates() {
    const tempEl = document.getElementById('temperature');
    const humidityEl = document.getElementById('humidity');

    if (tempEl) {
      const baseTemp = 32.6;
      const variation = (Math.random() - 0.5) * 0.4;
      tempEl.textContent = (baseTemp + variation).toFixed(1) + ' °C';
    }

    if (humidityEl) {
      const baseHum = 61;
      const variation = Math.floor((Math.random() - 0.5) * 4);
      humidityEl.textContent = (baseHum + variation) + ' %';
    }
  }

  function init() {
    updateClock();
    setInterval(updateClock, 1000);
    initNotifications();
    initDarkMode();
    setInterval(simulateLiveUpdates, 5000);
    console.log('AI Energy Dashboard initialized');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
