/**
 * options.js
 * Handles loading and saving configuration for the YouTube Safe extension.
 */

const { storage } = window.YS_STORAGE;

// DOM Elements
const elements = {
  enabled: document.getElementById('enabled'),
  categories: {
    violence: document.getElementById('cat-violence'),
    extreme: document.getElementById('cat-extreme'),
    kids_unsafe: document.getElementById('cat-kids_unsafe'),
    adult: document.getElementById('cat-adult'),
    inappropriate: document.getElementById('cat-inappropriate')
  },
  timeLimit: document.getElementById('time-limit'),
  aiMode: document.getElementById('ai-mode'),
  aiApiKey: document.getElementById('ai-api-key'),
  aiModel: document.getElementById('ai-model'),
  aiStrictness: document.getElementById('ai-strictness'),
  blacklist: document.getElementById('blacklist'),
  whitelist: document.getElementById('whitelist'),
  newBlacklistItem: document.getElementById('new-blacklist-item'),
  newWhitelistItem: document.getElementById('new-whitelist-item'),
  addBlacklistBtn: document.getElementById('add-blacklist'),
  addWhitelistBtn: document.getElementById('add-whitelist'),
  statsCount: document.getElementById('stats-count'),
  status: document.getElementById('status')
};

/**
 * Load settings and update UI
 */
const loadSettings = async () => {
  const settings = await storage.getSettings();
  const customKeywords = await storage.getCustomKeywords();
  const stats = await storage.getStats();

  // Basic settings
  elements.enabled.checked = settings.enabled;
  elements.timeLimit.value = settings.time_limit || 0;
  elements.aiMode.checked = settings.ai_mode;
  elements.aiApiKey.value = settings.ai_api_key || '';
  elements.aiModel.value = settings.ai_model || 'gemini';
  elements.aiStrictness.value = settings.ai_strictness || 'normal';

  // Categories
  for (const [key, checkbox] of Object.entries(elements.categories)) {
    if (checkbox) {
      checkbox.checked = settings.categories[key] !== false;
    }
  }

  // Custom Keywords
  renderKeywordList(elements.blacklist, customKeywords.blacklist, 'blacklist');
  renderKeywordList(elements.whitelist, customKeywords.whitelist, 'whitelist');

  // Stats
  elements.statsCount.textContent = `${stats.blockedCount} 件`;
};

/**
 * Save settings from UI
 */
const saveSettings = async () => {
  const settings = {
    enabled: elements.enabled.checked,
    time_limit: parseInt(elements.timeLimit.value, 10) || 0,
    ai_mode: elements.aiMode.checked,
    ai_api_key: elements.aiApiKey.value,
    ai_model: elements.aiModel.value,
    ai_strictness: elements.aiStrictness.value,
    categories: {}
  };

  for (const [key, checkbox] of Object.entries(elements.categories)) {
    if (checkbox) {
      settings.categories[key] = checkbox.checked;
    }
  }

  await storage.updateSettings(settings);
  showStatus('設定を保存しました');
};

/**
 * Show status message
 */
const showStatus = (message) => {
  elements.status.textContent = message;
  setTimeout(() => {
    elements.status.textContent = '';
  }, 2000);
};

/**
 * Render keyword list with delete buttons
 */
const renderKeywordList = (container, list, type) => {
  container.innerHTML = '';
  list.forEach((item, index) => {
    const li = document.createElement('li');
    li.textContent = item;
    const btn = document.createElement('button');
    btn.textContent = '削除';
    btn.style.marginLeft = '10px';
    btn.onclick = () => deleteKeyword(type, index);
    li.appendChild(btn);
    container.appendChild(li);
  });
};

/**
 * Add keyword
 */
const addKeyword = async (type) => {
  const input = type === 'blacklist' ? elements.newBlacklistItem : elements.newWhitelistItem;
  const keyword = input.value.trim();
  if (!keyword) return;

  const customKeywords = await storage.getCustomKeywords();
  customKeywords[type].push(keyword);
  await storage.setCustomKeywords(customKeywords);
  
  input.value = '';
  await loadSettings();
  showStatus('キーワードを追加しました');
};

/**
 * Delete keyword
 */
const deleteKeyword = async (type, index) => {
  const customKeywords = await storage.getCustomKeywords();
  customKeywords[type].splice(index, 1);
  await storage.setCustomKeywords(customKeywords);
  await loadSettings();
  showStatus('キーワードを削除しました');
};

// Event Listeners
document.addEventListener('DOMContentLoaded', loadSettings);

// Auto-save on change
elements.enabled.onchange = saveSettings;
elements.timeLimit.onchange = saveSettings;
elements.aiMode.onchange = saveSettings;
elements.aiApiKey.onchange = saveSettings;
elements.aiModel.onchange = saveSettings;
elements.aiStrictness.onchange = saveSettings;
for (const checkbox of Object.values(elements.categories)) {
  if (checkbox) checkbox.onchange = saveSettings;
}

elements.addBlacklistBtn.onclick = () => addKeyword('blacklist');
elements.addWhitelistBtn.onclick = () => addKeyword('whitelist');

// Handle enter key
elements.newBlacklistItem.onkeypress = (e) => {
  if (e.key === 'Enter') addKeyword('blacklist');
};
elements.newWhitelistItem.onkeypress = (e) => {
  if (e.key === 'Enter') addKeyword('whitelist');
};
