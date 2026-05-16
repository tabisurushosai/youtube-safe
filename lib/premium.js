/**
 * premium.js
 * Premium license verification helper for YouTube Safe.
 * Verifies a stored licenseKey against the yebisu-licenses server,
 * caching the result for 24 hours to minimize network requests.
 */

const PREMIUM_CONFIG = {
  VERIFY_ENDPOINT: 'https://yebisu-licenses.vercel.app/api/verify',
  CHECKOUT_ENDPOINT: 'https://yebisu-licenses.vercel.app/checkout',
  EXT_NAME: 'youtube-safe',
  CACHE_TTL_MS: 24 * 60 * 60 * 1000
};

const PREMIUM_LIMITS = {
  free: {
    dailyAiChecks: 10,
    customKeywords: 10,
    blockHistory: 30
  },
  premium: {
    dailyAiChecks: Infinity,
    customKeywords: Infinity,
    blockHistory: 1000
  }
};

const PREMIUM_KEYS = {
  LICENSE: 'licenseKey',
  LAST_VERIFIED_AT: 'lastVerifiedAt',
  LAST_VERIFIED_KEY: 'lastVerifiedKey'
};

const premium = {
  /**
   * Get the stored license key, if any.
   * @returns {Promise<string|null>}
   */
  getLicenseKey: async () => {
    return new Promise((resolve) => {
      chrome.storage.sync.get([PREMIUM_KEYS.LICENSE], (result) => {
        resolve(result[PREMIUM_KEYS.LICENSE] || null);
      });
    });
  },

  /**
   * Persist the license key (sync storage so it follows the user's profile).
   * @param {string} key
   */
  setLicenseKey: async (key) => {
    return new Promise((resolve) => {
      chrome.storage.sync.set({ [PREMIUM_KEYS.LICENSE]: key }, () => {
        // Invalidate cache on key change so the next isPremium() re-verifies.
        chrome.storage.local.remove(
          [PREMIUM_KEYS.LAST_VERIFIED_AT, PREMIUM_KEYS.LAST_VERIFIED_KEY],
          () => resolve()
        );
      });
    });
  },

  /**
   * Clear the license key and cached verification.
   */
  clearLicenseKey: async () => {
    return new Promise((resolve) => {
      chrome.storage.sync.remove([PREMIUM_KEYS.LICENSE], () => {
        chrome.storage.local.remove(
          [PREMIUM_KEYS.LAST_VERIFIED_AT, PREMIUM_KEYS.LAST_VERIFIED_KEY],
          () => resolve()
        );
      });
    });
  },

  /**
   * Determine whether the user has a valid Premium license.
   * Uses a 24h cache and only hits the server when the cache is stale
   * or the stored key changed since the last successful verification.
   * @param {{ force?: boolean }} [options]
   * @returns {Promise<boolean>}
   */
  isPremium: async (options = {}) => {
    const licenseKey = await premium.getLicenseKey();
    if (!licenseKey) return false;

    if (!options.force) {
      const cache = await new Promise((resolve) => {
        chrome.storage.local.get(
          [PREMIUM_KEYS.LAST_VERIFIED_AT, PREMIUM_KEYS.LAST_VERIFIED_KEY],
          (result) => resolve(result)
        );
      });
      const fresh =
        cache[PREMIUM_KEYS.LAST_VERIFIED_AT] &&
        Date.now() - cache[PREMIUM_KEYS.LAST_VERIFIED_AT] < PREMIUM_CONFIG.CACHE_TTL_MS &&
        cache[PREMIUM_KEYS.LAST_VERIFIED_KEY] === licenseKey;
      if (fresh) return true;
    }

    try {
      const url =
        `${PREMIUM_CONFIG.VERIFY_ENDPOINT}?key=${encodeURIComponent(licenseKey)}` +
        `&ext=${encodeURIComponent(PREMIUM_CONFIG.EXT_NAME)}`;
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) return false;
      await new Promise((resolve) => {
        chrome.storage.local.set(
          {
            [PREMIUM_KEYS.LAST_VERIFIED_AT]: Date.now(),
            [PREMIUM_KEYS.LAST_VERIFIED_KEY]: licenseKey
          },
          () => resolve()
        );
      });
      return true;
    } catch (e) {
      // Network failure: fall back to the most recent cached verification
      // for this key so an offline user is not locked out mid-session.
      const cache = await new Promise((resolve) => {
        chrome.storage.local.get(
          [PREMIUM_KEYS.LAST_VERIFIED_AT, PREMIUM_KEYS.LAST_VERIFIED_KEY],
          (result) => resolve(result)
        );
      });
      return cache[PREMIUM_KEYS.LAST_VERIFIED_KEY] === licenseKey &&
        !!cache[PREMIUM_KEYS.LAST_VERIFIED_AT];
    }
  },

  /**
   * Get feature limits based on the current premium state.
   * Returns synchronously when isPremiumValue is passed (avoids re-querying).
   * @param {boolean} [isPremiumValue] - Skip async check by passing the known value.
   * @returns {Promise<{dailyAiChecks:number, customKeywords:number, blockHistory:number}>|{dailyAiChecks:number, customKeywords:number, blockHistory:number}}
   */
  getLimits: (isPremiumValue) => {
    if (typeof isPremiumValue === 'boolean') {
      return isPremiumValue ? PREMIUM_LIMITS.premium : PREMIUM_LIMITS.free;
    }
    return premium.isPremium().then((p) =>
      p ? PREMIUM_LIMITS.premium : PREMIUM_LIMITS.free
    );
  },

  /**
   * Build the Stripe Checkout URL to upgrade the user.
   * Includes the UI locale so the checkout page can localize.
   * @returns {string}
   */
  getCheckoutUrl: () => {
    const params = new URLSearchParams({ ext: PREMIUM_CONFIG.EXT_NAME });
    try {
      const lang = chrome.i18n.getUILanguage && chrome.i18n.getUILanguage();
      if (lang) params.set('lang', lang);
    } catch (_) {
      // chrome.i18n may be unavailable in non-extension contexts (e.g. tests)
    }
    return `${PREMIUM_CONFIG.CHECKOUT_ENDPOINT}?${params.toString()}`;
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { premium, PREMIUM_CONFIG, PREMIUM_KEYS, PREMIUM_LIMITS };
} else if (typeof self !== 'undefined' && typeof window === 'undefined') {
  // Service Worker context: expose on self so importScripts() consumers can use it.
  self.YS_PREMIUM = { premium, PREMIUM_CONFIG, PREMIUM_KEYS, PREMIUM_LIMITS };
} else if (typeof window !== 'undefined') {
  window.YS_PREMIUM = { premium, PREMIUM_CONFIG, PREMIUM_KEYS, PREMIUM_LIMITS };
}
