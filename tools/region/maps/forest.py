"""초록 숲길 (wild area, 2026-12): east of 타워 광장 (walk off the plaza's east road), a route through a thick wood:
grass paths between the trees (as on Emerald's routes), tall grass, a pond, flowers. Ways out: west = the plaza,
north = 불꽃산 기슭 (volcano.py), north-east = 달빛 숲 (moonwood.py, open at night), east = 모래바람 사막 (desert.py), south = 안개 늪지 (swamp.py).
Drawn from scratch on Mauville's tilesets with tools/region/outdoor.py's fixed rules (owner's call)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, lay, edge_warps, reachable

# The wood at tree resolution (one character = one two-metatile tree column pair).
COARSE = """
#########.######.###
#########.######.###
#######.....####.###
####.........###.###
###...........##.###
###.....###......###
###....#####.....###
####...#####.....###
#####.........##..##
######.......####.##
####.#.......####.##
###...............##
##.....##.........##
#.....####........##
......####.........#
...................#
##.................#
###.....###........#
####...#####.......#
####...#####........
###....###..........
###................#
##.......#......####
##......###.....####
##......###......###
###.....##.......###
####..............##
#####............###
######....####..####
########..##########
########.###########
########.###########
"""
P = Plan.coarse(COARSE.split('\n'))
# the path north-east to 달빛 숲 (moonwood.py): its edge cells are 'm' so the volcano's warps don't take them; a fallen log
# (client TownLobby `MOON_LOG`) shuts it by day
for x in (32, 33):
    P.g[0][x] = 'm'
# tall grass in loose patches (only on grass)
P.blob('"', [(7, 3, 13, 7), (18, 8, 25, 10), (4, 11, 11, 13), (5, 21, 13, 25), (24, 22, 32, 26), (12, 26, 19, 27), (28, 17, 35, 18)])
# a pond in the middle clearing, grass all round it
P.blob('~', [(26, 12, 33, 14)])
# flowers
for x, y in ((21, 12), (22, 12), (22, 13), (36, 15), (36, 16), (5, 16), (6, 16), (25, 19), (26, 19), (15, 2), (30, 5), (31, 5),
             (30, 27), (31, 27), (14, 20), (15, 21), (24, 15), (25, 15)):
    if P.g[y][x] == '.':
        P.g[y][x] = ','
SIGNS = {(2, 13): '초록 숲길\n\n키 큰 풀숲에는 숲에 사는 포켓몬이 숨어 있다.\n북쪽: 불꽃산 기슭  ·  동쪽: 모래바람 사막\n남쪽: 안개 늪지',
         (16, 2): '이 앞 북쪽은 불꽃산 기슭\n\n발밑의 재가 뜨거우니 조심할 것.',
         (36, 18): '이 앞 동쪽은 모래바람 사막\n\n모래바람이 부는 날에는 앞이 잘 보이지 않는다.'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')

m = Map('asdal/forest', P.w, P.h, 'Route118', (0, 7), name='초록 숲길')
lay(m, P, lambda P, x, y: general(P, x, y) if P.at(x, y) != 'm' else (0x001, False))
west = edge_warps(m, P, 'w', '.', 'mauville', 13, 'right')       # 0-1: the plaza's east road (plaza.py warps 13-14)
north = edge_warps(m, P, 'n', '.', 'asdal/volcano', 0, 'down')   # 2-3: the volcano's south path
east = edge_warps(m, P, 'e', '.', 'asdal/desert', 0, 'left')     # 4-5: the desert's west path
south = edge_warps(m, P, 's', '.', 'asdal/swamp', 0, 'up')       # 6-7: the swamp's north path
moon = edge_warps(m, P, 'n', 'm', 'asdal/moonwood', 0, 'down')  # 8-9: 달빛 숲's south path
assert len(west) == len(north) == len(east) == len(south) == len(moon) == 2, (west, north, east, south, moon)
for (x, y), t in SIGNS.items():
    m.sign(x, y, t)
m.spawn = (1, west[0][1])
m.arena = 'forest'
got = reachable(P, west[0], '.,"m')
for c in north + east + south + moon:
    assert c in got, f'{c} cannot be reached'
m.save()
