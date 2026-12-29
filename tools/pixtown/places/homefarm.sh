#!/bin/sh
# 마이 하우스's new farm, once a season: the plain look (it also writes the map and data/farmplan.json), then the HD one. `sh homefarm.sh autumn` = one season.
cd "$(dirname "$0")" && for s in ${*:-spring summer autumn winter}; do node homefarm.mjs $s && HD=1 node homefarm.mjs $s && HD=2 node homefarm.mjs $s || exit 1; done
