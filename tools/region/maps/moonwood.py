"""달빛 숲 (wild area, 2026-12): north-east of 초록 숲길, a deep old wood that is open only at night (a fallen log shuts the
path by day: client TownLobby `MOON_LOG`). Winding grass paths between thick woods, a moonlit clearing with flowers round
a still pond, tall grass where ghosts, dark and fairy Pokemon come out; on a real full-moon night Cresselia. Way out:
south = 초록 숲길. Drawn from scratch on Mauville's tilesets with tools/region/outdoor.py's fixed rules (owner's call)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, lay, edge_warps, reachable

# The wood at tree resolution (one character = one two-metatile tree column pair).
COARSE = """
####################
####################
#####......#########
###..........#######
###...........######
##.....###.....#####
##....#####.....####
##....#####......###
###..............###
####......##.....###
####.....####....###
###......####.....##
##........##......##
##................##
###.....##........##
###....####......###
####...####.....####
####....##......####
#####..........#####
######........######
#######......#######
########....########
########....########
#########..#########
#########.##########
#########.##########
########...#########
#########.##########
#########.##########
#########.##########
"""
P = Plan.coarse(COARSE.split('\n'))
# a still pond in the middle clearing (grass all round it); flowers in the moonlit clearing up north and round the pond
P.blob('~', [(26, 12, 31, 13)])
for x, y in ((12, 3), (13, 3), (16, 3), (17, 3), (14, 4), (15, 4), (11, 5), (25, 11), (32, 12), (32, 13), (25, 14), (33, 15), (33, 16)):
    if P.g[y][x] == '.':
        P.g[y][x] = ','
# tall grass in loose patches
P.blob('"', [(5, 6, 10, 9), (25, 6, 31, 9), (6, 12, 12, 14), (26, 15, 31, 16), (8, 16, 13, 18), (24, 17, 29, 19), (14, 19, 17, 20)])
for x, y in ((22, 12), (23, 12), (16, 13), (17, 13), (30, 11), (31, 11), (12, 18), (27, 21), (14, 9), (15, 9)):
    if P.g[y][x] == '.':
        P.g[y][x] = ','
SIGNS = {(21, 26): '달빛 숲\n\n달이 뜬 밤에만 길이 열리는 오래된 숲.\n보름달이 뜨는 밤에는 초승달의 꿈을 꾼다는 이야기가 전해진다.\n남쪽: 초록 숲길'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')

m = Map('asdal/moonwood', P.w, P.h, 'Route118', (0, 7), name='달빛 숲')
lay(m, P, general)
south = edge_warps(m, P, 's', '.', 'asdal/forest', 8, 'up')   # 0-1: the forest's north-east path (forest warps 8-9)
assert len(south) == 2, south
for (x, y), t in SIGNS.items():
    m.sign(x, y, t)
m.spawn = (south[0][0], P.h - 2)
m.arena = 'forest'
got = reachable(P, south[0], '.,"')
for y in range(P.h):
    for x in range(P.w):
        if P.g[y][x] in '.,"':
            assert (x, y) in got, f'{x},{y} cannot be reached'
m.save()
print('\n'.join(''.join(r) for r in P.g))
