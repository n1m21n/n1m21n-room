#!/usr/bin/env bash
# A headless Chromium for the playtest bot on a Linux cloud box (no Chrome, no GPU): @sparticuz/chromium from npm,
# unpacked with its SwiftShader libraries so WebGL draws in colour on the CPU. Prints the binary; use it as
#   CHROME=$(tools/playtest-chrome.sh) node tests/playtest/bot.mjs
# On a Mac the bot uses the installed Chrome and the GPU, and this is not needed.
set -euo pipefail
DEST="${1:-$HOME/.cache/playtest-chrome}"
if [ -x "$DEST/chromium" ]; then echo "$DEST/chromium"; exit 0; fi
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
( cd "$TMP" && npm init -y >/dev/null && npm i --silent @sparticuz/chromium@^158 >/dev/null )
mkdir -p "$DEST"
node --input-type=module -e "
import c from '$TMP/node_modules/@sparticuz/chromium/build/index.js';
const p = await c.executablePath(); console.error(p);" 2> "$TMP/where"
BIN="$(tail -n1 "$TMP/where")"; SRC="$(dirname "$BIN")"
for f in chromium libEGL.so libGLESv2.so libvk_swiftshader.so libvulkan.so.1 vk_swiftshader_icd.json; do [ -e "$SRC/$f" ] && cp "$SRC/$f" "$DEST/"; done
[ -d "$SRC/al2023" ] && cp -r "$SRC/al2023" "$DEST/" || true
echo "$DEST/chromium"
