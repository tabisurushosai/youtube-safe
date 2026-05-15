# TODO - YouTube Safe Filter

各タスクを上から1個ずつ消化。SPEC.md v1_0 参照。

## Phase 1: 拡張機能スケルトン
- [x] T001: manifest.json を Manifest V3 で作成
- [x] T002: icons/ にダミーアイコン (16/48/128px、シンプルな盾マーク)
- [x] T003: content/filter.js で「console.log('loaded')」だけの最小スクリプト
- [x] T004: 拡張機能をChromeで読み込めることを README に手順記載

## Phase 2: キーワードフィルタ
- [x] T005: lib/keywords.js でカテゴリ別デフォルトキーワード(暴力/過激/大人向け/不適切子ども向け)を定義
- [x] T006: filter.js で YouTube の動画タイル DOM 要素を querySelectorAll で取得
- [x] T007: タイトルとチャンネル名にキーワードマッチでタイル非表示
- [x] T008: filter.css でブロック表示(「保護者により非表示」)
- [x] T009: MutationObserver でページ遷移・追加読み込み時も継続フィルタ

## Phase 3: ストレージ
- [x] T010: lib/storage.js で chrome.storage.sync ラッパー
- [x] T011: ユーザーカスタムブラックリスト/ホワイトリストの保存
- [x] T012: カテゴリON/OFF設定の保存

## Phase 4: オプション画面
- [x] T013: options.html UI (チェックボックスでカテゴリON/OFF)
- [x] T014: カスタムキーワード追加/削除UI
- [x] T015: 統計表示(今日のブロック数)
- [x] T016: 視聴時間制限の設定UI

## Phase 5: ポップアップ
- [x] T017: popup.html (アイコンクリックでON/OFFトグル、今日のブロック数表示)
- [x] T018: popup.js でストレージとの同期

## Phase 6: 視聴時間制限
- [x] T019: 開始時刻記録、累積時間カウント
- [x] T020: 制限超過でYouTubeをブロック画面(「今日の視聴時間が終了しました」)に切替
- [x] T021: パスコード解除機能

## Phase 7: AI判定(有料版枠)
- [x] T022: lib/ai.js で Claude API クライアント (オプションでAPIキー入力)
- [x] T023: 動画タイル10件まとめてAIで適切性判定 (タイトル+チャンネル名)
- [x] T024: 判定結果を chrome.storage.local にキャッシュ
- [x] T025: AI判定ON/OFFと厳しさ設定 (オプション画面)

## Phase 8: 統計・レポート
- [x] T026: ブロック履歴の保存(日付/タイトル/理由)
- [x] T027: オプション画面に週次サマリー表示
- [x] T028: CSVエクスポート機能

## Phase 9: 仕上げ
- [x] T029: ロゴ・アイコンを綺麗にする
- [x] T030: README.md 更新(インストール手順・使い方)
- [x] T031: Chrome Web Store提出用の説明文・スクリーンショット準備指示をREADMEに

## Phase 10: 課金枠(枠だけ、Stripe等は後回し)
- [x] T032: 有料版フラグの storage 管理 (将来Stripe連携で更新)
- [x] T033: 無料/有料の機能差分実装(AI判定は有料時のみ動作)

## Phase 11: バグ修正・品質向上
- [x] T034: Service Worker における window 参照バグの修正
- [x] T035: 複数タブを開いている時の視聴時間計測の重複カウントを修正

## Phase 12: 機能拡張・調整
- [x] T036: AI判定の「厳しさ」設定をプロンプトに反映させる

## Phase 13: ユーザビリティとセキュリティ強化
- [x] T037: オプション画面にパスコード設定UIを追加し、初期設定を促す

## Phase 14: 品質向上
- [x] T038: 設定変更をリアルタイムで反映する（リロード不要化）

## Phase 15: ユーザビリティ向上
- [x] T039: パスコード解除状態の持続化 (その日の間は再表示しない)

## Phase 16: セキュリティと権限の適正化
- [x] T040: manifest.json に AI API エンドポイントの host_permissions を追加
- [x] T041: AI判定のパース失敗時のフォールバック処理を改善

