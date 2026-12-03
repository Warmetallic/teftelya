#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
export PLAYWRIGHT_BROWSERS_PATH=0
node_modules/.bin/playwright install chromium webkit

# На этой Ubuntu WebKit использует системный парсер GStreamer. Берём его локально, без sudo.
if [[ "$(uname -s)" != Linux || ! -f /etc/os-release ]]; then exit 0; fi
. /etc/os-release
if [[ "$ID" != ubuntu || "$VERSION_ID" != 24.04 ]] || ldconfig -p | grep -q 'libgstcodecparsers-1.0.so.0 '; then exit 0; fi
cache="$PWD/node_modules/.cache/teft-mobile"
mkdir -p "$cache/debs" "$cache/lib"
(cd "$cache/debs" && apt-get download libgstreamer-plugins-bad1.0-0)
for deb in "$cache"/debs/libgstreamer-plugins-bad1.0-0_*.deb; do dpkg-deb -x "$deb" "$cache/lib"; done
library=$(find "$cache/lib" -name libgstcodecparsers-1.0.so.0 -print -quit)
for engine in node_modules/playwright-core/.local-browsers/webkit-*/minibrowser-{gtk,wpe}/lib; do
  if [[ ! -e "$engine/libgstcodecparsers-1.0.so.0" ]]; then ln -sr "$library" "$engine/"; fi
done
