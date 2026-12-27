#!/bin/sh
# the fields of the tower defense: their cells for the game, then their pictures
cd "$(dirname "$0")/../.." && node tools/tdplaces/cells.mjs && node tools/tdplaces/build.mjs "$@"
