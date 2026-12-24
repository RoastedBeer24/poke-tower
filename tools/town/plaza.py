"""타워 광장 (the lobby town, key 'mauville'): drawn here from scratch on Mauville's own tilesets (owner's call, 2026-12:
a new plaza, intuitive and tidy; the gym and Pokemon Center are gone, the bike shop came back in 2026-12).

PLAN below is the town as text, one character per 16 px cell (unpadded coordinates):
  '#' trees (a wood: its top row gets the canopy edge, its bottom row the trunk edge)
  '.' grass      ',' flowers (Mauville's flower beds, mixed)     '=' paved road (soft edges, 2+ wide)
  '~' pond (shore pieces round it)   '_' the pond's near shore
  'f' a wooden fence   'o' a planter box   's' a signpost   'n' the notice board
  'W' the Battle Tower (cut from Battle Frontier, rows 0-14)   'G' 'M' 'L' 'S' buildings (stamped from Mauville:
  Game Corner, Mart, House 1 = 도감 연구소, House 2 = 타워 대장간)
Buildings are copied block for block from MauvilleCity's own layout, so doors, roofs and walls are the game's.
The town keeps Mauville's warp ids (other maps point at them): 0-2 closed placeholders, 3 mart, 4 house 1, 5 game
corner, 6 smithy, 7 tower, 8-10 the mine road's last row, 11-12 the west road's last column (to the beach), 13-14 the east road's last column (to 초록 숲길).
"""
import json
import os
import struct

from PIL import Image

import render as R

PRIM, SEC = 'gTileset_General', 'gTileset_Mauville'
PAD = 10

PLAN = [
    # 0         1         2         3         4
    # 0123456789012345678901234567890123456789012345
    '##############WWWWWWWWWWWWWWWWW.##############',  # 0
    '##############WWWWWWWWWWWWWWWWW.##############',  # 1
    '##############WWWWWWWWWWWWWWWWW.##############',  # 2
    '##############WWWWWWWWWWWWWWWWW.##############',  # 3
    '####........##WWWWWWWWWWWWWWWWW===========####',  # 4
    '####........##WWWWWWWWWWWWWWWWW===========####',  # 5
    '####ffffffff..WWWWWWWWWWWWWWWWW===========####',  # 6
    '##..f,,,,,,f..WWWWWWWWWWWWWWWWW=============##',  # 7
    '##..f,,,,,,f,.WWWWWWWWWWWWWWWWW=============##',  # 8
    '##.,f,,,,,,f..WWWWWWWWWWWWWWWWW=============##',  # 9
    '##..f,,,,,,f..WWWWWWWWWWWWWWWWW=============##',  # 10
    '##..fff..fff,.WWWWWWWWWWWWWWWWW=============##',  # 11
    '##.,..........WWWWWWWWWWWWWWWWW=============##',  # 12
    '##..,,........WWWWWWWWWWWWWWWWW=============##',  # 13
    '##..,,........WWWWWWWWWWWWWWWWW=============##',  # 14
    '##....GGGGGGG..,...n=====....,...MMMM....s==##',  # 15
    '##....GGGGGGG..,,...=====...,,...MMMM.,,,.==##',  # 16
    '##.,..GGGGGGG..,,...=====...,,...MMMM.,,,,==##',  # 17
    '##....GGGGGGG.....o.=====.o......MMMM.....==##',  # 18
    '##...=======================================##',  # 19
    '==============================================',  # 20
    '==============================================',  # 21
    '##...=======================================##',  # 22
    '##....,..,...,..,...=====...,..,...,..,.....##',  # 23
    '##.....LLLLL........=====........SSSS.......##',  # 24
    '##.....LLLLL..,,,...=====...,,,..SSSS.......##',  # 25
    '##.....LLLLL..,,,...=====...,,,..SSSS.......##',  # 26
    '##.....LLLLLs.......=====........SSSSs......##',  # 27
    '##...===================================....##',  # 28
    '##...===================================....##',  # 29
    '##..............................===.##BBBBB.##',  # 30
    '##..,.....~~~~~~~~s...,,,,,....s===.##BBBBB.##',  # 31
    '##........~~~~~~~~....,,,,,.,...===.##BBBBB.##',  # 32
    '##.,,,.,..~~~~~~~~..............===.##BBBBB.##',  # 33
    '##.,,,....~~~~~~~~..,...,.......============##',  # 34
    '##.,,,....________..............============##',  # 35
    '################################===.##########',  # 36
    '################################===.##########',  # 37
]
W, H = len(PLAN[0]), len(PLAN)

# Pieces (metatile ids, General = 0x000-0x1ff, Mauville = 0x200+), read off MauvilleCity and Route 110.
GRASS = 0x001
FLOWERS = [0x004, 0x208, 0x209, 0x20a, 0x20b, 0x20c, 0x20d, 0x20e, 0x20f, 0x210, 0x211, 0x212, 0x213]
# Emerald's trees are two metatiles wide: [left half, right half] of the top (canopy on grass), the bottom (trunk)
# and the inside of a wood (a canopy over the trunk of the tree above).
TREE_TOP, TREE_BOTTOM, TREE_IN = (0x00e, 0x00f), (0x016, 0x017), (0x0c6, 0x0c7)
ROAD = {'c': 0x05e, 'tl': 0x100, 't': 0x101, 'tr': 0x102, 'l': 0x108, 'r': 0x10a, 'bl': 0x110, 'b': 0x111, 'br': 0x112}
POND = {'tl': 0x188, 't': 0x189, 'tr': 0x18a, 'l': 0x190, 'r': 0x192, 'c': 0x170, 'shore': 0x002}
PLANTER, BUSH, SIGN, BOARD = 0x2b3, 0x025, 0x207, 0x003
TREES = {*TREE_TOP, *TREE_BOTTOM, *TREE_IN, BUSH}
FENCE = {'tl': 0x280, 'tr': 0x282, 'bl': 0x290, 'br': 0x292, 'h': 0x291, 'vl': 0x288, 'vr': 0x28a}
# Buildings: (x, y, w, h) in MauvilleCity's layout, and where their door is inside the block.
STAMPS = {
    'G': ((5, 10, 7, 4), (3, 3)),    # Game Corner
    'M': ((22, 11, 4, 4), (1, 3)),   # Mart
    'L': ((31, 11, 5, 4), (1, 3)),   # House 1 (도감 연구소)
    'S': ((18, 11, 4, 4), (1, 3)),   # House 2 (타워 대장간)
    'B': ((34, 2, 5, 4), (1, 3)),    # Bike Shop (자전거 가게, 2026-12: back as Rydel's Cycles)
}
TOWER_ROWS = 15                      # rows 0-14 of the tower piece (the door is on row 14)


def layout(name):
    layouts = json.load(open(R.fetch('data/layouts/layouts.json')))['layouts']
    meta = json.load(open(R.fetch(f'data/maps/{name}/map.json')))
    lay = next(l for l in layouts if l['id'] == meta['layout'])
    raw = open(R.fetch(lay['blockdata_filepath']), 'rb').read()
    return lay, struct.unpack(f'<{len(raw) // 2}H', raw)


def collision_table():
    """Each metatile's usual collision on maps with these tilesets."""
    layouts = json.load(open(R.fetch('data/layouts/layouts.json')))['layouts']
    seen = {}
    for l in layouts:
        if l.get('primary_tileset') != PRIM:
            continue
        own = l.get('secondary_tileset') == SEC
        try:
            raw = open(R.fetch(l['blockdata_filepath']), 'rb').read()
        except Exception:
            continue
        for v in struct.unpack(f'<{len(raw) // 2}H', raw):
            t = v & 0x3FF
            if t >= 0x200 and not own:
                continue
            seen.setdefault(t, {}).setdefault((v >> 10) & 3, 0)
            seen[t][(v >> 10) & 3] += 1
    return {t: max(c, key=c.get) for t, c in seen.items()}


def compose():
    """The padded metatile grid [(id, collision)] plus the town's warps, signs and spots."""
    for r in PLAN:
        assert len(r) == W, (len(r), r)
    coll = collision_table()
    TW, TH = W + 2 * PAD, H + 2 * PAD
    cls = [['#'] * TW for _ in range(TH)]
    for y, r in enumerate(PLAN):
        for x, c in enumerate(r):
            cls[y + PAD][x + PAD] = c
    # above the top row: the tower's columns are the tower (its facade is repeated up there, so no tree half may hide under
    # it), and a grass verge on the top row runs on up (a wood's edge must fall between two tree halves)
    for x, c in enumerate(PLAN[0]):
        if c in 'W.':
            for y in range(PAD):
                cls[y][x + PAD] = c
    # the mine road runs on through the wood to the bottom of the picture (seen, not walked: the edge row is the warp),
    # like the beach and forest roads, so it never stops dead against the trees
    for x, c in enumerate(PLAN[H - 1]):
        if c == '=':
            for y in range(H + PAD, TH):
                cls[y][x + PAD] = '='
    # a grass verge on an edge row / column runs on past it too (a wood's edge must fall between two tree halves)
    for x, c in enumerate(PLAN[H - 1]):
        if c == '.':
            for y in range(H + PAD, TH):
                cls[y][x + PAD] = '.'
    # the beach road runs on west into the wood past the map edge (the edge column is the warp)
    for y, r in enumerate(PLAN):
        if r[0] == '=':
            for x in range(0, PAD):
                cls[y + PAD][x] = '='
    # the forest road runs on east into the wood past the map edge (the edge column is the warp)
    for y, r in enumerate(PLAN):
        if r[-1] == '=':
            for x in range(W + PAD, TW):
                cls[y + PAD][x] = '='
    at = lambda x, y: cls[y][x] if 0 <= x < TW and 0 <= y < TH else '#'
    grid = [[None] * TW for _ in range(TH)]
    put = lambda x, y, t, c=None: grid[y].__setitem__(x, (t, coll.get(t, 0) if c is None else c))
    h = lambda x, y: (x * 73856093 ^ y * 19349663) & 0xFFFF
    road = lambda x, y: at(x, y) == '='
    water = lambda x, y: at(x, y) == '~'
    for y in range(TH):
        for x in range(TW):
            c = cls[y][x]
            if c == '#':
                half = x % 2  # even padded columns = left halves, so every tree is whole
                # build check (owner's call: no tree cut in two): every tree half has its partner beside it
                assert at(x - half + (1 - half), y) == '#', f'half a tree at padded {x},{y} (plan {x - PAD},{y - PAD}): a wood must start on an even column and end on an odd one'
                # ...and both halves have their canopy top and trunk on the same rows (a single trunk sticking out = half a tree)
                pX = x - half + (1 - half)
                assert (at(x, y - 1) in '#W') == (at(pX, y - 1) in '#W') and (at(x, y + 1) == '#') == (at(pX, y + 1) == '#'), f'half a tree at padded {x},{y} (plan {x - PAD},{y - PAD}): its partner column ends on another row'
                if at(x, y - 1) not in '#W':
                    put(x, y, TREE_TOP[half], 1)
                elif at(x, y + 1) != '#':
                    put(x, y, TREE_BOTTOM[half], 1)
                else:
                    put(x, y, TREE_IN[half], 1)
            elif c == '=':
                u, d, l, r = road(x, y - 1), road(x, y + 1), road(x - 1, y), road(x + 1, y)
                assert (l or r) and (u or d), f'road one cell wide at {x - PAD},{y - PAD}'
                k = ('t' if not u else 'b' if not d else '') + ('l' if not l else 'r' if not r else '')
                put(x, y, ROAD[k or 'c'], 0 if PAD <= x and y < H + PAD else 1)
            elif c == '~':
                u, l, r = water(x, y - 1), water(x - 1, y), water(x + 1, y)
                k = ('t' if not u else '') + ('l' if not l else 'r' if not r else '')
                put(x, y, POND[k or 'c'], 1)
            elif c == 'f':
                fu, fd, fl, fr = at(x, y - 1) == 'f', at(x, y + 1) == 'f', at(x - 1, y) == 'f', at(x + 1, y) == 'f'
                if fd and fr: k = 'tl'
                elif fd and fl: k = 'tr'
                elif fu and fr: k = 'bl'
                elif fu and fl: k = 'br'
                elif fu or fd:
                    # a side post: the left side of a fenced bed has its posts on the left
                    yy = y
                    while at(x, yy - 1) == 'f':
                        yy -= 1
                    k = 'vl' if at(x + 1, yy) == 'f' else 'vr'
                else:
                    k = 'h'
                put(x, y, FENCE[k], 1)
            elif c == '_':
                put(x, y, POND['shore'], 0)
            elif c == ',':
                put(x, y, FLOWERS[h(x, y) % len(FLOWERS)], 0)
            elif c == 'o':
                put(x, y, PLANTER, 1)
            elif c == 's':
                put(x, y, SIGN, 1)
            elif c == 'n':
                put(x, y, BOARD, 1)
            else:
                put(x, y, GRASS, 0)
    # Buildings, block for block from Mauville.
    lay, cells = layout('MauvilleCity')
    MW = lay['width']
    doors = {}
    for k, ((sx, sy, sw, sh), (dx, dy)) in STAMPS.items():
        spots = [(x, y) for y, r in enumerate(PLAN) for x, c in enumerate(r) if c == k]
        x0, y0 = min(p[0] for p in spots), min(p[1] for p in spots)
        assert len(spots) == sw * sh and max(p[0] for p in spots) == x0 + sw - 1, f'{k}: footprint must be {sw}x{sh}'
        for j in range(sh):
            for i in range(sw):
                v = cells[(sy + j) * MW + sx + i]
                put(x0 + i + PAD, y0 + j + PAD, v & 0x3FF, (v >> 10) & 3)
        doors[k] = (x0 + dx + PAD, y0 + dy + PAD)
        below = PLAN[y0 + dy + 1][x0 + dx]
        assert below in '=.', f'{k}: its door must open onto the road or grass'
    # The tower's footprint: grass under it (the piece is pasted over).
    tw = [(x, y) for y, r in enumerate(PLAN) for x, c in enumerate(r) if c == 'W']
    tower_at = (min(p[0] for p in tw), min(p[1] for p in tw))
    assert len(tw) == 17 * TOWER_ROWS, 'the tower is 17 wide and 15 high'
    for x, y in tw:
        put(x + PAD, y + PAD, GRASS, 1)
    signs = [(x, y) for y, r in enumerate(PLAN) for x, c in enumerate(r) if c in 'sn']
    mine = [(x, H - 1) for x, c in enumerate(PLAN[H - 1]) if c == '=']
    # build check (owner's call): 0x025 is half of an Emerald tree, never drawn on its own
    assert not any(c and c[0] == BUSH for row in grid for c in row), 'half a tree (0x025) in the plaza'
    return grid, doors, tower_at, signs, mine


def draw(grid):
    p_tiles, p_meta, p_attr, p_pals = R.load_tileset('primary', PRIM)
    s_tiles, s_meta, s_attr, s_pals = R.load_tileset('secondary', SEC)
    tiles = p_tiles[:R.NUM_PRIMARY_TILES] + [None] * max(0, R.NUM_PRIMARY_TILES - len(p_tiles)) + s_tiles
    pals = p_pals[:R.NUM_PRIMARY_PALS] + s_pals[R.NUM_PRIMARY_PALS:]

    def metatile(i):
        if i < R.NUM_PRIMARY_METATILES:
            return (p_meta[i], p_attr[i]) if i < len(p_meta) else ((0,) * 8, 0)
        j = i - R.NUM_PRIMARY_METATILES
        return (s_meta[j], s_attr[j]) if j < len(s_meta) else ((0,) * 8, 0)

    TH, TW = len(grid), len(grid[0])
    below = Image.new('RGBA', (TW * 16, TH * 16), tuple(p_pals[0][0]) + (255,))
    above = Image.new('RGBA', (TW * 16, TH * 16), (0, 0, 0, 0))
    bp, ap = below.load(), above.load()

    def draw_tile(px, entry, ox, oy):
        idx = entry & 0x3FF
        hf, vf = (entry >> 10) & 1, (entry >> 11) & 1
        pal = pals[(entry >> 12) & 15]
        t = tiles[idx] if idx < len(tiles) else None
        if not t:
            return
        for y in range(8):
            for x in range(8):
                c = t[7 - y if vf else y][7 - x if hf else x]
                if c:
                    px[ox + x, oy + y] = tuple(pal[c]) + (255,)

    walk = []
    for ty in range(TH):
        row = []
        for tx in range(TW):
            mid, c = grid[ty][tx]
            row.append('1' if c == 0 else '0')
            m, attr = metatile(mid)
            layer = (attr >> 12) & 0xF
            # Trees stay under people: town people are drawn 32 px wide and tall, so beside or south of a wood they
            # overlap its tiles, and Emerald's covering layer would cut them off (nobody walks behind a tree here).
            if mid in TREES:
                layer = 1
            for k in range(4):
                draw_tile(bp, m[k], tx * 16 + (k % 2) * 8, ty * 16 + (k // 2) * 8)
            for k in range(4):
                draw_tile(bp if layer == 1 else ap, m[4 + k], tx * 16 + (k % 2) * 8, ty * 16 + (k // 2) * 8)
        walk.append(''.join(row))
    from doors import specials
    extra, sheet = specials(lambda x, y: metatile(grid[y][x][0])[1] & 0xFF, lambda x, y: grid[y][x][0], pals, TW, TH)
    return below, above, walk, extra, sheet


def bake_tower(below, above, walk, data, tower_at, piece_imgs):
    """Paste rows 0-14 of the tower (its facade repeated up to the top of the image) and its door warp."""
    pb, pa, piece = piece_imgs
    ox, oy = (tower_at[0] + PAD) * 16, (tower_at[1] + PAD) * 16
    hgt = TOWER_ROWS * 16
    pb, pa = pb.crop((0, 0, pb.width, hgt)), pa.crop((0, 0, pa.width, hgt))
    clear = Image.new('RGBA', pb.size, (0, 0, 0, 0))
    below.paste(pb, (ox, oy))
    above.paste(clear, (ox, oy))
    above.alpha_composite(pa, (ox, oy))
    y = oy
    while y > 0:
        y -= 32
        below.paste(pb.crop((0, 32, pb.width, 64)), (ox, y))
        above.paste(clear.crop((0, 0, pb.width, 32)), (ox, y))
        above.alpha_composite(pa.crop((0, 32, pa.width, 64)), (ox, y))
    for j, row in enumerate(piece['walk'][:TOWER_ROWS]):
        r = list(walk[tower_at[1] + PAD + j])
        for i in range(len(row)):
            r[tower_at[0] + PAD + i] = '0'
        walk[tower_at[1] + PAD + j] = ''.join(r)
    dx, dy = tower_at[0] + piece['door']['x'] + PAD, tower_at[1] + piece['door']['y'] + PAD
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
    return dx, dy


def reach(walk, start):
    """Cells reachable on foot from `start` (padded)."""
    seen, todo = {start}, [start]
    while todo:
        x, y = todo.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if (nx, ny) not in seen and 0 <= ny < len(walk) and 0 <= nx < len(walk[0]) and walk[ny][nx] == '1':
                seen.add((nx, ny))
                todo.append((nx, ny))
    return seen


def build_plaza(piece_imgs):
    grid, doors, tower_at, signs, mine = compose()
    below, above, walk, extra, sheet = draw(grid)
    data = {'w': W + 2 * PAD, 'h': H + 2 * PAD, 'pad': PAD, 'outdoor': True}
    data.update(extra)
    if sheet:
        data['_doors'] = sheet
    tower_door = bake_tower(below, above, walk, data, tower_at, piece_imgs)
    gone = {'x': -1, 'y': -1, 'to': '', 'id': 0}
    d = lambda k: {'x': doors[k][0], 'y': doors[k][1]}
    data['warps'] = [
        dict(gone), dict(gone),
        {**d('B'), 'to': 'MAP_MAUVILLE_CITY_BIKE_SHOP', 'id': 0},   # 2: the bike shop (its own warp id in Emerald)
        {**d('M'), 'to': 'MAP_MAUVILLE_CITY_MART', 'id': 0},
        {**d('L'), 'to': 'MAP_MAUVILLE_CITY_HOUSE1', 'id': 0},
        {**d('G'), 'to': 'MAP_MAUVILLE_CITY_GAME_CORNER', 'id': 0},
        {**d('S'), 'to': 'asdal/smithy', 'id': 0},
        {'x': tower_door[0], 'y': tower_door[1], 'to': R.TOWER_LOBBY, 'id': 0},
    ] + [{'x': x + PAD, 'y': y + PAD, 'to': R.MINE_WARP_TO[0], 'id': R.MINE_WARP_TO[1], 'dir': 'up'} for x, y in mine]
    assert len(data['warps']) == 11, 'the mine road is 3 wide'
    # 11-12: the west road's last column, to the beach (tools/region/maps/beach.py warps 1-2)
    beach = [y for y, r in enumerate(PLAN) if r[0] == '=']
    assert len(beach) == 2, 'the beach road is 2 wide'
    data['warps'] += [{'x': PAD, 'y': y + PAD, 'to': 'asdal/beach', 'id': 1 + i, 'dir': 'right'} for i, y in enumerate(beach)]
    # 13-14: the east road's last column, to 초록 숲길 (tools/region/maps/forest.py warps 0-1)
    forest = [y for y, r in enumerate(PLAN) if r[-1] == '=']
    assert len(forest) == 2, 'the forest road is 2 wide'
    data['warps'] += [{'x': W - 1 + PAD, 'y': y + PAD, 'to': 'asdal/forest', 'id': i, 'dir': 'left'} for i, y in enumerate(forest)]
    data['npcs'] = []
    data['signs'] = [{'x': x + PAD, 'y': y + PAD} for x, y in signs]
    # Doors and the mine road are walkable; every door must be reachable from the tower's.
    for w in data['warps']:
        if w['x'] >= 0:
            r = list(walk[w['y']])
            r[w['x']] = '1'
            walk[w['y']] = ''.join(r)
    # The padding around the plan is scenery (the tower's facade repeated upward, the woods): never walkable, so no road
    # running off an edge without a warp leads out onto it.
    walk = [''.join(c if PAD <= x < W + PAD and PAD <= y < H + PAD else '0' for x, c in enumerate(r)) for y, r in enumerate(walk)]
    data['walk'] = walk
    data['spawn'] = {'x': tower_door[0], 'y': tower_door[1] + 1}
    got = reach(walk, (tower_door[0], tower_door[1] + 1))
    for w in data['warps']:
        if w['x'] >= 0:
            assert (w['x'], w['y']) in got, f"warp to {w['to']} can't be reached"
    # Pond cells in unpadded coordinates (TownLobby's fishing spots), printed for reference.
    pond = [(x, y) for y, r in enumerate(PLAN) for x, c in enumerate(r) if c == '~']
    data['_pond'] = pond
    return below, above, data
