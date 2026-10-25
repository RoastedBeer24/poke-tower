"""Render pokeemerald maps into the lobby town assets.

For each map it downloads what it needs from pret/pokeemerald into tools/town/cache and writes
client/public/town/:
  <key>_below.png  tiles drawn under characters
  <key>_above.png  tiles drawn over characters (roofs, tree tops)
  <key>.json       size, walkable grid, warps (doors), the original NPC spots and signs
Run: python3 tools/town/render.py
"""
import json
import os
import re
import struct
import urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'cache')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town')
RAW = 'https://raw.githubusercontent.com/pret/pokeemerald/master/'

NUM_PRIMARY_TILES = 512
NUM_PRIMARY_METATILES = 512
NUM_PRIMARY_PALS = 6

# key -> (map folder, padding blocks, 2x2 block pattern used for the padding or None for black)
MAPS = {
    'mauville': ('MauvilleCity', 10, (0, 16)),
    'center': ('MauvilleCity_PokemonCenter_1F', 0, None),
    'mart': ('MauvilleCity_Mart', 0, None),
    'gym': ('MauvilleCity_Gym', 0, None),
    'corner': ('MauvilleCity_GameCorner', 0, None),
    'house1': ('MauvilleCity_House1', 0, None),
    'house2': ('MauvilleCity_House2', 0, None),
    'bikeshop': ('MauvilleCity_BikeShop', 0, None),
}


def fetch(path):
    local = os.path.join(CACHE, path)
    if not os.path.exists(local):
        os.makedirs(os.path.dirname(local), exist_ok=True)
        urllib.request.urlretrieve(RAW + path, local)
    return local


def snake(name):
    return re.sub(r'(?<!^)(?=[A-Z])', '_', name).lower()


def read_pal(path):
    lines = open(path).read().split('\n')
    return [tuple(int(x) for x in lines[3 + i].split()) for i in range(int(lines[2]))]


def load_tileset(kind, ts_name):
    folder = f'data/tilesets/{kind}/{snake(ts_name.replace("gTileset_", ""))}'
    tiles = Image.open(fetch(folder + '/tiles.png'))
    if tiles.mode != 'P':
        tiles = tiles.convert('P')
    w, h = tiles.size
    px = tiles.load()
    tile_list = [[[px[tx * 8 + x, ty * 8 + y] & 15 for x in range(8)] for y in range(8)] for ty in range(h // 8) for tx in range(w // 8)]
    raw = open(fetch(folder + '/metatiles.bin'), 'rb').read()
    metatiles = [struct.unpack_from('<8H', raw, i * 16) for i in range(len(raw) // 16)]
    attr_raw = open(fetch(folder + '/metatile_attributes.bin'), 'rb').read()
    attrs = [struct.unpack_from('<H', attr_raw, i * 2)[0] for i in range(len(attr_raw) // 2)]
    pals = [read_pal(fetch(f'{folder}/palettes/{i:02d}.pal')) for i in range(16)]
    return tile_list, metatiles, attrs, pals


def render(key, map_name, pad, pattern):
    meta = json.load(open(fetch(f'data/maps/{map_name}/map.json')))
    layouts = json.load(open(fetch('data/layouts/layouts.json')))['layouts']
    lay = next(l for l in layouts if l['id'] == meta['layout'])
    W, H = lay['width'], lay['height']
    p_tiles, p_meta, p_attr, p_pals = load_tileset('primary', lay['primary_tileset'])
    s_tiles, s_meta, s_attr, s_pals = load_tileset('secondary', lay['secondary_tileset'])
    tiles = p_tiles[:NUM_PRIMARY_TILES] + [None] * max(0, NUM_PRIMARY_TILES - len(p_tiles)) + s_tiles
    pals = p_pals[:NUM_PRIMARY_PALS] + s_pals[NUM_PRIMARY_PALS:]

    def metatile(i):
        if i < NUM_PRIMARY_METATILES:
            return (p_meta[i], p_attr[i]) if i < len(p_meta) else ((0,) * 8, 0)
        j = i - NUM_PRIMARY_METATILES
        return (s_meta[j], s_attr[j]) if j < len(s_meta) else ((0,) * 8, 0)

    raw = open(fetch(lay['blockdata_filepath']), 'rb').read()
    cells = struct.unpack(f'<{len(raw) // 2}H', raw)
    TW, TH = W + pad * 2, H + pad * 2
    below = Image.new('RGBA', (TW * 16, TH * 16), (0, 0, 0, 0))
    above = Image.new('RGBA', (TW * 16, TH * 16), (0, 0, 0, 0))
    bp, ap = below.load(), above.load()

    def draw_tile(img_px, entry, ox, oy):
        idx = entry & 0x3FF
        hflip, vflip = (entry >> 10) & 1, (entry >> 11) & 1
        pal = pals[(entry >> 12) & 15]
        t = tiles[idx] if idx < len(tiles) else None
        if not t:
            return
        for y in range(8):
            for x in range(8):
                c = t[7 - y if vflip else y][7 - x if hflip else x]
                if c:
                    r, g, b = pal[c]
                    img_px[ox + x, oy + y] = (r, g, b, 255)

    walk = []
    for ty in range(TH):
        row = []
        for tx in range(TW):
            mx, my = tx - pad, ty - pad
            if 0 <= mx < W and 0 <= my < H:
                v = cells[my * W + mx]
                mid, coll = v & 0x3FF, (v >> 10) & 3
            elif pattern:
                # Outside the map: a dense forest copied from the map's own tree blocks.
                mid, coll = cells[(pattern[1] + my % 2) * W + pattern[0] + mx % 2] & 0x3FF, 1
            else:
                row.append(0)
                continue
            row.append(1 if coll == 0 else 0)
            m, attr = metatile(mid)
            layer = (attr >> 12) & 0xF  # 0 normal, 1 covered, 2 split
            ox, oy = tx * 16, ty * 16
            for k in range(4):
                draw_tile(bp, m[k], ox + (k % 2) * 8, oy + (k // 2) * 8)
            for k in range(4):
                draw_tile(bp if layer == 1 else ap, m[4 + k], ox + (k % 2) * 8, oy + (k // 2) * 8)
        walk.append(row)
    if pattern:
        bg = Image.new('RGBA', below.size, tuple(p_pals[0][0]) + (255,))
        bg.alpha_composite(below)
        below = bg
    os.makedirs(OUT, exist_ok=True)
    below.save(os.path.join(OUT, f'{key}_below.png'), optimize=True)
    above.save(os.path.join(OUT, f'{key}_above.png'), optimize=True)
    data = {
        'w': TW, 'h': TH, 'pad': pad,
        'walk': [''.join(str(c) for c in r) for r in walk],
        'warps': [{'x': w_['x'] + pad, 'y': w_['y'] + pad, 'to': w_['dest_map'], 'id': int(w_['dest_warp_id'])} for w_ in meta['warp_events']],
        'npcs': [{'x': o['x'] + pad, 'y': o['y'] + pad, 'gfx': o['graphics_id']} for o in meta['object_events']],
        'signs': [{'x': b['x'] + pad, 'y': b['y'] + pad} for b in meta.get('bg_events', [])],
    }
    json.dump(data, open(os.path.join(OUT, f'{key}.json'), 'w'))
    print(key, TW, TH)


if __name__ == '__main__':
    for k, (m, p, pat) in MAPS.items():
        render(k, m, p, pat)
