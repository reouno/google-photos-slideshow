# Echo Show · Echo Frame 2.1

[日本語](#日本語)

A Chrome extension on your Mac picks photos from the Google Photos timeline. FFmpeg converts each photo into a silent 10-second H.264 clip (800 × 480) for Silk on Echo Show 5. No Amazon Photos account required.

**Use a trusted home LAN.** The stream uses unencrypted HTTP. Never expose the ports to the internet or share the PIN, logs or generated `extension/key.txt`.

### Setup

1. Connect the Mac and Echo Show to the same LAN. Install Node.js 22+ and FFmpeg with libx264. With Homebrew, run `brew install node ffmpeg` if both are missing.
2. In Terminal, type `cd` followed by a space, drag the extracted `echo-show` folder into the window and press Return. Run `bash start.command`. If several addresses appear, run the command for the Echo Show’s network. Leave Terminal open.
3. **Use your usual Chrome profile.** Google rejected sign-in during testing with a separate, automatically launched profile. In your usual profile, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select `echo-show/extension`. Do this once and keep the folder in place.
4. Open [Google Photos](https://photos.google.com/) in a dedicated tab. On the main timeline, click **Extensions → Echo Frame** once. Leave it **ON**. The tab scrolls and reloads automatically.
5. In Silk, enter the full URL from Terminal, including `http://` and `:8081/`. Enter the six-digit PIN without waiting for the first clip. Tap **PLAY** when it appears.
6. Press **Control+C** in Terminal to stop streaming. Clicking the extension again only stops new photos. Buffered clips keep playing. To restart, repeat steps 2, 4 and 5.

### Troubleshooting

| Status | Action |
| --- | --- |
| MAC | Start the server first. Check Chrome’s local network permission and the extension folder. |
| 一覧 | Bring the main timeline to the foreground. Close any open photo or album. |
| 画像 | Check the extension’s access to Google image hosts. |
| Cannot connect | Check the URL, guest Wi-Fi isolation and macOS firewall permissions for Node. Restart the server to pair a different device. |
| Playback stalls | Reload Silk and try the compatibility button below PLAY. Fullscreen may close between photos. |

The extension sends JPEGs to a local process on 127.0.0.1 port 18081. Video clips stay in memory. Only one device can pair per session.

## 日本語

Mac の Chrome 拡張が Google フォトから写真を選び、FFmpeg が1枚ずつ10秒の無音動画（800 × 480、H.264）に変換する。再生は Echo Show 5 の Silk。Amazon Photos は不要。

**信頼できる家庭内 LAN 限定。** 映像は暗号化されない HTTP で配信する。ポートをインターネットに公開せず、ペアリング番号、ログ、初回起動時に生成される `extension/key.txt` は共有しない。

### セットアップ

1. Mac と Echo Show を同じ LAN に接続し、Mac に Node.js 22 以上と FFmpeg（libx264 対応）を用意する。両方とも未導入なら Homebrew で `brew install node ffmpeg` を実行。
2. ターミナルで `cd` の後に半角スペースを入力し、展開した `echo-show` フォルダをドラッグして Return。`bash start.command` を実行する。候補が複数出たら、Echo Show と同じ LAN のアドレスを含むコマンドを実行。ターミナルは開いたままにする。
3. **普段使っている Chrome プロファイルを使う。** テスト時に別のプロファイルで Chrome を自動起動したところ、Google にログインを拒否されたため。初回のみ `chrome://extensions` で「デベロッパー モード」をオンにし、「パッケージ化されていない拡張機能を読み込む」から `echo-show/extension` を選ぶ。以後フォルダは移動しない。
4. 専用タブで [Google フォト](https://photos.google.com/) の日付別の一覧を開き、右上のパズルアイコン → **Echo Frame** を一度クリック。緑の **ON** が出たらそのままにする。スクロールと再読み込みは自動。
5. Echo Show の Silk で、ターミナルに出た URL を `http://` から `:8081/` まで入力。「動画準備済み」を待たずに6桁の番号を入力し、**PLAY** が出たら押す。
6. 終了はターミナルで **Control+C**。拡張の再クリックで止まるのは写真の追加だけで、準備済みの動画は流れ続ける。次回は手順 2、4、5 を繰り返す。

### 困ったとき

| 状態 | 対処 |
| --- | --- |
| MAC | Mac 側を先に起動し、Chrome のローカルネットワーク許可と拡張フォルダの場所を確認。 |
| 一覧 | 個別の写真やアルバムを閉じ、「フォト」のタブを前面に出す。 |
| 画像 | 拡張機能に Google の画像配信先へのアクセス許可があるか確認。 |
| 接続できない | URL、ゲスト Wi-Fi の端末間通信制限、macOS のファイアウォールでの Node の受信許可を確認。別端末に切り替えるときはサーバーを再起動。 |
| 再生が止まる | Silk で再読み込みし、「互換モードで再生」を選ぶ。写真の切り替え時に全画面が解除される場合あり。 |

拡張は同じ Mac の 127.0.0.1（ポート 18081）に JPEG を送信。動画はメモリ内に保持し、再生端末は起動ごとに1台に限定する。
