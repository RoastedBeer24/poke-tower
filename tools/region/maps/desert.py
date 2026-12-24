"""모래바람 사막 (wild area, 2026-12): east of 초록 숲길, a desert clearing in the wood: Route 111's firm sand with the
grass edge round it, rippled deep sand, boulders and small rocks, and Route 111's Desert Ruins mound in the north-east,
whose door leads into 고대 유적 (ruins.py). Way out: west = 초록 숲길.
Drawn from scratch on Mauville's tilesets with tools/region/outdoor.py's fixed rules (owner's call)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, lay, edge_warps, reachable

COARSE = """
######################
######################
#######.....##########
####..............####
###................###
###.................##
##..................##
##..................##
##...................#
##...................#
##..................##
##..................##
##..................##
##...................#
.....................#
.....................#
##...................#
##..................##
##..................##
##..................##
###.................##
###.................##
##..................##
##..................##
##.................###
###................###
###...............####
####.............#####
#####......###########
######################
######################
######################
"""
P = Plan.coarse(COARSE.split('\n'))
# the desert: a stepped, irregular area (Route 111's sand edge; inner corners take the plain sand piece)
P.blob(':', [(12, 5, 33, 6), (9, 7, 35, 9), (7, 10, 36, 15), (6, 16, 35, 18), (8, 19, 34, 21), (10, 22, 30, 23), (14, 24, 24, 25),
             (27, 4, 35, 6), (0, 14, 6, 15)])   # the sand runs on west off the map edge (the way to the forest)
for b in ([(12, 9, 17, 10), (11, 11, 16, 12), (13, 13, 15, 13)], [(25, 14, 30, 15), (24, 16, 31, 18), (26, 19, 30, 19)],
          [(16, 20, 21, 21), (17, 22, 20, 22)], [(24, 9, 27, 10), (23, 11, 28, 12)]):
    P.blob('d', b, on=':')                                      # rippled deep sand, stepped like Route 111's
for bx, by in ((21, 8), (13, 16), (32, 12), (10, 21)):
    P.blob('B', [(bx, by, bx + 1, by + 1)], on=':')             # boulders
for x, y in ((10, 14), (19, 13), (33, 21), (22, 17), (28, 22), (15, 7), (21, 12)):
    P.dot(x, y, 'r')
for x, y in ((6, 4), (7, 4), (37, 9), (37, 10), (6, 26), (7, 26), (36, 26)):
    if P.g[y][x] == '.':
        P.g[y][x] = ','
# 고대 유적's way in: Route 111's Desert Ruins entrance (a rock mound with a dark doorway), its pieces as Emerald lays
# them (Route111 x27-31, y84-87); the plan keeps sand under it so the sand round it stays plain
RUIN_AT = (29, 5)
RUIN = [(None, 0x080, 0x081, 0x0a4, None), (0x080, 0x073, 0x071, 0x075, 0x0a4), (0x088, 0x07b, 0x064, 0x07d, 0x08a),
        (0x090, 0x079, 0x0a7, 0x079, 0x092)]
RUIN_DOOR = (RUIN_AT[0] + 2, RUIN_AT[1] + 3)
for dy, row in enumerate(RUIN):
    for dx, t in enumerate(row):
        assert P.g[RUIN_AT[1] + dy][RUIN_AT[0] + dx] == ':', 'the ruin mound stands on sand'
for dx in range(-1, 6):
    for dy in range(-1, 5):
        assert P.g[RUIN_AT[1] + dy][RUIN_AT[0] + dx] == ':', 'sand all round the ruin mound'


def piece(P, x, y):
    dx, dy = x - RUIN_AT[0], y - RUIN_AT[1]
    if 0 <= dy < len(RUIN) and 0 <= dx < 5 and RUIN[dy][dx] is not None:
        return RUIN[dy][dx], (x, y) != RUIN_DOOR
    return general(P, x, y)


SIGNS = {(5, 12): '모래바람 사막\n\n모래 속에 숨어 사는 포켓몬이 있다. 바위 그늘도 살펴볼 것.\n서쪽: 초록 숲길  ·  북동쪽 바위산: 고대 유적'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')

m = Map('asdal/desert', P.w, P.h, 'Route118', (0, 7), name='모래바람 사막')
m.roam = 'sand'
lay(m, P, piece)
west = edge_warps(m, P, 'w', ':', 'asdal/forest', 4, 'right')   # 0-1: the forest's east path
assert len(west) == 2, west
m.warp(*RUIN_DOOR, 'asdal/ruins', 0)                            # 2: the ruins' way in (ruins.py warp 0)
for (x, y), t in SIGNS.items():
    m.sign(x, y, t)
m.spawn = (1, west[0][1])
m.arena = 'desert'
got = reachable(P, west[0], '.,:d')
assert all(P.g[y][x] == ':' for x, y in west), 'the sand path runs right to the way in'
assert (30, 20) in got and (RUIN_DOOR[0], RUIN_DOOR[1] + 1) in got
m.save()
