#!/bin/sh
# 오토배틀's fields: their cells for the game, then their pictures. The painter is the tower defense's (tools/tdplaces/build.mjs: one look for both games),
# run here over this folder's maps.mjs and into client/public/front/auto (the shared battle's folder: left out of the precache, cached on first use). Needs the pixelfx clone (tools/movefx/pixelfx, as tools/legendplaces does).
cd "$(dirname "$0")/../.." && node tools/autoplaces/cells.mjs || exit 1
sed 's#client/public/front/maps/#client/public/front/auto/#' tools/tdplaces/build.mjs > tools/autoplaces/.paint.mjs && node tools/autoplaces/.paint.mjs "$@"; e=$?; rm -f tools/autoplaces/.paint.mjs; exit $e
