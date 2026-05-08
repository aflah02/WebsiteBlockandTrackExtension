// Analytics and usage tracking
class Analytics {
  constructor(storage) {
    this.storage = storage;
  }

  // Record a visit to a site
  async recordVisit(domain, startTime, endTime) {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();

    if (!usage[todayKey]) {
      usage[todayKey] = {};
    }

    if (!usage[todayKey][domain]) {
      usage[todayKey][domain] = {
        totalSeconds: 0,
        visitCount: 0,
        visits: []
      };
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

  // Get today's usage for a domain
  async getTodayUsage(domain) {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();
    return usage[todayKey]?.[domain] || null;
  }

  // Get all today usage
  async getAllTodayUsage() {
    const usage = await this.storage.getUsage();
    const todayKey = this.storage.getTodayKey();
    return usage[todayKey] || {};
  }

  // Get usage for a date range
  async getUsageInRange(startDate, endDate) {
    const usage = await this.storage.getUsage();
    const result = {};

    for (const [dateKey, dayUsage] of Object.entries(usage)) {
      if (dateKey >= startDate && dateKey <= endDate) {
        result[dateKey] = dayUsage;
      }
    }

    return result;
  }

  // Get aggregated stats
  async getStats(days = 7) {
    const usage = await this.storage.getUsage();
    const stats = {
      totalTime: 0,
      totalVisits: 0,
      topSites: {},
      dailyAverage: 0,
      days: []
    };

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

    // Sort top sites by time
    stats.topSites = Object.entries(stats.topSites)
      .sort((a, b) => b[1].totalSeconds - a[1].totalSeconds)
      .slice(0, 10)
      .reduce((acc, [domain, data]) => {
        acc[domain] = data;
        return acc;
      }, {});

    stats.dailyAverage = activeDays > 0 ? Math.floor(stats.totalTime / activeDays) : 0;

    return stats;
  }

  // Get time saved (blocked + patience waits)
  async getTimeSaved() {
    const sites = await this.storage.getSites();
    const usage = await this.storage.getUsage();
    let totalBlockedMinutes = 0;
    let totalPatienceMinutes = 0;

    for (const [dateKey, dayUsage] of Object.entries(usage)) {
      for (const [domain, data] of Object.entries(dayUsage)) {
        const site = sites[domain];
        if (site?.mode === 'block') {
          // Estimate time saved by blocked visits (use average visit duration)
          const avgDuration = data.visitCount > 0 ? data.totalSeconds / data.visitCount : 0;
          // Assume 50% of visits were blocked
          totalBlockedMinutes += Math.floor((data.totalSeconds * 0.5) / 60);
        } else if (site?.mode === 'patience') {
          // Count patience waits (each visit after limit adds patience time)
          totalPatienceMinutes += Math.floor(data.visitCount * 1); // 1 min per patience session
        }
      }
    }

    return { blocked: totalBlockedMinutes, patience: totalPatienceMinutes };
  }

  // Export usage data
  async exportData(format = 'json') {
    const usage = await this.storage.getUsage();
    const sites = await this.storage.getSites();

    if (format === 'json') {
      return JSON.stringify({ sites, usage }, null, 2);
    }

    // CSV format
    let csv = 'Date,Domain,Total Seconds,Visit Count\n';
    for (const [dateKey, dayUsage] of Object.entries(usage)) {
      for (const [domain, data] of Object.entries(dayUsage)) {
        csv += `${dateKey},${domain},${data.totalSeconds},${data.visitCount}\n`;
      }
    }
    return csv;
  }
}

// Export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Analytics;
}