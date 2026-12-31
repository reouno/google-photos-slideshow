#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! command -v node >/dev/null && [ -s "$HOME/.nvm/nvm.sh" ]; then
  set +u
  . "$HOME/.nvm/nvm.sh"
  set -u
fi
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=22?0:1)'; then
  echo "Node.js 22以上が必要です。普段 node が使えるターミナルで起動してください。"
  exit 1
fi
if ! command -v ffmpeg >/dev/null; then
  if ! command -v brew >/dev/null; then
    echo "FFmpeg が必要です。Homebrew を確認してください。"
    exit 1
  fi
  echo "動画変換のために Homebrew で ffmpeg をインストールしますか？ 初回のみ。"
  read -r -p 'インストールする場合は y を入力して Return → ' reply
  case "$reply" in y|Y) brew install ffmpeg;; *) echo '中止しました。'; exit 1;; esac
fi
exec node frame.mjs
