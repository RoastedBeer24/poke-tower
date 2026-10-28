"""The 아스달 region map (X menu → 지도): Emerald's own region map, with every place where its source map sits.

Every outdoor 아스달 map is a whole Emerald map, so it keeps that map's region map section (mapkit `sec`; the fan-tileset
maps set theirs by hand). Rooms take the section of the outdoor map whose warps lead into them (a room copied from
another town still belongs to the town it stands in); maps reached by no outdoor warp (지하대동굴) have none.

Writes client/public/region/<region>/regionmap.png (31x19 squares of 8px; sections start at square (1, 2)), regionmap_cursor.png (the
blinking square, 2 frames) and regionmap.json ({sections: {SEC: [x, y, w, h]}}), and `sec` into index.json.
Run by build.py after the maps."""
import json
import os
import shutil
from PIL import Image
from mapkit import OUT
from render import fetch

GFX = 'graphics/pokenav/region_map/'
# The picture: Emerald's tilemap from its top-left corner, 31x19 squares (the coast runs past the 28x15 grid of map
# sections, which starts at square (1, 2)).
X0, Y0, W, H = 0, 0, 31, 19
# Places outside the region's own maps that sit on it: the lobby town is 첨탑시티 (the old Mauville).
EXTRA = {'MAUVILLE_CITY'}


def image(region):
    tiles = Image.open(fetch(GFX + 'map.png')).convert('RGBA')
    tilemap = open(fetch(GFX + 'map.bin'), 'rb').read()   # affine BG: one byte a tile, 64 tiles a row
    out = Image.new('RGBA', (W * 8, H * 8))
    for y in range(H):
        for x in range(W):
            v = tilemap[(Y0 + y) * 64 + X0 + x]
            out.paste(tiles.crop((v % 16 * 8, v // 16 * 8, v % 16 * 8 + 8, v // 16 * 8 + 8)), (x * 8, y * 8))
    out.save(os.path.join(OUT, region, 'regionmap.png'), optimize=True)
    shutil.copy(fetch(GFX + 'cursor_small.png'), os.path.join(OUT, region, 'regionmap_cursor.png'))


def build(region='asdal'):
    ip = os.path.join(OUT, region, 'index.json')
    index = json.load(open(ip))
    # Maps no longer built (their file is gone) leave the index.
    for k in [k for k in index if not os.path.exists(os.path.join(OUT, k + '.json'))]:
        print('  dropped from the index:', k)
        del index[k]
    warps = {k: json.load(open(os.path.join(OUT, k + '.json')))['warps'] for k in index}
    # Rooms: the section of the outdoor map you walk in from (through other rooms too).
    sec = {k: v['sec'] for k, v in index.items() if v['outdoor'] and v.get('sec')}
    todo = list(sec)
    while todo:
        k = todo.pop()
        for w in warps[k]:
            to = w['to']
            if to in index and not index[to]['outdoor'] and to not in sec:
                sec[to] = sec[k]
                todo.append(to)
    for k, v in index.items():
        if k in sec:
            v['sec'] = sec[k]
        else:
            v.pop('sec', None)
    json.dump(dict(sorted(index.items())), open(ip, 'w'), ensure_ascii=False, indent=1)
    known = {s['id'].replace('MAPSEC_', ''): s for s in json.load(open(fetch('src/data/region_map/region_map_sections.json')))['map_sections']}
    used = set(sec.values()) | EXTRA
    missing = used - set(known)
    assert not missing, f'unknown region map sections: {missing}'
    json.dump({'sections': {s: [known[s]['x'], known[s]['y'], known[s]['width'], known[s]['height']] for s in sorted(used)}},
              open(os.path.join(OUT, region, 'regionmap.json'), 'w'), separators=(',', ':'))
    image(region)
    print('region map:', len(sec), 'maps placed;', ', '.join(sorted(k for k in index if k not in sec)), 'off the map')


if __name__ == '__main__':
    build()
