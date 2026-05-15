/**
 * YouTube Safe Filter - Content Script
 */

let settings = null;
let customKeywords = null;
let isBlockedByTime = false;

/**
 * YouTubeの動画タイル要素のセレクタ
 */
const VIDEO_TILE_SELECTORS = [
  'ytd-rich-item-renderer',       // ホーム画面
  'ytd-video-renderer',            // 検索結果
  'ytd-compact-video-renderer',    // サイドバー(関連動画)
  'ytd-grid-video-renderer',       // チャンネルページなどのグリッド
  'ytd-reel-item-renderer'         // ショート動画(一部)
];

/**
 * ページ内のすべての動画タイルを取得する
 */
function getAllVideoTiles() {
  const selector = VIDEO_TILE_SELECTORS.join(',');
  return document.querySelectorAll(selector);
}

/**
 * 動画タイルをフィルタリングする
 */
async function filterTiles() {
  if (!settings || !settings.enabled || isBlockedByTime) return;

  const { storage } = window.YS_STORAGE;
  const { DEFAULT_KEYWORDS } = window.YouTubeSafeKeywords;

  // フィルタリング対象の全キーワードを構築
  let activeKeywords = [];
  
  // カテゴリ別デフォルトキーワード
  for (const [cat, enabled] of Object.entries(settings.categories)) {
    if (enabled && DEFAULT_KEYWORDS[cat]) {
      activeKeywords = activeKeywords.concat(DEFAULT_KEYWORDS[cat]);
    }
  }

  // カスタムブラックリスト
  if (customKeywords && customKeywords.blacklist) {
    activeKeywords = activeKeywords.concat(customKeywords.blacklist);
  }

  // ホワイトリスト (除外)
  const whitelist = (customKeywords && customKeywords.whitelist) ? customKeywords.whitelist : [];

  const tiles = getAllVideoTiles();

  tiles.forEach(tile => {
    if (tile.hasAttribute('data-yt-safe-checked')) return;

    const titleElement = tile.querySelector('#video-title, #video-title-link, .title');
    const channelElement = tile.querySelector('#text.ytd-channel-name, #channel-name, .ytd-channel-name');

    const title = titleElement ? titleElement.textContent.trim() : '';
    const channel = channelElement ? channelElement.textContent.trim() : '';

    // ホワイトリストチェック
    const isWhitelisted = whitelist.some(item => 
      title.toLowerCase().includes(item.toLowerCase()) || 
      channel.toLowerCase().includes(item.toLowerCase())
    );

    if (isWhitelisted) {
      tile.setAttribute('data-yt-safe-checked', 'true');
      return;
    }

    // ブラックリストチェック
    const isMatch = activeKeywords.some(keyword => {
      const lowerKeyword = keyword.toLowerCase();
      return title.toLowerCase().includes(lowerKeyword) || channel.toLowerCase().includes(lowerKeyword);
    });

    if (isMatch) {
      console.log(`[YouTube Safe] Blocked: "${title}" in channel "${channel}"`);
      tile.classList.add('yt-safe-hidden');
      
      // 統計と履歴
      storage.incrementBlockedCount();
      storage.addBlockHistory({ title, channel, reason: 'Keyword Match' });
    }

    tile.setAttribute('data-yt-safe-checked', 'true');
  });

  // AI判定 (キーワードでブロックされなかったものをまとめて判定)
  if (settings.ai_mode && !isBlockedByTime) {
    const unblockedTiles = Array.from(tiles).filter(tile => 
      tile.getAttribute('data-yt-safe-checked') === 'true' && 
      !tile.classList.contains('yt-safe-hidden') &&
      !tile.hasAttribute('data-yt-safe-ai-checked')
    );

    if (unblockedTiles.length > 0) {
      // 10件ずつまとめて送る
      const batchSize = 10;
      for (let i = 0; i < unblockedTiles.length; i += batchSize) {
        const batch = unblockedTiles.slice(i, i + batchSize);
        const videoData = batch.map(tile => {
          const titleElement = tile.querySelector('#video-title, #video-title-link, .title');
          const channelElement = tile.querySelector('#text.ytd-channel-name, #channel-name, .ytd-channel-name');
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
                console.log(`[YouTube Safe] AI Blocked: "${videoData[index].title}"`);
                tile.classList.add('yt-safe-hidden');
                storage.incrementBlockedCount();
                storage.addBlockHistory({ 
                  title: videoData[index].title, 
                  channel: videoData[index].channel, 
                  reason: `AI判定: ${res.reason || '不適切'}` 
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

  document.getElementById('yt-safe-unlock-btn').onclick = async () => {
    const passcode = prompt('パスコードを入力してください:');
    const settings = await window.YS_STORAGE.storage.getSettings();
    if (settings.passcode && passcode === settings.passcode) {
      isBlockedByTime = false;
      overlay.remove();
      document.body.classList.remove('yt-safe-body-blocked');
      // 一時的に制限を無効化するなどの処理が必要だが、とりあえず消すだけ
    } else {
      alert('パスコードが違います');
    }
  };
}

/**
 * 初期化と監視
 */
async function init() {
  const { storage } = window.YS_STORAGE;
  settings = await storage.getSettings();
  customKeywords = await storage.getCustomKeywords();
  const { today } = await storage.getStats();

  // すでに時間を超過しているかチェック
  if (settings.time_limit > 0 && today.timeUsed >= settings.time_limit) {
    isBlockedByTime = true;
    showTimeBlockOverlay();
  }

  // フィルタリング開始
  filterTiles();

  const observer = new MutationObserver(() => filterTiles());
  observer.observe(document.body, { childList: true, subtree: true });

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
    }
  });
}

init();
