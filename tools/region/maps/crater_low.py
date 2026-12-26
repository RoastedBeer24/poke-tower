"""대공동 하층 (wild area, 2026-12, owner's pick 11): the crystal cave at the very bottom of the crater. A hill of
crystal steps down from the north wall, where 테라파고스 rests; still pools on both sides. Way in: the ladder in the north wall (warp 0, from
대공동 중층); there is no way further down.
Drawn from scratch by fixed rules (owner's call): crater.py's mesas with Meteor Falls' pieces, in the colours of the deep
(RECOLOUR: the rock dark teal, the dripstone terraces glowing). The plan's characters: 'R' rock, '.' floor, '~' water,
'K' crystal terraces (2 rows tall, 2+ wide), 'P' spires (2 wide), 'o' boulders."""
import colorsys, json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, reachable
from crater import METEOR, edge, meteor_top

P = Plan(44, 42, 'R')
P.blob('.', [(12, 4, 31, 12), (8, 8, 35, 32), (5, 13, 38, 27), (12, 30, 31, 36), (17, 34, 26, 38)], 'R')
# the crystal terraces, laid as Meteor Falls lays its dripstone: rows of 2-4 wide pieces right under one another, so they
# read as one hill stepping down (the great one in the north, a small one in the south-west)
TERRACES = [(5, [(23, 3), (26, 2)]), (7, [(21, 2), (23, 4), (27, 3)]), (9, [(20, 4), (24, 3), (27, 4), (31, 2)]),
            (11, [(19, 3), (22, 4), (26, 3), (29, 4)]), (13, [(21, 3), (24, 4), (28, 2)]), (15, [(23, 2), (25, 3)]),
            (27, [(11, 3), (14, 2)]), (29, [(10, 4), (14, 3)]), (31, [(13, 3)])]
for y, row in TERRACES:
    for x, n in row:
        for dy in (0, 1):
            for i in range(n):
                assert P.g[y + dy][x + i] == '.', (x + i, y)
                P.g[y + dy][x + i] = 'K'
P.blob('~', [(8, 15, 14, 19), (7, 17, 13, 21)])
P.blob('~', [(26, 21, 34, 24), (28, 23, 36, 26), (24, 22, 27, 23)])
MESAS = [(29, 28, 32, 31)]
for r in MESAS:
    P.paint(*r, 'R')
for x, y, n in ((15, 11, 2), (17, 20, 3), (34, 14, 3), (20, 28, 2), (25, 32, 3), (12, 9, 2)):   # spires (n rows)
    for dy in range(n):
        for i in (0, 1):
            assert P.g[y + dy][x + i] == '.', (x + i, y + dy)
            P.g[y + dy][x + i] = 'P'
for x, y in ((18, 16), (22, 25), (18, 33), (23, 35), (35, 19), (6, 24), (33, 8), (20, 18), (16, 24), (30, 18)):
    P.dot(x, y, 'o')
rock = {(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] == 'R'}
wet = lambda x, y: P.at(x, y) == '~'

def piece(x, y):
    c = P.g[y][x]
    if c == 'R':
        k = edge(rock, x, y, P.w, P.h)
        return (METEOR[k] if k != 'c' else meteor_top(rock, x, y, P.w, P.h)), True
    if c == 'K':
        top = next(ry for ry, _ in TERRACES if ry <= y <= ry + 1)
        x0, n = next((a, n) for a, n in dict(TERRACES)[top] if a <= x < a + n)
        i = 0 if x == x0 else 2 if x == x0 + n - 1 else 1
        return (0x255 if y == top else 0x25d) + i, True
    if c == 'P':
        up, dn, i = P.at(x, y - 1) == 'P', P.at(x, y + 1) == 'P', 0 if P.at(x - 1, y) != 'P' else 1
        return (0x28d if not up else 0x29d if not dn else 0x295) + i, True
    if c == '~':
        n, w, e = wet(x, y - 1), wet(x - 1, y), wet(x + 1, y)
        if not n:
            return (0x180 if not w else 0x181 if not e else 0x189), False
        if not w:
            return (0x179 if wet(x - 1, y - 1) else 0x190), False
        if not e:
            return (0x178 if wet(x + 1, y - 1) else 0x192), False
        return (0x198 if not wet(x - 1, y - 1) else 0x19a if not wet(x + 1, y - 1) else 0x170), False
    if c == 'o':
        return (0x20e if (x + y) % 2 else 0x20f), True
    return (0x21e if wet(x, y - 1) else 0x201), False


def recolour(r, g, b):
    """The deep's colours: the crystal (the only strong purples) turns to glowing aqua, everything else to dark teal."""
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if 0.74 < h < 0.86 and s > 0.2 and v > 0.5:                       # the dripstone terraces = crystal (its three tones kept apart)
        h, s, v = (0.48, 0.30, 0.92) if s < 0.3 else (0.50, 0.55, 0.85) if v < 0.8 and s < 0.5 else (0.54, 0.75, 0.80)
    elif 0.58 < h < 0.68 and s > 0.45:                                 # water
        h, s, v = h - 0.03, s, v * 0.72
    else:                                                              # rock and floor
        h, s, v = 0.66, 0.28 + s * 0.45, v * 0.56
    return tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h, s, v))


m = Map('asdal/crater_low', P.w, P.h, 'MeteorFalls_1F_1R', (2, 6), outdoor=False, name='대공동 하층')
for y in range(P.h):
    for x in range(P.w):
        t, solid = piece(x, y)
        m.cells[y * P.w + x] = t | (1 << 10 if solid else 0)
lx, ly = 15, 0
while P.g[ly][lx] == 'R':
    ly += 1
ly -= 1                                            # the wall's bottom row
m.cells[ly * P.w + lx] = 0x263 | 1 << 10           # the ladder up: down the wall onto the floor
m.cells[(ly + 1) * P.w + lx] = 0x20c
m.warp(lx, ly + 1, 'asdal/crater_mid', 1, dir='down')   # 0
m.spawn = (lx, ly + 2)
m.arena = 'cave'
m.recolour = recolour
got = reachable(P, m.spawn, '.')
miss = [(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] == '.' and (x, y) not in got]
assert not miss, miss[:5]
m.save()
# the crystal cells, for the glints TownLobby draws over them
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../client/src/data/crater.json'), 'w') as f:
    json.dump({'crystals': [[x, y] for y in range(P.h) for x in range(P.w) if P.g[y][x] == 'K']}, f, separators=(',', ':'))
