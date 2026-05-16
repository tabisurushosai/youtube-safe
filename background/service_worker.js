/**
 * service_worker.js
 * Background script for YouTube Safe.
 * Handles AI API calls and time limit tracking.
 */

// Import storage, AI helper, and premium helper
importScripts('../lib/storage.js', '../lib/ai.js', '../lib/premium.js');

// Service Worker does not have 'window'. Global objects are attached to 'self'.
const storageHelper = typeof YS_STORAGE !== 'undefined' ? YS_STORAGE.storage : self.YS_STORAGE.storage;
const aiHelper = typeof YS_AI !== 'undefined' ? YS_AI.ai : self.YS_AI.ai;
const premiumHelper = typeof YS_PREMIUM !== 'undefined' ? YS_PREMIUM.premium : self.YS_PREMIUM.premium;

/**
 * Handle messages from content scripts
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'HEARTBEAT') {
    handleHeartbeat(sender.tab.id);
  } else if (request.type === 'AI_CHECK_BATCH') {
    handleAICheckBatch(request.videos).then(sendResponse);
    return true; // async response
  }
  return true;
});

/**
 * Handle batch AI check
 */
async function handleAICheckBatch(videos) {
  const settings = await storageHelper.getSettings();
  if (!settings.ai_mode || !settings.ai_api_key) {
    return videos.map(() => ({ suitable: true }));
  }

  // Check cache first
  const cache = await new Promise(resolve => {
    chrome.storage.local.get(['ai_cache'], (res) => resolve(res.ai_cache || {}));
  });

  const results = [];
  const toAnalyze = [];
  const toAnalyzeIndices = [];

  videos.forEach((v, index) => {
    const cacheKey = `${settings.ai_strictness || 'normal'}|${v.title}|${v.channel}`;
    if (cache[cacheKey] !== undefined) {
      results[index] = { suitable: cache[cacheKey], cached: true };
    } else {
      toAnalyze.push(v);
      toAnalyzeIndices.push(index);
    }
  });

  if (toAnalyze.length === 0) return results;

  const { today } = await storageHelper.getStats();

  // Premium 判定に応じて1日のAI判定上限を切り替える
  const isPremium = await premiumHelper.isPremium().catch(() => false);
  const limits = premiumHelper.getLimits(isPremium);
  if (today.aiCount >= limits.dailyAiChecks) {
    toAnalyzeIndices.forEach(idx => results[idx] = { suitable: true });
    return results;
  }

  try {
    const aiResults = await aiHelper.analyzeVideos(toAnalyze, {
      apiKey: settings.ai_api_key,
      model: settings.ai_model,
      strictness: settings.ai_strictness
    });

    aiResults.forEach((res, i) => {
      const idx = toAnalyzeIndices[i];
      results[idx] = res;
      // Update cache
      const v = toAnalyze[i];
      const cacheKey = `${settings.ai_strictness || 'normal'}|${v.title}|${v.channel}`;
      cache[cacheKey] = res.suitable;
    });

    // Save cache
    chrome.storage.local.set({ ai_cache: cache });

    // Update stats (batch size)
    await storageHelper.incrementStats({ aiCount: toAnalyze.length });

    return results;
  } catch (error) {
    console.error('AI Batch check failed:', error);
    toAnalyzeIndices.forEach(idx => results[idx] = { suitable: true });
    return results;
  }
}

/**
 * Handle heartbeat to track time
 */
async function handleHeartbeat(tabId) {
  const settings = await storageHelper.getSettings();
  if (settings.time_limit <= 0) return;

  const now = Date.now();
  
  // Get last heartbeat timestamp from local storage
  const { lastHeartbeatAt } = await new Promise(resolve => {
    chrome.storage.local.get(['lastHeartbeatAt'], (res) => resolve(res));
  });

  // If last heartbeat was less than 50 seconds ago, ignore this one
  // (Using 50s instead of 60s to allow for slight timing variations)
  if (lastHeartbeatAt && (now - lastHeartbeatAt) < 50000) {
    return;
  }

  // Update timestamp immediately to minimize race conditions
  await new Promise(resolve => {
    chrome.storage.local.set({ lastHeartbeatAt: now }, resolve);
  });

  await storageHelper.incrementStat('timeUsed');
  const { today } = await storageHelper.getStats();

  const remaining = settings.time_limit - today.timeUsed;

  if (today.timeUsed >= settings.time_limit) {
    // Notify ALL YouTube tabs that time is exceeded
    notifyTabs({ type: 'BLOCK_TIME_EXCEEDED' });
  } else if (remaining === 5 || remaining === 1) {
    // Notify remaining time
    notifyTabs({ type: 'TIME_LIMIT_WARNING', remaining: remaining });
  }
}

/**
 * Notify all YouTube tabs
 */
async function notifyTabs(message) {
  const tabs = await new Promise(resolve => {
    chrome.tabs.query({ url: '*://*.youtube.com/*' }, resolve);
  });
  tabs.forEach(tab => {
    chrome.tabs.sendMessage(tab.id, message).catch(() => {});
  });
}

/**
 * Periodic check (in case content script is not sending heartbeats correctly)
 * But heartbeats are more reliable for "active" time.
 */
