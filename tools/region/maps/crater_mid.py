"""대공동 중층 (wild area, 2026-12, owner's pick 11): the crater's rock wall under the basin, three terraces with a river
that falls from one to the next, Meteor Falls' rock. Way in: the cave mouth in the top wall (warp 0, from 대공동 상층).
Way on: the hole in the bottom terrace (warp 1, down to 대공동 하층).
Drawn from scratch by fixed rules (owner's call): crater.py's mesas with Meteor Falls' pieces. The plan's characters:
'R' rock, '.' floor, 'C' a tall cliff face (rows of it; the terrace above ends in a lip), 'S' stairs in it, '~' water,
'F' the falls in it, 'o' boulders."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, reachable
from crater import METEOR, edge, meteor_top

P = Plan(44, 48, 'R')
P.blob('.', [(6, 6, 37, 16), (9, 4, 32, 6), (4, 17, 39, 42), (2, 23, 6, 27), (37, 22, 41, 26), (8, 40, 35, 44)], 'R')
P.paint(9, 2, 32, 5, 'C')                          # the top wall, with the way in
BANDS = [(4, 17, 39, 20), (4, 31, 39, 34)]         # the two cliffs between the terraces
for x0, y0, x1, y1 in BANDS:
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if P.g[y][x] == '.':
                P.g[y][x] = 'C'
P.blob('~', [(17, 9, 27, 13), (19, 13, 25, 16), (18, 11, 29, 12)])                  # the upper lake and its outlet
P.blob('~', [(17, 21, 28, 24), (19, 24, 30, 26), (24, 26, 29, 30)])                 # the pool under the first falls, its outlet
P.blob('~', [(20, 35, 32, 38), (18, 37, 30, 40)])                                   # the lake at the bottom
for x in range(20, 25):
    for y in range(17, 21):
        P.g[y][x] = 'F'
for x in range(25, 29):
    for y in range(31, 35):
        P.g[y][x] = 'F'
for x, (y0, y1) in ((10, (17, 20)), (33, (17, 20)), (13, (31, 34)), (36, (31, 34))):
    for y in range(y0, y1 + 1):
        assert P.g[y][x] == 'C', (x, y)
        P.g[y][x] = 'S'
BRIDGE_Y, BRIDGE = 28, (23, 30)                    # a log bridge over the outlet (its ends on the banks)
MESAS = [(12, 23, 15, 26), (32, 24, 35, 27), (9, 36, 13, 39), (33, 9, 36, 12), (8, 9, 12, 12)]   # flat rocks standing on the terraces
for r in MESAS:
    P.paint(*r, 'R')
for x, y in ((15, 7), (30, 14), (14, 15), (37, 21), (8, 27), (20, 28), (33, 36), (10, 41), (35, 41), (15, 42), (35, 29), (31, 21), (29, 7)):
    P.dot(x, y, 'o')
PILLARS = [(6, 17), (37, 17), (16, 31), (31, 31), (24, 2)]   # dripstone columns down the four rows of a cliff (2 wide)
HOLE, DOOR = (12, 42), (14, 5)
rock = {(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] == 'R'}

wet = lambda x, y: P.at(x, y) in '~F'
def piece(x, y):
    c = P.g[y][x]
    if c == 'R':
        k = edge(rock, x, y, P.w, P.h)
        if k != 'c':
            return METEOR[k], True
        if P.at(x, y + 1) == 'C':
            return 0x23e, True
        return meteor_top(rock, x, y, P.w, P.h), True
    if c == 'C':
        L, R = P.at(x - 1, y), P.at(x + 1, y)
        return (0x22e if L not in 'CS' else 0x22f if R not in 'CS' else 0x244), True
    if c == 'S':
        return 0x202, False
    if c == 'F':
        up = P.at(x, y - 1) != 'F'
        if up:
            return (0x0bb if P.at(x - 1, y) != 'F' else 0x0bc if P.at(x + 1, y) != 'F' else 0x0b3), True
        return (0x04c if P.at(x, y + 1) != 'F' else 0x0b9), True
    if c == '~':
        if P.at(x, y - 1) == 'F':
            return 0x054, False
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
    if P.at(x, y - 1) == '~':
        return 0x21e, False
    if P.at(x, y + 1) in 'CS':
        return 0x23e, False
    return 0x201, False

m = Map('asdal/crater_mid', P.w, P.h, 'MeteorFalls_1F_1R', (2, 6), outdoor=False, name='대공동 중층')
for y in range(P.h):
    for x in range(P.w):
        t, solid = piece(x, y)
        m.cells[y * P.w + x] = t | (1 << 10 if solid else 0)
put = lambda x, y, t, solid=False: m.cells.__setitem__(y * P.w + x, t | (1 << 10 if solid else 0))
x0, x1 = BRIDGE
assert P.g[BRIDGE_Y][x0] == '.' and P.g[BRIDGE_Y][x1] == '.' and all(P.g[y][x] == '~' for x in range(x0 + 1, x1) for y in (BRIDGE_Y, BRIDGE_Y + 1, BRIDGE_Y + 2))
for x in range(x0, x1 + 1):
    put(x, BRIDGE_Y, 0x260 if x == x0 else 0x262 if x == x1 else 0x261)
    put(x, BRIDGE_Y + 1, 0x268 if x == x0 else 0x26a if x == x1 else 0x269)
    if x0 < x < x1:
        put(x, BRIDGE_Y + 2, 0x280 if x == x0 + 1 else 0x281 if x == x1 - 1 else 0x171)
dx, dy = DOOR                                      # the way in: Meteor Falls' cave mouth in the tall wall
for i, (a, b) in enumerate(((0x245, 0x24d), (0x246, 0x24e), (0x247, 0x24f))):
    put(dx - 1 + i, dy - 1, a, True)
    put(dx - 1 + i, dy, b, i != 1)
for px, py in PILLARS:
    for i, pair in enumerate(((0x266, 0x267), (0x26e, 0x26f), (0x26e, 0x26f), (0x276, 0x277))):
        for k in (0, 1):
            assert P.g[py + i][px + k] == 'C', (px, py)
            put(px + k, py + i, pair[k], True)
put(*HOLE, 0x20d)
m.warp(*DOOR, 'asdal/crater_top', 1, dir='down')   # 0
m.warp(*HOLE, 'asdal/crater_low', 0, dir='down')   # 1
m.spawn = (dx, dy + 1)
m.arena = 'cave'
for y in (BRIDGE_Y, BRIDGE_Y + 1):
    for x in range(x0 + 1, x1):
        P.g[y][x] = '.'
got = reachable(P, m.spawn, '.S')
miss = [(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] in '.S' and (x, y) not in got]
assert not miss, miss[:5]
m.save()
