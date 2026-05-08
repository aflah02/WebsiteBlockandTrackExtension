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

  async remove(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.remove(keys, resolve);
    });
  },

  // Get all sites configuration
  async getSites() {
    const data = await this.get('sites');
    return data.sites || {};
  },

  // Save sites configuration
  async saveSites(sites) {
    await this.set({ sites });
  },

  // Get usage data
  async getUsage() {
    const data = await this.get('usage');
    return data.usage || {};
  },

  // Save usage data
  async saveUsage(usage) {
    await this.set({ usage });
  },

  // Get settings
  async getSettings() {
    const data = await this.get('settings');
    return data.settings || this.getDefaultSettings();
  },

  // Save settings
  async saveSettings(settings) {
    await this.set({ settings });
  },

  // Get today's date string
  getTodayKey() {
    const now = new Date();
    return now.toISOString().split('T')[0];
  },

  // Get default settings
  getDefaultSettings() {
    return {
      defaultDailyLimitMinutes: 30,
      patienceCountdownSeconds: 60,
      showNotifications: true,
      theme: 'dark',
      startOfDay: '00:00'
    };
  },

  // Clean old usage data (older than 90 days)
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

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Storage;
}