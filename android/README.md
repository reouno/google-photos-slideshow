# Android · Firefox

1. Install **Violentmonkey** in Firefox for Android. In its dashboard, create a new script, replace the entire template with the contents of [PhotoShuffle.user.js](PhotoShuffle.user.js) and save. Use **Raw** on GitHub to copy just the code.
2. Enable **Desktop site** for [Google Photos](https://photos.google.com/), sign in and open the main timeline. Reload once.
3. Tap **▶ ランダム再生** (shuffle) in the lower right, then **全画面** (fullscreen). Tap the picture to reveal controls. Tap **終了** to stop.

## 日本語での設定

1. Android 版 Firefox の「拡張機能」から **Violentmonkey** を追加します。
2. Violentmonkey のダッシュボードで「＋」から新規スクリプトを作成。[スクリプト](PhotoShuffle.user.js) の **Raw** で中身を全部コピーし、ひな形をすべて置き換えて保存します。リポジトリの ZIP はインポートしません。
3. Firefox で [Google フォト](https://photos.google.com/) を開き、メニューの「PC 版サイト」をオン。ログインして日付別の一覧を再読み込みします。
4. 右下の「▶ ランダム再生」→「全画面」を押します。横向きで使う場合は自動回転を有効にします。写真をタップすると操作ボタンが出ます。「秒」で間隔を変え、「終了」で停止します。

If the button is missing, check that only this script is enabled and the page is open in Firefox. ボタンが出ない場合は、Google フォトアプリに移動していないか、旧版と重複していないか確認してください。
