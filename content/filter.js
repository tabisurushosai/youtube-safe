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

// 動作確認用
const tiles = getAllVideoTiles();
console.log(`Found ${tiles.length} video tiles.`);
