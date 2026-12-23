#!/bin/sh
# Draws tools/og.html into public/og.jpg. Run from hero-prototype/. Needs Google Chrome and ffmpeg.
set -e
T=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$T/profile" --no-first-run --hide-scrollbars \
  --allow-file-access-from-files --window-size=1200,630 --virtual-time-budget=3000 --screenshot="$T/og.png" "file://$PWD/tools/og.html" 2>/dev/null
ffmpeg -loglevel error -y -i "$T/og.png" -frames:v 1 -q:v 3 public/og.jpg
rm -rf "$T"
