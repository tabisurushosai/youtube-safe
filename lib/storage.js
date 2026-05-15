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
  passcode: ''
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
   * Get stats
   */
  getStats: async () => {
    const today = new Date().toISOString().split('T')[0];
    const defaultStats = {
      date: today,
      blockedCount: 0
    };
    const stats = await storage.get(STORAGE_KEYS.STATS, defaultStats);
    
    // Reset if it's a new day
    if (stats.date !== today) {
      return defaultStats;
    }
    return stats;
  },

  /**
   * Increment blocked count
   */
  incrementBlockedCount: async () => {
    const stats = await storage.getStats();
    stats.blockedCount += 1;
    await storage.set(STORAGE_KEYS.STATS, stats);
  },

  /**
   * Add to block history
   */
  addBlockHistory: async (entry) => {
    const history = await storage.get(STORAGE_KEYS.BLOCK_HISTORY, []);
    history.push({
      ...entry,
      timestamp: new Date().toISOString()
    });
    if (history.length > 100) history.shift();
    await storage.set(STORAGE_KEYS.BLOCK_HISTORY, history);
  },

  /**
   * Get block history
   */
  getBlockHistory: async () => {
    return await storage.get(STORAGE_KEYS.BLOCK_HISTORY, []);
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
