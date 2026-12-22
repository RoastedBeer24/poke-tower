"""마이 하우스 (game/home.ts): the player's own farm and house, reached by the Corviknight taxi from 타워 광장.
The farm is drawn here from scratch (owner's call: never pasted together from pieces of other maps) on Littleroot's own
tilesets (General + Petalburg): PLAN is the map as text, every cell laid by FIXED rules from its neighbours (`piece`, the
same rules as the beach: tools/region/maps/beach.py), with only the buildings stamped whole:
  '#' trees (Emerald's two-metatile trees: even columns left halves, odd right; canopy / trunk edges)
  '.' grass   ',' flowers   's' a signpost   'm' the mailbox   ':' a dirt path (the sand-patch pieces)
  '~' the pond (fishing, pool 'pond')
  'H' the house (Brendan's house, block for block)
  'E' the 온실 (greenhouse), 'S' the 창고 (shed), 'B' the 사설 대장간 (private smithy): grass where each building stands
      at first; the player can move them all (game/homeLots.ts; pictures by PixelLab). Warp 3 = the greenhouse door,
      moved with it; warps 1 / 2 are inert placeholders (the old secret base / 포켓몬 오두막, removed 2026-12)
  'F' 'G' 'J' 'K' farmland (grass the hoe tills; plots are drawn by the game): F = the start, G / J / K = the three
      areas the farm expands into (game/home.ts FIELDS / LANDS), each behind the woods
  '1' '2' '3' the way into an expansion area: a path where a cut tree / boulder stands until it is bought (the game
      draws it, ui/home/useHome.tsx)
Rooms, by house level (the farm door's warp names 'asdal/home_in'; ui/screens/TownLobby.tsx picks the room):
  0 오두막 = LAYOUT_HOUSE_WITH_BED with only its bed left (owner's call), 1 단층집 = Brendan's 1F (stairs shut),
  2 2층집 = 1F + 2F. No half-tree secret base and no 포켓몬 오두막 (owner's call): farm Pokemon always stay outside."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

PLAN = """
################################################
################################################
##...............,.,,...####................,.##
##.........,,...........####..................##
##..HHHHH.........EEEEE.####..KKKKKKKKKK......##
##..HHHHH.........EEEEE.####..KKKKKKKKKK......##
##..HHHHH.........EEEEE.####.,KKKKKKKKKK......##
##..HHHHH.........EEEEE.####.,KKKKKKKKKK......##
##..HHHHHm..............####..KKKKKKKKKK......##
##....::.........FFFFFF.####..KKKKKKKKKK......##
##.,,.::..,,.....FFFFFF.####........::....,,..##
##....::.........FFFFFF.####........::........##
##....::.........FFFFFF.####........::........##
##....::.........FFFFFF.############::##########
##....::.........FFFFFF.############33##########
##.,,.::.........FFFFFF.####........::.GGGGGG.##
##....::.........FFFFFF.####........::.GGGGGG.##
##....::........s.......####........::.GGGGGG.##
##..:::::::::::::::::::::1::::::::::::.GGGGGG.##
##..:::::::::::::::::::::1::::::::::::.GGGGGG.##
##............::........####........::.GGGGGG.##
##,...........::..SSS,,.####........::.GGGGGG.##
##............::..SSS...####..,,....::.GGGGGG.##
##..~~~~~~....::..SSS...####........::........##
##..~~~~~~..,.::......,.####........::......,.##
##..~~~~~~....::........############22##########
##..~~~~~~....::........############::##########
##..~~~~~~....::........####........::........##
##...BBBB.....::........####,.......::......,.##
##...BBBB.....::........####........::........##
##...BBBB.....::........####....JJJJJJJJ......##
##..,BBBB...s.::........####....JJJJJJJJ......##
##.........::::::::.....####....JJJJJJJJ......##
##.........::::::::.,,..####.,..JJJJJJJJ......##
##.........::::::::.....####.,..JJJJJJJJ......##
##.......,,.............####....JJJJJJJJ...,,.##
##,...................,.####,.................##
##......................####..................##
################################################
################################################
"""
ROWS = PLAN.strip('\n').split('\n')
W, H = len(ROWS[0]), len(ROWS)
assert all(len(r) == W for r in ROWS), [len(r) for r in ROWS]

# Pieces (General metatile ids; Hoenn's signboard is also its houses' name board = the mailbox), as on the beach.
GRASS, SHORE, BUSH, SIGN, FLOWERS, MAILBOX = 0x001, 0x002, 0x025, 0x003, 0x004, 0x003
TREE_TOP, TREE_BOTTOM, TREE_IN = (0x00e, 0x00f), (0x016, 0x017), (0x0c6, 0x0c7)
WATER = 0x170
POND = {'tl': 0x188, 't': 0x189, 'tr': 0x18a, 'l': 0x190, 'r': 0x192}            # water cells with grass beside
PATH = 0x121
PATCH = {'n': 0x119, 's': 0x129, 'w': 0x120, 'e': 0x122,                          # path cells with grass beside
         'nw': 0x118, 'ne': 0x11a, 'sw': 0x128, 'se': 0x12a}
PATHY = ':123'


def at(x, y):
    """The plan's cell; off the map the woods go on."""
    return ROWS[y][x] if 0 <= x < W and 0 <= y < H else '#'


def piece(x, y):
    """(metatile, solid) for the plan cell at (x, y)."""
    c = at(x, y)
    if c == '#':
        half = x % 2
        # build check (owner's call: no tree cut in two): a wood starts on an even column and ends on an odd one
        assert at(x - half + (1 - half), y) == '#', f'half a tree at {x},{y}'
        # ...and both halves have their canopy top and trunk on the same rows (a single trunk sticking out = half a tree)
        pX = x - half + (1 - half)
        assert (at(x, y - 1) == '#') == (at(pX, y - 1) == '#') and (at(x, y + 1) == '#') == (at(pX, y + 1) == '#'), f'half a tree at {x},{y}: its partner column ends on another row'
        if at(x, y - 1) != '#':
            return TREE_TOP[half], True
        if at(x, y + 1) != '#':
            return TREE_BOTTOM[half], True
        return TREE_IN[half], True
    if c == '~':
        k = '' if at(x, y - 1) == '~' else 't'
        k += 'l' if at(x - 1, y) != '~' else 'r' if at(x + 1, y) != '~' else ''
        return (POND[k] if k else WATER), False
    if c in PATHY:
        g = lambda dx, dy: at(x + dx, y + dy) not in PATHY
        N, S, Wd, E = g(0, -1), g(0, 1), g(-1, 0), g(1, 0)
        assert not (N and S) and not (Wd and E), f'path one cell wide at {x},{y}'
        k = ('n' if N else 's' if S else '') + ('w' if Wd else 'e' if E else '')
        return (PATCH[k] if k else PATH), False
    if c == ',':
        return FLOWERS, False
    if c == 's':
        return SIGN, True
    if c == 'm':
        return MAILBOX, True
    if c in '.HFGJKESB':
        return (SHORE if at(x, y - 1) == '~' else GRASS), False
    raise ValueError(c)


def box(ch):
    cells = [(x, y) for y in range(H) for x in range(W) if ROWS[y][x] == ch]
    return min(p[0] for p in cells), min(p[1] for p in cells), len(cells)


farm = Map('asdal/home', W, H, 'LittlerootTown', (9, 3), name='마이 하우스')
for y in range(H):
    for x in range(W):
        mid, solid = piece(x, y)
        farm.cells[y * W + x] = mid | (1 << 10 if solid else 0)
hx, hy, n = box('H'); assert n == 25
door = farm.place('lr_house_a', hx, hy)
assert ROWS[door[1] + 1][door[0]] == ':', 'the house door opens on the path'
farm.warp(door[0], door[1], 'asdal/home_in', 0)                  # warp 0: the house door
# Warps 1 / 2 were the old tree's secret base and 포켓몬 오두막 (both gone, owner's call 2026-12): warp ids are list
# positions, so they stay as closed placeholders inside the border wood (never reached).
farm.warp(0, 0, 'asdal/home', 0)                                  # warp 1: placeholder
farm.warp(1, 0, 'asdal/home', 0)                                  # warp 2: placeholder
# The 온실 is a building the player places (game/homeLots.ts, drawn by ui/home/useHome.tsx): its warp here is only where
# it stands at first; the game moves it with the building (Town `warpFix`).
ex, ey, n = box('E'); assert n == 20
farm.warp(ex + 2, ey + 3, 'asdal/home_green', 0)                  # warp 3: the greenhouse door (bottom middle)
assert ROWS[ey + 4][ex + 2] == '.', 'the greenhouse door opens on grass'
# Where buildings may stand (client/src/data/farmground.json for game/homeLots.ts): 'b' open grass, '.' walkable
# ground that must stay clear (paths, the tiles in front of the fixed doors), '#' solid.
# `till`: where the hoe works (Stardew Valley style, owner's call 2026-12: anywhere on open grass): the land it belongs to
# ('0' the front yard, '1'-'3' the areas behind the gates of LANDS, game/home.ts), '-' never (paths, flowers, water, woods).
fixed = [(w['x'], w['y'] + 1) for w in farm.warps[:1]]
ground = []
for y in range(H):
    r = ''
    for x in range(W):
        c = ROWS[y][x]
        solid = bool(farm.cells[y * W + x] & (1 << 10))
        r += '#' if solid or c == '~' else 'b' if c in '.,FGJKESB' and (x, y) not in fixed else '.'
    ground.append(r)
GRASSY = '.FGJKESB'
land = [['-'] * W for _ in range(H)]
bloom = [['-'] * W for _ in range(H)]
def fill(starts, k):
    todo = list(starts)
    seen = set(todo)
    while todo:
        x, y = todo.pop()
        c = ROWS[y][x]
        if c in GRASSY and ground[y][x] == 'b':
            land[y][x] = str(k)
        elif c == ',':
            bloom[y][x] = str(k)   # a flower cell: the sickle cuts it (game/home.ts mowable), then it tills like grass
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q in seen or not (0 <= q[0] < W and 0 <= q[1] < H):
                continue
            cq = ROWS[q[1]][q[0]]
            if cq in '#~bsmH123' or land[q[1]][q[0]] != '-':
                continue
            seen.add(q)
            todo.append(q)
fill([(door[0], door[1] + 1)], 0)
for k in (1, 2, 3):
    fill([(x, y) for y in range(H) for x in range(W) if ROWS[y][x] == str(k)], k)
for k in '0123':
    assert any(k in row for row in land), f'land {k} has no tillable ground'
import json as _json
_json.dump({'w': W, 'h': H, 'rows': ground, 'till': [''.join(r) for r in land], 'bloom': [''.join(r) for r in bloom]}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'client', 'src', 'data', 'farmground.json'), 'w'))
TEXTS = {
    'm': '우편함\n\nX 메뉴의 「마이 하우스」에서 방명록과 방문 설정을 볼 수 있다.',
}
for y in range(H):
    for x in range(W):
        if ROWS[y][x] == 's':
            farm.sign(x, y, {(16, 17): '밭\n\n괭이로 풀밭을 갈아 밭을 만든다. 숲 너머의 땅은 원예 할머니에게 넓혀 달라고 하자.',
                             (12, 31): '택시 승강장\n\n아머까오 택시가 타워 광장까지 태워 준다.'}[(x, y)])
farm.spawn = (14, 33)
# build check (owner's call): 0x025 is half of an Emerald tree, never drawn on its own
assert not any((c & 0x3FF) == BUSH for c in farm.cells), 'half a tree (0x025) on the farm'
farm.save()

# 0 오두막: only the bed (owner's call: furniture is bought and placed); the shelf, the plant, the table and chairs
# give way to floor and wall.
cabin = Map.from_layout('asdal/home_cabin', 'LAYOUT_HOUSE_WITH_BED', name='마이 하우스')
WALL, WALL_LOW, FLOOR_SHADE, FLOOR = 0x205, 0x20d, 0x224, 0x223
for x, y, mid in [(0, 0, WALL), (1, 0, WALL), (8, 0, WALL), (9, 0, WALL), (0, 1, WALL_LOW), (1, 1, WALL_LOW),
                  (8, 1, WALL_LOW), (9, 1, WALL_LOW)]:
    cabin.tile(mid, x, y, walk=False)
for x, y in [(0, 2), (1, 2), (8, 2), (9, 2)]:
    cabin.tile(FLOOR_SHADE, x, y, walk=True)
for x, y in [(9, 3), (8, 4), (9, 4), (7, 5), (8, 5), (9, 5)]:
    cabin.tile(FLOOR, x, y, walk=True)
cabin.warp(3, 7, 'asdal/home', 0); cabin.warp(4, 7, 'asdal/home', 0)
cabin.save()
# 1 단층집 (the stairs lead nowhere yet) and 2 2층집
for key, stairs in [('asdal/home_1f', False), ('asdal/home_1f2', True)]:
    m = Map.copy(key, 'LittlerootTown_BrendansHouse_1F', name='마이 하우스')
    m.warp(8, 8, 'asdal/home', 0); m.warp(9, 8, 'asdal/home', 0)
    m.autodir = True
    if stairs:
        m.warp(8, 2, 'asdal/home_2f', 0)
    else:
        m.close(8, 2, '위층은 아직 없다. 집을 2층으로 늘리면 올라갈 수 있다.')
    m.save()
up = Map.copy('asdal/home_2f', 'LittlerootTown_BrendansHouse_2F', name='마이 하우스 2층')
up.warp(7, 1, 'asdal/home_1f2', 2)
up.autodir = True
up.save()

# 온실 inside: Route 104's Pretty Petal flower shop, whole, with its middle planters cleared to floor for the greenhouse
# field (game/home.ts FIELDS, map 'asdal/home_green': x 3-10, y 4-7).
green = Map.copy('asdal/home_green', 'Route104_PrettyPetalFlowerShop', name='온실')
SHOP_FLOOR = 0x201
for y in range(4, 8):
    for x in range(3, 11):
        green.tile(SHOP_FLOOR, x, y, walk=True)
for x in range(5, 10):
    green.tile(SHOP_FLOOR, x, 8, walk=True)   # the planters' shadows
green.warp(2, 8, 'asdal/home', 3); green.warp(3, 8, 'asdal/home', 3)
green.autodir = True
green.save()
