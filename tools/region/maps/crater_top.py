"""대공동 상층 (wild area, 2026-12, owner's pick 11): the bottom of a huge crater under 고대 유적, a green basin ringed by
cliffs three steps high, with a waterfall off the rim, groves, tall grass and flowers. Way in: the cave mouth in the north
rim (warp 0, from the ruins). Way on: the cave mouth in the rock spur on the east side (warp 1, down to 대공동 중층).
Drawn from scratch by fixed rules (owner's call): crater.py's mesas with Route 114's khaki cliffs, outdoor.py's grass."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, reachable, tree
from crater import GRASS_ROCK, ROCK_ROCK, edge, shrink

P = Plan(48, 42, 'R')
OPEN = [(12, 8, 35, 27), (9, 11, 38, 21), (7, 13, 40, 18), (12, 27, 39, 34), (9, 30, 41, 33), (17, 34, 33, 37)]
P.blob('.', OPEN, 'R')
P.paint(27, 21, 47, 27, 'R')                       # the spur: rock from the east, its south face over the lower meadow
P.blob('~', [(20, 8, 26, 11), (18, 10, 25, 13)])   # the pond under the falls
P.blob('"', [(10, 14, 13, 17), (11, 18, 15, 19), (30, 13, 35, 14), (31, 15, 38, 17), (16, 29, 20, 31), (17, 32, 22, 33), (31, 30, 35, 32)])
P.blob(',', [(14, 10, 16, 11), (28, 10, 31, 11), (33, 11, 35, 12), (19, 16, 24, 17), (20, 18, 25, 18), (13, 22, 15, 24), (24, 30, 28, 31), (25, 32, 27, 32), (36, 33, 38, 34)])
for r in ((16, 21, 19, 23), (22, 23, 23, 25), (36, 19, 37, 20), (26, 34, 27, 36), (12, 12, 13, 13)):   # groves (whole trees)
    P.paint(*r, '#')
SPIRES = [(28, 18), (15, 33), (9, 19)]             # rock spires (2x2)
for x, y in SPIRES:
    P.paint(x, y, x + 1, y + 1, 'P')
for x, y in ((25, 21), (34, 34), (17, 9), (38, 15), (21, 27)):
    P.dot(x, y, 'o')                               # boulders
FALL = range(21, 25)
rock = {(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] == 'R'}
tiers = [shrink(rock, P.w, P.h, n) for n in (2, 4)]
DOOR_IN, DOOR_ON = (15, 7), (33, 27)

m = Map('asdal/crater_top', P.w, P.h, 'Route114', (20, 40), name='대공동 상층')
for y in range(P.h):
    for x in range(P.w):
        c = P.g[y][x]
        if c == 'R':
            top = next((T for T in reversed(tiers) if (x, y) in T), None)
            t = ROCK_ROCK[edge(top, x, y, P.w, P.h)] if top else GRASS_ROCK[edge(rock, x, y, P.w, P.h)]
            solid = True
        elif c == 'P':
            i = (0 if P.at(x - 1, y) != 'P' else 1) + (0 if P.at(x, y - 1) != 'P' else 2)
            t, solid = (0x238, 0x23a, 0x248, 0x24a)[i], True
        elif c == 'o':
            t, solid = 0x26f, True
        elif c == ',':
            t, solid = 0x004, False
        else:
            t, solid = general(P, x, y)
        m.cells[y * P.w + x] = t | (1 << 10 if solid else 0)
put = lambda x, y, t, solid: m.cells.__setitem__(y * P.w + x, t | (1 << 10 if solid else 0))
for x in FALL:                                     # the falls: over the rim from the map's edge into the pond
    assert P.g[8][x] == '~'
    for y in range(0, 8):
        put(x, y, 0x0b9, True)
    put(x, 7, 0x04c, True)
    put(x, 8, 0x054, False)
for x, y in (DOOR_IN, DOOR_ON):
    assert edge(rock, x, y, P.w, P.h) == 'b' and edge(rock, x, y - 1, P.w, P.h) == 'c', (x, y)
    for i, t in enumerate((0x24b, 0x265, 0x259, 0x265, 0x24d)):   # a taller face round the mouth, joined to the cliff above
        put(x - 2 + i, y - 1, t, True)
    put(x, y, 0x261, False)
m.warp(*DOOR_IN, 'asdal/ruins', 2, dir='down')     # 0: up to 고대 유적
m.warp(*DOOR_ON, 'asdal/crater_mid', 0, dir='down')   # 1: down to 대공동 중층
m.spawn = (DOOR_IN[0], DOOR_IN[1] + 1)
m.arena = 'grass'
got = reachable(P, m.spawn, '.,"')
assert all((x, y) in got for y in range(P.h) for x in range(P.w) if P.g[y][x] in '.,"'), [(x, y) for y in range(P.h) for x in range(P.w) if P.g[y][x] in '.,"' and (x, y) not in got][:5]
m.save()
