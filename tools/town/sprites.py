"""Convert pokeemerald overworld character sprites into RGBA strips for the lobby town.

Each output strip has 9 frames in this order:
  face down, face up, face left, walk down x2, walk up x2, walk left x2   (right = left mirrored)
Player sprites get 9 more frames in the same order for running.
Writes client/public/town/chars/<id>.png and chars.json (frame size per sprite).
Run: python3 tools/town/sprites.py  (fetches the PNGs it needs into tools/town/cache)
"""
import json
import os
import re
import sys
import urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'cache')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
RAW = 'https://raw.githubusercontent.com/pret/pokeemerald/master/'

WANT = sys.argv[1:] or [
    'BRENDAN_NORMAL', 'MAY_NORMAL', 'NURSE', 'MART_EMPLOYEE', 'PROF_BIRCH', 'SCIENTIST_1', 'OLD_MAN', 'WOMAN_4', 'BOY_3', 'RICH_BOY',
    'MANIAC', 'SCHOOL_KID_M', 'WALLY', 'POKEFAN_M', 'WATTSON', 'FAT_MAN', 'SCOTT', 'TWIN', 'LASS', 'HIKER', 'BLACK_BELT', 'GENTLEMAN',
    'BEAUTY', 'EXPERT_M', 'LITTLE_GIRL', 'YOUNGSTER', 'BUG_CATCHER', 'SAILOR', 'COOK', 'CAMPER', 'PICNICKER', 'REPORTER_F', 'TEALA',
    'GIRL_3', 'WOMAN_2', 'MAN_3', 'STEVEN',
    # key=GFX: a second name for a sprite whose own key is taken by an HGSS model (hg/<key>.png)
    'mystic_f=HEX_MANIAC',   # 에레시키갈: Emerald's hex maniac, the same design as her battle sprite
]


def src(path):
    return open(os.path.join(CACHE, path)).read()


def fetch(path):
    local = os.path.join(CACHE, path)
    if not os.path.exists(local):
        os.makedirs(os.path.dirname(local), exist_ok=True)
        urllib.request.urlretrieve(RAW + path, local)
    return local


def read_pal(path):
    lines = open(path).read().split('\n')
    return [tuple(int(x) for x in lines[3 + i].split()) for i in range(int(lines[2]))]


def main():
    pointers = src('src/data/object_events/object_event_graphics_info_pointers.h')
    info = src('src/data/object_events/object_event_graphics_info.h')
    tables = src('src/data/object_events/object_event_pic_tables.h')
    gfx = src('src/data/object_events/object_event_graphics.h')
    movement = src('src/event_object_movement.c')
    os.makedirs(OUT, exist_ok=True)
    # Keep what earlier runs made (berry trees, field objects, other people); add or replace these.
    cj = os.path.join(OUT, 'chars.json')
    meta = json.load(open(cj)) if os.path.exists(cj) else {}
    for name in WANT:
        key, name = name.split('=') if '=' in name else (name.lower(), name)
        m = re.search(r'\[OBJ_EVENT_GFX_%s\]\s*=\s*&(\w+)' % name, pointers)
        if not m:
            print('skip', name)
            continue
        block = re.search(r'%s = \{(.*?)\};' % m.group(1), info, re.S).group(1)
        pal_tag = re.search(r'\.paletteTag = (\w+)', block).group(1)
        w = int(re.search(r'\.width = (\d+)', block).group(1))
        h = int(re.search(r'\.height = (\d+)', block).group(1))
        table = re.search(r'\.images = (\w+)', block).group(1)
        tbody = re.search(r'%s\[\] = \{(.*?)\};' % table, tables, re.S).group(1)
        frames = re.findall(r'overworld_frame\((\w+), \d+, \d+, (\d+)\)', tbody)
        frames = frames or [(p, '0') for p in re.findall(r'obj_frame_tiles\((\w+)\)', tbody)]   # one still frame (item balls)
        pal_var = re.search(r'\{(\w+),\s*%s\}' % pal_tag, movement).group(1)
        pal_path = re.search(r'%s\[\] = INC\w+\("([^"]+)"' % pal_var, gfx).group(1)
        pal = read_pal(fetch(pal_path))
        sheets = {}
        # Player sprites also have 9 running frames after the walking ones.
        n = 18 if len(frames) >= 18 else 9
        strip = Image.new('RGBA', (w * n, h), (0, 0, 0, 0))
        order = list(range(n)) if len(frames) >= 9 else [0, 1, 2, 0, 0, 1, 1, 2, 2]
        for slot, k in enumerate(order):
            if k >= len(frames):
                k = 0
            pic, idx = frames[k]
            if pic not in sheets:
                path = re.search(r'%s\[\] = INC\w+\("([^"]+)"' % pic, gfx).group(1)
                sheets[pic] = Image.open(fetch(path))
            sh = sheets[pic]
            per_row = max(1, sh.size[0] // w)
            fi = int(idx)
            sx, sy = (fi % per_row) * w, (fi // per_row) * h
            crop = sh.crop((sx, sy, sx + w, sy + h))
            px = crop.load()
            out = strip.load()
            for y in range(h):
                for x in range(w):
                    c = px[x, y]
                    c = c if isinstance(c, int) else c[0]
                    c &= 15
                    if c:
                        r, g, b = pal[c]
                        out[slot * w + x, y] = (r, g, b, 255)
        strip.save(os.path.join(OUT, key + '.png'), optimize=True)
        meta[key] = {'w': w, 'h': h, 'frames': n}
        print(key, w, h, len(frames))
    json.dump(meta, open(os.path.join(OUT, 'chars.json'), 'w'))


if __name__ == '__main__':
    main()
