"""꽃밭 언덕 (wild area, 2026-12, owner's pick 6): south of 안개 늪지, a wide meadow on the hill where the marsh ends:
flower fields between copses, tall grass, a pond. Fairy / Grass Pokemon live here (client townLife.ts WILD group FH).
The flowers change with the real season: the map is saved once per season with other flower pieces
(<key>_<season>_below.png; client Town `layerUrl`): spring = Mauville's pink beds, summer = its yellow ones,
autumn = General's red flowers, winter = only a few left (the rest bare grass).
Drawn from scratch on Mauville's tilesets with tools/region/outdoor.py's fixed rules (owner's call)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, lay, edge_warps, reachable, GRASS

PINK = [0x208 + i for i in range(8)]
YELLOW = [0x210 + i for i in range(8)]
RED = [0x004, 0x206]
SEASON_FLOWERS = {'spring': PINK + PINK + YELLOW[:2], 'summer': YELLOW + YELLOW + RED[:1], 'autumn': RED, 'winter': RED}

P = Plan(40, 32)
# open ground carved out of the wood (even first column, odd last: no tree cut in two)
for r in ((16, 0, 17, 3), (8, 3, 29, 9), (4, 8, 35, 20), (2, 12, 37, 17), (6, 20, 33, 27), (10, 27, 27, 29)):
    P.carve(*r)
# copses on the meadow (whole trees, two rows or more)
for r in ((12, 11, 15, 12), (26, 9, 29, 10), (30, 22, 31, 23), (6, 22, 7, 23), (20, 25, 21, 26)):
    P.paint(*r, '#')
# a pond with grass all round
P.blob('~', [(17, 14, 23, 16)])
# tall grass patches (stepped)
P.blob('"', [(18, 10, 22, 11), (19, 12, 23, 12), (28, 18, 33, 18), (29, 19, 34, 19), (12, 18, 15, 19), (13, 17, 15, 17),
             (24, 27, 27, 28)])
# the flower fields: stepped shapes, as Emerald's flower patches are laid row by row
FIELDS = [
    [(10, 4, 14, 4), (9, 5, 15, 6), (10, 7, 13, 7)],                                   # north-west
    [(21, 5, 24, 5), (20, 6, 25, 7), (22, 8, 25, 8)],                                  # north
    [(6, 13, 9, 13), (5, 14, 11, 16), (6, 17, 10, 17), (7, 18, 9, 18)],                 # west
    [(26, 12, 31, 12), (24, 13, 33, 14), (25, 15, 32, 15), (27, 16, 30, 16)],         # east
    [(9, 21, 14, 21), (8, 22, 17, 23), (9, 24, 16, 24), (11, 25, 14, 25)],             # south-west
    [(23, 22, 27, 22), (22, 23, 29, 24), (24, 25, 28, 25)],                            # south-east
    [(13, 27, 18, 27), (12, 28, 19, 28)],                                              # south
    [(31, 9, 33, 10), (32, 11, 33, 11)], [(3, 14, 4, 16)], [(35, 13, 36, 15)],        # corners
]
for f in FIELDS:
    P.blob(',', f)
# single flowers scattered over the open grass (seeded, the same every build), never next to the pond or a sign
for y in range(P.h):
    for x in range(P.w):
        if P.g[y][x] == '.' and (x * 7919 + y * 104729) % 23 == 0 and all(P.at(x + dx, y + dy) != '~' for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
            P.g[y][x] = ','
SIGNS = {(18, 3): '꽃밭 언덕\n\n계절마다 다른 꽃이 피는 언덕.\n꽃을 좋아하는 포켓몬이 모여든다.\n북쪽: 안개 늪지'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')


def build(season):
    pool = SEASON_FLOWERS[season]

    def piece(P, x, y):
        if P.at(x, y) == ',':
            h = (x * 73856093 ^ y * 19349663) & 0xFFFF
            if season == 'winter' and h % 5:      # winter: four in five flower cells are bare grass
                return GRASS, False
            return pool[h % len(pool)], False
        got = general(P, x, y)
        assert got, f'no piece for {P.at(x, y)!r} at {x},{y}'
        return got

    m = Map('asdal/flowerhill', P.w, P.h, 'Route118', (0, 7), name='꽃밭 언덕')
    lay(m, P, piece)
    return m


m = build('spring')
north = edge_warps(m, P, 'n', '.', 'asdal/swamp', 2, 'down')   # 0-1: the swamp's south path
assert len(north) == 2, north
for (x, y), t in SIGNS.items():
    m.sign(x, y, t)
m.spawn = (north[0][0], 1)
m.arena = 'grass'
got = reachable(P, north[0], '.,"')
for y in range(P.h):
    for x in range(P.w):
        if P.g[y][x] in '.,"':
            assert (x, y) in got, f'{x},{y} cannot be reached'
m.save()
for season in ('spring', 'summer', 'autumn', 'winter'):
    build(season).save('_' + season)
