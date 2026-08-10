/**
 * AI Energy Dashboard - Profile Page Logic
 * Self-contained module (mirrors the structure of settings.js /
 * alerts.js). Every query is scoped to #page-profile so nothing
 * outside the Profile page is touched or affected.
 *
 * Two storage layers:
 *  - SETTINGS_KEY ('aiEnergySettings.v1'): the SAME centralized
 *    key Settings already owns. Energy tariff/targets, AI model /
 *    prediction toggles, Dashboard landing/density/animation prefs
 *    and Device sampling rate are read from and written back to
 *    this single object, so Profile and Settings never maintain
 *    two independent copies of the same configuration.
 *  - PROFILE_KEY ('aiEnergyProfile.v1'): data that belongs to the
 *    Profile page only (personal info, security/session demo
 *    state, notification toggles, device-monitoring toggles,
 *    report preferences, privacy retention).
 */

(function () {
  'use strict';

  var SETTINGS_KEY = 'aiEnergySettings.v1';
  var PROFILE_KEY = 'aiEnergyProfile.v1';
  var initialized = false;

  /* ─────────────────────────────
     Path helpers (shared shape with settings.js)
     ───────────────────────────── */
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

  /* ─────────────────────────────
     Shared Settings bridge (energy / ai / dashboard / devices)
     ───────────────────────────── */
  var SHARED_DEFAULTS = {
    'energy.tariff': 8.00,
    'energy.monthlyBudget': 1500,
    'energy.dailyTarget': 5,
    'energy.monthlyTarget': 150,
    'ai.model': 'LSTM v2.1',
    'ai.horizon': '24 hours',
    'ai.enablePrediction': true,
    'ai.enableAnomaly': true,
    'ai.enablePeakLoad': true,
    'ai.enableForecast': true,
    'ai.enableCostForecast': true,
    'dashboard.landing': 'Live Monitor',
    'dashboard.density': 'comfortable',
    'dashboard.chartAnim': true,
    'dashboard.liveAnim': true,
    'general.refreshInterval': '10',
    'general.autoRefresh': true,
    'devices.samplingRate': '1000 S/s'
  };

  function loadRawSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      console.warn('Profile: failed to read shared settings', e);
      return {};
    }
  }

  function saveRawSettings(obj) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(obj));
      return true;
    } catch (e) {
      console.warn('Profile: failed to persist shared settings', e);
      return false;
    }
  }

  function getShared(path) {
    var raw = loadRawSettings();
    var val = getPath(raw, path);
    return val === undefined ? SHARED_DEFAULTS[path] : val;
  }

  // Update one or more shared paths in a single read-modify-write so
  // unrelated Settings fields (security, cloud, storage, alerts…) are
  // never clobbered.
  function setShared(pathValueMap) {
    var raw = loadRawSettings();
    Object.keys(pathValueMap).forEach(function (path) {
      setPath(raw, path, pathValueMap[path]);
    });
    return saveRawSettings(raw);
  }

  /* ─────────────────────────────
     Profile-only state
     ───────────────────────────── */
  function getProfileDefaults() {
    return {
      personal: {
        fullName: 'Rohit K S',
        role: 'System Administrator',
        accountType: 'Administrator',
        location: 'Chennai, India',
        email: 'rohit.ks@aienergy.io',
        phone: '+91 98765 43210',
        timezone: 'Asia/Kolkata (IST)',
        language: 'English',
        dateFormat: 'DD MMM YYYY'
      },
      security: {
        twoFA: false,
        passwordLastChanged: '12 Jul 2025'
      },
      sessions: {
        s2: { revoked: false },
        s3: { revoked: false }
      },
      activity: {
        lastProfileUpdate: null,
        lastPasswordChange: '12 Jul 2025'
      },
      notifications: {
        critical: true, warning: true, info: true, resolved: false,
        highUsage: true, dailyTarget: true, unusual: true, peak: true, efficiency: false,
        aiUpdates: true, aiAnomaly: true, aiSavings: true
      },
      device: {
        autoDiscovery: true, offlineDetection: true, sensorFailure: true, health: true, autoNaming: false
      },
      report: {
        defaultReport: 'Daily',
        autoDaily: false, autoWeekly: true, autoMonthly: true, autoYearly: false,
        exportFormats: { pdf: true, excel: true, csv: false }
      },
      privacy: { retention: '30 Days' }
    };
  }

  function deepMerge(base, override) {
    if (typeof override !== 'object' || override === null) return base;
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(override).forEach(function (key) {
      if (typeof base[key] === 'object' && base[key] !== null && !Array.isArray(base[key]) &&
          typeof override[key] === 'object' && override[key] !== null) {
        out[key] = deepMerge(base[key], override[key]);
      } else {
        out[key] = override[key];
      }
    });
    return out;
  }

  var state = null;

  function loadProfileState() {
    var defaults = getProfileDefaults();
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return defaults;
      return deepMerge(defaults, JSON.parse(raw));
    } catch (e) {
      console.warn('Profile: failed to load saved state, using defaults', e);
      return defaults;
    }
  }

  function persistProfileState() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.warn('Profile: failed to persist state', e);
      return false;
    }
  }

  /* ─────────────────────────────
     Toast (own instance, scoped to Profile)
     ───────────────────────────── */
  var toastTimer = null;
  function showToast(message) {
    var toast = document.getElementById('pf-toast');
    var msgEl = document.getElementById('pf-toast-msg');
    if (!toast) return;
    if (msgEl) msgEl.textContent = message;
    toast.classList.add('active');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('active'); }, 2600);
  }

  /* ─────────────────────────────
     Confirmation Modal (own instance)
     ───────────────────────────── */
  function confirmAction(opts, onConfirm) {
    var overlay = document.getElementById('pf-modal-overlay');
    var titleEl = document.getElementById('pf-modal-title');
    var bodyEl = document.getElementById('pf-modal-body');
    var confirmBtn = document.getElementById('pf-modal-confirm');
    var cancelBtn = document.getElementById('pf-modal-cancel');
    var iconEl = document.getElementById('pf-modal-icon');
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
    function onConfirmClick() { cleanup(); if (typeof onConfirm === 'function') onConfirm(); }
    function onCancelClick() { cleanup(); }
    function onOverlayClick(e) { if (e.target === overlay) cleanup(); }

    confirmBtn.addEventListener('click', onConfirmClick);
    cancelBtn.addEventListener('click', onCancelClick);
    overlay.addEventListener('click', onOverlayClick);
  }

  function nowStamp() {
    var d = new Date();
    return 'Today, ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
  }
  function todayDate() {
    var d = new Date();
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, ' ');
  }

  /* ─────────────────────────────
     Apply state -> DOM
     ───────────────────────────── */
  function applyStateToDOM(page) {
    var p = state.personal;

    // Identity
    setText(page, '#pf-view-name', p.fullName);
    setText(page, '#pf-view-role', p.role);
    setText(page, '#pf-view-account-type', p.accountType);
    setText(page, '#pf-view-location', p.location);
    var avatarEl = page.querySelector('#pf-avatar-initials');
    if (avatarEl) avatarEl.textContent = initials(p.fullName);

    // Personal information view
    setText(page, '#pf-p-name', p.fullName);
    setText(page, '#pf-p-email', p.email);
    setText(page, '#pf-p-phone', p.phone);
    setText(page, '#pf-p-location', p.location);
    setText(page, '#pf-p-timezone', p.timezone);
    setText(page, '#pf-p-language', p.language);
    setText(page, '#pf-p-dateformat', p.dateFormat);

    // Security
    var pwLastChanged = page.querySelector('#pf-pw-last-changed');
    if (pwLastChanged) pwLastChanged.textContent = state.security.passwordLastChanged;
    set2FADisplay(page);

    // Sessions
    Object.keys(state.sessions).forEach(function (id) {
      var row = page.querySelector('.profile-session-row[data-session-id="' + id + '"]');
      if (row && state.sessions[id].revoked) row.classList.add('revoked');
    });

    // Dashboard preferences (shared)
    var landing = getShared('dashboard.landing');
    page.querySelectorAll('.profile-landing-option').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-landing') === landing);
    });
    var density = getShared('dashboard.density');
    page.querySelectorAll('.profile-density-option').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-density') === density);
    });
    setChecked(page, '#pf-toggle-realtime-refresh', getShared('general.autoRefresh'));
    setChecked(page, '#pf-toggle-chart-anim', getShared('dashboard.chartAnim'));
    setChecked(page, '#pf-toggle-live-anim', getShared('dashboard.liveAnim'));
    setValue(page, '#pf-refresh-interval', String(getShared('general.refreshInterval')));

    // Energy (shared)
    setValue(page, '#pf-energy-tariff', getShared('energy.tariff'));
    setValue(page, '#pf-energy-budget', getShared('energy.monthlyBudget'));
    setValue(page, '#pf-energy-daily-target', getShared('energy.dailyTarget'));
    setValue(page, '#pf-energy-monthly-target', getShared('energy.monthlyTarget'));

    // AI (shared)
    setValue(page, '#pf-ai-model', getShared('ai.model'));
    setValue(page, '#pf-ai-horizon', getShared('ai.horizon'));
    setChecked(page, '#pf-ai-recommendations', getShared('ai.enablePrediction'));
    setChecked(page, '#pf-ai-anomaly', getShared('ai.enableAnomaly'));
    setChecked(page, '#pf-ai-peak-load', getShared('ai.enablePeakLoad'));
    setChecked(page, '#pf-ai-forecast', getShared('ai.enableForecast'));
    setChecked(page, '#pf-ai-cost-forecast', getShared('ai.enableCostForecast'));

    // Notifications (profile-only)
    var n = state.notifications;
    setChecked(page, '#pf-notif-critical', n.critical);
    setChecked(page, '#pf-notif-warning', n.warning);
    setChecked(page, '#pf-notif-info', n.info);
    setChecked(page, '#pf-notif-resolved', n.resolved);
    setChecked(page, '#pf-notif-high-usage', n.highUsage);
    setChecked(page, '#pf-notif-daily-target', n.dailyTarget);
    setChecked(page, '#pf-notif-unusual', n.unusual);
    setChecked(page, '#pf-notif-peak', n.peak);
    setChecked(page, '#pf-notif-efficiency', n.efficiency);
    setChecked(page, '#pf-notif-ai-updates', n.aiUpdates);
    setChecked(page, '#pf-notif-ai-anomaly', n.aiAnomaly);
    setChecked(page, '#pf-notif-ai-savings', n.aiSavings);

    // Device monitoring (profile-only + shared sampling rate)
    var d = state.device;
    setChecked(page, '#pf-dev-auto-discovery', d.autoDiscovery);
    setChecked(page, '#pf-dev-offline-detection', d.offlineDetection);
    setChecked(page, '#pf-dev-sensor-failure', d.sensorFailure);
    setChecked(page, '#pf-dev-health', d.health);
    setChecked(page, '#pf-dev-auto-naming', d.autoNaming);
    setValue(page, '#pf-dev-sampling-rate', getShared('devices.samplingRate'));

    // Report settings (profile-only)
    var r = state.report;
    setValue(page, '#pf-report-default', r.defaultReport);
    setChecked(page, '#pf-report-auto-daily', r.autoDaily);
    setChecked(page, '#pf-report-auto-weekly', r.autoWeekly);
    setChecked(page, '#pf-report-auto-monthly', r.autoMonthly);
    setChecked(page, '#pf-report-auto-yearly', r.autoYearly);
    page.querySelectorAll('#pf-export-formats .st-export-chip').forEach(function (chip) {
      var fmt = chip.getAttribute('data-format');
      chip.classList.toggle('active', !!r.exportFormats[fmt]);
    });

    // Privacy
    setValue(page, '#pf-privacy-retention', state.privacy.retention);

    // Account activity
    setText(page, '#pf-activity-password', state.activity.lastPasswordChange);
    setText(page, '#pf-activity-profile-update', state.activity.lastProfileUpdate || '—');
  }

  function setText(page, sel, val) { var el = page.querySelector(sel); if (el) el.textContent = val; }
  function setValue(page, sel, val) { var el = page.querySelector(sel); if (el && val !== undefined) el.value = val; }
  function setChecked(page, sel, val) { var el = page.querySelector(sel); if (el) el.checked = !!val; }
  function initials(name) {
    if (!name) return '?';
    var parts = name.trim().split(/\s+/);
    var a = parts[0] ? parts[0][0] : '';
    var b = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (a + b).toUpperCase();
  }

  function set2FADisplay(page) {
    var chip = page.querySelector('#pf-status-2fa');
    var sub = page.querySelector('#pf-2fa-sub');
    var toggle = page.querySelector('#pf-2fa-toggle');
    var enabled = state.security.twoFA;
    if (toggle) toggle.checked = enabled;
    if (chip) {
      chip.innerHTML = enabled
        ? '<span class="status-dot green pulse"></span> Enabled'
        : '<span class="status-dot red"></span> Disabled';
    }
    if (sub) {
      sub.textContent = enabled
        ? 'Enabled — an extra verification step is required at login'
        : 'Not enabled — your account relies on password only';
    }
  }

  /* ─────────────────────────────
     Identity Edit (header Edit Profile)
     ───────────────────────────── */
  function initIdentityEdit(page) {
    var card = page.querySelector('#pf-identity-card');
    var editBtn = page.querySelector('#pf-edit-profile-btn');
    var cancelBtn = page.querySelector('#pf-identity-cancel');
    var saveBtn = page.querySelector('#pf-identity-save');
    var errorEl = page.querySelector('#pf-identity-error');
    var successEl = page.querySelector('#pf-identity-success');
    if (!card || !editBtn) return;

    editBtn.addEventListener('click', function () {
      page.querySelector('#pf-edit-name').value = state.personal.fullName;
      page.querySelector('#pf-edit-role').value = state.personal.role;
      page.querySelector('#pf-edit-location').value = state.personal.location;
      page.querySelector('#pf-edit-account-type').value = state.personal.accountType;
      errorEl.classList.remove('show');
      successEl.classList.remove('show');
      card.classList.add('editing');
    });

    cancelBtn.addEventListener('click', function () {
      card.classList.remove('editing');
      errorEl.classList.remove('show');
    });

    saveBtn.addEventListener('click', function () {
      var name = page.querySelector('#pf-edit-name').value.trim();
      if (!name) {
        errorEl.textContent = 'Full name cannot be empty.';
        errorEl.classList.add('show');
        return;
      }
      errorEl.classList.remove('show');
      state.personal.fullName = name;
      state.personal.role = page.querySelector('#pf-edit-role').value.trim() || state.personal.role;
      state.personal.location = page.querySelector('#pf-edit-location').value.trim() || state.personal.location;
      state.personal.accountType = page.querySelector('#pf-edit-account-type').value;
      state.activity.lastProfileUpdate = nowStamp();
      persistProfileState();
      applyStateToDOM(page);
      card.classList.remove('editing');
      successEl.classList.add('show');
      showToast('Profile updated successfully');
      setTimeout(function () { successEl.classList.remove('show'); }, 2400);
    });
  }

  /* ─────────────────────────────
     Personal Information Edit
     ───────────────────────────── */
  function initPersonalEdit(page) {
    var viewEl = page.querySelector('#pf-personal-view');
    var editEl = page.querySelector('#pf-personal-edit');
    var editBtn = page.querySelector('#pf-personal-edit-btn');
    var cancelBtn = page.querySelector('#pf-personal-cancel');
    var saveBtn = page.querySelector('#pf-personal-save');
    var errorEl = page.querySelector('#pf-personal-error');
    var successEl = page.querySelector('#pf-personal-success');
    if (!editBtn) return;

    function enterEdit() {
      var p = state.personal;
      page.querySelector('#pf-pe-name').value = p.fullName;
      page.querySelector('#pf-pe-email').value = p.email;
      page.querySelector('#pf-pe-phone').value = p.phone;
      page.querySelector('#pf-pe-location').value = p.location;
      page.querySelector('#pf-pe-timezone').value = p.timezone;
      page.querySelector('#pf-pe-language').value = p.language;
      page.querySelector('#pf-pe-dateformat').value = p.dateFormat;
      errorEl.classList.remove('show');
      successEl.classList.remove('show');
      viewEl.classList.add('profile-editing-only');
      viewEl.classList.remove('profile-view-only');
      editEl.classList.add('profile-view-only');
      editEl.classList.remove('profile-editing-only');
    }
    function exitEdit() {
      viewEl.classList.remove('profile-editing-only');
      viewEl.classList.add('profile-view-only');
      editEl.classList.remove('profile-view-only');
      editEl.classList.add('profile-editing-only');
    }

    editBtn.addEventListener('click', enterEdit);
    cancelBtn.addEventListener('click', exitEdit);

    saveBtn.addEventListener('click', function () {
      var name = page.querySelector('#pf-pe-name').value.trim();
      var email = page.querySelector('#pf-pe-email').value.trim();
      var phone = page.querySelector('#pf-pe-phone').value.trim();
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      if (!name || !phone) {
        errorEl.textContent = 'Full name and phone number are required.';
        errorEl.classList.add('show');
        return;
      }
      if (!emailOk) {
        errorEl.textContent = 'Please enter a valid email address.';
        errorEl.classList.add('show');
        return;
      }
      errorEl.classList.remove('show');

      state.personal.fullName = name;
      state.personal.email = email;
      state.personal.phone = phone;
      state.personal.location = page.querySelector('#pf-pe-location').value.trim() || state.personal.location;
      state.personal.timezone = page.querySelector('#pf-pe-timezone').value;
      state.personal.language = page.querySelector('#pf-pe-language').value;
      state.personal.dateFormat = page.querySelector('#pf-pe-dateformat').value;
      state.activity.lastProfileUpdate = nowStamp();

      persistProfileState();
      applyStateToDOM(page);
      exitEdit();
      successEl.classList.add('show');
      showToast('Personal information updated successfully');
      setTimeout(function () { successEl.classList.remove('show'); }, 2400);
    });
  }

  /* ─────────────────────────────
     Change Password Modal
     ───────────────────────────── */
  function initPasswordModal(page) {
    var openBtn = page.querySelector('#pf-change-password-btn');
    var overlay = page.querySelector('#pf-password-modal');
    var cancelBtn = page.querySelector('#pf-pw-cancel');
    var submitBtn = page.querySelector('#pf-pw-submit');
    var errorEl = page.querySelector('#pf-pw-error');
    var currentInput = page.querySelector('#pf-pw-current');
    var newInput = page.querySelector('#pf-pw-new');
    var confirmInput = page.querySelector('#pf-pw-confirm');
    if (!openBtn || !overlay) return;

    function reqState() {
      var newVal = newInput.value;
      var confirmVal = confirmInput.value;
      return {
        length: newVal.length >= 8,
        upper: /[A-Z]/.test(newVal),
        number: /[0-9]/.test(newVal),
        match: newVal.length > 0 && newVal === confirmVal
      };
    }

    function refreshReqs() {
      var r = reqState();
      Object.keys(r).forEach(function (key) {
        var el = page.querySelector('.profile-pw-req[data-req="' + key + '"]');
        if (el) el.classList.toggle('met', r[key]);
      });
      return r;
    }

    function openModal() {
      currentInput.value = '';
      newInput.value = '';
      confirmInput.value = '';
      errorEl.classList.remove('show');
      refreshReqs();
      overlay.classList.add('active');
    }
    function closeModal() { overlay.classList.remove('active'); }

    openBtn.addEventListener('click', openModal);
    cancelBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });
    [newInput, confirmInput].forEach(function (el) { el.addEventListener('input', refreshReqs); });

    submitBtn.addEventListener('click', function () {
      if (!currentInput.value || !newInput.value || !confirmInput.value) {
        errorEl.textContent = 'All fields are required.';
        errorEl.classList.add('show');
        return;
      }
      var r = refreshReqs();
      if (newInput.value !== confirmInput.value) {
        errorEl.textContent = 'New password and confirmation do not match.';
        errorEl.classList.add('show');
        return;
      }
      if (!r.length || !r.upper || !r.number) {
        errorEl.textContent = 'Password does not meet the minimum requirements.';
        errorEl.classList.add('show');
        return;
      }
      errorEl.classList.remove('show');

      state.security.passwordLastChanged = todayDate();
      state.activity.lastPasswordChange = state.security.passwordLastChanged;
      persistProfileState();
      applyStateToDOM(page);
      prependTimelineEvent(page, {
        title: 'Password Changed',
        time: 'Just now',
        desc: 'Changed from account security settings',
        dot: 'purple',
        icon: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
      });
      closeModal();
      showToast('Password updated successfully');
    });
  }

  /* ─────────────────────────────
     Manage 2FA
     ───────────────────────────── */
  function init2FA(page) {
    var toggle = page.querySelector('#pf-2fa-toggle');
    if (!toggle) return;
    toggle.addEventListener('change', function () {
      state.security.twoFA = toggle.checked;
      persistProfileState();
      set2FADisplay(page);
      showToast(toggle.checked ? 'Two-factor authentication enabled' : 'Two-factor authentication disabled');
      if (toggle.checked) {
        prependTimelineEvent(page, {
          title: 'Two-Factor Authentication Enabled',
          time: 'Just now',
          desc: 'Configuration state updated',
          dot: '',
          icon: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'
        });
      }
    });
  }

  /* ─────────────────────────────
     Security Timeline helper
     ───────────────────────────── */
  function prependTimelineEvent(page, evt) {
    var timeline = page.querySelector('#pf-security-timeline');
    if (!timeline) return;
    var item = document.createElement('div');
    item.className = 'profile-timeline-item';
    item.innerHTML =
      '<div class="profile-timeline-rail"><div class="profile-timeline-dot' + (evt.dot ? ' ' + evt.dot : '') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + evt.icon + '</svg></div></div>' +
      '<div class="profile-timeline-body"><div class="profile-timeline-top"><div class="profile-timeline-title">' + evt.title + '</div><div class="profile-timeline-time">' + evt.time + '</div></div><div class="profile-timeline-desc">' + evt.desc + '</div></div>';
    timeline.insertBefore(item, timeline.firstChild);
  }

  /* ─────────────────────────────
     Active Sessions — Revoke
     ───────────────────────────── */
  function initSessions(page) {
    page.querySelectorAll('.pf-revoke-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var row = btn.closest('.profile-session-row');
        var id = row.getAttribute('data-session-id');
        var deviceName = row.querySelector('.profile-session-device').textContent;
        confirmAction({
          title: 'Revoke this session?',
          body: '<b>' + deviceName + '</b> will be signed out immediately.',
          confirmLabel: 'Revoke Session'
        }, function () {
          if (!state.sessions[id]) state.sessions[id] = {};
          state.sessions[id].revoked = true;
          persistProfileState();
          row.classList.add('revoked');
          showToast('Session revoked');
        });
      });
    });
  }

  /* ─────────────────────────────
     Dashboard Preferences (shared)
     ───────────────────────────── */
  function initDashboardPrefs(page) {
    page.querySelectorAll('.profile-landing-option').forEach(function (el) {
      el.addEventListener('click', function () {
        page.querySelectorAll('.profile-landing-option').forEach(function (o) { o.classList.remove('active'); });
        el.classList.add('active');
        setShared({ 'dashboard.landing': el.getAttribute('data-landing') });
        showToast('Default landing page set to ' + el.getAttribute('data-landing'));
      });
    });

    page.querySelectorAll('.profile-density-option').forEach(function (el) {
      el.addEventListener('click', function () {
        page.querySelectorAll('.profile-density-option').forEach(function (o) { o.classList.remove('active'); });
        el.classList.add('active');
        setShared({ 'dashboard.density': el.getAttribute('data-density') });
        showToast('Dashboard density set to ' + el.querySelector('.profile-density-option-name').textContent);
      });
    });

    bindShared(page, '#pf-refresh-interval', 'general.refreshInterval', 'select');
    bindShared(page, '#pf-toggle-realtime-refresh', 'general.autoRefresh', 'checkbox');
    bindShared(page, '#pf-toggle-chart-anim', 'dashboard.chartAnim', 'checkbox');
    bindShared(page, '#pf-toggle-live-anim', 'dashboard.liveAnim', 'checkbox');
  }

  /* ─────────────────────────────
     Generic bind helpers for shared-settings-backed controls
     ───────────────────────────── */
  function bindShared(page, sel, path, kind) {
    var el = page.querySelector(sel);
    if (!el) return;
    var evt = kind === 'checkbox' ? 'change' : (el.tagName === 'SELECT' ? 'change' : 'change');
    el.addEventListener(evt, function () {
      var value;
      if (kind === 'checkbox') value = el.checked;
      else if (kind === 'number') value = el.value === '' ? '' : parseFloat(el.value);
      else value = el.value;
      var payload = {};
      payload[path] = value;
      setShared(payload);
    });
  }

  function initEnergyPrefs(page) {
    bindShared(page, '#pf-energy-tariff', 'energy.tariff', 'number');
    bindShared(page, '#pf-energy-budget', 'energy.monthlyBudget', 'number');
    bindShared(page, '#pf-energy-daily-target', 'energy.dailyTarget', 'number');
    bindShared(page, '#pf-energy-monthly-target', 'energy.monthlyTarget', 'number');

    ['#pf-energy-tariff', '#pf-energy-budget', '#pf-energy-daily-target', '#pf-energy-monthly-target'].forEach(function (sel) {
      var el = page.querySelector(sel);
      if (el) el.addEventListener('change', function () { showToast('Energy configuration updated'); });
    });
  }

  function initAIPrefs(page) {
    bindShared(page, '#pf-ai-model', 'ai.model', 'select');
    bindShared(page, '#pf-ai-horizon', 'ai.horizon', 'select');
    bindShared(page, '#pf-ai-recommendations', 'ai.enablePrediction', 'checkbox');
    bindShared(page, '#pf-ai-anomaly', 'ai.enableAnomaly', 'checkbox');
    bindShared(page, '#pf-ai-peak-load', 'ai.enablePeakLoad', 'checkbox');
    bindShared(page, '#pf-ai-forecast', 'ai.enableForecast', 'checkbox');
    bindShared(page, '#pf-ai-cost-forecast', 'ai.enableCostForecast', 'checkbox');

    ['#pf-ai-model', '#pf-ai-horizon'].forEach(function (sel) {
      var el = page.querySelector(sel);
      if (el) el.addEventListener('change', function () { showToast('AI configuration updated'); });
    });
  }

  /* ─────────────────────────────
     Profile-only preference bindings
     ───────────────────────────── */
  function bindProfilePath(page, sel, path, kind) {
    var el = page.querySelector(sel);
    if (!el) return;
    el.addEventListener('change', function () {
      var value = kind === 'checkbox' ? el.checked : el.value;
      setPath(state, path, value);
      persistProfileState();
    });
  }

  function initNotificationPrefs(page) {
    bindProfilePath(page, '#pf-notif-critical', 'notifications.critical', 'checkbox');
    bindProfilePath(page, '#pf-notif-warning', 'notifications.warning', 'checkbox');
    bindProfilePath(page, '#pf-notif-info', 'notifications.info', 'checkbox');
    bindProfilePath(page, '#pf-notif-resolved', 'notifications.resolved', 'checkbox');
    bindProfilePath(page, '#pf-notif-high-usage', 'notifications.highUsage', 'checkbox');
    bindProfilePath(page, '#pf-notif-daily-target', 'notifications.dailyTarget', 'checkbox');
    bindProfilePath(page, '#pf-notif-unusual', 'notifications.unusual', 'checkbox');
    bindProfilePath(page, '#pf-notif-peak', 'notifications.peak', 'checkbox');
    bindProfilePath(page, '#pf-notif-efficiency', 'notifications.efficiency', 'checkbox');
    bindProfilePath(page, '#pf-notif-ai-updates', 'notifications.aiUpdates', 'checkbox');
    bindProfilePath(page, '#pf-notif-ai-anomaly', 'notifications.aiAnomaly', 'checkbox');
    bindProfilePath(page, '#pf-notif-ai-savings', 'notifications.aiSavings', 'checkbox');
  }

  function initDeviceMonitoringPrefs(page) {
    bindProfilePath(page, '#pf-dev-auto-discovery', 'device.autoDiscovery', 'checkbox');
    bindProfilePath(page, '#pf-dev-offline-detection', 'device.offlineDetection', 'checkbox');
    bindProfilePath(page, '#pf-dev-sensor-failure', 'device.sensorFailure', 'checkbox');
    bindProfilePath(page, '#pf-dev-health', 'device.health', 'checkbox');
    bindProfilePath(page, '#pf-dev-auto-naming', 'device.autoNaming', 'checkbox');
    bindShared(page, '#pf-dev-sampling-rate', 'devices.samplingRate', 'select');
  }

  function initReportPrefs(page) {
    bindProfilePath(page, '#pf-report-default', 'report.defaultReport', 'select');
    bindProfilePath(page, '#pf-report-auto-daily', 'report.autoDaily', 'checkbox');
    bindProfilePath(page, '#pf-report-auto-weekly', 'report.autoWeekly', 'checkbox');
    bindProfilePath(page, '#pf-report-auto-monthly', 'report.autoMonthly', 'checkbox');
    bindProfilePath(page, '#pf-report-auto-yearly', 'report.autoYearly', 'checkbox');

    page.querySelectorAll('#pf-export-formats .st-export-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var fmt = chip.getAttribute('data-format');
        chip.classList.toggle('active');
        state.report.exportFormats[fmt] = chip.classList.contains('active');
        persistProfileState();
      });
    });
  }

  function initPrivacy(page) {
    bindProfilePath(page, '#pf-privacy-retention', 'privacy.retention', 'select');

    var exportBtn = page.querySelector('#pf-export-data-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var payload = {
          exportedAt: new Date().toISOString(),
          profile: state.personal,
          preferences: {
            notifications: state.notifications,
            device: state.device,
            report: state.report,
            privacy: state.privacy
          },
          sharedConfig: loadRawSettings()
        };
        var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'profile-data-export.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Data export started — profile-data-export.json');
      });
    }
  }

  /* ─────────────────────────────
     Connected Services — View Details -> Settings category
     ───────────────────────────── */
  function initServiceLinks(page) {
    page.querySelectorAll('.pf-view-details-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var category = btn.getAttribute('data-target-category');
        // Single navigation mechanism: setting the hash triggers the
        // router's hashchange handler (same path as sidebar nav clicks),
        // so we don't also call DashboardRouter.navigate() directly —
        // doing both fired navigateTo()/the pagechange event twice.
        window.location.hash = '#/settings';
        setTimeout(function () {
          var navItem = document.querySelector('#page-settings .st-nav-item[data-category="' + category + '"]');
          if (navItem) navItem.click();
        }, 60);
      });
    });

    var viewActivityBtn = page.querySelector('#pf-view-activity-btn');
    if (viewActivityBtn) {
      viewActivityBtn.addEventListener('click', function () {
        var timeline = page.querySelector('#pf-security-timeline');
        if (timeline) timeline.closest('.profile-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  /* ─────────────────────────────
     Danger Zone
     ───────────────────────────── */
  function initDangerZone(page) {
    var signOutCurrent = page.querySelector('#pf-signout-current-btn');
    var signOutAll = page.querySelector('#pf-signout-all-btn');
    var resetPrefs = page.querySelector('#pf-reset-prefs-btn');
    var deleteAccount = page.querySelector('#pf-delete-account-btn');

    if (signOutCurrent) {
      signOutCurrent.addEventListener('click', function () {
        confirmAction({
          title: 'Sign out current session?',
          body: 'You will need to sign in again on this device.',
          confirmLabel: 'Sign Out',
          danger: false
        }, function () {
          showToast('Signed out of this session (demo)');
        });
      });
    }

    if (signOutAll) {
      signOutAll.addEventListener('click', function () {
        confirmAction({
          title: 'Sign out of all sessions?',
          body: 'This ends every active session, including <b>this device</b>. You will need to sign in again everywhere.',
          confirmLabel: 'Sign Out All'
        }, function () {
          page.querySelectorAll('.profile-session-row').forEach(function (row) {
            row.classList.add('revoked');
          });
          showToast('Signed out of all sessions (demo)');
        });
      });
    }

    if (resetPrefs) {
      resetPrefs.addEventListener('click', function () {
        confirmAction({
          title: 'Reset Dashboard Preferences?',
          body: 'Restores landing page, density and animation settings on this shared configuration to their <b>factory defaults</b>.',
          confirmLabel: 'Reset Preferences'
        }, function () {
          setShared({
            'dashboard.landing': SHARED_DEFAULTS['dashboard.landing'],
            'dashboard.density': SHARED_DEFAULTS['dashboard.density'],
            'dashboard.chartAnim': SHARED_DEFAULTS['dashboard.chartAnim'],
            'dashboard.liveAnim': SHARED_DEFAULTS['dashboard.liveAnim'],
            'general.refreshInterval': SHARED_DEFAULTS['general.refreshInterval'],
            'general.autoRefresh': SHARED_DEFAULTS['general.autoRefresh']
          });
          applyStateToDOM(page);
          showToast('Dashboard preferences reset to defaults');
        });
      });
    }

    if (deleteAccount) {
      deleteAccount.addEventListener('click', function () {
        confirmAction({
          title: 'Delete account?',
          body: 'This permanently removes your account and all associated data. <b>This cannot be undone.</b> Final deletion requires backend confirmation and is not executed in this demo.',
          confirmLabel: 'Delete Account'
        }, function () {
          showToast('Account deletion requires backend confirmation (demo)');
        });
      });
    }
  }

  /* ─────────────────────────────
     Init
     ───────────────────────────── */
  function initProfile() {
    var page = document.getElementById('page-profile');
    if (!page) return;

    state = loadProfileState();
    applyStateToDOM(page);

    initIdentityEdit(page);
    initPersonalEdit(page);
    initPasswordModal(page);
    init2FA(page);
    initSessions(page);
    initDashboardPrefs(page);
    initEnergyPrefs(page);
    initAIPrefs(page);
    initNotificationPrefs(page);
    initDeviceMonitoringPrefs(page);
    initReportPrefs(page);
    initPrivacy(page);
    initServiceLinks(page);
    initDangerZone(page);

    initialized = true;
  }

  window.addEventListener('pagechange', function (e) {
    if (e.detail && e.detail.page === 'profile' && !initialized) {
      requestAnimationFrame(initProfile);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      var page = document.getElementById('page-profile');
      if (page && page.classList.contains('active')) initProfile();
    });
  } else {
    var page = document.getElementById('page-profile');
    if (page && page.classList.contains('active')) initProfile();
  }
})();
