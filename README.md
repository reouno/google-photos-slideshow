# Google Photos Slideshow

Turn your Echo Show, Android tablet, or iPad into a digital photo frame with an endless, randomized slideshow from Google Photos.

Google フォトの日付別の一覧から写真をランダムに選び、繰り返し表示します。専用アルバムの作成や写真の一括ダウンロードは不要です。

| Device | What you need | Setup / 設定手順 |
| --- | --- | --- |
| Echo Show | Mac, Chrome, Node.js 22+, FFmpeg and Silk on the same LAN | [Echo Show](echo-show/README.md) |
| Android | Firefox and Violentmonkey | [Android](android/README.md) |
| iPad | Safari and Userscripts | [iPad](ipad/README.md) |

Choose **Code → Download ZIP** and extract the archive. Follow only the guide for your device. Android and iPad work without a Mac. The controls are in Japanese.

**始め方**　上の「Code → Download ZIP」で取得して展開し、使う機種の手順だけ進めてください。Android と iPad は端末だけで動きます。

## Before you start / 注意点

- Open the main [Google Photos](https://photos.google.com/) timeline in the intended account. The scripts scroll through it and sample loaded images. Photos can repeat or be missed. Bursts, hidden items and collapsed groups may be inaccessible.
- Anyone near the display can see personal images, screenshots and video thumbnails. Use a dedicated tab and stop playback before switching accounts. Keep the device powered and the browser active.
- This unofficial project relies on the Google Photos web interface. Site changes, sign-in expiry or device sleep can interrupt playback. There is no guarantee of uninterrupted operation or support for every model.

日付ごとに並ぶ「フォト」が対象です。画面に読み込めた候補から選ぶため、全写真の一巡や均等な抽選は保証できません。スクリーンショットや動画の表紙など、私的な画像も表示されます。アカウントを確認し、切り替える前に停止してください。Web 画面の変更、ログイン期限やスリープで止まることがあります。

## Checks

Run from the repository root with Node.js 22+ and FFmpeg with libx264. These checks use synthetic images, simulated browsers and local HTTP. They do not need a Google account.

```sh
node --test echo-show/check.mjs
node ipad/check.cjs
for mode in default css net blob; do node android/check.cjs "$mode"; done
```
