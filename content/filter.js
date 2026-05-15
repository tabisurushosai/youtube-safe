console.log('YouTube Safe Filter loaded');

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
function filterTiles() {
  const keywords = window.YouTubeSafeKeywords ? window.YouTubeSafeKeywords.getAllKeywords() : [];
  if (keywords.length === 0) return;

  const tiles = getAllVideoTiles();

  tiles.forEach(tile => {
    // すでに処理済みの場合はスキップ (属性で管理)
    if (tile.hasAttribute('data-yt-safe-checked')) return;

    // タイトルとチャンネル名を取得
    // セレクタはYouTubeの仕様変更により変わる可能性があるため、複数の候補を確認
    const titleElement = tile.querySelector('#video-title, #video-title-link, .title');
    const channelElement = tile.querySelector('#text.ytd-channel-name, #channel-name, .ytd-channel-name');

    const title = titleElement ? titleElement.textContent.trim() : '';
    const channel = channelElement ? channelElement.textContent.trim() : '';

    // キーワードマッチング (大文字小文字を区別しない)
    const isMatch = keywords.some(keyword => {
      const lowerKeyword = keyword.toLowerCase();
      return title.toLowerCase().includes(lowerKeyword) || channel.toLowerCase().includes(lowerKeyword);
    });

    if (isMatch) {
      console.log(`[YouTube Safe] Blocked: "${title}" in channel "${channel}"`);
      
      // 非表示にする (CSSクラスを適用)
      tile.classList.add('yt-safe-hidden');
      
      // オプション: プレースホルダーを挿入する場合
      // const placeholder = document.createElement('div');
      // placeholder.className = 'yt-safe-blocked-placeholder';
      // tile.parentNode.insertBefore(placeholder, tile);
    }

    // 処理済みフラグを立てる
    tile.setAttribute('data-yt-safe-checked', 'true');
  });
}

/**
 * MutationObserverの初期化
 */
function initObserver() {
  // 初回実行
  filterTiles();

  // DOMの変化を監視
  const observer = new MutationObserver((mutations) => {
    // 変化があったらフィルタリングを実行 (デバウンス的な考慮が必要になる可能性あり)
    filterTiles();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// 実行
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initObserver);
} else {
  initObserver();
}
