/**
 * service_worker.js
 * Background script for YouTube Safe.
 * Handles AI API calls and time limit tracking.
 */

// Import storage and AI helper
importScripts('../lib/storage.js', '../lib/ai.js');

const { storage } = window.YS_STORAGE || {};
const { ai } = window.YS_AI || {};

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
  const settings = await YS_STORAGE.storage.getSettings();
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
    const cacheKey = `${v.title}|${v.channel}`;
    if (cache[cacheKey] !== undefined) {
      results[index] = { suitable: cache[cacheKey], cached: true };
    } else {
      toAnalyze.push(v);
      toAnalyzeIndices.push(index);
    }
  });

  if (toAnalyze.length === 0) return results;

  const stats = await YS_STORAGE.storage.getStats();
  if (!stats.aiCount) stats.aiCount = 0;

  // 1日10件制限 (無料版のみ)
  if (!settings.is_premium && stats.aiCount >= 10) {
    toAnalyzeIndices.forEach(idx => results[idx] = { suitable: true });
    return results;
  }

  try {
    const aiResults = await YS_AI.ai.analyzeVideos(toAnalyze, {
      apiKey: settings.ai_api_key,
      model: settings.ai_model,
      strictness: settings.ai_strictness
    });

    aiResults.forEach((res, i) => {
      const idx = toAnalyzeIndices[i];
      results[idx] = res;
      // Update cache
      const v = toAnalyze[i];
      cache[`${v.title}|${v.channel}`] = res.suitable;
    });

    // Save cache
    chrome.storage.local.set({ ai_cache: cache });

    // Update stats
    stats.aiCount += toAnalyze.length;
    await YS_STORAGE.storage.set(YS_STORAGE.STORAGE_KEYS.STATS, stats);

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
