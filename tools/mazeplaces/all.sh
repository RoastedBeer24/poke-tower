#!/bin/sh
# every room at once, on all cores; then the parts put together
cd "$(dirname "$0")/../.." && T=$(mktemp -d) && N=$(nproc) && i=0; P=; F=; while [ $i -lt $N ]; do PART=$i/$N OUTJ=$T/$i.json node tools/mazeplaces/build.mjs & P="$P $!"; F="$F $T/$i.json"; i=$((i+1)); done; for p in $P; do wait $p || exit 1; done
PARTS="${F# }" node tools/mazeplaces/build.mjs none; rm -r "$T"
