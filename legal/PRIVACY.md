# Privacy Policy / プライバシーポリシー

Last updated: 2026-05-17

## English

**Developer**: 旅する書斎 (Tabisurushosai)
**Contact**: patvessel+legal@gmail.com

This software does not collect, store, or transmit any personal information
of users. All processing is performed locally on the user's device.

### Third-party services
- This software does not communicate with any third-party services
  without explicit user action.
- If applicable, anonymous crash reports may be sent to the developer
  for stability improvement.

### Premium license verification
When the user voluntarily enters a Premium license key, the extension
sends only that license key (a randomly generated UUID v4) to the
license verification endpoint
`https://yebisu-licenses.vercel.app/api/verify` over HTTPS in order
to confirm that the key is valid. No personal information, browsing
history, or video data is transmitted in this request.

- **Transmitted data**: license key only.
- **Frequency**: at most once every 24 hours per device (the result is
  cached locally; if verification fails due to a network error, the
  previously cached result is used so the user is not locked out).
- **Purpose**: to determine whether Premium features should be unlocked.
- **Opt-out**: do not enter a license key, or remove it from the
  Settings screen at any time. The cached verification timestamp is
  cleared when the license key is removed.

When the user clicks "Upgrade to Premium", the extension opens
`https://yebisu-licenses.vercel.app/checkout` in a new browser tab.
Any payment processing is handled there by Stripe, not by this
extension; please refer to Stripe's privacy policy for details on
payment-related data.

### AI judgement (optional)
When the user voluntarily enables the AI judgement feature and supplies
their own API key, the extension sends only video titles and channel
names to the AI provider (e.g. Anthropic / Google) configured by the
user. The user's API key and the choice of provider are stored locally
on the device. No data is sent to any AI provider unless the user
explicitly enables this feature.

### Children's privacy
This software does not knowingly collect data from users under 13.

### Changes
We may update this policy. The latest version is published in this file.

## 日本語

**開発者**: 旅する書斎 (tabisurushosai)
**連絡先**: patvessel+legal@gmail.com

本ソフトウェアは利用者の個人情報を一切収集・保存・送信しません。
すべての処理は利用者の端末内で完結します。

### 第三者サービス
- 利用者の明示的な操作なしに、第三者サービスと通信することはありません。
- 安定性向上のため、匿名のクラッシュレポートが送信される場合があります。

### Premium ライセンス検証通信について
利用者が任意で Premium ライセンスキーを入力した場合に限り、本拡張機能は
ライセンスキー（ランダム生成された UUID v4）のみを、ライセンス検証用エン
ドポイント `https://yebisu-licenses.vercel.app/api/verify` に HTTPS で
送信し、キーが有効かを確認します。この通信には個人情報・閲覧履歴・動画
データは一切含まれません。

- **送信内容**: ライセンスキーのみ
- **通信頻度**: 1端末あたり 24 時間に最大 1 回（結果はローカルにキャッ
  シュされ、ネットワーク障害時は直近のキャッシュ結果が用いられるため、
  オフラインでも利用可能）
- **目的**: Premium 機能を解放してよいかの判定
- **オプトアウト方法**: ライセンスキーを入力しない、または設定画面から
  いつでも削除できます。削除時にキャッシュされた検証情報も合わせて消去
  されます。

「Premium にアップグレード」ボタンを押すと、新しいタブで
`https://yebisu-licenses.vercel.app/checkout` が開きます。決済処理は
Stripe 上で行われ、本拡張機能は決済情報を一切取り扱いません。決済関連の
データ取り扱いについては Stripe のプライバシーポリシーをご参照ください。

### AI 判定機能（任意）
利用者が任意で AI 判定機能を有効にし、自身の API キーを入力した場合に
限り、本拡張機能は動画タイトルとチャンネル名のみを、利用者が指定した AI
プロバイダ（Anthropic / Google 等）に送信します。API キーおよびプロバイ
ダ選択はすべて端末内に保存されます。利用者が明示的にこの機能を有効化し
ない限り、AI プロバイダへの送信は行われません。

### 13歳未満の利用
本ソフトウェアは13歳未満の利用者からデータを意図的に収集することはありません。

### 変更
本ポリシーは更新されることがあります。最新版は本ファイルに掲載されます。
