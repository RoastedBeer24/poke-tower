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
# FireRed / LeafGreen (pokefirered): paths and tileset names prefixed 'fr:' come from there (Tanoby Ruins, Sevii Islands...).
RAW_FR = 'https://raw.githubusercontent.com/pret/pokefirered/master/'

NUM_PRIMARY_TILES = 512
NUM_PRIMARY_METATILES = 512
NUM_PRIMARY_PALS = 6

# key -> (map folder, padding blocks, 2x2 block pattern used for the padding or None for black)
MAPS = {
    'mauville': ('MauvilleCity', 18, (0, 16)),  # 18: room above the north road for the Battle Tower
    'mart': ('MauvilleCity_Mart', 0, None),
    'corner': ('MauvilleCity_GameCorner', 0, None),
    'house1': ('MauvilleCity_House1', 0, None),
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
    raw = RAW
    if path.startswith('fr:'):
        path, raw = path[3:], RAW_FR
        local = os.path.join(CACHE, 'pokefirered', path)
    else:
        local = os.path.join(CACHE, path)
    if not os.path.exists(local):
        os.makedirs(os.path.dirname(local), exist_ok=True)
        urllib.request.urlretrieve(raw + path, local)
    return local


def primary_sizes(ts_name):
    """(tiles, metatiles, palettes) in a primary tileset: Emerald 512/512/6, FireRed 640/640/7."""
    return (640, 640, 7) if ts_name.startswith('fr:') else (NUM_PRIMARY_TILES, NUM_PRIMARY_METATILES, NUM_PRIMARY_PALS)


_fr_behav = None


def fr_behaviour(b):
    """A FireRed metatile behaviour as the Emerald one of the same name (0 = normal when Emerald has none)."""
    global _fr_behav
    if _fr_behav is None:
        em = open(fetch('include/constants/metatile_behaviors.h')).read()
        em = em[em.index('enum {'):]
        names = re.findall(r'^\s*(MB_\w+)', em, re.M)
        em_id = {n: i for i, n in enumerate(names)}
        fr = open(fetch('fr:include/constants/metatile_behaviors.h')).read()
        _fr_behav = {int(v, 16): em_id.get(n, 0) for n, v in re.findall(r'#define (MB_\w+) (0x[0-9A-Fa-f]+)', fr)}
    return _fr_behav.get(b, 0)


def snake(name):
    return re.sub(r'(?<!^)(?=[A-Z])', '_', name).lower()


def read_pal(path):
    lines = open(path).read().split('\n')
    return [tuple(int(x) for x in lines[3 + i].split()) for i in range(int(lines[2]))]


def load_tileset(kind, ts_name):
    fr = ts_name.startswith('fr:')
    if fr:
        ts_name = ts_name[3:]
    folder = f'data/tilesets/{kind}/{snake(ts_name.replace("gTileset_", ""))}'
    if fr:   # FireRed's folder names don't always follow the tileset name (sevii_islands_67): ask its metatiles table
        tab = open(fetch('fr:src/data/tilesets/metatiles.h')).read()
        hit = re.search(r'gMetatiles_%s\[\] = INCBIN_U16\("(data/tilesets/[^"]+)/metatiles\.bin"' % ts_name.replace('gTileset_', ''), tab)
        folder = 'fr:' + (hit.group(1) if hit else folder)
    meta_folder = folder
    # Secret bases share their metatiles (secondary/secret_base/) between the cave colours (secret_base/red_cave/...).
    if kind == 'secondary' and ts_name.startswith('gTileset_SecretBase') and ts_name != 'gTileset_SecretBase':
        folder = 'data/tilesets/secondary/secret_base/' + snake(ts_name.replace('gTileset_SecretBase', ''))
        meta_folder = 'data/tilesets/secondary/secret_base'
    tiles = Image.open(fetch(folder + '/tiles.png'))
    if tiles.mode != 'P':
        tiles = tiles.convert('P')
    w, h = tiles.size
    px = tiles.load()
    tile_list = [[[px[tx * 8 + x, ty * 8 + y] & 15 for x in range(8)] for y in range(8)] for ty in range(h // 8) for tx in range(w // 8)]
    raw = open(fetch(meta_folder + '/metatiles.bin'), 'rb').read()
    metatiles = [struct.unpack_from('<8H', raw, i * 16) for i in range(len(raw) // 16)]
    attr_raw = open(fetch(meta_folder + '/metatile_attributes.bin'), 'rb').read()
    if fr:   # 32-bit: behaviour bits 0-8, layer type bits 29-30 -> Emerald's 16-bit form (behaviour, layer << 12)
        a32 = [struct.unpack_from('<I', attr_raw, i * 4)[0] for i in range(len(attr_raw) // 4)]
        attrs = [fr_behaviour(a & 0x1FF) | (((a >> 29) & 3) << 12) for a in a32]
    else:
        attrs = [struct.unpack_from('<H', attr_raw, i * 2)[0] for i in range(len(attr_raw) // 2)]
    pals = [read_pal(fetch(f'{folder}/palettes/{i:02d}.pal')) for i in range(16)]
    return tile_list, metatiles, attrs, pals


def mend(grid, band, tilesets, layouts, rounds=4):
    """Redraw the cells in `band` of grid[y][x] = (metatile, collision) with the metatiles that fit their neighbours
    best, judged by which metatiles sit next to each other in the original maps on the same tileset pair."""
    Hs, Vs, coll = set(), set(), {}
    for l in layouts:
        if (l.get('primary_tileset'), l.get('secondary_tileset')) != tilesets:
            continue
        raw = open(fetch(l['blockdata_filepath']), 'rb').read()
        c = struct.unpack(f'<{len(raw) // 2}H', raw)
        w, h = l['width'], l['height']
        for y in range(h):
            for x in range(w):
                t = c[y * w + x]
                coll.setdefault(t & 0x3FF, {}).setdefault((t >> 10) & 3, 0)
                coll[t & 0x3FF][(t >> 10) & 3] += 1
                if x + 1 < w:
                    Hs.add((t & 0x3FF, c[y * w + x + 1] & 0x3FF))
                if y + 1 < h:
                    Vs.add((t & 0x3FF, c[(y + 1) * w + x] & 0x3FF))
    coll = {t: max(v, key=v.get) for t, v in coll.items()}
    TH, TW = len(grid), len(grid[0])
    g = lambda x, y: grid[y][x][0] if 0 <= x < TW and 0 <= y < TH and grid[y][x] else None
    for _ in range(rounds):
        for x, y in band:
            def fit(t):
                return (((g(x - 1, y), t) in Hs) + ((t, g(x + 1, y)) in Hs) + ((g(x, y - 1), t) in Vs) + ((t, g(x, y + 1)) in Vs))
            cur = g(x, y)
            best = max(coll, key=lambda t: (fit(t), t == cur))
            if fit(best) > fit(cur):
                grid[y][x] = (best, coll[best])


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

    # The padded map as metatile cells first: outside the map, a dense forest copied from the map's own tree blocks.
    grid = [[None] * TW for _ in range(TH)]
    for ty in range(TH):
        for tx in range(TW):
            mx, my = tx - pad, ty - pad
            if 0 <= mx < W and 0 <= my < H:
                v = cells[my * W + mx]
                grid[ty][tx] = (v & 0x3FF, (v >> 10) & 3)
            elif pattern:
                grid[ty][tx] = (cells[(pattern[1] + my % 2) * W + pattern[0] + mx % 2] & 0x3FF, 1)
    if pattern and pad:
        # Where the map meets the forest, pick the metatiles that sit next to each other in the original maps
        # (a road that runs into the wood, a pond at the edge): no tree, cliff or pond cut off at the seam.
        band = [(x, y) for y in range(TH) for x in range(TW)
                if (x < pad + 2 or x >= pad + W - 2 or y < pad + 2 or y >= pad + H - 2) and (pad - 3 <= x < pad + W + 3) and (pad - 3 <= y < pad + H + 3)]
        mend(grid, band, (lay['primary_tileset'], lay['secondary_tileset']), layouts)
    walk = []
    for ty in range(TH):
        row = []
        for tx in range(TW):
            if grid[ty][tx] is None:
                row.append(0)
                continue
            mid, coll = grid[ty][tx]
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
    # Doors (with their opening frames), ledges, PCs, escalators.
    from doors import specials
    extra, sheet = specials(lambda x, y: metatile(cells[y * W + x] & 0x3FF)[1] & 0xFF, lambda x, y: cells[y * W + x] & 0x3FF, pals, W, H, pad, pad)
    data.update(extra)
    if sheet:
        data['_doors'] = sheet
    return below, above, data


# Tiles Emerald lets you walk on that look solid here: furniture you'd walk through (owner's report: the lobby sofa,
# the Game Corner's yellow sofas, potted plants standing on the bottom wall, the slot rows' top caps).
SOLID = {
    'towerlobby': [(24, 4), (24, 5), (24, 6), (0, 8), (1, 8), (23, 8), (24, 8)],
    'corner': [(18, 3), (19, 3), (20, 3), (21, 3), (2, 5), (3, 5), (7, 5), (8, 5)],
    # the pond in the south-east corner (the 낚시터): water, not a floor
    'mauville': [(x, y) for x in range(36, 40) for y in (18, 19)],
}


def save(key, below, above, data):
    os.makedirs(OUT, exist_ok=True)
    if key in SOLID:
        walk = [list(r) for r in data['walk']]
        for x, y in SOLID[key]:
            walk[y + data.get('pad', 0)][x + data.get('pad', 0)] = '0'
        data['walk'] = [''.join(r) for r in walk]
    sheet = data.pop('_doors', None)
    if sheet:
        sheet.save(os.path.join(OUT, f'{key}_doors.png'), optimize=True)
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
    # The tower's own (sliding) door keeps its animation once baked into the town.
    d = next((d for d in data.get('doors', []) if (d['x'], d['y']) == TOWER_DOOR), None)
    if d:
        piece['door_anim'] = (data['_doors'].crop((0, 32 * d['i'], 48, 32 * d['i'] + 32)), d['slide'])
    pc = {k: v for k, v in piece.items() if k != 'door_anim'}
    save('towerext', below.crop(box), above.crop(box), pc)
    return below.crop(box), above.crop(box), piece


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
    # The tower runs on above the cut (it rises past the top of Battle Frontier's map too): repeat its facade
    # up to the top of the town instead of showing the flat cut against the wood.
    y = oy
    while y > 0:
        y -= 32
        below.paste(pb.crop((0, 32, pb.width, 64)), (ox, y))
        above.paste(clear.crop((0, 0, pb.width, 32)), (ox, y))
        above.alpha_composite(pa.crop((0, 32, pa.width, 64)), (ox, y))
    walk = [list(r) for r in data['walk']]
    for y, row in enumerate(piece['walk']):
        for x, c in enumerate(row):
            walk[TOWER_AT[1] + pad + y][TOWER_AT[0] + pad + x] = c
    data['walk'] = [''.join(r) for r in walk]
    dx, dy = TOWER_AT[0] + piece['door']['x'] + pad, TOWER_AT[1] + piece['door']['y'] + pad
    data['warps'].append({'x': dx, 'y': dy, 'to': TOWER_LOBBY, 'id': 0})
    if piece.get('door_anim'):
        strip, slide = piece['door_anim']
        old = data.get('_doors')
        n = old.height // 32 if old else 0
        sheet = Image.new('RGBA', (48, 32 * (n + 1)))
        if old:
            sheet.paste(old, (0, 0))
        sheet.paste(strip, (0, 32 * n))
        data['_doors'] = sheet
        data.setdefault('doors', []).append({'x': dx, 'y': dy, 'i': n, 'slide': slide})
    return len(data['warps']) - 1

# The mine (지하 발굴장): the dead-end south road (the old way to 아스달) leads down into it. Its last row is a map-edge
# warp (walk down off the road and you are in the mine; coming back you step up onto the road), with a few rocks and a
# signpost on the grass beside it.
MINE_EDGE = (33, 34, 35)                     # padded x of the road's last row (SOUTH_Y)
MINE_WARP_TO = ('asdal/underground', 4)   # the cave's ladder up (tools/region/maps/underground.py)
# Emerald's own small rocks on grass (general tileset metatile 224, cut from Route 111 where it stands on the same grass):
# a few by the road down to the mine. Padded (x, y).
MINE_ROCKS = [(37, 35), (39, 35), (40, 35)]
ROCK_TILE = ('Route111', 8, 89)
MINE_SIGN = (36, 35)
SMITHY_SIGN = (35, 32)


def signpost(town, x, y):
    """Route 116's signpost metatile on (x, y); solid, read through TownLobby's sign spots."""
    below, _, data = town
    rb, _, _ = build('Route116', 0, None)
    below.paste(rb.crop((48 * 16, 9 * 16, 49 * 16, 10 * 16)), (x * 16, y * 16))
    data['signs'].append({'x': x, 'y': y})
    walk = [list(r) for r in data['walk']]
    walk[y][x] = '0'
    data['walk'] = [''.join(r) for r in walk]


def bake_mine(town):
    _, _, data = town
    walk = [list(r) for r in data['walk']]
    first = len(data['warps'])
    for x in MINE_EDGE:
        walk[SOUTH_Y][x] = '1'
        data['warps'].append({'x': x, 'y': SOUTH_Y, 'to': MINE_WARP_TO[0], 'id': MINE_WARP_TO[1], 'dir': 'up'})
    data['walk'] = [''.join(r) for r in walk]
    rocks(town, MINE_ROCKS)
    signpost(town, *MINE_SIGN)
    return first


def rocks(town, spots):
    """Paste Emerald's rock-on-grass metatile on each spot; each blocks its tile."""
    below, _, data = town
    rb, _, _ = build(ROCK_TILE[0], 0, None)
    tile = rb.crop((ROCK_TILE[1] * 16, ROCK_TILE[2] * 16, ROCK_TILE[1] * 16 + 16, ROCK_TILE[2] * 16 + 16))
    walk = [list(r) for r in data['walk']]
    for x, y in spots:
        below.paste(tile, (x * 16, y * 16))
        walk[y][x] = '0'
    data['walk'] = [''.join(r) for r in walk]


def bake_smithy_front(town):
    """The smithy (house 2) gets a signpost by its door."""
    signpost(town, *SMITHY_SIGN)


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
    # The old roads out of town (to 아스달) are closed: no warps, and their edge tiles are blocked.
    walk = [list(r) for r in town[2]['walk']]
    for x in SOUTH_EXIT:
        walk[SOUTH_Y][x] = '0'
    for y in WEST_EXIT:
        walk[y][WEST_X] = '0'
    town[2]['walk'] = [''.join(r) for r in walk]
    mine_warp = bake_mine(town)
    bake_smithy_front(town)
    # The gym, the Pokemon Center and the bike shop are closed: their warps stay as inert placeholders (warp ids are
    # list positions that other maps point at) and their doors no longer open.
    CLOSED = {'MAP_MAUVILLE_CITY_GYM', 'MAP_MAUVILLE_CITY_POKEMON_CENTER_1F', 'MAP_MAUVILLE_CITY_BIKE_SHOP'}
    shut = {(w['x'], w['y']) for w in town[2]['warps'] if w['to'] in CLOSED}
    for w in town[2]['warps']:
        if w['to'] in CLOSED:
            w.update(x=-1, y=-1, to='', id=0)
    town[2]['doors'] = [o for o in town[2].get('doors', []) if (o['x'], o['y']) not in shut]
    # The second house is the tower's smithy (tools/region/maps/smithy.py).
    for w in town[2]['warps']:
        if w['to'] == 'MAP_MAUVILLE_CITY_HOUSE2':
            w['to'], w['id'] = 'asdal/smithy', 0
    save('mauville', *town)
    # The lobby's exit mats lead back to the tower door in Mauville.
    lb, la, ld = build(*MAPS['towerlobby'][0:1], 0, None)
    for w in ld['warps']:
        if w['to'] == 'MAP_BATTLE_FRONTIER_OUTSIDE_EAST':
            w['to'], w['id'] = 'MAP_MAUVILLE_CITY', door_warp
    save('towerlobby', lb, la, ld)
    print('tower door warp', door_warp, 'mine warp', mine_warp)
