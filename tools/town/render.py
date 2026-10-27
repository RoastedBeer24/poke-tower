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
import sys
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
    'mauville': ('MauvilleCity', 18, (0, 16)),  # 18: room above the north road for the Battle Tower
    'center': ('MauvilleCity_PokemonCenter_1F', 0, None),
    'center2': ('MauvilleCity_PokemonCenter_2F', 0, None),
    'mart': ('MauvilleCity_Mart', 0, None),
    'gym': ('MauvilleCity_Gym', 0, None),
    'corner': ('MauvilleCity_GameCorner', 0, None),
    'house1': ('MauvilleCity_House1', 0, None),
    'house2': ('MauvilleCity_House2', 0, None),
    'bikeshop': ('MauvilleCity_BikeShop', 0, None),
    'towerlobby': ('BattleFrontier_BattleTowerLobby', 0, None),
}

# The Battle Tower from Battle Frontier (east side), baked in at the end of Mauville's north road.
# Crop in source map blocks: x0, y0, width, height. The door is at (16, 14) in the source map.
TOWER_SRC = ('BattleFrontier_OutsideEast', 8, 0, 17, 17)
TOWER_DOOR = (16, 14)
# Where the crop's top-left block goes in Mauville map coordinates (without padding): the plaza's
# last row sits right above the road (road top is y 0), the door lines up with the road's middle (x 16).
TOWER_AT = (8, -17)
TOWER_LOBBY = 'MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY'
# The south road's last row (padded coordinates): warps to 아스달 1번 도로 (its north edge warps 0..2).
SOUTH_EXIT, SOUTH_Y = (33, 34, 35), 37
WEST_EXIT, WEST_X = (25, 26, 27, 28), 18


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


def build(map_name, pad, pattern):
    """Draw one map: (below, above, data) with walk grid, warps, npcs and signs (padded coordinates)."""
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
    data = {
        'w': TW, 'h': TH, 'pad': pad,
        'walk': [''.join(str(c) for c in r) for r in walk],
        'warps': [{'x': w_['x'] + pad, 'y': w_['y'] + pad, 'to': w_['dest_map'], 'id': int(w_['dest_warp_id'])} for w_ in meta['warp_events']],
        'npcs': [{'x': o['x'] + pad, 'y': o['y'] + pad, 'gfx': o['graphics_id']} for o in meta['object_events']],
        'signs': [{'x': b['x'] + pad, 'y': b['y'] + pad} for b in meta.get('bg_events', [])],
    }
    return below, above, data


def save(key, below, above, data):
    os.makedirs(OUT, exist_ok=True)
    below.save(os.path.join(OUT, f'{key}_below.png'), optimize=True)
    above.save(os.path.join(OUT, f'{key}_above.png'), optimize=True)
    json.dump(data, open(os.path.join(OUT, f'{key}.json'), 'w'))
    print(key, data['w'], data['h'])


def render(key, map_name, pad, pattern):
    save(key, *build(map_name, pad, pattern))


def tower_piece():
    """Cut the Battle Tower out of Battle Frontier and save it on its own (towerext.*)."""
    name, cx, cy, cw, ch = TOWER_SRC
    below, above, data = build(name, 0, None)
    box = (cx * 16, cy * 16, (cx + cw) * 16, (cy + ch) * 16)
    piece = {
        'w': cw, 'h': ch, 'src': name, 'src_x': cx, 'src_y': cy,
        'door': {'x': TOWER_DOOR[0] - cx, 'y': TOWER_DOOR[1] - cy},
        'walk': [r[cx:cx + cw] for r in data['walk'][cy:cy + ch]],
        'at': {'x': TOWER_AT[0], 'y': TOWER_AT[1]},
    }
    save('towerext', below.crop(box), above.crop(box), piece)
    return below.crop(box), above.crop(box), piece


# 송학시티: the Emerald houses become hanok of the same size with the door in the same place
# (kind, x, y, w, h, door offset or None for no door) in padded map coordinates.
HANOK = [
    ('hall', 23, 19, 6, 5, 3),       # 체육관
    ('hall', 23, 28, 7, 4, 3),       # 게임코너 (레이드 굴)
    ('giwa', 52, 20, 5, 4, 1),       # 교환소
    ('giwa', 36, 29, 4, 4, 1),       # 민가
    ('giwa', 49, 29, 5, 4, 1),       # 학자의 집
    ('choga', 54, 29, 4, 5, None),   # (no door)
]
GRASS_AT = (31, 29)


def hanok_town(town):
    sys.path.insert(0, os.path.join(HERE, '..', 'region'))
    from buildings import build as draw_building
    below, above, data = town
    gx, gy = GRASS_AT[0] * 16, GRASS_AT[1] * 16
    grass = below.crop((gx, gy, gx + 16, gy + 16))
    clear = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    walk = [list(r) for r in data['walk']]
    for kind, x, y, w, h, door in HANOK:
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                below.paste(grass, (xx * 16, yy * 16))
                above.paste(clear, (xx * 16, yy * 16))
                walk[yy][xx] = '1' if yy == y else '0'
        im, _ = draw_building(kind, w, h, door if door is not None else w // 2)
        cut = 16
        below.alpha_composite(im.crop((0, cut, im.width, im.height)), (x * 16, y * 16 + cut))
        above.alpha_composite(im.crop((0, 0, im.width, cut)), (x * 16, y * 16))
    # Village things: guardian posts at the south gate, stone lanterns by the tower road, a 솟대 and a cairn.
    from props import PROPS
    for name, x, y in (('jangseung', 32, 35), ('jangseung', 37, 35), ('lantern', 31, 20), ('lantern', 37, 20),
                       ('obelisk', 30, 18), ('sotdae', 41, 33), ('cairn', 47, 34)):
        im, tw, th, solid = PROPS[name]
        left, top = x * 16, (y - th + 1) * 16
        cut = (th - solid) * 16
        below.alpha_composite(im.crop((0, cut, im.width, im.height)), (left, top + cut))
        if cut:
            above.alpha_composite(im.crop((0, 0, im.width, cut)), (left, top))
        for dy in range(solid):
            for dx in range(tw):
                walk[y - dy][x + dx] = '0'
    data['walk'] = [''.join(r) for r in walk]


def bake_tower(town, piece_imgs):
    """Paste the tower into the town images and grid, and add its door as warp to the lobby."""
    below, above, data = town
    pb, pa, piece = piece_imgs
    pad = data['pad']
    ox, oy = (TOWER_AT[0] + pad) * 16, (TOWER_AT[1] + pad) * 16
    clear = Image.new('RGBA', pb.size, (0, 0, 0, 0))
    below.paste(pb, (ox, oy))
    above.paste(clear, (ox, oy))
    above.alpha_composite(pa, (ox, oy))
    walk = [list(r) for r in data['walk']]
    for y, row in enumerate(piece['walk']):
        for x, c in enumerate(row):
            walk[TOWER_AT[1] + pad + y][TOWER_AT[0] + pad + x] = c
    data['walk'] = [''.join(r) for r in walk]
    dx, dy = TOWER_AT[0] + piece['door']['x'] + pad, TOWER_AT[1] + piece['door']['y'] + pad
    data['warps'].append({'x': dx, 'y': dy, 'to': TOWER_LOBBY, 'id': 0})
    return len(data['warps']) - 1


if __name__ == '__main__':
    town = None
    for k, (m, p, pat) in MAPS.items():
        if k == 'mauville':
            town = build(m, p, pat)
            continue
        if k == 'towerlobby':
            continue
        render(k, m, p, pat)
    door_warp = bake_tower(town, tower_piece())
    hanok_town(town)
    # 송학시티's south road leads down 1번 도로 to 솔뫼마을 (아스달). Arrive walking up into town.
    for x in SOUTH_EXIT:
        town[2]['warps'].append({'x': x, 'y': SOUTH_Y, 'to': 'asdal/route1', 'id': SOUTH_EXIT.index(x), 'dir': 'up'})
    # West road -> 2번 도로 (its east edge warps 0..3). Arrive walking right into town.
    for i, y in enumerate(WEST_EXIT):
        town[2]['warps'].append({'x': WEST_X, 'y': y, 'to': 'asdal/route2', 'id': i, 'dir': 'right'})
    save('mauville', *town)
    # The lobby's exit mats lead back to the tower door in Mauville.
    lb, la, ld = build(*MAPS['towerlobby'][0:1], 0, None)
    for w in ld['warps']:
        if w['to'] == 'MAP_BATTLE_FRONTIER_OUTSIDE_EAST':
            w['to'], w['id'] = 'MAP_MAUVILLE_CITY', door_warp
    save('towerlobby', lb, la, ld)
    print('tower door warp', door_warp)
