/**
 * AI Energy Dashboard - Router
 * Hash-based SPA routing with smooth page transitions
 */

(function() {
  'use strict';

  // Page configuration
  const pages = {
    'live-monitor': {
      title: 'Live Monitor',
      subtitle: 'System is running smoothly',
      iconColor: '#3b82f6',
      footerStatus: 'All Systems Operational',
      notificationCount: 3
    },
    'analytics': {
      title: 'Analytics',
      subtitle: 'Deep insights into your energy consumption and trends',
      iconColor: '#3b82f6',
      footerStatus: 'Analytics Module Active',
      notificationCount: 3
    },
    'ai-prediction': {
      title: 'AI Prediction',
      subtitle: 'Accurate energy forecasting using advanced machine learning',
      iconColor: '#a855f7',
      footerStatus: 'AI Prediction Active',
      notificationCount: 3
    },
    'devices': {
      title: 'Devices',
      subtitle: 'Monitor and manage all connected devices and sensors',
      iconColor: '#22c55e',
      footerStatus: 'All Devices Operational',
      notificationCount: 3
    },
    'reports': {
      title: 'Reports',
      subtitle: 'Generate, view and export energy consumption reports',
      iconColor: '#3b82f6',
      footerStatus: 'Reports Module Active',
      notificationCount: 3
    },
    'alerts': {
      title: 'Alerts',
      subtitle: 'Monitor and manage all system alerts and notifications',
      iconColor: '#ef4444',
      footerStatus: 'Connected',
      notificationCount: 5,
      footerRight: `
        <div class="footer-user">
          <div class="footer-user-item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--text-muted);">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span class="label">User:</span>
            <span class="value">Rohit KS</span>
          </div>
          <div class="footer-divider"></div>
          <div class="footer-user-item">
            <span class="label">Role:</span>
            <span class="value">Admin</span>
          </div>
        </div>
      `
    },
    'settings': {
      title: 'Settings',
      subtitle: 'Configure and customize your energy monitoring system',
      iconColor: '#3b82f6',
      footerStatus: 'Settings Module Active',
      notificationCount: 3
    },
    'profile': {
      title: 'Profile',
      subtitle: 'Manage your account and preferences',
      iconColor: '#3b82f6',
      footerStatus: 'Profile Module Active',
      notificationCount: 3
    }
  };

  // SVG icons for each page
  const pageIcons = {
    'live-monitor': '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    'analytics': '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><path d="M3 20h18"/>',
    'ai-prediction': '<rect x="4" y="4" width="16" height="16" rx="2" ry="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>',
    'devices': '<path d="M12 2a10 10 0 0 1 10 10c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2z"/><path d="M12 6v6l4 2"/>',
    'reports': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>',
    'alerts': '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    'settings': '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    'profile': '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
  };

  // Current page
  let currentPage = 'live-monitor';

  /**
   * Navigate to a page
   */
  function navigateTo(pageId) {
    if (!pages[pageId]) {
      console.warn('Page not found:', pageId);
      return;
    }

    const config = pages[pageId];

    // Update sidebar active state
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.remove('active');
      if (item.dataset.page === pageId) {
        item.classList.add('active');
      }
    });

    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
      page.classList.remove('active');
    });

    // Show target page
    const targetPage = document.getElementById('page-' + pageId);
    if (targetPage) {
      targetPage.classList.add('active');
    }

    // Reset scroll position: all pages share one scrollable ".content"
    // container, so without this the new page opens at whatever
    // scrollTop the previous page was left at (e.g. mid-page or at the
    // bottom) instead of starting from the top.
    const contentEl = document.querySelector('.content');
    if (contentEl) {
      contentEl.scrollTop = 0;
    }

    // Update navbar title
    const titleEl = document.getElementById('page-title');
    const iconEl = document.getElementById('page-icon');

    if (titleEl) titleEl.textContent = config.title;
    if (iconEl) {
      iconEl.innerHTML = pageIcons[pageId] || pageIcons['live-monitor'];
      iconEl.setAttribute('stroke', config.iconColor);
    }

    // Update footer status
    const footerStatusEl = document.getElementById('footer-status');
    if (footerStatusEl) footerStatusEl.textContent = config.footerStatus;

    // Update footer right section
    const footerRightEl = document.getElementById('footer-right');
    if (footerRightEl) {
      footerRightEl.innerHTML = config.footerRight || '';
    }

    // Update notification badge
    const notifCountEl = document.getElementById('notification-count');
    if (notifCountEl) {
      notifCountEl.textContent = config.notificationCount;
      notifCountEl.style.display = config.notificationCount > 0 ? 'flex' : 'none';
    }

    // Update document title
    document.title = config.title + ' - AI Energy Intelligence Platform';

    currentPage = pageId;

    // Dispatch custom event
    window.dispatchEvent(new CustomEvent('pagechange', { detail: { page: pageId } }));
  }

  /**
   * Handle hash change
   */
  function handleHashChange() {
    const hash = window.location.hash.replace('#/', '') || 'live-monitor';
    navigateTo(hash);
  }

  /**
   * Handle nav item clicks
   */
  function handleNavClick(e) {
    const navItem = e.currentTarget;
    const pageId = navItem.dataset.page;
    if (pageId) {
      e.preventDefault();
      window.location.hash = '#/' + pageId;
    }
  }

  // Initialize
  function init() {
    // Bind hash change
    window.addEventListener('hashchange', handleHashChange);

    // Bind nav item clicks
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', handleNavClick);
    });

    // Initial route
    handleHashChange();
  }

  // Expose router API
  window.DashboardRouter = {
    navigate: navigateTo,
    getCurrentPage: () => currentPage,
    getPageConfig: (pageId) => pages[pageId]
  };

  // Initialize on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
