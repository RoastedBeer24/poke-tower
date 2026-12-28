#!/bin/sh
# 마이 하우스's farm, once a season.
cd "$(dirname "$0")" && for s in spring summer autumn winter; do node home.mjs $s || exit 1; done
