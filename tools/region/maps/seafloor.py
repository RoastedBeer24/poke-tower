"""해저 (wild area, 2026-12, owner's pick 25): under the sea between 물빛 해변 and 외딴 섬. Ways in: the dark water beside
the beach's jetty (UP_BEACH) and off the island's south shore (UP_ISLE) (TownLobby DIVE; no breath meter). Five parts:
the west bay under the beach, the seaweed forest south of it, the coral hills in the north, the currents in the east
(FLOW: a step into one carries you along until it ends, like the ice cave's floor) and the sunken ship's basin in the
south-east, whose north wall has the dark way down to the trench (trench.py).
Drawn by the fixed rules of underwater.py. The ship is Route 108's own Abandoned Ship (its upper layer alone), coloured
with the Underwater palette's blues; its gangway leads inside (sunkship.py)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from collections import deque
from PIL import Image
import mapkit
from mapkit import Map, load_tileset, primary_of, source
from underwater import Floor, FACE, LIGHT, BOULDER, DOOR, flood

W, H = 64, 48
f = Floor(W, H)
STEP = (3, 2, 1, 1)
# ---- the ways first, then the basins over them ----
f.put('.', 14, 9, 25, 12)                      # west bay - hills
f.put('.', 8, 13, 12, 25)                      # west bay - forest
f.put('.', 34, 10, 43, 13)                     # hills - currents
f.put('.', 47, 20, 50, 32)                     # currents - ship
f.put('.', 33, 38, 42, 41)                     # south bay - ship
f.put('.', 26, 16, 29, 28)                     # hills - forest
f.put('.', 18, 25, 29, 28)
f.put('.', 18, 34, 29, 37 + 1)                 # forest - south bay
f.put('.', 5, 22, 22, 39, (4, 2, 2, 1, 1))     # the seaweed forest
f.put('.', 41, 6, 59, 23, (2, 1))              # the currents
f.put('o', 4, 6, 17, 16, STEP)                 # the west bay (under the beach)
f.put('o', 22, 5, 36, 18, STEP)                # the coral hills
f.put('o', 26, 33, 36, 44, STEP)               # the south bay (under the island)
f.put('o', 39, 29, 59, 44, (4, 2, 2, 1, 1))    # the ship's basin
# ---- seaweed ----
for x0, y0, x1, y1, cut in [(7, 25, 14, 30, (2, 1)), (12, 28, 19, 33, (2, 1)), (18, 24, 21, 27, (1,)), (8, 33, 13, 37, (1,)), (17, 35, 20, 37, (1,)),
                            (27, 22, 28, 25, ()), (52, 19, 56, 21, (1,))]:
    f.put('s', x0, y0, x1, y1, cut, over='.')
for x0, y0, x1, y1, cut in [(6, 11, 9, 13, (1,)), (25, 13, 29, 15, (1,)), (31, 8, 33, 10, (1,)), (42, 37, 44, 40, (1,)), (54, 33, 57, 36, (1,)), (28, 41, 30, 43, (1,))]:
    f.put('w', x0, y0, x1, y1, cut, over='o')
# open lanes through the forest (seaweed only slows the eye, not the swimmer)
f.put('.', 15, 24, 16, 38, over='s')
# ---- terraces on the rock ----
for x0, y0, x1, y1, cut in [(30, 25, 42, 33, (2, 1)), (52, 25, 61, 26, ()), (0, 42, 17, 47, (2, 1)), (14, 19, 21, 20, ()), (24, 0, 34, 2, (1,)), (62, 8, 63, 40, ())]:
    f.put('^', x0, y0, x1, y1, cut, over='#')
f.trim()

# ---- the currents (rows from FLOW_AT; '.' still water, letters: where it carries you) ----
FLOW_AT = (41, 6)
FLOW = """
##...............##
#.<<<^^^<<<<vvvvv.#
..<<<..^<<<<vvvvv..
..<<<..^<<<..vvvv..
..^^^..^^vv..vvvv..
..^^^^^^^vv..vvvv..
..^..^^^^vvv<<<<<..
..^..^^^^vvv<<<<<..
..^^^^^^^vvv<<<<<..
..^^^^^^^vvv<<<<<..
..^^^<<<<<<...>>>..
..vvv...<<<...>>>..
..vvv...<<<<>>>>>..
..vvv<<<<<<>>>>>>..
..vvv<<<<<<>>>>>>..
..vvv<<<<<<>>>>>>..
#.................#
##...............##
""".strip('\n').split('\n')
TREASURES = {'eddy': (53, 9), 'reef': (46, 9)}    # still water inside the currents: a find a day each (game/seaLife.ts)
UP_BEACH, UP_ISLE = (8, 9), (32, 39)        # where the light comes down: up to the beach / the island
SHIP = (46, 33)                             # its picture's top-left cell (6 x 3 cells; the gangway two cells in, below it)
GANGWAY = (SHIP[0] + 2, SHIP[1] + 3)
DOOR_AT = (53, 28)                          # the dark way down to the trench (the middle of three)

# ---- the ride: moves exactly as Town.tsx carries you ----
D = {'>': (1, 0), '<': (-1, 0), '^': (0, -1), 'v': (0, 1)}
FX, FY = FLOW_AT
ship = {(SHIP[0] + i, SHIP[1] + j) for i in range(6) for j in range(3)}
flow = {(FX + x, FY + y): c for y, r in enumerate(FLOW) for x, c in enumerate(r) if c in D}
free = lambda x, y: f.floor(x, y) and (x, y) not in ship
assert all(free(*p) for p in flow), 'a current over rock'


def ride(x, y):
    n = 0
    while (x, y) in flow:
        dx, dy = D[flow[(x, y)]]
        if not free(x + dx, y + dy):
            break
        x, y, n = x + dx, y + dy, n + 1
        assert n < 90, f'a whirlpool with no end at {x},{y}'
    return x, y


dist, rev, todo = {UP_BEACH: 0}, {}, deque([UP_BEACH])
while todo:
    p = todo.popleft()
    for dx, dy in D.values():
        q = (p[0] + dx, p[1] + dy)
        if not free(*q):
            continue
        t, still = ride(*q), q not in flow
        rev.setdefault(t, set()).add(p)
        if t not in dist:
            dist[t] = dist[p] + (not still)
            (todo.appendleft if still else todo.append)(t)
still = {(x, y) for y in range(H) for x in range(W) if free(x, y) and (x, y) not in flow}
assert not still - set(dist), f'still water nobody can reach: {sorted(still - set(dist))[:6]}'
back, todo = {UP_BEACH}, deque([UP_BEACH])
while todo:
    for n in rev.get(todo.popleft(), ()):
        if n not in back:
            back.add(n)
            todo.append(n)
assert set(dist) <= back, f'you could get stuck at {sorted(set(dist) - back)[:6]}'
assert dist[TREASURES['eddy']] >= 6 and dist[TREASURES['reef']] >= 4, dist

# ---- the map ----
bad = [str(e) for y in range(H) for x in range(W) if (e := f.problem(x, y))]
assert not bad, '\n'.join([''.join(r) for r in f.g] + bad)
m = Map('asdal/seafloor', W, H, 'Underwater_Route124', (0, 0), outdoor=True, name='해저')
rocks = {p for p in f.boulders() if abs(p[0] - DOOR_AT[0]) > 3 or abs(p[1] - DOOR_AT[1]) > 3}
hashed = lambda x, y, n: (x * 73856093 ^ y * 19349663) % n
for y in range(H):
    for x in range(W):
        c, solid = f.at(x, y), False
        if c in '#^':
            t, solid = f.rock(x, y), True
            if (x, y) in rocks and t == LIGHT:
                t = BOULDER
        elif c == 'o':
            open9 = all(f.at(x + dx, y + dy) in 'o' for dx in (-1, 0, 1) for dy in (-1, 0, 1))
            t = 0x2b0 if open9 and hashed(x, y, 29) == 0 else 0x216   # a small hollow in the sand now and then (Route 126)
        elif c == 'w':
            t = 0x201
        elif c == 's':
            t = 0x281
            assert not any(f.at(x + dx, y + dy) in 'ow' for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))), f'dim seaweed against the bright floor at {x},{y}'
        else:
            t = f.dim(x, y)
        m.cells[y * W + x] = t | (1 << 10 if solid else 0)
for j, r in enumerate(DOOR):
    for i, t in enumerate(r):
        x, y = DOOR_AT[0] - 1 + i, DOOR_AT[1] - 1 + j
        assert m.cells[y * W + x] & 0x3ff == (FACE['o']['s'] if j else LIGHT), f'the way down needs a flat bright rock face at {x},{y}'
        m.cells[y * W + x] = t | (0 if (i, j) == (1, 1) else 1 << 10)
for x, y in ship:
    assert f.at(x, y) == 'o', 'the ship lies on the bright floor'
    m.cells[y * W + x] |= 1 << 10
m.flow = [''.join(flow.get((x, y), '.') for x in range(W)) for y in range(H)]
m.warp(DOOR_AT[0], DOOR_AT[1], 'asdal/trench', 0, dir='down')         # 0: down to the trench
m.warp(GANGWAY[0], GANGWAY[1], 'asdal/sunkship', 0, dir='down')       # 1: into the sunken ship
m.spawn = (UP_BEACH[0], UP_BEACH[1] + 1)
m.under = True
m.arena = 'seabed'
m.save()

# ---- the ship and the currents' picture ----
def metatile_pic(tilesets, mid, layers):
    pt, pm, _, pp = primary_of(tilesets[0])
    st, sm, _, sp = load_tileset('secondary', tilesets[1])
    im = Image.new('RGBA', (16, 16)); px = im.load()
    for k, e in enumerate(pm[mid] if mid < 512 else sm[mid - 512]):
        if k // 4 not in layers:
            continue
        t, hf, vf, pal = e & 0x3ff, e >> 10 & 1, e >> 11 & 1, e >> 12
        tile = pt[t] if t < 512 else st[t - 512] if t - 512 < len(st) else None
        cols = pp[pal] if pal < 6 else sp[pal]
        for y in range(8):
            for x in range(8):
                q = tile[7 - y if vf else y][7 - x if hf else x] if tile else 0
                if q:
                    px[k % 2 * 8 + x, k % 4 // 2 * 8 + y] = cols[q] + (255,)
    return im


def cut(name, x0, y0, w, h, layers):
    sw, _, cells, ts = source(name)
    out = Image.new('RGBA', (w * 16, h * 16))
    for y in range(h):
        for x in range(w):
            out.paste(metatile_pic(ts, cells[(y0 + y) * sw + x0 + x] & 0x3ff, layers), (x * 16, y * 16))
    return out


def under(im):
    """The colours of a thing on the sea floor: its light and dark kept, its hue drawn to the tileset's violet blue."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a:
                l = (r * 3 + g * 6 + b) / 2550
                to = (34 + 150 * l, 20 + 150 * l, 110 + 145 * l)
                px[x, y] = tuple(round(0.25 * c * 0.8 + 0.75 * t) for c, t in zip((r, g, b), to)) + (a,)
    return im


png = os.path.join(mapkit.OUT, 'asdal/seafloor_below.png')
bg = Image.open(png).convert('RGBA')
hull = cut('Route108', 27, 3, 6, 3, (1,))
hp = hull.load()
for y in range(hull.height):           # Route 108's sea rocks beside it are not part of the ship
    for x in range(hull.width):
        if hp[x, y][3] and (hp[x, y][2] > 200 and hp[x, y][0] < 200 or x >= 74 and y < 12):
            hp[x, y] = (0, 0, 0, 0)
bg.alpha_composite(under(hull), (SHIP[0] * 16, SHIP[1] * 16))
gang = cut('Route108', 28, 6, 3, 1, (0, 1)).crop((13, 0, 35, 7))
bg.alpha_composite(under(gang), (SHIP[0] * 16 + 29, GANGWAY[1] * 16))
bg.save(png, optimize=True)
print('  seafloor: the eddy in', dist[TREASURES['eddy']], 'rides, the reef in', dist[TREASURES['reef']])
