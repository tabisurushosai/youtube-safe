/**
 * popup.js
 * Quick settings for YouTube Safe.
 */

const { storage } = window.YS_STORAGE;

// DOM Elements
const elements = {
  enabled: document.getElementById('enabled'),
  blockedCount: document.getElementById('blocked-count'),
  openOptionsBtn: document.getElementById('open-options')
};

/**
 * Load state and update UI
 */
const loadState = async () => {
  const settings = await storage.getSettings();
  const { today } = await storage.getStats();

  elements.enabled.checked = settings.enabled;
  elements.blockedCount.textContent = today.blockedCount;
};

/**
 * Toggle enabled state
 */
const toggleEnabled = async () => {
  const enabled = elements.enabled.checked;
  await storage.updateSettings({ enabled });
};

/**
 * Open options page
 */
const openOptions = () => {
  if (chrome.runtime.openOptionsPage) {
    chrome.runtime.openOptionsPage();
  } else {
    window.open(chrome.runtime.getURL('options/options.html'));
  }
};

// Event Listeners
document.addEventListener('DOMContentLoaded', loadState);
elements.enabled.onchange = toggleEnabled;
elements.openOptionsBtn.onclick = openOptions;
