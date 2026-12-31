# Google Photos Slideshow

> **No warranty.** Tested on December 31, 2026: photo playback on Android and iPad, and continuous test video playback in Silk on Echo Show. Changes to the Google Photos web interface may break the slideshow.

[日本語](#日本語) · [MIT License](LICENSE)

Turn an Echo Show, Android tablet or iPad into a digital photo frame. Play photos at random from your Google Photos timeline without creating an album or downloading the entire library.

Select **Code → Download ZIP**, extract the archive and follow the guide for your device.

| Setup guide | Requirements |
| --- | --- |
| [Echo Show](echo-show/README.md) | Silk and a Mac on the same LAN, Chrome, Node.js 22+, FFmpeg with libx264 |
| [Android](android/README.md) | Firefox and Violentmonkey |
| [iPad](ipad/README.md) | Safari and Userscripts |

The scripts scroll through [Google Photos](https://photos.google.com/) and sample loaded images. Some photos may repeat or never appear. Screenshots, private photos and video thumbnails may appear on the display. Check the account before starting and stop before switching accounts.

Keep the browser open. Sleep or an expired login can interrupt playback. Controls are in Japanese.

### Tests

Run from the repository root with Node.js 22+ and FFmpeg with libx264. No Google account required.

```sh
node --test echo-show/check.mjs
node ipad/check.cjs
for mode in default css net blob; do node android/check.cjs "$mode"; done
```

## 日本語

> **動作保証なし。** 2026.12.31 時点で、Android・iPad での写真再生と、Echo Show の Silk でのテスト動画の連続再生を実機で確認済み。今後、Google フォトのブラウザ表示の仕様が変わると動かなくなる可能性あり。

Google フォトの日付別の一覧から写真をランダムに選んで繰り返し表示する。専用アルバムの作成や写真の一括ダウンロードは不要。

**Code → Download ZIP** からダウンロードし、展開後に使う機種の手順へ。

| 設定手順 | 必要なもの |
| --- | --- |
| [Echo Show](echo-show/README.md#日本語) | Silk、同じ LAN 上の Mac、Chrome、Node.js 22 以上、FFmpeg（libx264 対応） |
| [Android](android/README.md#日本語) | Firefox、Violentmonkey |
| [iPad](ipad/README.md#日本語) | Safari、Userscripts |

[Google フォト](https://photos.google.com/) を自動スクロールし、読み込めた画像から選ぶ仕組み。重複や表示されない写真もある。私的な写真、スクリーンショット、動画の表紙も対象になるため、開始前にアカウントを確認し、切り替える前に再生を停止する。

再生中はブラウザを開いたままにする。スリープやログイン期限切れで再生が止まる場合がある。

### テスト

Node.js 22 以上と FFmpeg（libx264 対応）を用意し、リポジトリ直下で[テストコマンド](#tests)を実行。Google アカウントは不要。

[MIT ライセンス](LICENSE)
