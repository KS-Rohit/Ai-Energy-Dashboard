/**
 * AI Energy Dashboard - Settings Page Logic
 * Self-contained module (mirrors the structure of alerts.js /
 * reports.js). Every query is scoped to #page-settings so
 * nothing outside the Settings page is touched or affected.
 *
 * Centralized settings state is persisted to localStorage under
 * STORAGE_KEY. All bound controls carry a data-key attribute of
 * the form "category.field" (or "category.field.subfield") that
 * maps directly onto the state object, so a future backend/API
 * can replace loadState()/persistState() without touching markup.
 */

(function () {
  'use strict';

  var STORAGE_KEY = 'aiEnergySettings.v1';
  var initialized = false;
  var dirty = false;

  /* ─────────────────────────────
     Default Settings State
     ───────────────────────────── */
  function getDefaults() {
    return {
      general: {
        systemName: 'AI Energy Monitoring System',
        location: 'Chennai, India',
        timezone: 'Asia/Kolkata (IST)',
        dateFormat: 'DD MMM YYYY',
        timeFormat: '12',
        tempUnit: 'C',
        language: 'English',
        refreshInterval: '10',
        autoRefresh: true,
        realtimeData: true
      },
      energy: {
        tariff: 8.00,
        peakTariff: 10.50,
        offPeakTariff: 5.50,
        monthlyBudget: 1500,
        morningPeakStart: '06:00',
        morningPeakEnd: '10:00',
        eveningPeakStart: '18:00',
        eveningPeakEnd: '22:00',
        offPeakStart: '22:00',
        offPeakEnd: '06:00',
        dailyTarget: 5,
        monthlyTarget: 150,
        enableCostCalc: true,
        enableBudgetAlerts: true
      },
      devices: {
        name: 'ESP32-EnergyNode-01',
        samplingRate: '1000 S/s',
        voltageCal: 230.00,
        currentCal: 1.00,
        powerThreshold: 5,
        timeout: 30,
        reconnectAttempts: 5
      },
      alerts: {
        highCurrent: { enabled: true, value: 2.0 },
        highPower: { enabled: true, value: 300 },
        highTemp: { enabled: true, value: 60 },
        lowPF: { enabled: true, value: 0.90 },
        dailyLimit: { enabled: false, value: 5 },
        monthlyCost: { enabled: false, value: 1500 },
        espDisconnect: true,
        cloudFail: true,
        aiAnomaly: true,
        channel: { dashboard: true, email: true, browser: false }
      },
      ai: {
        horizon: '24 hours',
        interval: '1 hour',
        retrainFreq: 'Daily',
        confidence: 80,
        model: 'LSTM v2.1',
        enablePrediction: true,
        enableAnomaly: true,
        enableForecast: true,
        enableCostForecast: true,
        enablePeakLoad: true
      },
      dashboard: {
        landing: 'Live Monitor',
        density: 'comfortable',
        metric: {
          livePower: true, todayEnergy: true, todayCost: true,
          aiPrediction: true, efficiency: true, voltage: true,
          current: true, powerFactor: false
        },
        chartAnim: true,
        liveAnim: true,
        deviceImages: true,
        quickSummary: true,
        systemHealth: true
      },
      storage: {
        retention: '30 Days',
        backupFreq: 'Daily',
        autoBackup: true
      },
      cloud: {
        endpoint: 'https://api.aienergy.cloud/v2',
        apiKey: 'sk_live_9f2c7b31a84de56f0912',
        provider: 'AWS IoT Core',
        syncInterval: 'Real-time',
        autoSync: true
      },
      security: {
        sessionTimeout: '30 minutes',
        autoLogout: true,
        loginNotif: true,
        twoFA: false,
        activityLog: true,
        deviceAuth: true,
        apiAccess: true
      },
      system: {}
    };
  }

  var state = null;

  function getPath(obj, path) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function setPath(obj, path, value) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) {
        cur[parts[i]] = {};
      }
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function loadState() {
    var defaults = getDefaults();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var saved = JSON.parse(raw);
      // shallow-deep merge: defaults provide shape, saved overrides values
      return deepMerge(defaults, saved);
    } catch (e) {
      console.warn('Settings: failed to load saved state, using defaults', e);
      return defaults;
    }
  }

  function deepMerge(base, override) {
    if (typeof override !== 'object' || override === null) return base;
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(override).forEach(function (key) {
      if (typeof base[key] === 'object' && base[key] !== null && !Array.isArray(base[key]) &&
          typeof override[key] === 'object' && override[key] !== null) {
        out[key] = deepMerge(base[key], override[key]);
      } else if (base.hasOwnProperty(key) || true) {
        out[key] = override[key];
      }
    });
    return out;
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.warn('Settings: failed to persist state', e);
      return false;
    }
  }

  /* ─────────────────────────────
     Apply state -> DOM
     ───────────────────────────── */
  function applyStateToDOM(page) {
    page.querySelectorAll('[data-key]').forEach(function (el) {
      var key = el.getAttribute('data-key');
      var val = getPath(state, key);
      if (val === undefined) return;

      if (el.classList.contains('st-segment')) {
        el.querySelectorAll('.st-segment-btn').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-value') === val);
        });
        return;
      }

      if (el.tagName === 'INPUT' && el.type === 'checkbox') {
        el.checked = !!val;
        return;
      }

      if (el.tagName === 'INPUT' && el.type === 'range') {
        el.value = val;
        return;
      }

      if (el.tagName === 'SELECT') {
        el.value = val;
        return;
      }

      // text / number / time / password inputs
      el.value = val;
    });

    // Confidence slider label + fill
    var slider = page.querySelector('#st-confidence-slider');
    var display = page.querySelector('#st-confidence-display');
    if (slider && display) {
      display.textContent = slider.value + '%';
      slider.style.setProperty('--st-slider-fill', pct(slider) + '%');
    }

    // Model cards
    page.querySelectorAll('.st-model-card').forEach(function (card) {
      card.classList.toggle('active', card.getAttribute('data-model') === state.ai.model);
    });
  }

  function pct(rangeEl) {
    var min = parseFloat(rangeEl.min || 0);
    var max = parseFloat(rangeEl.max || 100);
    var val = parseFloat(rangeEl.value);
    if (max === min) return 0;
    return ((val - min) / (max - min)) * 100;
  }

  /* ─────────────────────────────
     Bind DOM -> state (live, on change)
     ───────────────────────────── */
  function markDirty() {
    dirty = true;
    var saveBtn = document.getElementById('st-save-btn');
    if (saveBtn) saveBtn.classList.remove('saved');
  }

  function bindInputs(page) {
    page.querySelectorAll('input[data-key], select[data-key]').forEach(function (el) {
      var evt = (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'range' || el.type === 'time') ? 'change' : 'input';
      el.addEventListener(evt, function () {
        var key = el.getAttribute('data-key');
        var value;
        if (el.type === 'checkbox') {
          value = el.checked;
        } else if (el.type === 'number' || el.type === 'range') {
          value = el.value === '' ? '' : parseFloat(el.value);
        } else {
          value = el.value;
        }
        setPath(state, key, value);
        markDirty();

        if (el.id === 'st-confidence-slider') {
          var display = page.querySelector('#st-confidence-display');
          if (display) display.textContent = el.value + '%';
          el.style.setProperty('--st-slider-fill', pct(el) + '%');
        }
      });
    });

    // Segmented (2-way) toggles
    page.querySelectorAll('.st-segment[data-key]').forEach(function (seg) {
      seg.addEventListener('click', function (e) {
        var btn = e.target.closest('.st-segment-btn');
        if (!btn) return;
        seg.querySelectorAll('.st-segment-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        setPath(state, seg.getAttribute('data-key'), btn.getAttribute('data-value'));
        markDirty();
      });
    });

    // Model selection cards
    page.querySelectorAll('.st-model-card').forEach(function (card) {
      card.addEventListener('click', function () {
        page.querySelectorAll('.st-model-card').forEach(function (c) { c.classList.remove('active'); });
        card.classList.add('active');
        state.ai.model = card.getAttribute('data-model');
        markDirty();
      });
    });
  }

  /* ─────────────────────────────
     Category Navigation
     ───────────────────────────── */
  function initNav(page) {
    var navItems = page.querySelectorAll('.st-nav-item');
    navItems.forEach(function (item) {
      item.addEventListener('click', function () {
        var category = item.getAttribute('data-category');
        navItems.forEach(function (n) { n.classList.remove('active'); });
        item.classList.add('active');
        page.querySelectorAll('.st-panel-group').forEach(function (group) {
          group.classList.toggle('active', group.getAttribute('data-category') === category);
        });
        var contentEl = document.querySelector('.content');
        if (contentEl) contentEl.scrollTop = 0;
      });
    });
  }

  /* ─────────────────────────────
     Toast
     ───────────────────────────── */
  var toastTimer = null;
  function showToast(message) {
    var toast = document.getElementById('st-toast');
    var msgEl = document.getElementById('st-toast-msg');
    if (!toast) return;
    if (msgEl) msgEl.textContent = message;
    toast.classList.add('active');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('active');
    }, 2600);
  }

  /* ─────────────────────────────
     Confirmation Modal
     ───────────────────────────── */
  function confirmAction(opts, onConfirm) {
    var overlay = document.getElementById('st-modal-overlay');
    var titleEl = document.getElementById('st-modal-title');
    var bodyEl = document.getElementById('st-modal-body');
    var confirmBtn = document.getElementById('st-modal-confirm');
    var cancelBtn = document.getElementById('st-modal-cancel');
    var iconEl = document.getElementById('st-modal-icon');
    if (!overlay) return;

    titleEl.textContent = opts.title || 'Are you sure?';
    bodyEl.innerHTML = opts.body || 'This action cannot be undone.';
    confirmBtn.textContent = opts.confirmLabel || 'Confirm';
    confirmBtn.className = 'st-btn ' + (opts.danger === false ? 'st-btn-primary' : 'st-btn-danger');
    iconEl.className = 'st-modal-icon' + (opts.danger === false ? ' blue' : '');

    overlay.classList.add('active');

    function cleanup() {
      overlay.classList.remove('active');
      confirmBtn.removeEventListener('click', onConfirmClick);
      cancelBtn.removeEventListener('click', onCancelClick);
      overlay.removeEventListener('click', onOverlayClick);
    }
    function onConfirmClick() {
      cleanup();
      if (typeof onConfirm === 'function') onConfirm();
    }
    function onCancelClick() { cleanup(); }
    function onOverlayClick(e) { if (e.target === overlay) cleanup(); }

    confirmBtn.addEventListener('click', onConfirmClick);
    cancelBtn.addEventListener('click', onCancelClick);
    overlay.addEventListener('click', onOverlayClick);
  }

  /* ─────────────────────────────
     Save / Reset
     ───────────────────────────── */
  function initSaveReset(page) {
    var saveBtn = page.querySelector('#st-save-btn');
    var resetBtn = page.querySelector('#st-reset-btn');

    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var ok = persistState();
        dirty = false;
        if (ok) {
          saveBtn.classList.add('saved');
          showToast('Settings saved successfully');
          setTimeout(function () { saveBtn.classList.remove('saved'); }, 1800);
        } else {
          showToast('Could not save settings — storage unavailable');
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        confirmAction({
          title: 'Reset to Defaults?',
          body: 'This restores every setting on this page to its <b>factory default</b>. Unsaved changes will be lost.',
          confirmLabel: 'Reset All'
        }, function () {
          state = getDefaults();
          applyStateToDOM(page);
          persistState();
          dirty = false;
          showToast('Settings reset to defaults');
        });
      });
    }
  }

  /* ─────────────────────────────
     API Key Show/Hide
     ───────────────────────────── */
  function initApiKeyToggle(page) {
    var btn = page.querySelector('#st-api-key-toggle');
    var input = page.querySelector('#st-api-key');
    if (!btn || !input) return;
    btn.addEventListener('click', function () {
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  }

  /* ─────────────────────────────
     Calibrate Sensor (simulated process + confirmation state)
     ───────────────────────────── */
  function initCalibrate(page) {
    var btn = page.querySelector('#st-calibrate-btn');
    var label = page.querySelector('#st-calibrate-label');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (btn.classList.contains('processing')) return;
      btn.classList.add('processing');
      label.textContent = 'Calibrating…';
      btn.insertBefore(spinnerEl(), btn.firstChild);
      setTimeout(function () {
        var spin = btn.querySelector('.st-spin');
        if (spin) spin.remove();
        btn.classList.remove('processing');
        label.textContent = 'Calibrated ✓';
        showToast('Sensor calibration complete');
        setTimeout(function () { label.textContent = 'Calibrate Sensor'; }, 2200);
      }, 1800);
    });
  }

  function spinnerEl() {
    var s = document.createElement('span');
    s.className = 'st-spin';
    return s;
  }

  /* ─────────────────────────────
     Retrain Model (simulated process, updates stats on completion)
     ───────────────────────────── */
  function initRetrain(page) {
    var btn = page.querySelector('#st-retrain-btn');
    var label = page.querySelector('#st-retrain-label');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (btn.classList.contains('processing')) return;
      btn.classList.add('processing');
      label.textContent = 'Retraining…';
      btn.insertBefore(spinnerEl(), btn.firstChild);
      setTimeout(function () {
        var spin = btn.querySelector('.st-spin');
        if (spin) spin.remove();
        btn.classList.remove('processing');
        label.textContent = 'Retrain Model';

        var lastTrain = page.querySelector('#st-stat-lasttrain');
        var accuracy = page.querySelector('#st-stat-accuracy');
        var mae = page.querySelector('#st-stat-mae');
        var rmse = page.querySelector('#st-stat-rmse');
        var dataset = page.querySelector('#st-stat-dataset');
        if (lastTrain) lastTrain.textContent = 'Just now';
        if (accuracy) accuracy.textContent = (93 + Math.random() * 3).toFixed(1) + '%';
        if (mae) mae.textContent = (0.03 + Math.random() * 0.03).toFixed(3);
        if (rmse) rmse.textContent = (0.05 + Math.random() * 0.04).toFixed(3);
        if (dataset) dataset.textContent = (18.4 + Math.random()).toFixed(1) + 'K';

        showToast('Model retraining complete');
      }, 2200);
    });
  }

  /* ─────────────────────────────
     Export Data (real frontend export: builds and downloads a file)
     ───────────────────────────── */
  function initExport(page) {
    page.querySelectorAll('.st-export-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var format = chip.getAttribute('data-export');
        var rows = [
          ['timestamp', 'voltage_v', 'current_a', 'power_w', 'energy_kwh'],
          [new Date().toISOString(), '230.4', '1.24', '285.7', '0.048']
        ];
        var filename, blob;

        if (format === 'json') {
          var payload = rows.slice(1).map(function (r) {
            var obj = {};
            rows[0].forEach(function (h, i) { obj[h] = r[i]; });
            return obj;
          });
          blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          filename = 'energy-data-export.json';
        } else {
          var csv = rows.map(function (r) { return r.join(','); }).join('\n');
          blob = new Blob([csv], { type: 'text/csv' });
          filename = format === 'excel' ? 'energy-data-export.csv' : 'energy-data-export.csv';
        }

        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Export started — ' + filename);
      });
    });
  }

  /* ─────────────────────────────
     Clear Historical Data (destructive — confirmation required)
     ───────────────────────────── */
  function initClearData(page) {
    var btn = page.querySelector('#st-clear-data-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      confirmAction({
        title: 'Clear Historical Data?',
        body: 'This permanently deletes all stored readings older than your retention window (<b>2.84 GB</b>). This cannot be undone.',
        confirmLabel: 'Clear Data'
      }, function () {
        showToast('Historical data cleared');
      });
    });
  }

  /* ─────────────────────────────
     System & Maintenance Actions
     ───────────────────────────── */
  var systemActionConfig = {
    'update': { title: 'Check for Updates', processingLabel: 'Checking…', doneLabel: 'Up to date', toast: 'All components are up to date', danger: false },
    'restart-esp32': {
      title: 'Restart ESP32?',
      body: 'The controller will go offline for about 15 seconds while it reboots.',
      confirm: true,
      processingLabel: 'Restarting…', doneLabel: 'Restarted', toast: 'ESP32 restarted successfully'
    },
    'reconnect': { processingLabel: 'Reconnecting…', doneLabel: 'Reconnected', toast: 'All devices reconnected', danger: false },
    'clear-cache': {
      title: 'Clear Local Cache?',
      body: 'Removes cached dashboard data. Live data will reload from the server.',
      confirm: true,
      processingLabel: 'Clearing…', doneLabel: 'Cleared', toast: 'Local cache cleared'
    },
    'refresh': { processingLabel: 'Refreshing…', doneLabel: 'Refreshed', toast: 'System status refreshed', danger: false }
  };

  function runSystemAction(btn, cfg) {
    var labelEl = btn.querySelector('.st-action-label');
    var originalLabel = labelEl.textContent;
    btn.classList.add('processing');
    btn.disabled = true;
    labelEl.textContent = cfg.processingLabel;
    btn.insertBefore(spinnerEl(), btn.firstChild);
    setTimeout(function () {
      var spin = btn.querySelector('.st-spin');
      if (spin) spin.remove();
      btn.classList.remove('processing');
      btn.disabled = false;
      labelEl.textContent = cfg.doneLabel;
      showToast(cfg.toast);
      setTimeout(function () { labelEl.textContent = originalLabel; }, 2200);
    }, 1600);
  }

  function initSystemActions(page) {
    page.querySelectorAll('[data-system-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-system-action');
        var cfg = systemActionConfig[key];
        if (!cfg) return;

        if (cfg.confirm) {
          confirmAction({
            title: cfg.title,
            body: cfg.body,
            confirmLabel: 'Continue',
            danger: cfg.danger !== false
          }, function () { runSystemAction(btn, cfg); });
        } else {
          runSystemAction(btn, cfg);
        }
      });
    });
  }

  /* ─────────────────────────────
     Device "Configure" buttons — scroll to calibration panel
     ───────────────────────────── */
  function initDeviceConfigure(page) {
    page.querySelectorAll('[data-action="configure"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = page.querySelector('.st-grid.cols-4');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  /* ─────────────────────────────
     Init
     ───────────────────────────── */
  function initSettings() {
    var page = document.getElementById('page-settings');
    if (!page) return;

    state = loadState();
    applyStateToDOM(page);
    bindInputs(page);
    initNav(page);
    initSaveReset(page);
    initApiKeyToggle(page);
    initCalibrate(page);
    initRetrain(page);
    initExport(page);
    initClearData(page);
    initSystemActions(page);
    initDeviceConfigure(page);

    initialized = true;
  }

  window.addEventListener('pagechange', function (e) {
    if (e.detail && e.detail.page === 'settings' && !initialized) {
      requestAnimationFrame(initSettings);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.getElementById('page-settings') &&
        document.getElementById('page-settings').classList.contains('active')) {
        initSettings();
      }
    });
  } else if (document.getElementById('page-settings') &&
    document.getElementById('page-settings').classList.contains('active')) {
    initSettings();
  }
})();
