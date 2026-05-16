# YouTube Safe Filter

不登校・発達特性児向けYouTube安全フィルタ Chrome拡張機能。
不適切なコンテンツを自動で非表示にし、子どもの健全な視聴環境を守ります。

[English version below](#youtube-safe-filter-english)

## 主な機能

- **キーワードフィルタ**: 暴力、過激、大人向けなどのカテゴリ別に動画を自動ブロック。
- **カスタムリスト**: 独自のブラックリストと、常に表示を許可するホワイトリストを管理。
- **視聴時間制限**: 1日のYouTube視聴時間を制限。超過時はブロック画面を表示（パスコード解除可能）。
- **AI判定 (Beta)**: Google Gemini または Anthropic Claude API を使用した高度な文脈判定。
- **ブロック履歴 & 統計**: ブロックされた動画の履歴確認と CSV エクスポート。

## インストール手順 (開発者モード)

1. このリポジトリをダウンロードまたはクローンします。
2. Google Chrome を開き、`chrome://extensions/` を入力して開きます。
3. 右上の「デベロッパー モード」をオンにします。
4. 「パッケージ化されていない拡張機能を読み込む」ボタンをクリックします。
5. このプロジェクトのルートディレクトリ (`youtube-safe`) を選択します。
6. YouTube を開き、動画がフィルタリングされることを確認してください。

## 使い方

1. 拡張機能アイコンをクリックし、「詳細設定を開く」を選択します。
2. ブロックしたいカテゴリにチェックを入れます。
3. 視聴時間を制限したい場合は「視聴時間制限」に分単位で入力します。
4. AI判定を利用する場合は、ご自身の Gemini または Claude の API キーを入力し、有効化してください。

## 料金プラン

| プラン | 価格 | 内容 |
| ---- | ---- | ---- |
| Free | 無料 | 基本機能をすべて利用可能 |
| Premium | **$3 USD 買い切り** | 一度のお支払いで永続利用、全機能アンロック |

## 無料版 / Premium 版の機能比較

| 機能 | 無料版 | Premium 版 |
| ---- | ---- | ---- |
| キーワードフィルタ（カテゴリ別） | ✅ | ✅ |
| ホワイトリスト / ブラックリスト | ✅ | ✅ |
| 視聴時間制限・パスコード保護 | ✅ | ✅ |
| ブロック履歴の表示 | 直近 30 件 | 最大 1,000 件 |
| カスタムキーワードの登録数 | 最大 10 件 | 無制限 |
| AI 判定（1日あたりのリクエスト数） | 1日 10 件まで | 無制限 |
| 設定の書き出し / 読み込み | ✅ | ✅ |
| 多言語対応（日本語 / 英語） | ✅ | ✅ |

## Premium へのアップグレード手順

1. 設定画面を開きます。
2. 「Upgrade to Premium ($3)」ボタンをクリックします。
3. Stripe 決済ページが開きますので、購入手続きを行ってください。
4. 決済完了後に発行されるライセンスキー（UUID 形式）を、設定画面の「ライセンスキー」入力欄に貼り付けて保存します。
5. 設定がサーバー検証され、Premium 機能が有効になります（24時間ごとに自動再検証）。

ライセンスキーは複数の端末で使い回せます（同じ Google アカウントで Chrome 同期を有効にしている場合は自動的に同期されます）。

## Chrome Web Store 提出に向けた準備

ストア提出時には以下の準備が必要です：

1. **アイコン**: `icons/` ディレクトリ内に 16x16, 48x48, 128x128 の PNG 形式が生成済みです。必要に応じて差し替えてください。
2. **スクリーンショット**:
   - フィルタリングされた YouTube 画面
   - 設定画面（options/options.html）
   - ポップアップ画面
3. **説明文**: 16,000文字以内。機能一覧と、保護者にとってのメリットを強調してください。
4. **プライバシー ポリシー**: ユーザーデータを外部サーバー（AI判定時のタイトル以外）に送信しない旨を明記してください。

## ライセンス
MIT License

---

# YouTube Safe Filter (English)

A Chrome extension that hides inappropriate YouTube content for children, especially those with developmental differences or who are at home due to school refusal.

## Features

- **Keyword filter**: Automatically blocks videos by category (violence, mature content, etc.).
- **Custom lists**: Maintain your own block/allow lists.
- **Watch time limit**: Restrict daily YouTube viewing time. Shows a block screen when exceeded (passcode-protected).
- **AI moderation (Beta)**: Advanced context-aware filtering powered by Google Gemini or Anthropic Claude.
- **Block history & statistics**: Review blocked videos and export to CSV.

## Installation (Developer Mode)

1. Download or clone this repository.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked**.
5. Select the project root directory (`youtube-safe`).
6. Open YouTube and confirm that videos are being filtered.

## How to use

1. Click the extension icon and choose **Open Settings**.
2. Check the categories you want to block.
3. To limit viewing time, enter a value in minutes under **Watch time limit**.
4. To use AI moderation, enter your own Gemini or Claude API key and enable it.

## Pricing

| Plan | Price | Description |
| ---- | ---- | ---- |
| Free | Free | All core features available |
| Premium | **$3 USD one-time payment** | Pay once, use forever. Unlocks all features. |

## Free vs Premium feature comparison

| Feature | Free | Premium |
| ---- | ---- | ---- |
| Category-based keyword filter | ✅ | ✅ |
| Allow / block lists | ✅ | ✅ |
| Watch time limit & passcode | ✅ | ✅ |
| Block history retention | Last 30 entries | Up to 1,000 entries |
| Custom keywords | Up to 10 | Unlimited |
| AI moderation (per day) | 10 requests / day | Unlimited |
| Settings export / import | ✅ | ✅ |
| Localization (English / Japanese) | ✅ | ✅ |

## How to upgrade to Premium

1. Open the Settings page.
2. Click **Upgrade to Premium ($3)**.
3. Complete payment through Stripe Checkout.
4. Paste the issued license key (UUID format) into the **License key** field on the Settings page and save.
5. The key is verified against the server and Premium features are unlocked (re-verified automatically every 24 hours).

The license key can be used across multiple devices (and is synced automatically if you have Chrome Sync enabled with the same Google account).

## License
MIT License
