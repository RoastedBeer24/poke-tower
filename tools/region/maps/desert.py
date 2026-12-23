"""모래바람 사막 (wild area, 2026-12): east of 초록 숲길, a desert clearing in the wood: Route 111's firm sand with the
grass edge round it, rippled deep sand, boulders and small rocks. Way out: west = 초록 숲길.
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
P.blob(':', [(12, 5, 33, 6), (9, 7, 33, 9), (7, 10, 36, 15), (6, 16, 35, 18), (8, 19, 34, 21), (10, 22, 30, 23), (14, 24, 24, 25),
             (29, 4, 33, 6), (2, 14, 6, 15)])
for r in ((12, 9, 17, 12), (24, 15, 31, 19), (17, 20, 21, 22), (26, 8, 30, 10)):
    P.blob('d', [r], on=':')                                    # rippled deep sand
for bx, by in ((21, 8), (13, 16), (32, 12), (10, 21)):
    P.blob('B', [(bx, by, bx + 1, by + 1)], on=':')             # boulders
for x, y in ((10, 14), (19, 13), (33, 21), (22, 17), (28, 22), (15, 7), (34, 7), (23, 11)):
    P.dot(x, y, 'r')
for x, y in ((6, 4), (7, 4), (37, 9), (37, 10), (6, 26), (7, 26), (36, 26)):
    if P.g[y][x] == '.':
        P.g[y][x] = ','
SIGNS = {(5, 12): '모래바람 사막\n\n모래 속에 숨어 사는 포켓몬이 있다. 바위 그늘도 살펴볼 것.\n서쪽: 초록 숲길'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')

m = Map('asdal/desert', P.w, P.h, 'Route118', (0, 7), name='모래바람 사막')
m.roam = 'sand'
lay(m, P, general)
west = edge_warps(m, P, 'w', '.', 'asdal/forest', 4, 'right')   # 0-1: the forest's east path
assert len(west) == 2, west
for (x, y), t in SIGNS.items():
    m.sign(x, y, t)
m.spawn = (1, west[0][1])
m.arena = 'desert'
got = reachable(P, west[0], '.,:d')
assert all(P.g[y][x] in '.,' for x, y in west), 'the way in stays grass'
assert (30, 20) in got
m.save()
