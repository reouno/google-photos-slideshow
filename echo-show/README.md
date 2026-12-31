# Echo Show · Echo Frame 2.1

Chrome on a Mac samples the Google Photos timeline. The extension sends JPEGs to a local Node.js process. FFmpeg turns each photo into a silent 10-second H.264 clip at 800 × 480 for Silk. Designed for the Echo Show 5. No Amazon Photos account is required.

**Use a trusted home LAN only.** The player uses unencrypted HTTP with a one-device pairing code. Never forward the port or share the generated key, PIN or logs. Keep the Mac running. Stop the server with Control+C.

## Quick start

1. Install Node.js 22+ and FFmpeg with libx264 on macOS. Open Terminal, type `cd `, drag the extracted `echo-show` folder into Terminal and press Return. Run `bash start.command`. If multiple LAN addresses appear, run the suggested command matching your Echo Show network.
2. In regular Chrome, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, then select the **extension** folder inside this directory. Keep it in place. Do this once.
3. Open [Google Photos](https://photos.google.com/) in a dedicated tab. With the timeline visible, click **Extensions → Echo Frame** once. Leave it **ON**.
4. In Silk, enter the full HTTP URL printed in Terminal, including port 8081. Enter the six-digit PIN immediately, then tap **PLAY** when ready. Try **互換モードで再生** if playback stalls.

## 日本語での設定

Mac と Echo Show を同じ信頼できる家庭内 LAN に接続します。映像は暗号化されない HTTP で送ります。ポートをインターネットに公開しないでください。

1. Mac に Node.js 22 以上と FFmpeg（libx264 対応）を用意します。Homebrew があれば、未導入のものを `brew install node`、`brew install ffmpeg` で入れられます。
2. ターミナルに `cd `（末尾に半角スペース）と入力し、展開した中の **echo-show** フォルダをドラッグして Return。次を実行します。

   ```sh
   bash start.command
   ```

   アドレス候補が複数出たら、Echo Show と同じ LAN のアドレスを使う行をコピーして実行します。ターミナルは開いたままにします。
3. 初回のみ、普段使う Chrome で `chrome://extensions` を開き、「デベロッパー モード」をオン。「パッケージ化されていない拡張機能を読み込む」から **echo-show 内の extension** を選択します。以後、このフォルダは移動しないでください。
4. [Google フォト](https://photos.google.com/) の日付別の一覧で、右上のパズルアイコン → **Echo Frame** を一度クリック。緑の **ON** が出たらそのままにします。自動スクロールと定期的な再読み込みがあるので、専用タブにしてください。
5. Echo Show の Silk で、ターミナルに出た URL を `http://` から `:8081/` まで入力。「動画準備済み」を待たずに6桁の番号を入力できます。準備ができたら **PLAY** を押します。
6. 終了時はターミナルで **Control+C**。拡張の再クリックだけでは準備済みの写真は引き続き流れます。次回は手順 2、4、5 を繰り返します。

## Troubleshooting / 困ったとき

| Status | What to check / 確認すること |
| --- | --- |
| MAC | Start the Mac server first. Chrome のローカルネットワーク許可と起動フォルダを確認。 |
| 一覧 | Bring the timeline tab to the front. 個別の写真やアルバムを閉じて「フォト」に戻る。 |
| 画像 | Check Chrome extension site access. Google の画像配信先へのアクセス許可を確認。 |
| No connection | Check the printed URL, LAN isolation and macOS firewall permissions for Node. ゲスト Wi-Fi や HTTPS への自動切り替えにも注意。 |
| Playback stalls | Reload Silk and try compatibility mode. 互換モードでは写真の切り替え時に全画面が解除される場合があります。 |

The extension uses a local bridge on 127.0.0.1 port 18081. Its key is generated in `extension/key.txt` on first launch. Video clips are buffered in memory. Restart the server to pair a different device.

初回起動で生成される接続キーや番号は共有しないでください。起動後のフォルダを丸ごと配布するのも避けてください。別端末とペアリングするときはサーバーを再起動します。
