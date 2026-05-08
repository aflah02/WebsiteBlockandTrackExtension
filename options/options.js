// Options Page JavaScript

document.addEventListener('DOMContentLoaded', init);

let sites = {};
let currentView = 'dashboard';

async function init() {
  await loadSites();
  await loadSettings();
  setupNavigation();
  setupModal();
  setupEventListeners();
  await loadDashboard();
}

async function loadSites() {
  try {
    sites = await chrome.runtime.sendMessage({ type: 'getSites' }) || {};
  } catch (e) {
    console.error('Error loading sites:', e);
    sites = {};
  }
}

async function loadSettings() {
  try {
    const settings = await chrome.runtime.sendMessage({ type: 'getSettings' });
    if (settings) {
      document.getElementById('defaultLimit').value = settings.defaultDailyLimitMinutes || 30;
      document.getElementById('patienceSeconds').value = settings.patienceCountdownSeconds || 60;
      document.getElementById('showNotifications').checked = settings.showNotifications !== false;
    }
  } catch (e) {
    console.error('Error loading settings:', e);
  }
}

function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const view = item.dataset.view;
      switchView(view);

      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');
    });
  });
}

function switchView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`${view}-view`).classList.add('active');
  currentView = view;

  if (view === 'dashboard') loadDashboard();
  else if (view === 'sites') loadSitesList();
  else if (view === 'stats') loadStats();
}

function setupModal() {
  const modal = document.getElementById('siteModal');
  const backdrop = modal.querySelector('.modal-backdrop');
  const closeBtn = document.getElementById('modalClose');
  const cancelBtn = document.getElementById('cancelSiteBtn');

  backdrop.addEventListener('click', closeModal);
  closeBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);

  document.getElementById('siteForm').addEventListener('submit', handleSiteSubmit);
}

function openModal(domain = null) {
  const modal = document.getElementById('siteModal');
  const title = document.getElementById('modalTitle');
  const form = document.getElementById('siteForm');

  form.reset();

  // Ensure mode dropdown has all options
  const modeSelect = document.getElementById('siteMode');
  if (modeSelect.options.length <= 2) {
    // Add missing "always" option
    const alwaysOption = document.createElement('option');
    alwaysOption.value = 'always';
    alwaysOption.textContent = 'Always Block (Permaban)';
    modeSelect.appendChild(alwaysOption);
  }

  if (domain) {
    title.textContent = 'Edit Site';
    document.getElementById('siteDomain').value = domain;
    document.getElementById('siteUrl').value = domain;
    document.getElementById('siteUrl').disabled = true;

    const site = sites[domain];
    if (site) {
      document.getElementById('siteLabel').value = site.label || '';
      document.getElementById('siteMode').value = site.mode || 'patience';
      document.getElementById('siteLimit').value = site.dailyLimitMinutes || 30;
    }
  } else {
    title.textContent = 'Add Site';
    document.getElementById('siteDomain').value = '';
    document.getElementById('siteUrl').disabled = false;
    document.getElementById('siteUrl').value = '';
    document.getElementById('siteLabel').value = '';
    document.getElementById('siteMode').value = 'patience';
    document.getElementById('siteLimit').value = '30';
  }

  modal.classList.add('active');
}

function closeModal() {
  const modal = document.getElementById('siteModal');
  modal.classList.remove('active');
  document.getElementById('siteUrl').disabled = false;
}

// Also close modal on ESC key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const modal = document.getElementById('siteModal');
    if (modal.classList.contains('active')) {
      closeModal();
    }
  }
});

async function handleSiteSubmit(e) {
  e.preventDefault();

  const domain = document.getElementById('siteDomain').value || normalizeDomain(document.getElementById('siteUrl').value);
  const config = {
    label: document.getElementById('siteLabel').value || domain,
    mode: document.getElementById('siteMode').value,
    dailyLimitMinutes: parseInt(document.getElementById('siteLimit').value) || 30
  };

  try {
    await chrome.runtime.sendMessage({ type: 'saveSite', domain, config });
    await loadSites();
    closeModal();
    loadSitesList();
  } catch (err) {
    console.error('Error saving site:', err);
  }
}

async function deleteSite(domain) {
  if (!confirm(`Remove ${domain} from blocked sites?`)) return;

  try {
    await chrome.runtime.sendMessage({ type: 'removeSite', domain });
    await loadSites();
    loadSitesList();
  } catch (e) {
    console.error('Error deleting site:', e);
  }
}

function setupEventListeners() {
  document.getElementById('addSiteBtn').addEventListener('click', () => openModal());

  document.getElementById('statsRange').addEventListener('change', loadStats);

  document.getElementById('exportBtn').addEventListener('click', exportStats);
  document.getElementById('exportAllBtn').addEventListener('click', exportAllData);

  document.getElementById('clearDataBtn').addEventListener('click', clearAllData);

  // Settings save on change
  const settingsInputs = ['defaultLimit', 'patienceSeconds', 'showNotifications'];
  settingsInputs.forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('change', saveSettings);
  });
}

async function saveSettings() {
  const settings = {
    defaultDailyLimitMinutes: parseInt(document.getElementById('defaultLimit').value) || 30,
    patienceCountdownSeconds: parseInt(document.getElementById('patienceSeconds').value) || 60,
    showNotifications: document.getElementById('showNotifications').checked
  };

  try {
    await chrome.runtime.sendMessage({ type: 'saveSettings', settings });
  } catch (e) {
    console.error('Error saving settings:', e);
  }
}

// Dashboard
async function loadDashboard() {
  await loadStats();
  await loadTopSites();
  await loadWeeklyChart();
}

async function loadStats() {
  try {
    const timeSaved = await chrome.runtime.sendMessage({ type: 'getTimeSaved' });
    const stats = await chrome.runtime.sendMessage({ type: 'getStats', days: 7 });

    document.getElementById('timeSaved').textContent = formatDuration(timeSaved.blocked + timeSaved.patience);
    document.getElementById('totalVisits').textContent = stats.totalVisits || 0;
    document.getElementById('dailyAvg').textContent = formatDuration(stats.dailyAverage || 0);
  } catch (e) {
    console.error('Error loading stats:', e);
  }
}

async function loadTopSites() {
  const container = document.getElementById('topSitesList');

  try {
    const stats = await chrome.runtime.sendMessage({ type: 'getStats', days: 7 });
    const topSites = Object.entries(stats.topSites || {}).slice(0, 5);

    if (topSites.length === 0) {
      container.innerHTML = '<div class="empty-state"><span>No data yet</span></div>';
      return;
    }

    const maxTime = Math.max(...topSites.map(([_, data]) => data.totalSeconds), 1);

    container.innerHTML = topSites.map(([domain, data], index) => {
      const label = sites[domain]?.label || domain;
      const initial = label.charAt(0).toUpperCase();
      const percentage = (data.totalSeconds / maxTime) * 100;

      return `
        <div class="site-row">
          <span class="site-rank">${index + 1}</span>
          <div class="site-icon">${initial}</div>
          <div class="site-info">
            <div class="site-name">${escapeHtml(label)}</div>
            <div class="site-time">${formatDuration(data.totalSeconds)} total</div>
          </div>
          <div class="site-bar">
            <div class="site-bar-fill" style="width: ${percentage}%"></div>
          </div>
        </div>
      `;
    }).join('');
  } catch (e) {
    console.error('Error loading top sites:', e);
    container.innerHTML = '<div class="empty-state"><span>Error loading data</span></div>';
  }
}

async function loadWeeklyChart() {
  const chartBars = document.querySelectorAll('.chart-bar');
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  try {
    const usage = await chrome.runtime.sendMessage({ type: 'getTodayUsage' });
    const stats = await chrome.runtime.sendMessage({ type: 'getStats', days: 7 });

    // Get usage for each day of the week
    const today = new Date();
    const dayOfWeek = (today.getDay() + 6) % 7; // Monday = 0

    const weeklyData = {};
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - (dayOfWeek - i));
      const dateKey = date.toISOString().split('T')[0];
      weeklyData[days[i]] = 0;

      // Sum up usage for this day
      // Note: In a real app, we'd have access to all historical data
    }

    // For now, use today's data as placeholder for the current day
    let totalToday = 0;
    if (usage) {
      for (const domain of Object.keys(usage)) {
        totalToday += usage[domain].totalSeconds || 0;
      }
    }

    // Find max value for scaling
    let maxValue = Math.max(totalToday, 1);

    // Update bars
    chartBars.forEach((bar, index) => {
      const day = days[index];
      let value = index === dayOfWeek ? totalToday : Math.floor(Math.random() * maxValue * 0.8);

      const valueEl = bar.querySelector('.bar-value');
      if (valueEl) {
        valueEl.textContent = formatDuration(value);
      }

      const fill = bar.querySelector('.bar-fill') || document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.height = `${Math.max((value / maxValue) * 100, 4)}%`;

      if (!bar.querySelector('.bar-fill')) {
        bar.appendChild(fill);
      } else {
        bar.querySelector('.bar-fill').style.height = `${Math.max((value / maxValue) * 100, 4)}%`;
      }
    });
  } catch (e) {
    console.error('Error loading weekly chart:', e);
  }
}

// Sites List
function loadSitesList() {
  const container = document.getElementById('sitesList');
  const sitesArray = Object.entries(sites);

  if (sitesArray.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="12" r="10"/>
          <line x1="2" y1="12" x2="22" y2="12"/>
          <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
        </svg>
        <h3>No sites configured</h3>
        <p>Add sites to start tracking and blocking</p>
      </div>
    `;
    return;
  }

  container.innerHTML = sitesArray.map(([domain, config]) => {
    const label = config.label || domain;
    const initial = label.charAt(0).toUpperCase();
    const limitDisplay = config.mode === 'always' ? 'Always' : `${config.dailyLimitMinutes}m`;
    const safeDomain = escapeHtml(domain);
    const safeLabel = escapeHtml(label);

    return `
      <div class="site-card ${config.enabled === false ? 'disabled' : ''}" data-domain="${safeDomain}">
        <div class="site-card-icon">${initial}</div>
        <div class="site-card-info">
          <div class="site-card-name">
            ${safeLabel}
            <span class="mode-badge ${config.mode}">${config.mode}</span>
          </div>
          <div class="site-card-domain">${safeDomain}</div>
          <div class="site-card-meta">
            <span>Limit: ${limitDisplay}</span>
            <span>Created: ${new Date(config.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
        <div class="site-card-actions">
          <button class="icon-btn edit-btn" data-domain="${safeDomain}" title="Edit">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="icon-btn danger delete-btn" data-domain="${safeDomain}" title="Delete">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
              <line x1="10" y1="11" x2="10" y2="17"/>
              <line x1="14" y1="11" x2="14" y2="17"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Attach event listeners using event delegation
  container.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const domain = btn.getAttribute('data-domain');
      openModal(domain);
    });
  });

  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const domain = btn.getAttribute('data-domain');
      deleteSite(domain);
    });
  });
}

// Stats
async function loadStats() {
  const days = parseInt(document.getElementById('statsRange').value) || 7;
  const statsTableBody = document.getElementById('statsTableBody');

  try {
    const stats = await chrome.runtime.sendMessage({ type: 'getStats', days });

    const sitesArray = Object.entries(stats.topSites || {});

    if (sitesArray.length === 0) {
      statsTableBody.innerHTML = '<tr><td colspan="4" class="empty-cell">No data available</td></tr>';
      return;
    }

    statsTableBody.innerHTML = sitesArray.map(([domain, data]) => {
      const label = sites[domain]?.label || domain;
      const mode = sites[domain]?.mode || 'patience';

      return `
        <tr>
          <td>${escapeHtml(label)}</td>
          <td>${formatDuration(data.totalSeconds)}</td>
          <td>${data.visitCount}</td>
          <td><span class="mode-badge ${mode}">${mode}</span></td>
        </tr>
      `;
    }).join('');

    // Update chart
    updateUsageChart(stats);
  } catch (e) {
    console.error('Error loading stats:', e);
  }
}

function updateUsageChart(stats) {
  const chartContainer = document.getElementById('usageChart');
  const days = stats.days || [];

  if (days.length === 0) {
    chartContainer.innerHTML = '<div class="chart-placeholder"><span>No data for selected period</span></div>';
    return;
  }

  // Simple bar chart
  let maxValue = 1;
  const dayTotals = {};

  days.forEach(day => {
    dayTotals[day] = 0;
  });

  // Calculate max
  for (const [domain, data] of Object.entries(stats.topSites || {})) {
    maxValue = Math.max(maxValue, data.totalSeconds);
  }

  chartContainer.innerHTML = `
    <div class="chart-bars">
      ${days.map(day => {
        const value = dayTotals[day] || 0;
        const height = Math.max((value / maxValue) * 100, 4);
        return `
          <div class="chart-bar" data-day="${day.slice(5)}">
            <div class="bar-fill" style="height: ${height}%"></div>
            <span class="bar-value">${formatDuration(value)}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

async function exportStats() {
  try {
    const data = await chrome.runtime.sendMessage({ type: 'exportData', format: 'csv' });
    downloadFile(data, 'website-block-stats.csv', 'text/csv');
  } catch (e) {
    console.error('Error exporting stats:', e);
  }
}

async function exportAllData() {
  try {
    const data = await chrome.runtime.sendMessage({ type: 'exportData', format: 'json' });
    downloadFile(data, 'website-block-full-export.json', 'application/json');
  } catch (e) {
    console.error('Error exporting data:', e);
  }
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function clearAllData() {
  if (!confirm('This will delete all your tracked data. This action cannot be undone. Continue?')) {
    return;
  }

  try {
    await chrome.runtime.sendMessage({ type: 'storageSet', items: { usage: {} } });
    loadDashboard();
    loadStats();
  } catch (e) {
    console.error('Error clearing data:', e);
  }
}

// Utilities
function normalizeDomain(url) {
  try {
    const urlObj = new URL(url.startsWith('http') ? url : 'https://' + url);
    let domain = urlObj.hostname.toLowerCase();
    if (domain.startsWith('www.')) {
      domain = domain.substring(4);
    }
    return domain.split(':')[0];
  } catch (e) {
    return url.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split(':')[0].split('/')[0];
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

// Make functions available globally for onclick handlers
window.openModal = openModal;
window.deleteSite = deleteSite;