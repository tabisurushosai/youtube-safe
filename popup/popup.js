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
  const settings = await storage.getSettings();
  const newState = elements.enabled.checked;

  // If disabling and passcode is set, require it
  if (!newState && settings.passcode) {
    // Revert checkbox immediately until verified
    elements.enabled.checked = true;

    showPasscodeModal(async (passcode) => {
      if (passcode === settings.passcode) {
        elements.enabled.checked = false;
        await storage.updateSettings({ enabled: false });
        return true;
      } else {
        alert(chrome.i18n.getMessage('incorrectPasscode'));
        return false;
      }
    });
  } else {
    await storage.updateSettings({ enabled: newState });
  }
};

/**
 * Show passcode modal (Duplicated/adapted from content/filter.js for simplicity)
 */
function showPasscodeModal(onVerify) {
  if (document.getElementById('yt-safe-passcode-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'yt-safe-passcode-modal';
  modal.innerHTML = `
    <div class="yt-safe-passcode-content">
      <h2>${chrome.i18n.getMessage("parentPasscodeTitle")}</h2>
      <input type="password" id="yt-safe-passcode-input" placeholder="${chrome.i18n.getMessage("passcodePlaceholder")}" maxlength="8">
      <div class="yt-safe-passcode-buttons">
        <button class="yt-safe-passcode-cancel" id="yt-safe-passcode-cancel">${chrome.i18n.getMessage("cancelButton")}</button>
        <button class="yt-safe-passcode-submit" id="yt-safe-passcode-submit">${chrome.i18n.getMessage("okButton")}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const input = document.getElementById('yt-safe-passcode-input');
  input.focus();

  const close = () => modal.remove();

  const verify = async () => {
    const success = await onVerify(input.value);
    if (success) {
      close();
    } else {
      input.value = '';
      input.focus();
    }
  };

  document.getElementById('yt-safe-passcode-cancel').onclick = close;
  document.getElementById('yt-safe-passcode-submit').onclick = verify;

  input.onkeydown = (e) => {
    if (e.key === 'Enter') verify();
    if (e.key === 'Escape') close();
  };
}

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
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  applyI18n();
  elements.enabled.onchange = toggleEnabled;
  elements.openOptionsBtn.onclick = openOptions;
});

/**
 * Apply i18n to elements with data-i18n attribute.
 */
const applyI18n = () => {
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const messageKey = element.getAttribute('data-i18n');
    if (messageKey) {
      element.textContent = chrome.i18n.getMessage(messageKey);
    }
  });
};
