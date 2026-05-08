// Site management logic
class SiteManager {
  constructor(storage) {
    this.storage = storage;
  }

  // Get all configured sites
  async getSites() {
    return await this.storage.getSites();
  }

  // Get a single site by domain
  async getSite(domain) {
    const sites = await this.getSites();
    return sites[domain] || null;
  }

  // Add or update a site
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

  // Remove a site
  async removeSite(domain) {
    const sites = await this.getSites();
    delete sites[domain];
    await this.storage.saveSites(sites);
  }

  // Check if site exists
  async hasSite(domain) {
    const sites = await this.getSites();
    return !!sites[domain];
  }

  // Get all enabled sites
  async getEnabledSites() {
    const sites = await this.getSites();
    return Object.values(sites).filter(site => site.enabled);
  }

  // Get sites by mode
  async getSitesByMode(mode) {
    const sites = await this.getSites();
    return Object.values(sites).filter(site => site.enabled && site.mode === mode);
  }

  // Check if domain matches any configured site
  async findMatchingSite(domain) {
    const sites = await this.getSites();
    const normalizedDomain = normalizeDomain(domain);

    // Exact match first
    if (sites[normalizedDomain]) {
      return sites[normalizedDomain];
    }

    // Check subdomain matching
    for (const [siteDomain, siteConfig] of Object.entries(sites)) {
      if (domainMatches(siteDomain, normalizedDomain)) {
        return siteConfig;
      }
    }

    return null;
  }

  // Get site status for display
  async getSiteStatus(domain) {
    const site = await this.findMatchingSite(domain);
    if (!site) {
      return { status: 'not_configured', site: null };
    }

    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();
    const todayUsage = usage[todayKey]?.[domain];

    if (!site.enabled) {
      return { status: 'disabled', site };
    }

    if (!todayUsage) {
      return { status: 'allowed', site, usedSeconds: 0, limitSeconds: site.dailyLimitMinutes * 60 };
    }

    const usedSeconds = todayUsage.totalSeconds || 0;
    const limitSeconds = site.dailyLimitMinutes * 60;
    const percentage = (usedSeconds / limitSeconds) * 100;

    if (percentage >= 100) {
      return {
        status: site.mode === 'block' ? 'blocked' : 'patience',
        site,
        usedSeconds,
        limitSeconds
      };
    }

    if (percentage >= 80) {
      return { status: 'warning', site, usedSeconds, limitSeconds, percentage };
    }

    return { status: 'allowed', site, usedSeconds, limitSeconds, percentage };
  }

  // Extend site limit (add minutes)
  async extendLimit(domain, additionalMinutes) {
    const site = await this.getSite(domain);
    if (site) {
      site.dailyLimitMinutes += additionalMinutes;
      await this.saveSite(domain, site);
    }
  }

  // Reset today's usage for a site
  async resetTodayUsage(domain) {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();

    if (usage[todayKey]?.[domain]) {
      delete usage[todayKey][domain];
      await this.storage.saveUsage(usage);
    }
  }
}

// Export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SiteManager;
}