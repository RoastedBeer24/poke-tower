#!/bin/sh
# every floor of 깊은 갱도, plain and HD: sh places/shaft.sh [strata, all by default]; the strata at the same time
cd "$(dirname "$0")/.." || exit 1
for t in ${*:-1 2 3 4}; do (for m in 0 1 2 3 4 5 6; do node places/shaft.mjs $t $m > /dev/null 2> .shaft_$t$m.err && HD=2 node places/shaft.mjs $t $m > /dev/null 2>> .shaft_$t$m.err && rm -f .shaft_$t$m.err || echo "shaft $t$m failed: tools/pixtown/.shaft_$t$m.err"; done) & done; wait
