/**
 * youtube-safe Storage Helper
 * Wraps chrome.storage.sync for consistent access across content scripts, 
 * background workers, and UI pages.
 */

const STORAGE_KEYS = {
  SETTINGS: 'ys_settings',
  STATS: 'ys_stats',
  CUSTOM_KEYWORDS: 'ys_custom_keywords',
  AI_CACHE: 'ys_ai_cache',
  BLOCK_HISTORY: 'ys_block_history'
};

const DEFAULT_SETTINGS = {
  enabled: true,
  categories: {
    violence: true,
    extreme: true,
    kids_unsafe: true,
    adult: true,
    inappropriate: true
  },
  ai_mode: false,
  ai_strictness: 'normal',
  is_premium: false,
  time_limit: 0, // 0 means no limit
  passcode: '',
  filter_comments: true
};

const storage = {
  /**
   * Get data from chrome.storage.sync
   * @param {string} key 
   * @param {*} defaultValue 
   * @returns {Promise<*>}
   */
  get: async (key, defaultValue = null) => {
    return new Promise((resolve) => {
      chrome.storage.sync.get([key], (result) => {
        resolve(result[key] !== undefined ? result[key] : defaultValue);
      });
    });
  },

  /**
   * Set data to chrome.storage.sync
   * @param {string} key 
   * @param {*} value 
   * @returns {Promise<void>}
   */
  set: async (key, value) => {
    return new Promise((resolve) => {
      chrome.storage.sync.set({ [key]: value }, () => {
        resolve();
      });
    });
  },

  /**
   * Get all settings
   * @returns {Promise<Object>}
   */
  getSettings: async () => {
    return await storage.get(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  },

  /**
   * Update settings
   * @param {Object} newSettings 
   */
  updateSettings: async (newSettings) => {
    const current = await storage.getSettings();
    const updated = { ...current, ...newSettings };
    await storage.set(STORAGE_KEYS.SETTINGS, updated);
    return updated;
  },

  /**
   * Get stats (today and history)
   */
  getStats: async () => {
    const today = new Date().toISOString().split('T')[0];
    const defaultStats = {
      date: today,
      blockedCount: 0,
      aiCount: 0,
      aiBlockedCount: 0,
      timeUsed: 0
    };
    
    // STORAGE_KEYS.STATS will now be an array of daily stats
    const statsHistory = await storage.get(STORAGE_KEYS.STATS, []);
    
    let todayStats = statsHistory.find(s => s.date === today);
    
    if (!todayStats) {
      todayStats = defaultStats;
    }
    
    return {
      today: todayStats,
      history: statsHistory
    };
  },

  /**
   * Increment multiple stats for today in a single operation
   * @param {Object} increments { fieldName: amount, ... }
   */
  incrementStats: async (increments) => {
    const today = new Date().toISOString().split('T')[0];
    const statsHistory = await storage.get(STORAGE_KEYS.STATS, []);
    
    let todayIndex = statsHistory.findIndex(s => s.date === today);
    
    if (todayIndex === -1) {
      const newEntry = {
        date: today,
        blockedCount: 0,
        aiCount: 0,
        aiBlockedCount: 0,
        timeUsed: 0
      };
      for (const [field, amount] of Object.entries(increments)) {
        newEntry[field] = amount;
      }
      statsHistory.push(newEntry);
    } else {
      for (const [field, amount] of Object.entries(increments)) {
        statsHistory[todayIndex][field] = (statsHistory[todayIndex][field] || 0) + amount;
      }
    }
    
    if (statsHistory.length > 30) {
      statsHistory.shift();
    }
    
    await storage.set(STORAGE_KEYS.STATS, statsHistory);
  },

  /**
   * Increment a stat for today
   * @param {string} field 'blockedCount', 'aiCount', or 'timeUsed'
   */
  incrementStat: async (field) => {
    await storage.incrementStats({ [field]: 1 });
  },

  /**
   * Old methods maintained for compatibility or refactored
   */
  incrementBlockedCount: async () => {
    await storage.incrementStat('blockedCount');
  },

  /**
   * Check whether a Premium license is currently cached as verified.
   * Reads the cache written by lib/premium.js (24h TTL) so storage.js
   * does not need premium.js loaded in content-script contexts.
   */
  isPremiumCached: async () => {
    return new Promise((resolve) => {
      chrome.storage.sync.get(['licenseKey'], (syncRes) => {
        const key = syncRes.licenseKey;
        if (!key) return resolve(false);
        chrome.storage.local.get(
          ['lastVerifiedAt', 'lastVerifiedKey'],
          (localRes) => {
            const ttl = 24 * 60 * 60 * 1000;
            const fresh =
              localRes.lastVerifiedKey === key &&
              localRes.lastVerifiedAt &&
              Date.now() - localRes.lastVerifiedAt < ttl;
            resolve(!!fresh);
          }
        );
      });
    });
  },

  /**
   * Add to block history. Free users keep 30 entries; Premium users keep 1000.
   */
  addBlockHistory: async (entry) => {
    const history = await storage.get(STORAGE_KEYS.BLOCK_HISTORY, []);
    history.push({
      ...entry,
      timestamp: new Date().toISOString()
    });
    const isPremium = await storage.isPremiumCached();
    const maxEntries = isPremium ? 1000 : 30;
    while (history.length > maxEntries) history.shift();
    await storage.set(STORAGE_KEYS.BLOCK_HISTORY, history);
  },

  /**
   * Get block history
   */
  getBlockHistory: async () => {
    return await storage.get(STORAGE_KEYS.BLOCK_HISTORY, []);
  },

  /**
   * Clear block history
   */
  clearBlockHistory: async () => {
    await storage.set(STORAGE_KEYS.BLOCK_HISTORY, []);
  },

  /**
   * Get custom keywords (blacklist/whitelist)
   */
  getCustomKeywords: async () => {
    const defaultCustom = {
      blacklist: [],
      whitelist: []
    };
    return await storage.get(STORAGE_KEYS.CUSTOM_KEYWORDS, defaultCustom);
  },

  /**
   * Set custom keywords
   */
  setCustomKeywords: async (customKeywords) => {
    await storage.set(STORAGE_KEYS.CUSTOM_KEYWORDS, customKeywords);
  }
};

// Export for ES modules (content scripts/UI) or make available globally if needed
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { storage, STORAGE_KEYS, DEFAULT_SETTINGS };
} else if (typeof self !== 'undefined') {
  // For Service Worker or Worker environment
  self.YS_STORAGE = { storage, STORAGE_KEYS, DEFAULT_SETTINGS };
} else if (typeof window !== 'undefined') {
  // For Chrome extension UI/Content scripts
  window.YS_STORAGE = { storage, STORAGE_KEYS, DEFAULT_SETTINGS };
}
