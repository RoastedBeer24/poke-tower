"""Render a pokeemerald map into the lobby town assets.

Reads the decompiled map/tileset data (downloaded into tools/town/cache by fetch.sh) and writes
client/public/town/:
  <name>_below.png  tiles drawn under characters
  <name>_above.png  tiles drawn over characters (roofs, tree tops)
  <name>.json       size, walkable grid, warps (doors) and the original NPC spots
Run: python3 tools/town/render.py
"""
import json
import os
import struct
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'cache')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town')
TREES = {'MauvilleCity': (0, 16)}  # top-left of a 2x2 tree pattern inside the map
PAD = 6  # border blocks drawn around the map so the camera never shows black

NUM_PRIMARY_TILES = 512
NUM_PRIMARY_METATILES = 512
NUM_PRIMARY_PALS = 6


def read_pal(path):
    lines = open(path).read().split('\n')
    n = int(lines[2])
    return [tuple(int(x) for x in lines[3 + i].split()) for i in range(n)]


def load_tileset(kind, name):
    base = os.path.join(CACHE, 'data', 'tilesets', kind, name)
    tiles = Image.open(os.path.join(base, 'tiles.png'))
    # 4bpp indexed: pixel values are palette indices 0..15.
    if tiles.mode != 'P':
        tiles = tiles.convert('P')
    w, h = tiles.size
    px = tiles.load()
    tile_list = []
    for ty in range(h // 8):
        for tx in range(w // 8):
            tile_list.append([[px[tx * 8 + x, ty * 8 + y] & 15 for x in range(8)] for y in range(8)])
    raw = open(os.path.join(base, 'metatiles.bin'), 'rb').read()
    metatiles = [struct.unpack_from('<8H', raw, i * 16) for i in range(len(raw) // 16)]
    attr_raw = open(os.path.join(base, 'metatile_attributes.bin'), 'rb').read()
    attrs = [struct.unpack_from('<H', attr_raw, i * 2)[0] for i in range(len(attr_raw) // 2)]
    pals = [read_pal(os.path.join(base, 'palettes', f'{i:02d}.pal')) for i in range(16)]
    return tile_list, metatiles, attrs, pals


def render(map_name, layout_name, primary, secondary, out_name):
    p_tiles, p_meta, p_attr, p_pals = load_tileset('primary', primary)
    s_tiles, s_meta, s_attr, s_pals = load_tileset('secondary', secondary)
    tiles = p_tiles[:NUM_PRIMARY_TILES] + [None] * max(0, NUM_PRIMARY_TILES - len(p_tiles)) + s_tiles
    pals = p_pals[:NUM_PRIMARY_PALS] + s_pals[NUM_PRIMARY_PALS:]

    def metatile(i):
        if i < NUM_PRIMARY_METATILES:
            return p_meta[i], p_attr[i]
        return s_meta[i - NUM_PRIMARY_METATILES], s_attr[i - NUM_PRIMARY_METATILES]

    meta = json.load(open(os.path.join(CACHE, 'data', 'maps', map_name, 'map.json')))
    lay = os.path.join(CACHE, 'data', 'layouts', layout_name)
    raw = open(os.path.join(lay, 'map.bin'), 'rb').read()
    border = struct.unpack('<4H', open(os.path.join(lay, 'border.bin'), 'rb').read())
    cells = struct.unpack(f'<{len(raw) // 2}H', raw)
    W = {'MauvilleCity': 40}.get(map_name) or int(len(cells) ** 0.5)
    H = len(cells) // W
    TW, TH = W + PAD * 2, H + PAD * 2
    below = Image.new('RGBA', (TW * 16, TH * 16), (0, 0, 0, 0))
    above = Image.new('RGBA', (TW * 16, TH * 16), (0, 0, 0, 0))
    bp, ap = below.load(), above.load()

    def draw_tile(img_px, entry, ox, oy):
        idx = entry & 0x3FF
        hflip = (entry >> 10) & 1
        vflip = (entry >> 11) & 1
        pal = pals[(entry >> 12) & 15]
        t = tiles[idx] if idx < len(tiles) else None
        if not t:
            return
        for y in range(8):
            for x in range(8):
                c = t[7 - y if vflip else y][7 - x if hflip else x]
                if c == 0:
                    continue
                r, g, b = pal[c]
                img_px[ox + x, oy + y] = (r, g, b, 255)

    walk = []
    for ty in range(TH):
        row = []
        for tx in range(TW):
            mx, my = tx - PAD, ty - PAD
            if 0 <= mx < W and 0 <= my < H:
                v = cells[my * W + mx]
                mid, coll = v & 0x3FF, (v >> 10) & 3
            else:
                # Outside the map: a dense forest copied from the map's own tree blocks.
                tx0, ty0 = TREES.get(map_name, (0, 0))
                mid, coll = cells[(ty0 + my % 2) * W + tx0 + mx % 2] & 0x3FF, 1
            row.append(1 if coll == 0 else 0)
            m, attr = metatile(mid)
            layer = (attr >> 12) & 0xF  # 0 normal, 1 covered, 2 split
            ox, oy = tx * 16, ty * 16
            # The ground: always the bottom half of the metatile; "covered" also puts the top half underneath.
            fill = Image.new('RGBA', (1, 1))
            for k in range(4):
                draw_tile(bp, m[k], ox + (k % 2) * 8, oy + (k // 2) * 8)
            for k in range(4):
                draw_tile(bp if layer == 1 else ap, m[4 + k], ox + (k % 2) * 8, oy + (k // 2) * 8)
            del fill
        walk.append(row)
    # Base colour behind transparent ground pixels (palette 0 colour 0 of the primary set).
    bg = Image.new('RGBA', below.size, tuple(p_pals[0][0]) + (255,))
    bg.alpha_composite(below)
    os.makedirs(OUT, exist_ok=True)
    bg.save(os.path.join(OUT, f'{out_name}_below.png'), optimize=True)
    above.save(os.path.join(OUT, f'{out_name}_above.png'), optimize=True)
    data = {
        'w': TW, 'h': TH, 'pad': PAD,
        'walk': [''.join(str(c) for c in r) for r in walk],
        'warps': [{'x': w_['x'] + PAD, 'y': w_['y'] + PAD, 'to': w_['dest_map']} for w_ in meta['warp_events']],
        'npcs': [{'x': o['x'] + PAD, 'y': o['y'] + PAD, 'gfx': o['graphics_id']} for o in meta['object_events']],
        'signs': [{'x': b['x'] + PAD, 'y': b['y'] + PAD} for b in meta.get('bg_events', [])],
    }
    json.dump(data, open(os.path.join(OUT, f'{out_name}.json'), 'w'))
    print(out_name, TW, TH)


if __name__ == '__main__':
    render('MauvilleCity', 'MauvilleCity', 'general', 'mauville', 'mauville')
