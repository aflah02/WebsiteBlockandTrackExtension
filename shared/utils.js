// Utility functions for the extension

// Normalize domain (remove www, protocol, port)
function normalizeDomain(url) {
  try {
    const urlObj = new URL(url);
    let domain = urlObj.hostname.toLowerCase();

    // Remove www prefix
    if (domain.startsWith('www.')) {
      domain = domain.substring(4);
    }

    // Remove port
    domain = domain.split(':')[0];

    return domain;
  } catch (e) {
    // If URL parsing fails, try as simple domain
    return url.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split(':')[0].split('/')[0];
  }
}

// Check if domain matches (handles subdomains)
function domainMatches(targetDomain, visitDomain) {
  return targetDomain === visitDomain ||
         visitDomain.endsWith('.' + targetDomain);
}

// Format seconds to human readable string
function formatDuration(seconds) {
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (remainingMinutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${remainingMinutes}m`;
}

// Format time remaining until reset
function getTimeUntilReset() {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow.getTime() - now.getTime();
}

// Format milliseconds to HH:MM:SS
function formatTimeRemaining(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m ${seconds}s`;
}

// Get start of day in milliseconds for a given date
function getStartOfDay(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

// Generate unique ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

// Clamp number between min and max
function clamp(num, min, max) {
  return Math.min(Math.max(num, min), max);
}

// Debounce function
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Throttle function
function throttle(func, limit) {
  let inThrottle;
  return function(...args) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Local storage helpers for pages (non-extension context)
const PageStorage = {
  // Check if this is extension context
  isExtensionContext() {
    return typeof chrome !== 'undefined' && chrome.storage;
  },

  // Get data from extension storage via messaging
  async get(keys) {
    if (this.isExtensionContext()) {
      return new Promise((resolve) => {
        chrome.storage.local.get(keys, resolve);
      });
    }
    // Fallback for non-extension pages
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'storageGet', keys }, resolve);
    });
  },

  // Set data in extension storage
  async set(items) {
    if (this.isExtensionContext()) {
      return new Promise((resolve) => {
        chrome.storage.local.set(items, resolve);
      });
    }
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'storageSet', items }, resolve);
    });
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeDomain,
    domainMatches,
    formatDuration,
    getTimeUntilReset,
    formatTimeRemaining,
    getStartOfDay,
    generateId,
    clamp,
    debounce,
    throttle,
    escapeHtml,
    PageStorage
  };
}