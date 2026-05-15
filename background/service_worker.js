/**
 * service_worker.js
 * Background script for YouTube Safe.
 * Handles AI API calls and time limit tracking.
 */

// Import storage helper
importScripts('../lib/storage.js');

const { storage } = window.YS_STORAGE || {}; 
// Note: In service worker, window is not defined. 
// My storage.js needs to handle this.

/**
 * Handle messages from content scripts
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'HEARTBEAT') {
    handleHeartbeat(sender.tab.id);
  }
  return true;
});

/**
 * Handle heartbeat to track time
 */
async function handleHeartbeat(tabId) {
  const settings = await YS_STORAGE.storage.getSettings();
  if (settings.time_limit <= 0) return;

  const stats = await YS_STORAGE.storage.getStats();
  const today = new Date().toISOString().split('T')[0];

  // We'll store time_used (in minutes) in stats
  if (!stats.timeUsed) stats.timeUsed = 0;
  
  stats.timeUsed += 1; // 1 minute heartbeat
  await YS_STORAGE.storage.set(YS_STORAGE.STORAGE_KEYS.STATS, stats);

  if (stats.timeUsed >= settings.time_limit) {
    chrome.tabs.sendMessage(tabId, { type: 'BLOCK_TIME_EXCEEDED' });
  }
}

/**
 * Periodic check (in case content script is not sending heartbeats correctly)
 * But heartbeats are more reliable for "active" time.
 */
