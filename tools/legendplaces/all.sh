#!/bin/sh
# every place at once, on all cores; then the parts put together (WIDE=1 sh all.sh = the raids' places: half as wide again, and the outdoor places' own)
cd "$(dirname "$0")/../.." && T=$(mktemp -d) && N=$(nproc) && i=0; P=; while [ $i -lt $N ]; do PART=$i/$N OUTJ=$T/$i.json node tools/legendplaces/build.mjs & P="$P $!"; i=$((i+1)); done; for p in $P; do wait $p || exit 1; done
node -e "const f=require('fs');const o={};for(const n of f.readdirSync('$T'))Object.assign(o,JSON.parse(f.readFileSync('$T/'+n)));f.writeFileSync(process.env.WIDE?'client/src/data/raidplaces.json':'client/src/data/legendplaces.json',JSON.stringify(Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]]))))"; rm -r "$T"
