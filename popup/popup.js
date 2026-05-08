// Popup JavaScript

document.addEventListener('DOMContentLoaded', init);

async function init() {
  try {
    await loadStats();
    await loadTopSites();
  } catch (e) {
    console.error('Init error:', e);
  }
  setupEventListeners();
}

async function loadStats() {
  try {
    const timeSaved = await chrome.runtime.sendMessage({ type: 'getTimeSaved' });
    const todayUsage = await chrome.runtime.sendMessage({ type: 'getTodayUsage' });

    let totalSessions = 0;
    for (const domain of Object.keys(todayUsage || {})) {
      totalSessions += todayUsage[domain].visitCount || 0;
    }

    const timeEl = document.getElementById('timeSaved');
    const sitesEl = document.getElementById('sitesBlocked');

    if (timeEl) timeEl.textContent = formatDuration(timeSaved?.blocked + timeSaved?.patience || 0);
    if (sitesEl) sitesEl.textContent = totalSessions;
  } catch (e) {
    console.error('Error loading stats:', e);
  }
}

async function loadTopSites() {
  try {
    const todayUsage = await chrome.runtime.sendMessage({ type: 'getTodayUsage' });
    const sites = await chrome.runtime.sendMessage({ type: 'getSites' });
    const topSitesContainer = document.getElementById('topSites');

    if (!topSitesContainer) return;

    if (!todayUsage || Object.keys(todayUsage).length === 0) {
      topSitesContainer.innerHTML = `
        <div class="empty-state">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <span>No usage yet today</span>
        </div>
      `;
      return;
    }

    const sorted = Object.entries(todayUsage)
      .sort((a, b) => (b[1].totalSeconds || 0) - (a[1].totalSeconds || 0))
      .slice(0, 5);

    topSitesContainer.innerHTML = sorted.map(([domain, data]) => {
      const siteConfig = sites[domain] || {};
      const limitMinutes = siteConfig.dailyLimitMinutes || 30;
      const usedSeconds = data.totalSeconds || 0;
      const limitSeconds = limitMinutes * 60;
      const percentage = Math.min((usedSeconds / limitSeconds) * 100, 100);

      let progressClass = '';
      if (percentage >= 100) progressClass = 'danger';
      else if (percentage >= 80) progressClass = 'warning';

      const label = siteConfig.label || domain;
      const initial = label.charAt(0).toUpperCase();

      return `
        <div class="site-item">
          <div class="site-icon">${initial}</div>
          <div class="site-info">
            <div class="site-name">${escapeHtml(label)}</div>
            <div class="site-meta">
              <span class="site-time">${formatDuration(usedSeconds)}</span>
              <div class="progress-bar">
                <div class="progress-fill ${progressClass}" style="width: ${percentage}%"></div>
              </div>
            </div>
          </div>
          ${siteConfig.mode ? `<span class="mode-badge ${siteConfig.mode}">${siteConfig.mode}</span>` : ''}
        </div>
      `;
    }).join('');
  } catch (e) {
    console.error('Error loading top sites:', e);
  }
}

function setupEventListeners() {
  const dashboardBtn = document.getElementById('openDashboard');
  const settingsBtn = document.getElementById('openSettings');

  if (dashboardBtn) {
    dashboardBtn.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.runtime.openOptionsPage();
    });
  }

  if (settingsBtn) {
    settingsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.runtime.openOptionsPage();
    });
  }

  const toggleBtn = document.getElementById('toggleExtension');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', async () => {
      try {
        const sites = await chrome.runtime.sendMessage({ type: 'getSites' });
        const currentState = isExtensionEnabled();
        const newEnabled = !currentState;

        for (const [domain, site] of Object.entries(sites || {})) {
          site.enabled = newEnabled;
          await chrome.runtime.sendMessage({
            type: 'saveSite',
            domain,
            config: site
          });
        }

        updateToggleUI(newEnabled);
      } catch (e) {
        console.error('Toggle error:', e);
      }
    });
  }
}

function isExtensionEnabled() {
  const indicator = document.querySelector('.toggle-indicator');
  return indicator?.classList.contains('active');
}

function updateToggleUI(enabled) {
  const indicator = document.querySelector('.toggle-indicator');
  if (indicator) {
    if (enabled) {
      indicator.classList.add('active');
    } else {
      indicator.classList.remove('active');
    }
  }
}

function formatDuration(seconds) {
  if (!seconds || seconds === 0) return '0m';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}m`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}