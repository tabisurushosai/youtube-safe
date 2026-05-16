# マネタイズ + i18n 追加仕様 v1.0

本ファイルは各 Chrome 拡張機能 (youtube-safe / parent-news / toikake) 共通で追加する仕様。
既存の SPEC.md / spec.md を補完するもの。

## 1. i18n (国際化)

### 1.1 ディレクトリ構造
```
<extension>/
├── _locales/
│   ├── en/
│   │   └── messages.json  # 英語 (デフォルト)
│   └── ja/
│       └── messages.json  # 日本語
├── manifest.json          # "default_locale": "en"
└── ...
```

### 1.2 messages.json 形式
```json
{
  "extName": { "message": "YouTube Safe Filter" },
  "extDesc": { "message": "Filter YouTube content for children..." },
  "btnSettings": { "message": "Settings" },
  ...
}
```

### 1.3 コード内での参照
- HTML: `<h1 data-i18n="extName"></h1>` + JS で `chrome.i18n.getMessage("extName")` で置換
- JS: `chrome.i18n.getMessage("extName")`
- manifest.json: `__MSG_extName__`

### 1.4 翻訳すべき文字列の対象
- UI ラベル全て
- 通知メッセージ
- エラーメッセージ
- ストアの説明文 (manifest.json の `description`)

## 2. マネタイズ (Stripe 統合)

### 2.1 アーキテクチャ

```
[Chrome拡張] -- (Premium UI) --> [Stripe Checkout] -- (Webhook) --> [Vercel Functions]
                                                                              |
                                                                              v
                                                                       [Vercel KV (Redis)]
                                                                       license_key保存
[Chrome拡張] <-- (license検証) --- [Vercel /api/verify]   <----+
```

### 2.2 拡張機能側の実装

#### a. ライセンスキー保存
`chrome.storage.sync` に `licenseKey` キーで保存。
- ライセンスキー形式: UUID v4 (例: `a1b2c3d4-e5f6-7890-abcd-ef1234567890`)

#### b. Premium 判定関数
```js
// lib/premium.js
export async function isPremium() {
  const { licenseKey } = await chrome.storage.sync.get('licenseKey');
  if (!licenseKey) return false;
  // ローカルキャッシュ確認 (1日に1回だけサーバー検証)
  const { lastVerifiedAt } = await chrome.storage.local.get('lastVerifiedAt');
  if (lastVerifiedAt && Date.now() - lastVerifiedAt < 24 * 3600 * 1000) {
    return true; // 24時間以内に検証済み
  }
  // サーバー検証
  const res = await fetch(`https://yebisu-licenses.vercel.app/api/verify?key=${licenseKey}`);
  if (res.ok) {
    await chrome.storage.local.set({ lastVerifiedAt: Date.now() });
    return true;
  }
  return false;
}
```

#### c. Premium UI
- 設定画面に「Upgrade to Premium ($3)」ボタン
- ボタン押下 → `chrome.tabs.create({ url: 'https://yebisu-licenses.vercel.app/checkout?ext=<extName>' })`
- 成功画面でライセンスキーを表示 → 拡張機能側でコピペ入力

#### d. Premium 機能の制限実装
各機能の上限値をPremium判定で切り替え:
```js
const limits = await isPremium()
  ? { keywords: Infinity, profiles: 5, aiEnabled: true }
  : { keywords: 10, profiles: 1, aiEnabled: false };
```

### 2.3 サーバー側 (別リポジトリ yebisu-licenses で実装)

これは別途立てる Vercel プロジェクト。本プロジェクトの範囲外だが、参考までに:
- POST /api/stripe/webhook : Stripe からの決済完了通知を受信、ライセンスキー発行
- GET /api/verify?key=xxx : ライセンスキー検証
- GET /checkout?ext=xxx : Stripe Checkout セッション作成 → リダイレクト

### 2.4 価格

すべての拡張機能で**$3 USD 買い切り (一度払えば永久使用)**。

## 3. ストア掲載情報の多言語化

manifest.json の name / description は __MSG_*__ で外部化。
_locales/en/messages.json および _locales/ja/messages.json で訳出。

Chrome Web Store の説明文も日本語版・英語版両方提出。

## 4. 実装タスク

以下のタスクを TODO.md に追加すること:

- [ ] M001: _locales ディレクトリ作成 (en/ja/messages.json)
- [ ] M002: 既存 UI 文字列を全て chrome.i18n.getMessage 経由に置換
- [ ] M003: manifest.json の name/description を __MSG_*__ 化
- [ ] M004: lib/premium.js 作成 (Premium 判定関数)
- [ ] M005: 設定画面に「Upgrade to Premium」ボタン追加
- [ ] M006: ボタン押下で Stripe Checkout を開くロジック
- [ ] M007: ライセンスキー入力フォーム追加
- [ ] M008: 各機能の上限値を Premium 判定で切り替え
- [ ] M009: Premium判定キャッシュ (24h)
- [ ] M010: 英語版スクリーンショット用の UI 確認
- [ ] M011: README に Premium 機能一覧を追記
- [ ] M012: プライバシーポリシーに「ライセンス検証のためのHTTP通信」を追記
