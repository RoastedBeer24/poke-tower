"""대공동 하층 (wild area, 2026-12, owner's pick 11): the crystal cave at the very bottom of the crater. A garden of
great crystals stands under the north wall, where 테라파고스 rests; still pools on both sides. Way in: the ladder in the north wall (warp 0, from
대공동 중층); there is no way further down.
Drawn from scratch by fixed rules (owner's call): crater.py's mesas with Meteor Falls' pieces, in the colours of the deep
(RECOLOUR); the crystals are the owner's own pictures (`CRYSTALS`, stood on the floor by `Map.props`). The plan's characters:
'R' rock, '.' floor, '~' water, 'K' the feet of a crystal, 'P' spires (2 wide), 'o' boulders."""
import colorsys, json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from PIL import Image
from mapkit import Map
from outdoor import Plan, reachable
from crater import METEOR, edge, meteor_top

P = Plan(44, 42, 'R')
P.blob('.', [(12, 4, 31, 12), (8, 8, 35, 32), (5, 13, 38, 27), (12, 30, 31, 36), (17, 34, 26, 38)], 'R')
# the crystals (the owner's pictures, tools/region/crystals.py): size, left cell, foot row. The great garden in the north is a
# horseshoe of them open to the south, a clearing in its middle; smaller bunches stand by the pools and the walls
SIZE = {'L': ('large', 3, 2), 'M': ('medium', 2, 1), 'S': ('small', 1, 1)}   # picture, cells wide, rows deep
CRYSTALS = [
    # the great garden
    ('L', 24, 6), ('M', 22, 6), ('M', 27, 6), ('S', 21, 7), ('S', 29, 6), ('S', 26, 7),
    ('L', 19, 9), ('M', 22, 8), ('S', 18, 9), ('L', 29, 9), ('M', 27, 8), ('S', 32, 9), ('S', 22, 9), ('S', 28, 9),
    ('M', 18, 10), ('S', 20, 11), ('M', 31, 10), ('S', 30, 11),
    ('L', 18, 13), ('S', 21, 13), ('L', 29, 13), ('S', 32, 13), ('M', 19, 14), ('S', 18, 15), ('M', 30, 14), ('S', 29, 15),
    # by the west pool, the south-west bunch, the south
    ('M', 9, 12), ('S', 11, 13), ('S', 15, 21),
    ('L', 11, 29), ('M', 14, 29), ('M', 10, 30), ('S', 12, 30), ('S', 9, 29), ('S', 13, 31),
    ('M', 35, 20), ('S', 37, 21), ('L', 33, 32), ('S', 32, 32),
    ('S', 25, 26), ('M', 22, 37), ('S', 21, 37), ('S', 7, 24)]
for s, x, y in CRYSTALS:
    _, n, d = SIZE[s]
    for dy in range(d):
        for i in range(n):
            assert P.g[y - dy][x + i] == '.', (s, x + i, y - dy)
            P.g[y - dy][x + i] = 'K'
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
for x, y in ((18, 16), (22, 25), (18, 33), (23, 35), (33, 18), (5, 22), (34, 9), (20, 18), (16, 24), (30, 18)):
    P.dot(x, y, 'o')
rock = {(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] == 'R'}
wet = lambda x, y: P.at(x, y) == '~'

def piece(x, y):
    c = P.g[y][x]
    if c == 'R':
        k = edge(rock, x, y, P.w, P.h)
        return (METEOR[k] if k != 'c' else meteor_top(rock, x, y, P.w, P.h)), True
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
    return (0x21e if wet(x, y - 1) else 0x201), c == 'K'       # a crystal stands on plain floor


def recolour(r, g, b):
    """The deep's colours: everything dark, the water a deep blue; only the crystals (props, never recoloured) shine."""
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if 0.58 < h < 0.68 and s > 0.45:                                 # water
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
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/crystals')
m.props = [(Image.open(os.path.join(ART, SIZE[s][0] + '.png')).convert('RGBA'), x, y, *SIZE[s][1:]) for s, x, y in CRYSTALS]
got = reachable(P, m.spawn, '.')
miss = [(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] == '.' and (x, y) not in got]
assert not miss, miss
m.save()
# the crystals' feet, and where the glints TownLobby draws may flash (cells, halves between two): the tip and both flanks
glints = [[x + (n - 1) / 2, y - (2 if s == 'L' else 1 if s == 'M' else 0)] for s, x, y in CRYSTALS for n in (SIZE[s][1],)]
glints += [[x + i, y] for s, x, y in CRYSTALS if s != 'S' for i in (0, SIZE[s][1] - 1)]
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../client/src/data/crater.json'), 'w') as f:
    json.dump({'crystals': [[x, y] for y in range(P.h) for x in range(P.w) if P.g[y][x] == 'K'], 'glints': glints}, f, separators=(',', ':'))
