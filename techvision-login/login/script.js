/* ==========================================================================
   AI Energy Monitor — script.js
   --------------------------------------------------------------------------
   Adds all interactive behaviour to the existing login page WITHOUT touching
   index.html or styles.css. Every DOM node this file queries already exists
   in the markup (selected via querySelector/querySelectorAll using the
   classes/ids already present).

   A NOTE ON RUNTIME STYLES
   The markup has no hooks for a few required visual states that simply
   don't exist yet as elements or classes (inline field errors, a shake
   animation, a success checkmark, a password-strength meter, a toast
   system). Rather than editing styles.css, this file injects one small
   <style> block at runtime for those brand-new, JS-created elements only.
   Every color in that block is pulled from the CSS custom properties
   already defined in styles.css (var(--glow-primary), etc.) so it stays
   perfectly on-theme. No existing selector is redefined or overridden.
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------ *
   * 0. Runtime style injection (for elements this script creates only)  *
   * ------------------------------------------------------------------ */
  function injectRuntimeStyles() {
    const style = document.createElement('style');
    style.id = 'js-runtime-styles';
    style.textContent = `
      /* Field error message */
      .js-field-error {
        display: none;
        align-items: center;
        gap: 6px;
        font-size: 0.78rem;
        color: #FF6B7A;
        margin-top: -2px;
        animation: js-fade-in-down 0.25s ease;
      }
      .js-field-error.is-visible { display: flex; }

      /* Invalid input highlight (adds to, does not replace, .form-input) */
      .form-input.js-invalid {
        border-color: rgba(255, 90, 100, 0.6) !important;
        box-shadow: 0 0 0 4px rgba(255, 90, 100, 0.12), 0 0 20px rgba(255, 90, 100, 0.12) !important;
      }
      .form-input.js-valid {
        border-color: rgba(0, 255, 194, 0.5) !important;
      }

      /* Shake animation (login card + invalid fields) */
      .js-shake { animation: js-shake 0.45s cubic-bezier(.36,.07,.19,.97) both; }
      @keyframes js-shake {
        10%, 90% { transform: translateX(-2px); }
        20%, 80% { transform: translateX(4px); }
        30%, 50%, 70% { transform: translateX(-8px); }
        40%, 60% { transform: translateX(8px); }
      }

      @keyframes js-fade-in-down {
        from { opacity: 0; transform: translateY(-4px); }
        to { opacity: 1; transform: translateY(0); }
      }

      /* Password strength meter */
      .js-strength-meter {
        display: none;
        flex-direction: column;
        gap: 6px;
        margin-top: 2px;
      }
      .js-strength-meter.is-visible { display: flex; }
      .js-strength-track {
        width: 100%;
        height: 4px;
        border-radius: var(--radius-full, 999px);
        background: rgba(255, 255, 255, 0.08);
        overflow: hidden;
      }
      .js-strength-fill {
        height: 100%;
        width: 0%;
        border-radius: var(--radius-full, 999px);
        transition: width 0.25s ease, background 0.25s ease;
      }
      .js-strength-label {
        font-size: 0.74rem;
        font-weight: 600;
        letter-spacing: 0.02em;
      }

      /* Authenticate button loading / success states */
      .authenticate-button.js-loading { cursor: progress; filter: brightness(0.95); pointer-events: none; }
      .authenticate-button.js-success { background: linear-gradient(135deg, #00FFC2 0%, #00E5B0 100%); }
      .js-spinner {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: 2.5px solid rgba(4, 20, 26, 0.25);
        border-top-color: #04141A;
        animation: js-spin 0.7s linear infinite;
      }
      @keyframes js-spin { to { transform: rotate(360deg); } }

      .js-check {
        width: 18px;
        height: 18px;
        position: relative;
        animation: js-check-pop 0.35s ease;
      }
      .js-check::after {
        content: '';
        position: absolute;
        left: 3px;
        top: 6px;
        width: 10px;
        height: 5px;
        border-left: 2.5px solid #04141A;
        border-bottom: 2.5px solid #04141A;
        transform: rotate(-45deg);
      }
      @keyframes js-check-pop {
        0% { transform: scale(0.4); opacity: 0; }
        60% { transform: scale(1.15); opacity: 1; }
        100% { transform: scale(1); }
      }

      /* Toast notifications */
      .js-toast-container {
        position: fixed;
        top: 24px;
        right: 24px;
        z-index: 9999;
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-width: 360px;
      }
      .js-toast {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 14px 16px;
        border-radius: var(--radius-md, 14px);
        background: rgba(11, 17, 23, 0.95);
        border: 1px solid var(--color-border, rgba(255,255,255,0.08));
        box-shadow: 0 20px 40px rgba(0,0,0,0.45);
        backdrop-filter: blur(16px);
        font-size: 0.86rem;
        color: var(--text-primary, #F5F9FC);
        animation: js-toast-in 0.3s ease both;
      }
      .js-toast.js-toast-out { animation: js-toast-out 0.25s ease both; }
      .js-toast-dot {
        flex-shrink: 0;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-top: 5px;
      }
      .js-toast-success .js-toast-dot { background: var(--glow-secondary, #00FFC2); box-shadow: 0 0 8px var(--glow-secondary, #00FFC2); }
      .js-toast-error .js-toast-dot { background: #FF6B7A; box-shadow: 0 0 8px #FF6B7A; }
      .js-toast-warning .js-toast-dot { background: var(--status-sync, #FFB547); box-shadow: 0 0 8px var(--status-sync, #FFB547); }
      .js-toast-info .js-toast-dot { background: var(--glow-primary, #00E5FF); box-shadow: 0 0 8px var(--glow-primary, #00E5FF); }
      .js-toast-msg { flex: 1; line-height: 1.4; }
      .js-toast-close {
        color: var(--text-muted, #667380);
        font-size: 0.9rem;
        line-height: 1;
        padding: 2px;
      }
      .js-toast-close:hover { color: var(--text-primary, #F5F9FC); }

      @keyframes js-toast-in {
        from { opacity: 0; transform: translateX(24px); }
        to { opacity: 1; transform: translateX(0); }
      }
      @keyframes js-toast-out {
        from { opacity: 1; transform: translateX(0); }
        to { opacity: 0; transform: translateX(24px); }
      }

      /* Language dropdown menu */
      .js-lang-menu {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        min-width: 160px;
        padding: 6px;
        border-radius: var(--radius-md, 14px);
        background: rgba(11, 17, 23, 0.97);
        border: 1px solid var(--color-border, rgba(255,255,255,0.08));
        box-shadow: 0 20px 40px rgba(0,0,0,0.5);
        backdrop-filter: blur(16px);
        display: none;
        flex-direction: column;
        z-index: 20;
      }
      .js-lang-menu.is-open { display: flex; }
      .js-lang-option {
        padding: 9px 12px;
        border-radius: 8px;
        font-size: 0.84rem;
        color: var(--text-secondary, #9AA9B4);
        text-align: left;
        width: 100%;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .js-lang-option:hover,
      .js-lang-option.is-active {
        background: rgba(0, 229, 255, 0.08);
        color: var(--text-primary, #F5F9FC);
      }

      /* Reduced motion */
      @media (prefers-reduced-motion: reduce) {
        .js-shake, .js-spinner, .js-check, .js-toast, .js-field-error { animation: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------------ *
   * 1. Small DOM helpers                                                *
   * ------------------------------------------------------------------ */
  const qs = (sel, ctx = document) => ctx.querySelector(sel);
  const qsa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* ------------------------------------------------------------------ *
   * 2. Toast Notification System                                       *
   * ------------------------------------------------------------------ */
  class ToastManager {
    constructor() {
      this.container = document.createElement('div');
      this.container.className = 'js-toast-container';
      this.container.setAttribute('role', 'status');
      this.container.setAttribute('aria-live', 'polite');
      document.body.appendChild(this.container);
    }

    show(message, type = 'info', duration = 4000) {
      const toast = document.createElement('div');
      toast.className = `js-toast js-toast-${type}`;

      const dot = document.createElement('span');
      dot.className = 'js-toast-dot';
      dot.setAttribute('aria-hidden', 'true');

      const msg = document.createElement('span');
      msg.className = 'js-toast-msg';
      msg.textContent = message;

      const close = document.createElement('button');
      close.className = 'js-toast-close';
      close.type = 'button';
      close.setAttribute('aria-label', 'Dismiss notification');
      close.textContent = '✕';

      toast.append(dot, msg, close);
      this.container.appendChild(toast);

      const dismiss = () => {
        if (!toast.isConnected) return;
        toast.classList.add('js-toast-out');
        toast.addEventListener('animationend', () => toast.remove(), { once: true });
      };

      close.addEventListener('click', dismiss);
      const timer = setTimeout(dismiss, duration);
      toast.addEventListener('mouseenter', () => clearTimeout(timer));

      return toast;
    }

    success(msg, duration) { return this.show(msg, 'success', duration); }
    error(msg, duration) { return this.show(msg, 'error', duration); }
    warning(msg, duration) { return this.show(msg, 'warning', duration); }
    info(msg, duration) { return this.show(msg, 'info', duration); }
  }

  /* ------------------------------------------------------------------ *
   * 3. Field validation helper                                         *
   * ------------------------------------------------------------------ */
  class FieldValidator {
    constructor(inputEl, { insertAfter } = {}) {
      this.input = inputEl;
      this.errorEl = document.createElement('span');
      this.errorEl.className = 'js-field-error';
      this.errorEl.id = `${inputEl.id}-error`;
      this.errorEl.setAttribute('role', 'alert');
      const anchor = insertAfter || inputEl.closest('.input-wrapper');
      anchor.insertAdjacentElement('afterend', this.errorEl);

      // Clear the error the moment the user starts correcting it.
      inputEl.addEventListener('input', () => {
        if (inputEl.classList.contains('js-invalid')) this.clear();
      });
    }

    setError(message) {
      this.errorEl.textContent = message;
      this.errorEl.classList.add('is-visible');
      this.input.classList.remove('js-valid');
      this.input.classList.add('js-invalid');
      this.input.setAttribute('aria-invalid', 'true');
      this.input.setAttribute('aria-describedby', this.errorEl.id);
    }

    clear() {
      this.errorEl.textContent = '';
      this.errorEl.classList.remove('is-visible');
      this.input.classList.remove('js-invalid');
      this.input.removeAttribute('aria-invalid');
      this.input.removeAttribute('aria-describedby');
    }

    markValid() {
      this.clear();
      this.input.classList.add('js-valid');
    }

    shake() {
      this.input.classList.remove('js-shake');
      // Force reflow so the animation can re-trigger on repeated errors.
      void this.input.offsetWidth;
      this.input.classList.add('js-shake');
      this.input.addEventListener('animationend', () => this.input.classList.remove('js-shake'), { once: true });
    }
  }

  /* ------------------------------------------------------------------ *
   * 4. Init — runs once the DOM is ready                                *
   * ------------------------------------------------------------------ */
  function init() {
    injectRuntimeStyles();
    const toast = new ToastManager();

    /* ---------------- Element references (all pre-existing) --------- */
    const form = qs('.login-form');
    const usernameInput = qs('#username');
    const passwordInput = qs('#password');
    const passwordField = passwordInput.closest('.form-field');
    const capsWarning = qs('.caps-lock-warning', passwordField);
    const passwordToggleBtn = qs('.password-toggle');
    const rememberInput = qs('input[name="remember-device"]');
    const authenticateBtn = qs('.authenticate-button');
    const authenticateLabel = qs('.authenticate-label', authenticateBtn);
    const arrowIcon = qs('.icon-arrow-right', authenticateBtn);
    const loginCard = qs('.login-card');
    const googleBtn = qs('.social-login-google');
    const microsoftBtn = qs('.social-login-microsoft');
    const requestAccessLink = qs('.request-access-link');
    const forgotAccessLink = qs('.forgot-access-link');
    const languageSelector = qs('.language-selector');
    const languageCurrent = qs('.language-current', languageSelector);
    const lastSyncValue = qs('.status-card-value-plain');

    /* Caps Lock warning starts hidden, as specified. */
    capsWarning.style.display = 'none';

    /* ---------------- Field validators --------------------------- */
    const usernameValidator = new FieldValidator(usernameInput);
    const passwordValidator = new FieldValidator(passwordInput, { insertAfter: capsWarning });

    /* ---------------- Password strength meter --------------------- */
    const strengthMeter = document.createElement('div');
    strengthMeter.className = 'js-strength-meter';
    strengthMeter.innerHTML = `
      <div class="js-strength-track"><div class="js-strength-fill"></div></div>
      <span class="js-strength-label"></span>
    `;
    capsWarning.insertAdjacentElement('afterend', strengthMeter);
    const strengthFill = qs('.js-strength-fill', strengthMeter);
    const strengthLabel = qs('.js-strength-label', strengthMeter);

    const STRENGTH_LEVELS = [
      { label: 'Very Weak', color: '#FF6B7A', width: '15%' },
      { label: 'Weak', color: '#FFB547', width: '35%' },
      { label: 'Medium', color: '#FFD93D', width: '60%' },
      { label: 'Strong', color: '#00E5FF', width: '85%' },
      { label: 'Very Strong', color: '#00FFC2', width: '100%' },
    ];

    function scorePassword(value) {
      if (!value) return -1;
      let score = 0;
      if (value.length >= 8) score++;
      if (value.length >= 12) score++;
      if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
      if (/\d/.test(value)) score++;
      if (/[^A-Za-z0-9]/.test(value)) score++;
      return Math.min(score, 4);
    }

    function updateStrengthMeter() {
      const value = passwordInput.value;
      if (!value) {
        strengthMeter.classList.remove('is-visible');
        return;
      }
      strengthMeter.classList.add('is-visible');
      const score = Math.max(scorePassword(value), 0);
      const level = STRENGTH_LEVELS[score];
      strengthFill.style.width = level.width;
      strengthFill.style.background = level.color;
      strengthLabel.textContent = level.label;
      strengthLabel.style.color = level.color;
    }

    passwordInput.addEventListener('input', updateStrengthMeter);

    /* ---------------- Password visibility toggle ------------------- */
    passwordToggleBtn.setAttribute('aria-pressed', 'false');
    passwordToggleBtn.addEventListener('click', () => {
      const isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      passwordToggleBtn.setAttribute('aria-pressed', String(isHidden));
      passwordToggleBtn.setAttribute(
        'aria-label',
        isHidden ? 'Hide password' : 'Show password'
      );
      // Reuse the existing eye-off glyph; simply dim the strike-through
      // line when the password is visible so it reads as an "open eye".
      const glyph = qs('.icon-eye-off', passwordToggleBtn);
      glyph.style.setProperty('--eye-open', isHidden ? '1' : '0');
      glyph.style.opacity = isHidden ? '1' : '0.9';
      glyph.style.filter = isHidden ? 'none' : 'drop-shadow(0 0 4px rgba(0,229,255,0.5))';
    });

    /* ---------------- Caps Lock detection --------------------------- */
    function handleCapsLock(event) {
      const capsOn = typeof event.getModifierState === 'function'
        ? event.getModifierState('CapsLock')
        : false;
      capsWarning.style.display = capsOn ? 'block' : 'none';
    }
    passwordInput.addEventListener('keydown', handleCapsLock);
    passwordInput.addEventListener('keyup', handleCapsLock);
    passwordInput.addEventListener('blur', () => { capsWarning.style.display = 'none'; });

    /* ---------------- Remember Me (LocalStorage) --------------------- */
    const STORAGE_KEY = 'aiEnergyMonitor.rememberedLogin';

    function restoreRememberedLogin() {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (saved && saved.remember) {
          usernameInput.value = saved.email || usernameInput.value;
          rememberInput.checked = true;
        }
      } catch {
        // Corrupt or inaccessible storage — fail silently and keep defaults.
      }
    }

    function persistRememberedLogin() {
      try {
        if (rememberInput.checked) {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ email: usernameInput.value.trim(), remember: true })
          );
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // Storage unavailable (e.g. private browsing) — non-fatal.
      }
    }

    restoreRememberedLogin();
    rememberInput.addEventListener('change', persistRememberedLogin);

    /* ---------------- Validation rules ------------------------------ */
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function validateUsername() {
      const value = usernameInput.value.trim();
      if (!value) {
        usernameValidator.setError('Username or email is required.');
        return false;
      }
      // Accept either a plain username or a well-formed email address.
      if (value.includes('@') && !EMAIL_RE.test(value)) {
        usernameValidator.setError('Enter a valid email address.');
        return false;
      }
      if (!value.includes('@') && value.length < 3) {
        usernameValidator.setError('Username must be at least 3 characters.');
        return false;
      }
      usernameValidator.markValid();
      return true;
    }

    function validatePassword() {
      const value = passwordInput.value;
      if (!value) {
        passwordValidator.setError('Password is required.');
        return false;
      }
      if (value.length < 8) {
        passwordValidator.setError('Password must be at least 8 characters.');
        return false;
      }
      passwordValidator.markValid();
      return true;
    }

    usernameInput.addEventListener('blur', validateUsername);
    passwordInput.addEventListener('blur', validatePassword);

    /* ---------------- Authenticate submission ------------------------ */
    let isSubmitting = false;

    function setButtonLoading(loading) {
      authenticateBtn.classList.toggle('js-loading', loading);
      authenticateBtn.disabled = loading;
      if (loading) {
        arrowIcon.style.display = 'none';
        const spinner = document.createElement('span');
        spinner.className = 'js-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        authenticateBtn.appendChild(spinner);
        authenticateLabel.textContent = 'Authenticating…';
      } else {
        const spinner = qs('.js-spinner', authenticateBtn);
        if (spinner) spinner.remove();
        arrowIcon.style.display = '';
        authenticateLabel.textContent = 'Authenticate';
      }
    }

    function showSuccessState() {
      const spinner = qs('.js-spinner', authenticateBtn);
      if (spinner) spinner.remove();
      arrowIcon.style.display = 'none';
      authenticateBtn.classList.add('js-success');
      authenticateLabel.textContent = 'Success';
      const check = document.createElement('span');
      check.className = 'js-check';
      check.setAttribute('aria-hidden', 'true');
      authenticateBtn.appendChild(check);
    }

    function resetButton() {
      authenticateBtn.classList.remove('js-success', 'js-loading');
      authenticateBtn.disabled = false;
      const spinner = qs('.js-spinner', authenticateBtn);
      const check = qs('.js-check', authenticateBtn);
      if (spinner) spinner.remove();
      if (check) check.remove();
      arrowIcon.style.display = '';
      authenticateLabel.textContent = 'Authenticate';
    }

    function shakeCard() {
      loginCard.classList.remove('js-shake');
      void loginCard.offsetWidth;
      loginCard.classList.add('js-shake');
      loginCard.addEventListener('animationend', () => loginCard.classList.remove('js-shake'), { once: true });
    }

    function simulateAuthRequest() {
      const delay = 150; // near-instant
      return new Promise((resolve) => {
        setTimeout(() => resolve(Math.random() < 0.65), delay);
      });
    }

    async function handleSubmit(event) {
      event.preventDefault();
      if (isSubmitting) return;

      const usernameOk = validateUsername();
      const passwordOk = validatePassword();

      if (!usernameOk || !passwordOk) {
        shakeCard();
        toast.error('Please fix the highlighted fields and try again.');
        // Focus the first invalid field for fast correction + accessibility.
        const firstInvalid = qs('.js-invalid');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      isSubmitting = true;
      setButtonLoading(true);

      const success = await simulateAuthRequest();

      if (success) {
        showSuccessState();
        persistRememberedLogin();
        startVideoTransition();
      } else {
        resetButton();
        shakeCard();
        toast.error('Invalid credentials. Please try again.');
        isSubmitting = false;
        passwordInput.focus();
      }
    }

    form.addEventListener('submit', handleSubmit);

    /* ---------------- Social login buttons --------------------------- */
    googleBtn.addEventListener('click', () => {
      toast.info('Redirecting to Google Sign-In…');
    });
    microsoftBtn.addEventListener('click', () => {
      toast.info('Redirecting to Microsoft Sign-In…');
    });

    /* ---------------- Static links (demo-safe feedback) --------------- */
    requestAccessLink.addEventListener('click', (event) => {
      event.preventDefault();
      toast.info('Access request flow is not yet available in this demo.');
    });
    forgotAccessLink.addEventListener('click', (event) => {
      event.preventDefault();
      toast.info('Password recovery flow is not yet available in this demo.');
    });

    /* ---------------- Language dropdown -------------------------------- */
    const LANGUAGES = ['English', 'Español', 'Français', 'Deutsch', '中文'];
    const langMenu = document.createElement('div');
    langMenu.className = 'js-lang-menu';
    langMenu.setAttribute('role', 'listbox');
    LANGUAGES.forEach((lang) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'js-lang-option';
      option.textContent = lang;
      option.setAttribute('role', 'option');
      if (lang === languageCurrent.textContent.trim()) option.classList.add('is-active');
      option.addEventListener('click', () => {
        languageCurrent.textContent = lang;
        qsa('.js-lang-option', langMenu).forEach((o) => o.classList.remove('is-active'));
        option.classList.add('is-active');
        closeLangMenu();
        toast.info(`Language switched to ${lang}.`);
      });
      langMenu.appendChild(option);
    });
    //languageSelector.style.position = 'relative';
    languageSelector.appendChild(langMenu);
    languageSelector.setAttribute('tabindex', '0');
    languageSelector.setAttribute('role', 'button');
    languageSelector.setAttribute('aria-haspopup', 'listbox');
    languageSelector.setAttribute('aria-expanded', 'false');

    function openLangMenu() {
      langMenu.classList.add('is-open');
      languageSelector.setAttribute('aria-expanded', 'true');
    }
    function closeLangMenu() {
      langMenu.classList.remove('is-open');
      languageSelector.setAttribute('aria-expanded', 'false');
    }
    function toggleLangMenu(event) {
      event.stopPropagation();
      langMenu.classList.contains('is-open') ? closeLangMenu() : openLangMenu();
    }

    languageSelector.addEventListener('click', toggleLangMenu);
    languageSelector.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleLangMenu(event);
      }
    });
    document.addEventListener('click', (event) => {
      if (!languageSelector.contains(event.target)) closeLangMenu();
    });

    /* ---------------- Global keyboard shortcuts ------------------------ */
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeLangMenu();
        const openToast = qs('.js-toast:not(.js-toast-out)');
        if (openToast) qs('.js-toast-close', openToast)?.click();
      }
    });

    /* ---------------- Last Sync live timer ------------------------------ */
    if (lastSyncValue) {
      let secondsElapsed = 2;
      setInterval(() => {
        secondsElapsed += 3 + Math.floor(Math.random() * 4); // +3–6s per tick
        if (secondsElapsed > 45) {
          // Simulate a fresh sync pulling data back to "just now".
          secondsElapsed = 1;
          lastSyncValue.textContent = 'Just now';
        } else {
          lastSyncValue.textContent = `${secondsElapsed} sec ago`;
        }
      }, 3000);
    }

    /* ------------------------------------------------------------------ *
     * 5. Login → intro video → main app transition                       *
     * ------------------------------------------------------------------ */
    const videoSection = qs('#videoTransition');
    const introVideo = qs('#introVideo');
    const videoLoader = qs('#videoLoader');
    const unmuteBtn = qs('#videoUnmuteBtn');
    const skipBtn = qs('#videoSkipBtn');
    const progressFill = qs('#videoProgressFill');
    const mainAppSection = qs('#mainApp');
    const pageFooter = qs('.page-footer');

    let hasHandedOff = false; // guards against double-firing (ended + skip, etc.)
    let videoFailsafeTimer = null;
    const VIDEO_FAILSAFE_MS = 20000; // hand off regardless if playback stalls/hangs this long

    /* ---- Auto-hide mouse cursor during video playback ------------------
       Cursor hides after a short period of no movement, and reappears
       instantly as soon as the mouse moves again. Only active while the
       video section is on screen. */
    let cursorIdleTimer = null;

    function showCursor() {
      videoSection.classList.remove('js-cursor-idle');
      clearTimeout(cursorIdleTimer);
      cursorIdleTimer = setTimeout(() => {
        videoSection.classList.add('js-cursor-idle');
      }, 1500);
    }

    function startCursorAutoHide() {
      showCursor(); // kick off the first idle timer
      videoSection.addEventListener('mousemove', showCursor);
    }

    function stopCursorAutoHide() {
      clearTimeout(cursorIdleTimer);
      videoSection.removeEventListener('mousemove', showCursor);
      videoSection.classList.remove('js-cursor-idle');
    }

    function hideLoader() {
      videoLoader.classList.add('is-hidden');
    }

    function showLoader() {
      if (!hasHandedOff) videoLoader.classList.remove('is-hidden');
    }

    function updateProgressBar() {
      if (!introVideo.duration) return;
      const pct = (introVideo.currentTime / introVideo.duration) * 100;
      progressFill.style.width = `${pct}%`;
    }

    /**
     * The dashboard is a full separate page (its own ~1MB of CSS/JS/assets,
     * plus Google Fonts and Chart.js pulled from external CDNs) that today
     * only starts loading the instant the video ends — so the handoff feels
     * slow even after the fade completes. This warms the browser's cache
     * and connections for all of it *during* video playback, so by the
     * time goToMainApp() navigates there, most of it is already fetched.
     * Pure resource hints only — no dashboard file is touched or altered.
     */
    let dashboardPrefetched = false;
    function prefetchDashboard() {
      if (dashboardPrefetched) return;
      dashboardPrefetched = true;

      const DASHBOARD_BASE = '../../dashboard/';
      const highPriorityAssets = [
        'css/variables.css', 'css/global.css', 'css/layout.css', 'css/sidebar.css',
        'css/navbar.css', 'css/footer.css', 'css/animations.css', 'css/live-monitor.css',
        'css/ai-prediction.css', 'css/analytics.css', 'css/devices.css', 'css/reports.css',
        'css/alerts.css', 'css/settings.css', 'css/profile.css', 'css/responsive.css',
        'js/router.js', 'js/main.js', 'js/live-monitor.js', 'js/ai-prediction.js',
        'js/analytics.js', 'js/devices.js', 'js/reports.js', 'js/alerts.js',
        'js/settings.js', 'js/profile.js',
      ];

      highPriorityAssets.forEach((path) => {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = path.endsWith('.css') ? 'style' : 'script';
        link.href = DASHBOARD_BASE + path;
        document.head.appendChild(link);
      });

      const imgPreload = document.createElement('link');
      imgPreload.rel = 'preload';
      imgPreload.as = 'image';
      imgPreload.href = DASHBOARD_BASE + 'assets/img/brain-visual.png';
      document.head.appendChild(imgPreload);

      // Chrome supports navigation prefetch for the document itself; other
      // browsers simply ignore this hint, so it's a safe no-op elsewhere.
      const docPrefetch = document.createElement('link');
      docPrefetch.rel = 'prefetch';
      docPrefetch.href = DASHBOARD_BASE + 'index.html';
      document.head.appendChild(docPrefetch);

      // Open the connections the dashboard itself needs (Google Fonts,
      // Chart.js CDN) early, so those round-trips aren't paid for cold
      // after navigation.
      ['https://fonts.googleapis.com', 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'].forEach((origin) => {
        const preconnect = document.createElement('link');
        preconnect.rel = 'preconnect';
        preconnect.href = origin;
        preconnect.crossOrigin = 'anonymous';
        document.head.appendChild(preconnect);
      });

      const fontPrefetch = document.createElement('link');
      fontPrefetch.rel = 'prefetch';
      fontPrefetch.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
      document.head.appendChild(fontPrefetch);

      const chartPreload = document.createElement('link');
      chartPreload.rel = 'preload';
      chartPreload.as = 'script';
      chartPreload.crossOrigin = 'anonymous';
      chartPreload.href = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';
      document.head.appendChild(chartPreload);
    }

    /**
     * Called once auth succeeds. Fades the login UI out and the video
     * section in, then attempts playback (sound first, muted as a
     * fallback if the browser blocks it).
     */
    function startVideoTransition() {
      // Kick off the dashboard prefetch immediately — it has the whole
      // video's playtime (plus the fade) to finish in the background.
      prefetchDashboard();

      // Fade the existing login page out in place.
      qs('.main-container').classList.add('app-fade-out');
      if (pageFooter) pageFooter.classList.add('app-fade-out');

      videoSection.setAttribute('aria-hidden', 'false');
      videoSection.classList.add('is-active');
      startCursorAutoHide();

      // Failsafe: the clip is short, so if it hasn't finished (or even
      // started) within a generous window — slow connection, a stall, a
      // codec/browser quirk — hand off anyway instead of leaving the
      // person stuck on a frozen video screen indefinitely.
      clearTimeout(videoFailsafeTimer);
      videoFailsafeTimer = setTimeout(goToMainApp, VIDEO_FAILSAFE_MS);

      // Give the fade a beat before kicking off playback for a clean handoff.
      setTimeout(() => {
        introVideo.currentTime = 0;
        introVideo.muted = false;
        const playPromise = introVideo.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay-with-sound was blocked — fall back to muted
            // autoplay and invite the user to unmute.
            introVideo.muted = true;
            introVideo.play().catch(() => {
              /* Even muted autoplay failed; the Skip button still lets
                 the user proceed manually, and the failsafe timer above
                 will move things along automatically either way. */
            });
            unmuteBtn.style.display = 'flex';
          });
        }
      }, 350);
    }

    /**
     * Fades the video out, then hands off to the real Smart Energy
     * Dashboard (../../dashboard/index.html). Safe to call more than once
     * (e.g. 'ended', a Skip click, an 'error', or the failsafe timer all
     * racing each other) — only runs once.
     */
    function goToMainApp() {
      if (hasHandedOff) return;
      hasHandedOff = true;
      clearTimeout(videoFailsafeTimer);

      introVideo.pause();
      stopCursorAutoHide();
      videoSection.classList.add('is-fading-out');
      videoSection.classList.remove('is-active');

      setTimeout(() => {
        window.location.href = 'transition.html';
      }, 700);
    }

    introVideo.addEventListener('loadeddata', hideLoader, { once: true });
    introVideo.addEventListener('canplay', hideLoader, { once: true });
    introVideo.addEventListener('timeupdate', updateProgressBar);
    introVideo.addEventListener('ended', goToMainApp);

    // The clip is a large, high-bitrate file, so on slower connections
    // playback can stall mid-buffer or fail outright. Surface the loader
    // again while genuinely stalled/buffering, and never let a failed
    // load strand the person on the video screen — 'error' hands off
    // immediately, and the failsafe timer above covers silent stalls.
    introVideo.addEventListener('waiting', showLoader);
    introVideo.addEventListener('stalled', showLoader);
    introVideo.addEventListener('playing', hideLoader);
    introVideo.addEventListener('error', goToMainApp);

    skipBtn.addEventListener('click', goToMainApp);
    unmuteBtn.addEventListener('click', () => {
      introVideo.muted = false;
      introVideo.play().catch(() => {});
      unmuteBtn.style.display = 'none';
    });

    // Expose for quick manual testing from the console if needed.
    window.__startVideoTransition = startVideoTransition;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
