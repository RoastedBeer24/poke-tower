#!/bin/sh
# 마이 하우스's rooms: each once plain and once a wallpaper (rooms/house.mjs), the same twice more for the HD look (HD=1, HD=2: public/scenes/hd, and the floors without painted shadows, `_hd`),
# then the farm buildings' rooms, and the sheet the 꾸미기 tab shows floors and wallpapers from. `sh house.sh hd` = only the HD files.
cd "$(dirname "$0")/../../.." || exit 1
one() { [ "$ONLY" = hd ] || node tools/pixtown/rooms/$1.mjs $2 $3 | tail -1 || exit 1; for h in 1 2; do HD=$h node tools/pixtown/rooms/$1.mjs $2 $3 | tail -1 || exit 1; done; }
ONLY=$1
for r in "home_cabin" "home_1f" "home_1f up" "home_2f"; do set -- $r
  one $1 $2; for i in 0 1 2 3 4 5; do one $1 $2 w$i; done
done
for r in home_green home_barn home_mush home_mill; do one $r; done
[ "$ONLY" = hd ] && exit 0
node tools/pixtown/rooms/house.mjs
node tools/pixtown/rooms/homerooms.mjs
