"""안개 늪지 (wild area, 2026-12): south of 초록 숲길, a marsh in the wood like Emerald's Route 120: pale marsh ground with
little pools in it, puddles on the grass, murky ponds, very long grass and tall grass. Way out: north = 초록 숲길.
Drawn from scratch by fixed rules (owner's call) on Fortree's tilesets (General + Fortree, Route 120's own pieces):
  '#' trees, '.' grass, '"' tall grass, '~' pond: the General pieces of tools/region/outdoor.py
  'm' marsh ground: Route 120's pale marsh (a 3x3 set: edges and corners against grass; rectangles, no inner corners)
  'p' a little pool in the marsh (2x2, marsh all round it)    'q' a puddle on the grass (General's 2x2 puddle)
  'L' long grass (Route 119 / 120's very tall grass): its bottom row and every third row up show the darker base,
      as on Route 120      ',' flowers      's' a signpost (the route sign)"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, lay, edge_warps, reachable, GRASS

MARSH = {'nw': 0x288, 'n': 0x289, 'ne': 0x28a, 'w': 0x290, 'c': 0x291, 'e': 0x292, 'sw': 0x298, 's': 0x299, 'se': 0x29a}
POOL = (0x274, 0x275, 0x27c, 0x27d)        # 2x2 pool on marsh ground
PUDDLE = (0x0c8, 0x0ca, 0x0d8, 0x0da)      # 2x2 puddle on grass
LONG, LONG_BASE = 0x015, 0x208
FLOWER, SIGN = 0x004, 0x003

P = Plan(40, 32)
# the open ground, carved out of the wood (even first column, odd last: no tree cut in two)
for r in ((16, 0, 17, 3), (8, 2, 25, 8), (26, 4, 35, 12), (2, 6, 11, 20), (10, 9, 31, 22), (28, 13, 37, 26),
          (4, 21, 29, 28), (12, 29, 23, 29)):
    P.carve(*r)
# little copses inside (two rows or more, whole trees)
for r in ((14, 10, 17, 12), (26, 9, 27, 10), (18, 21, 19, 22), (28, 20, 31, 21), (2, 6, 3, 7), (34, 4, 35, 5)):
    P.paint(*r, '#')
# the marsh: Route 120's pale ground in rectangles with grass all round, little pools in it
for r in ((17, 4, 24, 7), (12, 15, 25, 19), (6, 23, 13, 26)):
    P.paint(*r, 'm')
for x, y in ((19, 5), (22, 5), (14, 16), (19, 17), (22, 16), (8, 24)):
    P.paint(x, y, x + 1, y + 1, 'p')
# a murky pond
P.paint(3, 9, 8, 12, '~')
# long grass fields and tall grass patches
for r in ((28, 5, 33, 9), (19, 9, 24, 12), (30, 14, 36, 18)):
    P.paint(*r, 'L')
for r in ((8, 5, 13, 7), (3, 15, 8, 19), (16, 24, 23, 27), (33, 22, 36, 25)):
    P.paint(*r, '"')
# puddles on the grass
for x, y in ((10, 3), (29, 11), (11, 13), (27, 15), (30, 23), (25, 25)):
    P.paint(x, y, x + 1, y + 1, 'q')
for x, y in ((13, 2), (22, 3), (10, 21), (11, 21), (36, 11), (36, 12), (5, 27), (14, 28), (26, 22), (27, 22)):
    if P.g[y][x] == '.':
        P.g[y][x] = ','
SIGNS = {(15, 3): '안개 늪지\n\n물웅덩이와 키 큰 풀 사이로 늪에 사는 포켓몬이 숨어 있다.\n북쪽: 초록 숲길'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')

GRASSY = '.,"q'


def piece(P, x, y):
    c = P.at(x, y)
    if c in 'mp':
        marshy = lambda dx, dy: P.at(x + dx, y + dy) in 'mp'
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                assert marshy(dx, dy) or P.at(x + dx, y + dy) in GRASSY, f'marsh at {x},{y} must meet only grass'
        if c == 'p':
            left, top = P.at(x - 1, y) != 'p', P.at(x, y - 1) != 'p'
            assert P.at(x + (1 if left else -1), y) == 'p' and P.at(x, y + (1 if top else -1)) == 'p', f'pool at {x},{y} is not 2x2'
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    assert P.at(x + dx, y + dy) in 'mp', f'pool at {x},{y} must sit inside the marsh'
            return POOL[(0 if left else 1) + (0 if top else 2)], False
        N, S, W, E = not marshy(0, -1), not marshy(0, 1), not marshy(-1, 0), not marshy(1, 0)
        assert not (N and S) and not (W and E), f'marsh one cell wide at {x},{y}'
        for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            if marshy(dx, 0) and marshy(0, dy):
                assert marshy(dx, dy), f'marsh at {x},{y} has an inner corner (Route 120 has no piece for it)'
        k = ('n' if N else 's' if S else '') + ('w' if W else 'e' if E else '')
        return MARSH[k or 'c'], False
    if c == 'q':
        left, top = P.at(x - 1, y) != 'q', P.at(x, y - 1) != 'q'
        assert P.at(x + (1 if left else -1), y) == 'q' and P.at(x, y + (1 if top else -1)) == 'q', f'puddle at {x},{y} is not 2x2'
        return PUDDLE[(0 if left else 1) + (0 if top else 2)], False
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
assert len(north) == 2, north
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
