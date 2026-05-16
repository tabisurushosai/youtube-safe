/**
 * options.js
 * Handles loading and saving configuration for the YouTube Safe extension.
 */

const { storage } = window.YS_STORAGE;

// DOM Elements
const elements = {
  enabled: document.getElementById('enabled'),
  filterComments: document.getElementById('filter-comments'),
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
  passcode: document.getElementById('passcode'),
  blacklist: document.getElementById('blacklist'),
  whitelist: document.getElementById('whitelist'),
  newBlacklistItem: document.getElementById('new-blacklist-item'),
  newWhitelistItem: document.getElementById('new-whitelist-item'),
  addBlacklistBtn: document.getElementById('add-blacklist'),
  addWhitelistBtn: document.getElementById('add-whitelist'),
  statsCount: document.getElementById('stats-count'),
  aiBlockedCount: document.getElementById('ai-blocked-count'),
  aiTotalCount: document.getElementById('ai-total-count'),
  weeklyChart: document.getElementById('weekly-chart'),
  weeklyLabels: document.getElementById('weekly-labels'),
  historyBody: document.getElementById('history-body'),
  showMoreHistoryBtn: document.getElementById('show-more-history'),
  exportCsvBtn: document.getElementById('export-csv'),
  clearHistoryBtn: document.getElementById('clear-history'),
  exportSettingsBtn: document.getElementById('export-settings'),
  importSettingsBtn: document.getElementById('import-settings'),
  importFile: document.getElementById('import-file'),
  upgradePremiumBtn: document.getElementById('upgrade-premium-btn'),
  licenseKeyInput: document.getElementById('license-key-input'),
  licenseSaveBtn: document.getElementById('license-save-btn'),
  licenseClearBtn: document.getElementById('license-clear-btn'),
  licenseKeyStatus: document.getElementById('license-key-status'),
  status: document.getElementById('status')
};

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const setLicenseStatusMessage = (text, color) => {
  if (!elements.licenseKeyStatus) return;
  elements.licenseKeyStatus.textContent = text;
  elements.licenseKeyStatus.style.color = color || '#666';
};

let currentHistoryLimit = 50;
let fullHistory = [];

/**
 * Load settings and update UI
 */
const loadSettings = async () => {
  const settings = await storage.getSettings();
  
  // Passcode Protection Check
  const passcodeOverlay = document.getElementById('passcode-overlay');
  const mainContainer = document.getElementById('main-container');
  
  if (settings.passcode && !window.YS_UNLOCKED) {
    passcodeOverlay.style.display = 'flex';
    mainContainer.style.display = 'none';
    
    document.getElementById('unlock-btn').onclick = () => {
      const input = document.getElementById('unlock-passcode').value;
      if (input === settings.passcode) {
        window.YS_UNLOCKED = true;
        passcodeOverlay.style.display = 'none';
        mainContainer.style.display = 'block';
      } else {
        document.getElementById('passcode-error').style.display = 'block';
      }
    };
    
    document.getElementById('unlock-passcode').onkeypress = (e) => {
      if (e.key === 'Enter') document.getElementById('unlock-btn').click();
    };
  } else {
    passcodeOverlay.style.display = 'none';
    mainContainer.style.display = 'block';
  }

  const customKeywords = await storage.getCustomKeywords();
  const { today, history } = await storage.getStats();

  // Basic settings
  elements.enabled.checked = settings.enabled;
  elements.filterComments.checked = settings.filter_comments !== false;
  elements.timeLimit.value = settings.time_limit || 0;
  elements.aiMode.checked = settings.ai_mode;
  elements.aiApiKey.value = settings.ai_api_key || '';
  elements.aiModel.value = settings.ai_model || 'gemini';
  elements.aiStrictness.value = settings.ai_strictness || 'normal';
  elements.passcode.value = settings.passcode || '';

  // Premium status
  const premiumStatus = document.getElementById('premium-status');
  const isPremiumActive = await (typeof premium !== 'undefined' && premium.isPremium
    ? premium.isPremium().catch(() => false)
    : Promise.resolve(false)) || settings.is_premium;
  const planLimits = typeof premium !== 'undefined' && premium.getLimits
    ? premium.getLimits(isPremiumActive)
    : { dailyAiChecks: isPremiumActive ? Infinity : 10, customKeywords: isPremiumActive ? Infinity : 10 };
  if (isPremiumActive) {
    premiumStatus.textContent = '有料版 (プレミアム機能有効)';
    premiumStatus.style.color = '#4CAF50';
    premiumStatus.style.fontWeight = 'bold';
    if (elements.upgradePremiumBtn) elements.upgradePremiumBtn.style.display = 'none';
  } else {
    premiumStatus.textContent = `無料版 (AI判定 1日${planLimits.dailyAiChecks}回まで / カスタムキーワード最大${planLimits.customKeywords}件)`;
    if (elements.upgradePremiumBtn) elements.upgradePremiumBtn.style.display = 'inline-block';
  }

  // Reflect limits on UI helper texts so the user knows the active gate.
  const customKeywordsSection = document.getElementById('custom-keywords-section');
  if (customKeywordsSection) {
    let limitNote = customKeywordsSection.querySelector('.ys-limit-note');
    if (!limitNote) {
      limitNote = document.createElement('p');
      limitNote.className = 'help-text ys-limit-note';
      limitNote.style.fontSize = '0.85em';
      limitNote.style.color = '#666';
      customKeywordsSection.appendChild(limitNote);
    }
    limitNote.textContent = isPremiumActive
      ? '※ Premium プランのため、無制限に追加できます。'
      : `※ 無料版ではブラックリスト/ホワイトリスト合計 ${planLimits.customKeywords} 件まで登録できます。`;
  }

  // Existing license key in form
  if (elements.licenseKeyInput && typeof premium !== 'undefined' && premium.getLicenseKey) {
    const storedKey = await premium.getLicenseKey().catch(() => null);
    elements.licenseKeyInput.value = storedKey || '';
    if (elements.licenseClearBtn) {
      elements.licenseClearBtn.style.display = storedKey ? 'inline-block' : 'none';
    }
    if (storedKey) {
      setLicenseStatusMessage(
        isPremiumActive ? '認証済み (Premium 有効)' : '保存済み (未認証 / オフラインか無効なキー)',
        isPremiumActive ? '#4CAF50' : '#d32f2f'
      );
    } else {
      setLicenseStatusMessage('', '#666');
    }
  }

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
  elements.statsCount.textContent = `${today.blockedCount} 件`;
  elements.aiBlockedCount.textContent = today.aiBlockedCount || 0;
  elements.aiTotalCount.textContent = today.aiCount || 0;
  renderWeeklyChart(history);

  // History
  fullHistory = await storage.getBlockHistory();
  renderHistory();
};

/**
 * Render weekly chart
 */
const renderWeeklyChart = (history) => {
  elements.weeklyChart.innerHTML = '';
  elements.weeklyLabels.innerHTML = '';

  // Get last 7 days
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7Days.push(d.toISOString().split('T')[0]);
  }

  const maxCount = Math.max(...history.map(h => h.blockedCount), 1);

  last7Days.forEach(date => {
    const dayData = history.find(h => h.date === date) || { blockedCount: 0 };
    const height = (dayData.blockedCount / maxCount) * 100;

    // Bar
    const bar = document.createElement('div');
    bar.style.flex = '1';
    bar.style.backgroundColor = '#2196F3';
    bar.style.margin = '0 2px';
    bar.style.height = `${Math.max(height, 2)}%`;
    bar.style.transition = 'height 0.3s';
    bar.title = `${date}: ${dayData.blockedCount}件`;
    elements.weeklyChart.appendChild(bar);

    // Label
    const label = document.createElement('div');
    label.style.flex = '1';
    label.style.textAlign = 'center';
    label.textContent = date.split('-').slice(1).join('/');
    elements.weeklyLabels.appendChild(label);
  });
};

/**
 * Render block history
 */
const renderHistory = () => {
  elements.historyBody.innerHTML = '';
  // Show limited entries, newest first
  const sorted = [...fullHistory].reverse();
  const visible = sorted.slice(0, currentHistoryLimit);
  
  visible.forEach(entry => {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid #f9f9f9';
    const date = new Date(entry.timestamp).toLocaleString('ja-JP');
    
    // 操作ボタン
    const actionTd = document.createElement('td');
    actionTd.style.padding = '8px';
    
    if (entry.channel) {
      const whitelistBtn = document.createElement('button');
      whitelistBtn.textContent = 'チャンネルを許可';
      whitelistBtn.style.fontSize = '10px';
      whitelistBtn.onclick = async () => {
        if (confirm(`「${entry.channel}」チャンネルをホワイトリストに追加しますか？`)) {
          const customKeywords = await storage.getCustomKeywords();
          if (!customKeywords.whitelist.includes(entry.channel)) {
            customKeywords.whitelist.push(entry.channel);
            await storage.setCustomKeywords(customKeywords);
            await loadSettings();
            showStatus('チャンネルを許可しました');
          } else {
            showStatus('既に追加されています');
          }
        }
      };
      actionTd.appendChild(whitelistBtn);
    }

    tr.innerHTML = `
      <td style="padding: 8px; font-size: 12px; color: #666;">${date}</td>
      <td style="padding: 8px; font-size: 12px; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${entry.title}">${entry.title}</td>
      <td style="padding: 8px; font-size: 12px; max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${entry.channel || ''}">${entry.channel || '-'}</td>
      <td style="padding: 8px; font-size: 12px; color: #d32f2f;">${entry.reason}</td>
    `;
    tr.appendChild(actionTd);
    elements.historyBody.appendChild(tr);
  });

  // もっと見るボタンの表示制御
  if (fullHistory.length > currentHistoryLimit) {
    elements.showMoreHistoryBtn.style.display = 'inline-block';
  } else {
    elements.showMoreHistoryBtn.style.display = 'none';
  }
};

/**
 * Save settings from UI
 */
const saveSettings = async () => {
  const settings = {
    enabled: elements.enabled.checked,
    filter_comments: elements.filterComments.checked,
    time_limit: parseInt(elements.timeLimit.value, 10) || 0,
    ai_mode: elements.aiMode.checked,
    ai_api_key: elements.aiApiKey.value,
    ai_model: elements.aiModel.value,
    ai_strictness: elements.aiStrictness.value,
    passcode: elements.passcode.value,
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
 * Export history as CSV
 */
const exportToCSV = async () => {
  const history = await storage.getBlockHistory();
  if (history.length === 0) {
    showStatus('履歴がありません');
    return;
  }

  let csvContent = '\uFEFF'; // BOM for Excel
  csvContent += '日時,タイトル,チャンネル,理由\n';
  history.forEach(entry => {
    const date = new Date(entry.timestamp).toLocaleString('ja-JP');
    const row = [
      `"${date}"`,
      `"${entry.title.replace(/"/g, '""')}"`,
      `"${entry.channel.replace(/"/g, '""')}"`,
      `"${entry.reason.replace(/"/g, '""')}"`
    ].join(',');
    csvContent += row + '\n';
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `youtube-safe-history-${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Clear all block history
 */
const clearHistory = async () => {
  if (confirm('全てのブロック履歴を消去しますか？（この操作は取り消せません）')) {
    await storage.clearBlockHistory();
    fullHistory = [];
    renderHistory();
    showStatus('履歴を消去しました');
  }
};

/**
 * Export all settings and custom keywords to JSON
 */
const exportSettings = async () => {
  const settings = await storage.getSettings();
  const customKeywords = await storage.getCustomKeywords();
  
  const data = {
    version: '1.0',
    timestamp: new Date().toISOString(),
    settings,
    customKeywords
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `youtube-safe-settings-${new Date().toISOString().split('T')[0]}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showStatus('設定をエクスポートしました');
};

/**
 * Import settings from JSON file
 */
const importSettings = (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = JSON.parse(e.target.result);
      
      if (!data.settings || !data.customKeywords) {
        throw new Error('無効な設定ファイルです');
      }

      if (confirm('現在の設定を上書きしてインポートしますか？')) {
        await storage.updateSettings(data.settings);
        await storage.setCustomKeywords(data.customKeywords);
        
        await loadSettings();
        showStatus('設定をインポートしました');
      }
    } catch (err) {
      console.error('Import failed:', err);
      alert('設定の読み込みに失敗しました: ' + err.message);
    }
    // Reset file input
    elements.importFile.value = '';
  };
  reader.readAsText(file);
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

  // Premium 判定に応じてカスタムキーワード上限を切り替え。
  // 上限はブラックリスト/ホワイトリスト合計で計算する。
  const isPremiumActive = typeof premium !== 'undefined' && premium.isPremium
    ? await premium.isPremium().catch(() => false)
    : false;
  const limits = typeof premium !== 'undefined' && premium.getLimits
    ? premium.getLimits(isPremiumActive)
    : { customKeywords: isPremiumActive ? Infinity : 10 };
  const totalKeywords =
    (customKeywords.blacklist?.length || 0) + (customKeywords.whitelist?.length || 0);
  if (totalKeywords >= limits.customKeywords) {
    alert(
      `無料版ではカスタムキーワードは合計 ${limits.customKeywords} 件までです。\n` +
      'Premium にアップグレードすると無制限に追加できます。'
    );
    return;
  }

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
elements.filterComments.onchange = saveSettings;
elements.timeLimit.onchange = saveSettings;
elements.aiMode.onchange = saveSettings;
elements.aiApiKey.onchange = saveSettings;
elements.aiModel.onchange = saveSettings;
elements.aiStrictness.onchange = saveSettings;
elements.passcode.onchange = saveSettings;
for (const checkbox of Object.values(elements.categories)) {
  if (checkbox) checkbox.onchange = saveSettings;
}

elements.addBlacklistBtn.onclick = () => addKeyword('blacklist');
elements.addWhitelistBtn.onclick = () => addKeyword('whitelist');
elements.exportCsvBtn.onclick = exportToCSV;
elements.clearHistoryBtn.onclick = clearHistory;
elements.exportSettingsBtn.onclick = exportSettings;
elements.importSettingsBtn.onclick = () => elements.importFile.click();
elements.importFile.onchange = importSettings;
elements.showMoreHistoryBtn.onclick = () => {
  currentHistoryLimit += 50;
  renderHistory();
};

if (elements.upgradePremiumBtn) {
  elements.upgradePremiumBtn.onclick = () => {
    const url = typeof premium !== 'undefined' && premium.getCheckoutUrl
      ? premium.getCheckoutUrl()
      : 'https://yebisu-licenses.vercel.app/checkout?ext=youtube-safe';
    chrome.tabs.create({ url });
    const hint = (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getMessage('checkoutOpened')) ||
      '決済ページを開きました。購入後に発行されるライセンスキーをこの画面に入力してください。';
    showStatus(hint);
  };
}

if (elements.licenseSaveBtn) {
  elements.licenseSaveBtn.onclick = async () => {
    if (typeof premium === 'undefined' || !premium.setLicenseKey) {
      setLicenseStatusMessage('Premium モジュールが読み込まれていません', '#d32f2f');
      return;
    }
    const key = (elements.licenseKeyInput.value || '').trim().toLowerCase();
    if (!key) {
      setLicenseStatusMessage('ライセンスキーを入力してください', '#d32f2f');
      return;
    }
    if (!UUID_V4_REGEX.test(key)) {
      setLicenseStatusMessage('形式が正しくありません (UUID 形式で入力してください)', '#d32f2f');
      return;
    }

    elements.licenseSaveBtn.disabled = true;
    setLicenseStatusMessage('認証中…', '#666');
    try {
      await premium.setLicenseKey(key);
      const verified = await premium.isPremium({ force: true }).catch(() => false);
      if (verified) {
        setLicenseStatusMessage('認証に成功しました。Premium 機能が有効になりました。', '#4CAF50');
        showStatus('Premium ライセンスを有効化しました');
      } else {
        setLicenseStatusMessage('保存しましたが認証に失敗しました。キーをご確認ください。', '#d32f2f');
      }
      await loadSettings();
    } catch (err) {
      console.error('License verification failed:', err);
      setLicenseStatusMessage('エラーが発生しました: ' + (err && err.message ? err.message : err), '#d32f2f');
    } finally {
      elements.licenseSaveBtn.disabled = false;
    }
  };
}

if (elements.licenseClearBtn) {
  elements.licenseClearBtn.onclick = async () => {
    if (typeof premium === 'undefined' || !premium.clearLicenseKey) return;
    if (!confirm('ライセンスキーを解除しますか？ Premium 機能が無効になります。')) return;
    await premium.clearLicenseKey();
    await loadSettings();
    showStatus('ライセンスキーを解除しました');
  };
}

// Handle enter key
elements.newBlacklistItem.onkeypress = (e) => {
  if (e.key === 'Enter') addKeyword('blacklist');
};
elements.newWhitelistItem.onkeypress = (e) => {
  if (e.key === 'Enter') addKeyword('whitelist');
};
