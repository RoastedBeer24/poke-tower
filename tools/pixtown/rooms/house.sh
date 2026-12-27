#!/bin/sh
# 마이 하우스's rooms: each once plain and once a wallpaper (rooms/house.mjs), then the sheet the 꾸미기 tab shows floors and wallpapers from.
cd "$(dirname "$0")/../../.." || exit 1
for r in "home_cabin" "home_1f" "home_1f up" "home_2f"; do set -- $r
  node tools/pixtown/rooms/$1.mjs $2 | tail -1 || exit 1
  for i in 0 1 2 3 4 5; do node tools/pixtown/rooms/$1.mjs $2 w$i | tail -1 || exit 1; done
done
node tools/pixtown/rooms/house.mjs
node tools/pixtown/rooms/homerooms.mjs
