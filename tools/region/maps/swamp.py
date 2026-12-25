"""안개 늪지 (wild area, 2026-12): south of 초록 숲길, a marsh in the wood like Emerald's Route 120: pale marsh ground with
pools in it, puddles on the grass, very long grass and tall grass (no deep water: one water style, Route 120's). Ways out: north = 초록 숲길, south = 꽃밭 언덕 (flowerhill.py).
Drawn from scratch by fixed rules (owner's call) on Fortree's tilesets (General + Fortree, Route 120's own pieces):
  '#' trees, '.' grass, '"' tall grass: the General pieces of tools/region/outdoor.py
  'm' marsh ground: Route 120's pale marsh (a 3x3 set: edges and corners against grass; stepped edges take the middle
      piece at an inner corner, as Route 120 does)
  'p' a pool in the marsh, 'q' a puddle on the grass: unions of 2x2 squares joined diagonally (Route 120's corner
      pieces + General's puddle sides / middle), marsh all round a pool
  'L' long grass (Route 119 / 120's very tall grass): its bottom row and every third row up show the darker base,
      as on Route 120      ',' flowers      's' a signpost (the route sign)"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, lay, edge_warps, reachable, GRASS

MARSHP = {'nw': 0x288, 'n': 0x289, 'ne': 0x28a, 'w': 0x290, 'c': 0x291, 'e': 0x292, 'sw': 0x298, 's': 0x299, 'se': 0x29a}
POOL = (0x274, 0x275, 0x27c, 0x27d)        # pool corners on marsh ground
PUDDLE = (0x0c8, 0x0ca, 0x0d8, 0x0da)      # puddle corners on grass
WET_N, WET_S, WET_W, WET_E, WET_C = 0x0c9, 0x0d9, 0x0d0, 0x0d2, 0x0d1   # General's puddle sides and middle
LONG, LONG_BASE = 0x015, 0x208
FLOWER, SIGN = 0x004, 0x003

P = Plan(40, 32)
# the open ground, carved out of the wood (even first column, odd last: no tree cut in two)
for r in ((16, 0, 17, 3), (8, 2, 25, 8), (26, 4, 35, 12), (2, 6, 11, 20), (10, 9, 31, 22), (28, 13, 37, 26),
          (4, 21, 29, 28), (12, 29, 23, 29), (16, 30, 17, 31)):
    P.carve(*r)
# little copses inside (two rows or more, whole trees)
for r in ((14, 10, 17, 12), (26, 9, 27, 10), (18, 21, 19, 22), (28, 20, 31, 21), (2, 6, 3, 7), (34, 4, 35, 5)):
    P.paint(*r, '#')
# the marsh: Route 120's pale ground in stepped shapes (rows of rectangles) with grass all round
MARSH = [(18, 4, 23, 4), (16, 5, 25, 7), (17, 8, 24, 8),                          # north
         (4, 9, 8, 9), (3, 10, 9, 11), (4, 12, 9, 12), (5, 13, 8, 13),               # west
         (15, 14, 21, 14), (12, 15, 25, 15), (11, 16, 25, 18), (13, 19, 24, 19),     # middle
         (7, 23, 12, 23), (6, 24, 13, 25), (6, 26, 12, 26), (8, 27, 11, 27)]         # south-west
for r in MARSH:
    P.paint(*r, 'm')
# pools in the marsh and puddles on the grass: unions of 2x2 squares (top-left corners), so they join diagonally
# like Route 120's
POOLS = [(19, 5), (20, 6), (22, 6), (5, 10), (6, 10), (6, 11), (13, 16), (14, 17), (18, 15), (20, 16), (23, 16),
         (8, 24), (9, 24), (9, 25)]
for x, y in POOLS:
    P.paint(x, y, x + 1, y + 1, 'p')
# long grass fields and tall grass patches
for r in ((28, 5, 33, 9), (19, 10, 24, 12), (30, 14, 36, 18)):
    P.paint(*r, 'L')
for r in ((8, 5, 13, 7), (3, 15, 8, 19), (16, 24, 23, 27), (33, 22, 36, 25)):
    P.paint(*r, '"')
PUDDLES = [(10, 3), (11, 4), (29, 11), (30, 12), (11, 13), (27, 15), (28, 15), (30, 23), (24, 25), (25, 25)]
for x, y in PUDDLES:
    P.paint(x, y, x + 1, y + 1, 'q')
for x, y in ((13, 2), (22, 3), (10, 21), (11, 21), (36, 11), (36, 12), (5, 27), (14, 28), (26, 22), (27, 22)):
    if P.g[y][x] == '.':
        P.g[y][x] = ','
SIGNS = {(15, 3): '안개 늪지\n\n물웅덩이와 키 큰 풀 사이로 늪에 사는 포켓몬이 숨어 있다.\n북쪽: 초록 숲길  ·  남쪽: 꽃밭 언덕'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')

GRASSY = '.,"q'


def wet(P, x, y, corners):
    """A pool / puddle cell of any shape two cells thick or more: the corners of its own 2x2 set (marsh or grass
    based), General's puddle sides and middle for the rest (Route 120 mixes them so: pools join diagonally)."""
    c = P.at(x, y)
    N, S, W, E = (P.at(x + dx, y + dy) != c for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)))
    assert not (N and S) and not (W and E), f'{c} one cell wide at {x},{y}'
    if N and W: return corners[0]
    if N and E: return corners[1]
    if S and W: return corners[2]
    if S and E: return corners[3]
    return WET_N if N else WET_S if S else WET_W if W else WET_E if E else WET_C


def piece(P, x, y):
    c = P.at(x, y)
    if c in 'mp':
        marshy = lambda dx, dy: P.at(x + dx, y + dy) in 'mp'
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                assert marshy(dx, dy) or P.at(x + dx, y + dy) in GRASSY, f'marsh at {x},{y} must meet only grass'
        if c == 'p':
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    assert P.at(x + dx, y + dy) in 'mp', f'pool at {x},{y} must sit inside the marsh'
            return wet(P, x, y, POOL), False
        N, S, W, E = not marshy(0, -1), not marshy(0, 1), not marshy(-1, 0), not marshy(1, 0)
        assert not (N and S) and not (W and E), f'marsh one cell wide at {x},{y}'
        # an inner corner (grass only on a diagonal) is the plain middle piece, as on Route 120: the corner pieces
        # beside it make the step
        k = ('n' if N else 's' if S else '') + ('w' if W else 'e' if E else '')
        return MARSHP[k or 'c'], False
    if c == 'q':
        return wet(P, x, y, PUDDLE), False
    if c == 'L':
        n = 0
        while y + 1 + n < P.h and P.g[y + 1 + n][x] == 'L':
            n += 1
        return (LONG_BASE if n % 3 == 0 else LONG), False
    if c == ',':
        return FLOWER, False
    if c == 's':
        return SIGN, True
    got = general(P, x, y)
    assert got, f'no piece for {c!r} at {x},{y}'
    return got


m = Map('asdal/swamp', P.w, P.h, 'Route120', (3, 25), name='안개 늪지')
lay(m, P, piece)
north = edge_warps(m, P, 'n', '.', 'asdal/forest', 6, 'down')   # 0-1: the forest's south path
south = edge_warps(m, P, 's', '.', 'asdal/flowerhill', 0, 'up')  # 2-3: 꽃밭 언덕's north path
assert len(north) == len(south) == 2, (north, south)
for (x, y), t in SIGNS.items():
    m.sign(x, y, t)
m.spawn = (north[0][0], 1)
m.arena = 'swamp'
got = reachable(P, north[0], '.,"mpqL')
for y in range(P.h):
    for x in range(P.w):
        if P.g[y][x] in '.,"mpqL':
            assert (x, y) in got, f'{x},{y} cannot be reached'
m.save()
