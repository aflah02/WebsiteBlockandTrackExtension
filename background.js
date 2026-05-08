// Background Service Worker - handles blocking logic
// Storage abstraction for chrome extension
const Storage = {
  async get(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys, resolve);
    });
  },

  async set(items) {
    return new Promise((resolve) => {
      chrome.storage.local.set(items, resolve);
    });
  },

  async getSites() {
    const data = await this.get('sites');
    return data.sites || {};
  },

  async saveSites(sites) {
    await this.set({ sites });
  },

  async getUsage() {
    const data = await this.get('usage');
    return data.usage || {};
  },

  async saveUsage(usage) {
    await this.set({ usage });
  },

  async getSettings() {
    const data = await this.get('settings');
    return data.settings || this.getDefaultSettings();
  },

  async saveSettings(settings) {
    await this.set({ settings });
  },

  getTodayKey() {
    const now = new Date();
    return now.toISOString().split('T')[0];
  },

  getDefaultSettings() {
    return {
      defaultDailyLimitMinutes: 30,
      patienceCountdownSeconds: 60,
      showNotifications: true,
      theme: 'dark',
      startOfDay: '00:00'
    };
  },

  async cleanOldUsage() {
    const usage = await this.getUsage();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 90);
    const cutoffKey = cutoffDate.toISOString().split('T')[0];

    const cleanedUsage = {};
    for (const dateKey of Object.keys(usage)) {
      if (dateKey >= cutoffKey) {
        cleanedUsage[dateKey] = usage[dateKey];
      }
    }
    await this.saveUsage(cleanedUsage);
  }
};

// Utility functions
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

function domainMatches(targetDomain, visitDomain) {
  return targetDomain === visitDomain || visitDomain.endsWith('.' + targetDomain);
}

// Site Manager
class SiteManager {
  constructor(storage) {
    this.storage = storage;
  }

  async getSites() {
    return await this.storage.getSites();
  }

  async getSite(domain) {
    const sites = await this.getSites();
    return sites[domain] || null;
  }

  async saveSite(domain, config) {
    const sites = await this.getSites();
    sites[domain] = {
      id: domain,
      label: config.label || domain,
      mode: config.mode || 'patience',
      dailyLimitMinutes: config.dailyLimitMinutes || 30,
      enabled: config.enabled !== false,
      createdAt: sites[domain]?.createdAt || new Date().toISOString(),
      ...config
    };
    await this.storage.saveSites(sites);
    return sites[domain];
  }

  async removeSite(domain) {
    const sites = await this.getSites();
    delete sites[domain];
    await this.storage.saveSites(sites);
  }

  async findMatchingSite(domain) {
    const sites = await this.getSites();
    const normalizedDomain = normalizeDomain(domain);

    if (sites[normalizedDomain]) {
      return sites[normalizedDomain];
    }

    for (const [siteDomain, siteConfig] of Object.entries(sites)) {
      if (domainMatches(siteDomain, normalizedDomain)) {
        return siteConfig;
      }
    }
    return null;
  }

  async resetTodayUsage(domain) {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();
    if (usage[todayKey]?.[domain]) {
      delete usage[todayKey][domain];
      await this.storage.saveUsage(usage);
    }
  }

  async extendLimit(domain, additionalMinutes) {
    const site = await this.getSite(domain);
    if (site) {
      site.dailyLimitMinutes += additionalMinutes;
      await this.saveSite(domain, site);
    }
  }
}

// Analytics
class Analytics {
  constructor(storage) {
    this.storage = storage;
  }

  async recordVisit(domain, startTime, endTime) {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();

    if (!usage[todayKey]) {
      usage[todayKey] = {};
    }
    if (!usage[todayKey][domain]) {
      usage[todayKey][domain] = { totalSeconds: 0, visitCount: 0, visits: [] };
    }

    const duration = Math.floor((endTime - startTime) / 1000);
    usage[todayKey][domain].visits.push({
      start: startTime.toISOString(),
      end: endTime.toISOString(),
      duration
    });
    usage[todayKey][domain].totalSeconds += duration;
    usage[todayKey][domain].visitCount += 1;

    await this.storage.saveUsage(usage);
    return { duration, totalToday: usage[todayKey][domain].totalSeconds };
  }

  async getTodayUsage(domain) {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();
    return usage[todayKey]?.[domain] || null;
  }

  async getAllTodayUsage() {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();
    return usage[todayKey] || {};
  }

  async getStats(days = 7) {
    const usage = await this.storage.getUsage();
    const stats = { totalTime: 0, totalVisits: 0, topSites: {}, dailyAverage: 0, days: [] };

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startKey = startDate.toISOString().split('T')[0];
    const endKey = endDate.toISOString().split('T')[0];

    let activeDays = 0;

    for (const [dateKey, dayUsage] of Object.entries(usage)) {
      if (dateKey >= startKey && dateKey <= endKey) {
        activeDays++;
        stats.days.push(dateKey);
        for (const [domain, data] of Object.entries(dayUsage)) {
          stats.totalTime += data.totalSeconds;
          stats.totalVisits += data.visitCount;
          if (!stats.topSites[domain]) {
            stats.topSites[domain] = { totalSeconds: 0, visitCount: 0 };
          }
          stats.topSites[domain].totalSeconds += data.totalSeconds;
          stats.topSites[domain].visitCount += data.visitCount;
        }
      }
    }

    stats.topSites = Object.entries(stats.topSites)
      .sort((a, b) => b[1].totalSeconds - a[1].totalSeconds)
      .slice(0, 10)
      .reduce((acc, [domain, data]) => { acc[domain] = data; return acc; }, {});

    stats.dailyAverage = activeDays > 0 ? Math.floor(stats.totalTime / activeDays) : 0;
    return stats;
  }

  async getTimeSaved() {
    const sites = await this.storage.getSites();
    const usage = await this.storage.getUsage();
    let totalBlockedMinutes = 0;
    let totalPatienceMinutes = 0;

    for (const [dateKey, dayUsage] of Object.entries(usage)) {
      for (const [domain, data] of Object.entries(dayUsage)) {
        const site = sites[domain];
        if (site?.mode === 'block') {
          totalBlockedMinutes += Math.floor((data.totalSeconds * 0.5) / 60);
        } else if (site?.mode === 'patience') {
          totalPatienceMinutes += Math.floor(data.visitCount * 1);
        }
      }
    }
    return { blocked: totalBlockedMinutes, patience: totalPatienceMinutes };
  }

  async exportData(format = 'json') {
    const usage = await this.storage.getUsage();
    const sites = await this.storage.getSites();

    if (format === 'json') {
      return JSON.stringify({ sites, usage }, null, 2);
    }

    let csv = 'Date,Domain,Total Seconds,Visit Count\n';
    for (const [dateKey, dayUsage] of Object.entries(usage)) {
      for (const [domain, data] of Object.entries(dayUsage)) {
        csv += `${dateKey},${domain},${data.totalSeconds},${data.visitCount}\n`;
      }
    }
    return csv;
  }
}

// Initialize managers
const siteManager = new SiteManager(Storage);
const analytics = new Analytics(Storage);

// Track active tabs and their start times
const activeTabTimes = new Map();

// Allowed tabs after patience countdown
const allowedTabs = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [tabId, data] of allowedTabs.entries()) {
    if (now - data.timestamp > 60000) {
      allowedTabs.delete(tabId);
    }
  }
}, 30000);

// Handle navigation before it happens
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;

  try {
    const url = new URL(details.url);
    if (url.pathname.includes('blocked.html') || url.pathname.includes('patience.html')) {
      return;
    }
  } catch (e) {}

  const domain = normalizeDomain(details.url);
  const site = await siteManager.findMatchingSite(domain);

  if (!site || !site.enabled) {
    return;
  }

  // "always" mode blocks immediately without checking usage
  if (site.mode === 'always') {
    chrome.tabs.update(details.tabId, {
      url: chrome.runtime.getURL(`pages/blocked.html?domain=${encodeURIComponent(domain)}&blocked=1&always=1`)
    });
    return;
  }

  // Check if limit is exceeded for block/patience modes
  const todayUsage = await analytics.getTodayUsage(domain);
  const usedSeconds = todayUsage?.totalSeconds || 0;
  const limitSeconds = site.dailyLimitMinutes * 60;

  if (usedSeconds < limitSeconds) {
    return;
  }

  const redirectUrl = site.mode === 'block'
    ? chrome.runtime.getURL(`pages/blocked.html?domain=${encodeURIComponent(domain)}&blocked=1`)
    : chrome.runtime.getURL(`pages/patience.html?domain=${encodeURIComponent(domain)}&mode=${site.mode}`);

  chrome.tabs.update(details.tabId, { url: redirectUrl });
});

// Handle tab updates to track time
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tabId = activeInfo.tabId;

  if (activeTabTimes.has(tabId)) {
    const startTime = activeTabTimes.get(tabId);
    const endTime = Date.now();

    try {
      const tab = await chrome.tabs.get(tabId);
      if (tab.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('edge://')) {
        const domain = normalizeDomain(tab.url);
        const site = await siteManager.findMatchingSite(domain);
        if (site?.enabled) {
          await analytics.recordVisit(domain, startTime, endTime);
        }
      }
    } catch (e) {}
    activeTabTimes.delete(tabId);
  }

  activeTabTimes.set(tabId, Date.now());
});

// Handle tab close
chrome.tabs.onRemoved.addListener((tabId) => {
  activeTabTimes.delete(tabId);
  allowedTabs.delete(tabId);
});

// Handle window close
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    for (const [tabId, startTime] of activeTabTimes.entries()) {
      const endTime = Date.now();
      try {
        const tab = await chrome.tabs.get(tabId);
        if (tab.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('edge://')) {
          const domain = normalizeDomain(tab.url);
          const site = await siteManager.findMatchingSite(domain);
          if (site?.enabled) {
            await analytics.recordVisit(domain, startTime, endTime);
          }
        }
      } catch (e) {}
      activeTabTimes.delete(tabId);
    }
  }
});

// Message handler
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse);
  return true;
});

async function handleMessage(message, sender) {
  switch (message.type) {
    case 'getSites':
      return await siteManager.getSites();

    case 'getSite':
      return await siteManager.getSite(message.domain);

    case 'saveSite':
      return await siteManager.saveSite(message.domain, message.config);

    case 'removeSite':
      await siteManager.removeSite(message.domain);
      return { success: true };

    case 'getStats':
      return await analytics.getStats(message.days || 7);

    case 'getTodayUsage':
      return await analytics.getAllTodayUsage();

    case 'getTimeSaved':
      return await analytics.getTimeSaved();

    case 'resetTodayUsage':
      await siteManager.resetTodayUsage(message.domain);
      return { success: true };

    case 'extendLimit':
      await siteManager.extendLimit(message.domain, message.minutes);
      return { success: true };

    case 'exportData':
      return await analytics.exportData(message.format);

    case 'getSettings':
      return await Storage.getSettings();

    case 'saveSettings':
      await Storage.saveSettings(message.settings);
      return { success: true };

    case 'patienceComplete':
      if (message.tabId) {
        allowedTabs.set(message.tabId, { domain: message.domain, timestamp: Date.now() });
      }
      return { success: true };

    case 'storageGet':
      return await Storage.get(message.keys);

    case 'storageSet':
      await Storage.set(message.items);
      return { success: true };

    default:
      return { error: 'Unknown message type' };
  }
}

// Initialize
Storage.cleanOldUsage();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    Storage.saveSettings(Storage.getDefaultSettings());
  }
});