/**
 * YouTube Safe Filter - Content Script
 */

let settings = null;
let customKeywords = null;
let todayStats = null;
let isBlockedByTime = false;
let isUnlockedForToday = false;

/**
 * YouTubeの動画タイル要素のセレクタ
 */
const VIDEO_TILE_SELECTORS = [
  'ytd-rich-item-renderer',       // ホーム画面
  'ytd-video-renderer',            // 検索結果 (通常動画)
  'ytd-compact-video-renderer',    // サイドバー(関連動画)
  'ytd-grid-video-renderer',       // チャンネルページなどのグリッド
  'ytd-reel-item-renderer',        // ショート動画(サムネイル)
  'ytd-reel-video-renderer',       // ショート動画(プレイヤー)
  'ytd-rich-grid-media',           // 新しいホーム画面のグリッド
  'ytd-item-section-renderer ytd-shelf-renderer', // ショート動画セクション全体
  'ytd-rich-shelf-renderer',       // ショート動画の棚
  'ytd-watch-flexy',               // 動画再生ページ本体
  '.ytp-videowall-still',          // 動画終了時の関連動画
  'ytd-ad-slot-renderer',          // 検索結果等の広告
  'ytd-horizontal-card-list-renderer', // 検索結果のカードリスト (Shorts等)
  'ytd-playlist-renderer',         // 検索結果のプレイリスト
  'ytd-channel-renderer'           // 検索結果のチャンネル
];

/**
 * YouTubeのコメント要素のセレクタ
 */
const COMMENT_SELECTORS = [
  'ytd-comment-thread-renderer',
  'ytd-comment-renderer'
];

/**
 * 検索入力候補のセレクタ
 */
const SUGGESTION_SELECTORS = [
  'ytd-search-suggestion-renderer',
  '.sbsb_c',
  '.sbqs_c'
];

/**
 * ページ内のすべての動画タイルを取得する
 */
function getAllVideoTiles() {
  const selector = VIDEO_TILE_SELECTORS.join(',');
  return document.querySelectorAll(selector);
}

/**
 * 現在の設定に基づいたアクティブなキーワードリストを取得する
 */
function getActiveKeywords() {
  const { DEFAULT_KEYWORDS } = window.YouTubeSafeKeywords;
  const categoryNames = {
    violence: '暴力系',
    extreme: '過激エンタメ',
    kids_unsafe: '子ども向け不適切',
    adult: '大人向け',
    inappropriate: '不適切表現'
  };

  let activeKeywords = [];
  for (const [cat, enabled] of Object.entries(settings.categories)) {
    if (enabled && DEFAULT_KEYWORDS[cat]) {
      const catName = categoryNames[cat] || cat;
      const keywordsWithCat = DEFAULT_KEYWORDS[cat].map(kw => ({ kw, reason: `カテゴリ: ${catName} (${kw})` }));
      activeKeywords = activeKeywords.concat(keywordsWithCat);
    }
  }

  if (customKeywords && customKeywords.blacklist) {
    const customWithCat = customKeywords.blacklist.map(kw => ({ kw, reason: `カスタムブラックリスト: ${kw}` }));
    activeKeywords = activeKeywords.concat(customWithCat);
  }

  return activeKeywords;
}

/**
 * コメントをフィルタリングする
 */
function filterComments() {
  if (!settings || !settings.enabled || !settings.filter_comments || isBlockedByTime) {
    const hiddenComments = document.querySelectorAll('.yt-safe-comment-hidden');
    hiddenComments.forEach(c => {
      c.classList.remove('yt-safe-comment-hidden');
      const text = c.querySelector('#content-text');
      if (text) text.style.display = '';
    });
    return;
  }

  const activeKeywords = getActiveKeywords();
  const whitelist = (customKeywords && customKeywords.whitelist) ? customKeywords.whitelist : [];

  const commentSelector = COMMENT_SELECTORS.join(',');
  const comments = document.querySelectorAll(commentSelector);

  comments.forEach(comment => {
    if (comment.hasAttribute('data-yt-safe-checked')) return;

    const textElement = comment.querySelector('#content-text');
    if (!textElement) return;

    const text = textElement.textContent.trim();
    if (!text) return;

    // ホワイトリスト
    const isWhitelisted = whitelist.some(kw => text.toLowerCase().includes(kw.toLowerCase()));
    if (isWhitelisted) {
      comment.setAttribute('data-yt-safe-checked', 'true');
      return;
    }

    // ブラックリスト
    const matched = activeKeywords.find(item => text.toLowerCase().includes(item.kw.toLowerCase()));

    if (matched) {
      console.log(`[YouTube Safe] Comment Blocked: "${text.substring(0, 20)}..." (Reason: ${matched.reason})`);
      comment.classList.add('yt-safe-comment-hidden');
      comment.setAttribute('data-yt-safe-reason', matched.reason);
      
      // コメントのテキスト要素を非表示にする（CSSで制御可能だが、ここでは直接制御）
      textElement.style.display = 'none';
      
      if (!comment.querySelector('.yt-safe-comment-placeholder')) {
        const placeholder = document.createElement('div');
        placeholder.className = 'yt-safe-comment-placeholder';
        placeholder.textContent = '不適切な表現が含まれるため、保護者により非表示にされました';
        textElement.parentNode.insertBefore(placeholder, textElement);
      }
    }

    comment.setAttribute('data-yt-safe-checked', 'true');
  });
}

/**
 * 検索入力候補をフィルタリングする
 */
function filterSuggestions() {
  if (!settings || !settings.enabled || isBlockedByTime) {
    const hiddenSuggestions = document.querySelectorAll('[data-yt-safe-suggestion-hidden]');
    hiddenSuggestions.forEach(s => {
      s.style.display = '';
      s.removeAttribute('data-yt-safe-suggestion-hidden');
    });
    return;
  }

  const activeKeywords = getActiveKeywords();
  const selector = SUGGESTION_SELECTORS.join(',');
  const suggestions = document.querySelectorAll(selector);

  suggestions.forEach(suggestion => {
    if (suggestion.hasAttribute('data-yt-safe-checked')) return;

    const text = suggestion.textContent.trim();
    if (!text) return;

    const matched = activeKeywords.find(item => text.toLowerCase().includes(item.kw.toLowerCase()));

    if (matched) {
      console.log(`[YouTube Safe] Suggestion Blocked: "${text}" (Reason: ${matched.reason})`);
      suggestion.style.display = 'none';
      suggestion.setAttribute('data-yt-safe-suggestion-hidden', 'true');
    }

    suggestion.setAttribute('data-yt-safe-checked', 'true');
  });
}

/**
 * 動画タイルをフィルタリングする
 */
async function filterTiles() {
  if (!settings) return;

  if (!settings.enabled || isBlockedByTime) {
    // 全解除
    const hiddenTiles = document.querySelectorAll('.yt-safe-hidden');
    hiddenTiles.forEach(tile => tile.classList.remove('yt-safe-hidden'));
    
    // watchページのブロックも解除
    const watchBlock = document.getElementById('yt-safe-watch-block');
    if (watchBlock && !isBlockedByTime) {
      watchBlock.remove();
      document.body.classList.remove('yt-safe-body-blocked');
    }
    return;
  }

  const { storage } = window.YS_STORAGE;
  const activeKeywords = getActiveKeywords();
  const whitelist = (customKeywords && customKeywords.whitelist) ? customKeywords.whitelist : [];

  const tiles = getAllVideoTiles();

  tiles.forEach(tile => {
    const isMainWatchPage = tile.tagName.toLowerCase() === 'ytd-watch-flexy';
    
    // watchページの場合は、すでにチェック済みでもURLが変わっていれば再チェックしたいが、
    // タイトル要素が出るまで待つ必要があるため、checked属性の扱いに注意
    if (tile.hasAttribute('data-yt-safe-checked') && !isMainWatchPage) return;
    
    // watchページの場合は動画IDが変わったら再チェック
    if (isMainWatchPage) {
      const videoId = new URLSearchParams(window.location.search).get('v');
      if (tile.getAttribute('data-yt-safe-video-id') === videoId) return;
      tile.setAttribute('data-yt-safe-video-id', videoId || '');
    }

    // タイトル要素の探索 (Shorts, VideoWall等も含めて広範に)
    let titleElement = tile.querySelector('#video-title, #video-title-link, .title, #headline, yt-formatted-string.title, h2.title, #overlay-title, .ytd-reel-player-header-renderer .title, .ytp-videowall-still-info-title, #title-wrapper #video-title');
    
    // watchページ特有のタイトル要素
    if (isMainWatchPage && !titleElement) {
      titleElement = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, ytd-video-primary-info-renderer .title yt-formatted-string');
    }

    // 検索結果などでタイトルが遅延ロードされる場合の対策
    if (!titleElement && tile.tagName.toLowerCase() === 'ytd-video-renderer') {
      titleElement = tile.querySelector('h3 a#video-title');
    }

    // チャンネル要素の探索
    let channelElement = tile.querySelector('#text.ytd-channel-name, #channel-name, .ytd-channel-name, #channel-title, yt-formatted-string#text, .reels-video-player-view-model-public-user-info-view-model-text, .ytd-reel-player-header-renderer #channel-name, .ytp-videowall-still-info-author, #channel-info #text');

    // watchページ特有のチャンネル要素
    if (isMainWatchPage && !channelElement) {
      channelElement = document.querySelector('ytd-video-owner-renderer #channel-name #text, ytd-video-owner-renderer a.yt-simple-endpoint');
    }

    const title = titleElement ? titleElement.textContent.trim() : '';
    const channel = channelElement ? channelElement.textContent.trim() : '';

    // タイトルもチャンネルも取れない場合はスキップ（まだロードされていない可能性がある）
    if (!title && !channel) return;

    // ホワイトリストチェック
    const isWhitelisted = whitelist.some(item => 
      title.toLowerCase().includes(item.toLowerCase()) || 
      channel.toLowerCase().includes(item.toLowerCase())
    );

    if (isWhitelisted) {
      tile.setAttribute('data-yt-safe-checked', 'true');
      if (isMainWatchPage) {
        const watchBlock = document.getElementById('yt-safe-watch-block');
        if (watchBlock) watchBlock.remove();
        document.body.classList.remove('yt-safe-body-blocked');
      }
      return;
    }

    // ブラックリストチェック
    const matched = activeKeywords.find(item => {
      const lowerKeyword = item.kw.toLowerCase();
      return title.toLowerCase().includes(lowerKeyword) || channel.toLowerCase().includes(lowerKeyword);
    });

    if (matched) {
      blockElement(tile, title, channel, matched.reason, isMainWatchPage);
    } else if (isMainWatchPage && settings.ai_mode) {
      // watchページでキーワードにヒットしなかった場合、AI判定を即座に行う
      checkAIForWatchPage(tile, title, channel);
    }

    tile.setAttribute('data-yt-safe-checked', 'true');
  });

  // AI判定 (タイル用、まとめて判定)
  // AIモードが無効な場合は何もしない
  if (!settings.ai_mode) return;

  // (既存のAI判定ロジックは watch-flexy を除外するようにフィルタリング)
  const unblockedTiles = Array.from(tiles).filter(tile => 
    tile.tagName.toLowerCase() !== 'ytd-watch-flexy' &&
    tile.getAttribute('data-yt-safe-checked') === 'true' && 
    !tile.classList.contains('yt-safe-hidden') &&
    !tile.hasAttribute('data-yt-safe-ai-checked')
  );
  
  if (unblockedTiles.length > 0) {
    // ... (既存のAI判定ロジックを継続)

    if (unblockedTiles.length > 0) {
      // 10件ずつまとめて送る
      const batchSize = 10;
      for (let i = 0; i < unblockedTiles.length; i += batchSize) {
        const batch = unblockedTiles.slice(i, i + batchSize);
        
        // 重複リクエスト防止のため、送信直前にpending状態にする
        batch.forEach(tile => tile.setAttribute('data-yt-safe-ai-checked', 'pending'));

        const videoData = batch.map(tile => {
          const titleElement = tile.querySelector('#video-title, #video-title-link, .title, #headline, yt-formatted-string.title, h2.title, #overlay-title, .ytd-reel-player-header-renderer .title');
          const channelElement = tile.querySelector('#text.ytd-channel-name, #channel-name, .ytd-channel-name, #channel-title, yt-formatted-string#text, .reels-video-player-view-model-public-user-info-view-model-text, .ytd-reel-player-header-renderer #channel-name');
          return {
            title: titleElement ? titleElement.textContent.trim() : '',
            channel: channelElement ? channelElement.textContent.trim() : ''
          };
        });

        chrome.runtime.sendMessage({ type: 'AI_CHECK_BATCH', videos: videoData }, (results) => {
          if (results && Array.isArray(results)) {
            results.forEach((res, index) => {
              const tile = batch[index];
              if (tile && res && res.suitable === false) {
                const reason = `AI判定: ${res.reason || '不適切'}`;
                console.log(`[YouTube Safe] AI Blocked: "${videoData[index].title}" (Reason: ${reason})`);
                tile.classList.add('yt-safe-hidden');
                tile.setAttribute('data-yt-safe-reason', reason);
                tile.title = `ブロック理由: ${reason}`;
                storage.incrementStats({
                  blockedCount: 1,
                  aiBlockedCount: 1
                });
                storage.addBlockHistory({ 
                  title: videoData[index].title, 
                  channel: videoData[index].channel, 
                  reason: reason 
                });
              }
              if (tile) tile.setAttribute('data-yt-safe-ai-checked', 'true');
            });
          }
        });
      }
    }
  }
}

/**
 * 要素をブロックする
 */
function blockElement(tile, title, channel, reason, isMainWatchPage = false) {
  const { storage } = window.YS_STORAGE;
  console.log(`[YouTube Safe] Blocked: "${title}" in channel "${channel}" (Reason: ${reason})`);
  
  if (isMainWatchPage) {
    showWatchBlockOverlay(reason);
  } else {
    tile.classList.add('yt-safe-hidden');
    tile.setAttribute('data-yt-safe-reason', reason);
    tile.title = `ブロック理由: ${reason}`;
  }
  
  // 統計と履歴 (watchページの場合は重複カウントを防ぐため、1回だけ)
  if (!tile.hasAttribute('data-yt-safe-blocked-logged')) {
    const increments = { blockedCount: 1 };
    if (reason.startsWith('AI判定')) {
      increments.aiBlockedCount = 1;
    }
    storage.incrementStats(increments);
    storage.addBlockHistory({ title, channel, reason: reason });
    tile.setAttribute('data-yt-safe-blocked-logged', 'true');
  }
}

/**
 * watchページ用のAI判定
 */
async function checkAIForWatchPage(tile, title, channel) {
  if (tile.hasAttribute('data-yt-safe-ai-pending')) return;
  tile.setAttribute('data-yt-safe-ai-pending', 'true');
  tile.classList.add('yt-safe-player-blur');

  chrome.runtime.sendMessage({ 
    type: 'AI_CHECK_BATCH', 
    videos: [{ title, channel }] 
  }, (results) => {
    tile.removeAttribute('data-yt-safe-ai-pending');
    tile.classList.remove('yt-safe-player-blur');
    
    if (results && results[0] && results[0].suitable === false) {
      const reason = `AI判定: ${results[0].reason || '不適切'}`;
      blockElement(tile, title, channel, reason, true);
    }
  });
}

/**
 * 動画再生ページのブロック表示
 */
function showWatchBlockOverlay(reason) {
  if (document.getElementById('yt-safe-watch-block')) {
    document.getElementById('yt-safe-watch-reason').textContent = reason;
    return;
  }

  const overlay = document.createElement('div');
  overlay.id = 'yt-safe-watch-block';
  overlay.innerHTML = `
    <div class="yt-safe-overlay-content">
      <img src="${chrome.runtime.getURL('icons/icon.svg')}" width="64">
      <h1>この動画は制限されています</h1>
      <p id="yt-safe-watch-reason-label">理由: <span id="yt-safe-watch-reason">${reason}</span></p>
      <p>保護者の方に相談してください。</p>
      <button onclick="window.history.back()">戻る</button>
    </div>
  `;
  document.body.appendChild(overlay);
  document.body.classList.add('yt-safe-body-blocked');
}

/**
 * 時間制限によるブロック表示
 */
function showTimeBlockOverlay() {
  if (document.getElementById('yt-safe-time-block')) return;

  const overlay = document.createElement('div');
  overlay.id = 'yt-safe-time-block';
  overlay.innerHTML = `
    <div class="yt-safe-overlay-content">
      <img src="${chrome.runtime.getURL('icons/icon.svg')}" width="64">
      <h1>今日の視聴時間は終了しました</h1>
      <p>保護者の方に相談してください。</p>
      <button id="yt-safe-unlock-btn">パスコードで解除 (保護者用)</button>
    </div>
  `;
  document.body.appendChild(overlay);
  document.body.classList.add('yt-safe-body-blocked');

  document.getElementById('yt-safe-unlock-btn').onclick = () => {
    showPasscodeModal(async (passcode) => {
      const settings = await window.YS_STORAGE.storage.getSettings();
      if (settings.passcode && passcode === settings.passcode) {
        isUnlockedForToday = true;
        isBlockedByTime = false;
        
        // 今日の日付を保存して永続化
        const today = new Date().toISOString().split('T')[0];
        chrome.storage.local.set({ 'ys_unlocked_date': today });

        overlay.remove();
        document.body.classList.remove('yt-safe-body-blocked');
        
        // 全ての動画を再チェック(非表示を解除)
        recheckAllTiles();
        return true; // 成功
      } else {
        alert('パスコードが違います');
        return false; // 失敗
      }
    });
  };
}

/**
 * カスタムパスコードモーダルを表示する
 */
function showPasscodeModal(onVerify) {
  if (document.getElementById('yt-safe-passcode-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'yt-safe-passcode-modal';
  modal.innerHTML = `
    <div class="yt-safe-passcode-content">
      <h2>保護者パスコード入力</h2>
      <input type="password" id="yt-safe-passcode-input" placeholder="****" maxlength="8">
      <div class="yt-safe-passcode-buttons">
        <button class="yt-safe-passcode-cancel" id="yt-safe-passcode-cancel">キャンセル</button>
        <button class="yt-safe-passcode-submit" id="yt-safe-passcode-submit">解除する</button>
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
 * 時間制限の状態をチェックし、オーバーレイの表示/非表示を切り替える
 */
function checkTimeLimit() {
  if (!settings || !todayStats || isUnlockedForToday) {
    if (isUnlockedForToday && isBlockedByTime) {
      isBlockedByTime = false;
      const overlay = document.getElementById('yt-safe-time-block');
      if (overlay) overlay.remove();
      document.body.classList.remove('yt-safe-body-blocked');
    }
    return;
  }

  if (settings.time_limit > 0 && todayStats.timeUsed >= settings.time_limit) {
    if (!isBlockedByTime) {
      isBlockedByTime = true;
      showTimeBlockOverlay();
    }
  } else {
    if (isBlockedByTime) {
      isBlockedByTime = false;
      const overlay = document.getElementById('yt-safe-time-block');
      if (overlay) overlay.remove();
      document.body.classList.remove('yt-safe-body-blocked');
    }
  }
}

/**
 * すべての動画タイルのチェック状態をリセットして再評価する
 */
function recheckAllTiles() {
  const tiles = getAllVideoTiles();
  tiles.forEach(tile => {
    tile.classList.remove('yt-safe-hidden');
    tile.removeAttribute('data-yt-safe-checked');
    tile.removeAttribute('data-yt-safe-ai-checked');
  });

  const commentSelector = COMMENT_SELECTORS.join(',');
  const comments = document.querySelectorAll(commentSelector);
  comments.forEach(comment => {
    comment.classList.remove('yt-safe-comment-hidden');
    comment.removeAttribute('data-yt-safe-checked');
    const text = comment.querySelector('#content-text');
    if (text) text.style.display = '';
    const placeholder = comment.querySelector('.yt-safe-comment-placeholder');
    if (placeholder) placeholder.remove();
  });

  const suggestions = document.querySelectorAll(SUGGESTION_SELECTORS.join(','));
  suggestions.forEach(s => {
    s.style.display = '';
    s.removeAttribute('data-yt-safe-checked');
    s.removeAttribute('data-yt-safe-suggestion-hidden');
  });

  filterTiles();
  filterComments();
  filterSuggestions();
}

/**
 * デバウンス関数
 */
function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

/**
 * 初期化と監視
 */
async function init() {
  const { storage } = window.YS_STORAGE;
  settings = await storage.getSettings();
  customKeywords = await storage.getCustomKeywords();
  const stats = await storage.getStats();
  todayStats = stats.today;

  // 永続化された解除状態をチェック
  const today = new Date().toISOString().split('T')[0];
  const localData = await new Promise(resolve => {
    chrome.storage.local.get(['ys_unlocked_date'], resolve);
  });
  if (localData.ys_unlocked_date === today) {
    isUnlockedForToday = true;
  }

  // すでに時間を超過しているかチェック
  checkTimeLimit();

  // フィルタリング開始
  filterTiles();
  filterComments();
  filterSuggestions();

  // デバウンスされたフィルタリング関数
  const debouncedFilter = debounce(() => {
    filterTiles();
    filterComments();
    filterSuggestions();
  }, 200);

  const observer = new MutationObserver(() => debouncedFilter());
  observer.observe(document.body, { childList: true, subtree: true });

  // ストレージの変更を監視してリアルタイム反映
  chrome.storage.onChanged.addListener(async (changes, areaName) => {
    if (areaName === 'sync') {
      if (changes.ys_settings) {
        const oldSettings = changes.ys_settings.oldValue;
        settings = changes.ys_settings.newValue;
        console.log('[YouTube Safe] Settings updated');
        
        if (oldSettings && oldSettings.enabled && !settings.enabled) {
          // 無効化されたので全て表示
          const hiddenTiles = document.querySelectorAll('.yt-safe-hidden');
          hiddenTiles.forEach(tile => tile.classList.remove('yt-safe-hidden'));
        } else {
          // カテゴリ変更やAIモード変更などの可能性があるため再チェック
          recheckAllTiles();
        }

        checkTimeLimit();
      }
      if (changes.ys_custom_keywords) {
        customKeywords = changes.ys_custom_keywords.newValue;
        console.log('[YouTube Safe] Custom keywords updated');
        recheckAllTiles();
      }
      if (changes.ys_stats) {
        const statsHistory = changes.ys_stats.newValue || [];
        const todayStr = new Date().toISOString().split('T')[0];
        todayStats = statsHistory.find(s => s.date === todayStr) || { date: todayStr, blockedCount: 0, aiCount: 0, timeUsed: 0 };
        checkTimeLimit();
      }
    }
  });

  // ハートビート開始 (1分おき)
  setInterval(() => {
    if (settings.enabled && !isBlockedByTime) {
      chrome.runtime.sendMessage({ type: 'HEARTBEAT' });
    }
  }, 60000);

  // メッセージ受信
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'BLOCK_TIME_EXCEEDED') {
      isBlockedByTime = true;
      showTimeBlockOverlay();
    } else if (message.type === 'TIME_LIMIT_WARNING') {
      showWarningNotification(`あと ${message.remaining} 分で視聴時間が終了します`);
    }
  });
}

/**
 * 警告通知を表示する
 */
function showWarningNotification(message) {
  const existing = document.getElementById('yt-safe-warning-notification');
  if (existing) existing.remove();

  const notification = document.createElement('div');
  notification.id = 'yt-safe-warning-notification';
  notification.innerHTML = `
    <div class="yt-safe-warning-content">
      <img src="${chrome.runtime.getURL('icons/icon16.png')}" width="16">
      <span>${message}</span>
    </div>
  `;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('yt-safe-fade-out');
    setTimeout(() => notification.remove(), 1000);
  }, 10000); // 10秒表示
}

init();
