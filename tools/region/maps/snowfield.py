"""은빛 설원 (wild area, 2026-12): west of 불꽃산 기슭, the snowy plateau above the volcano's high ground: snow-laden
woods, drifts of snowy long grass, a cold lake and a trodden snow path winding through. Ways out: east = 불꽃산 기슭,
north (the gap in the north-west wood) = 얼음 동굴 (icecave.py, its ladder).
Drawn from scratch with tools/region/outdoor.py's fixed rules (owner's call) on Emerald's General tileset recoloured for
snow (mapkit.py load_snow_general: Team Aqua's Asset Repo "Primary General Tileset Snow Recolour", Ryu / Archie's
Emerald Slide / Pawkkie): every piece is Emerald's own, only its colours are winter's.
  '#' snowy trees   '.' snow   '"' snowy long grass (wild Pokemon)   '=' the trodden path (Emerald's road pieces)
  '~' the cold lake (Emerald's pond pieces)   'o' a snowy rock   's' a signpost"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, general, lay, edge_warps, reachable

ROCK = 0x0bd   # the grey rock of the General sheet, standing in the snow

# The wood at tree resolution (one character = one two-metatile tree column pair).
COARSE = """
#####.##############
#####.##############
###.....####.....###
##.......##.......##
##.................#
###......##........#
###.....####.......#
###.....####......##
##.......##.......##
##.................#
#..................#
#.....##...........#
#....####..........#
#....####...........
##....##............
###.................
###.................
##..................
##.........##.......
#.........####.....#
#.........####.....#
#..........##......#
##.................#
###.......###......#
###.......###......#
###.......###......#
##.................#
##.................#
###......###......##
####....#####....###
####################
####################
"""
P = Plan.coarse(COARSE.split('\n'))
assert (P.w, P.h) == (40, 32), (P.w, P.h)
# the cold lake in the west clearing, snow all round it
P.blob('~', [(7, 15, 10, 15), (6, 16, 12, 17), (7, 18, 11, 18)])   # the path from the east ends on its shore
# snowy long grass in drifts
P.blob('"', [(6, 3, 8, 6), (26, 3, 33, 7), (4, 10, 9, 12), (14, 14, 21, 17), (30, 11, 36, 13), (26, 20, 33, 25),
             (14, 26, 21, 28), (32, 26, 36, 28), (5, 21, 10, 23)])
# the trodden path: in from the east edge (rows 15-16), west across the plateau and down to the lake's shore, a branch up
# through the north clearing to the gap in the wood (the way to 얼음 동굴): no path stops in the middle of the snow
P.blob('=', [(13, 15, 39, 16), (22, 11, 23, 14), (10, 9, 23, 10), (10, 0, 11, 8)], on='."')
# snowy rocks
for x, y in ((14, 2), (36, 9), (3, 13), (15, 21), (24, 26), (11, 27), (37, 22), (4, 19)):
    P.dot(x, y, 'o')
SIGNS = {(37, 13): '은빛 설원\n\n일 년 내내 눈이 녹지 않는 고원.\n눈 덮인 풀숲에는 추위에 강한 포켓몬이 숨어 있다.\n동쪽: 불꽃산 기슭',
         (14, 18): '얼어붙은 호수\n\n얼음 아래로 물이 흐르고 있다.\n곡괭이로 얼음에 구멍을 뚫으면 낚시를 할 수 있다.',
         (13, 4): '북쪽: 얼음 동굴\n\n바닥이 온통 얼어 있다. 한 번 미끄러지면 바위나 맨땅에 닿을 때까지 멈출 수 없다.\n가장 깊은 곳에 무언가가 반짝인다고 한다.'}
for (x, y) in SIGNS:
    P.dot(x, y, 's')


def piece(P, x, y):
    if P.at(x, y) == 'o':
        return ROCK, True
    mid, solid = general(P, x, y)
    # the recolour left a dark tile in the road's bottom-right end piece: the path never ends that way
    assert mid != 0x112, f'the path ends down-right at {x},{y}'
    return mid, solid


m = Map('asdal/snowfield', P.w, P.h, 'Route118', (0, 7), name='은빛 설원')
m.tilesets = ('snow:gTileset_General', m.tilesets[1])
lay(m, P, piece)
east = edge_warps(m, P, 'e', '=', 'asdal/volcano', 2, 'left')   # 0-1: the volcano's west path (volcano.py warps 2-3)
assert len(east) == 2, east
north = [(x, 0) for x in range(P.w) if P.g[0][x] in '.=']   # 2-3: down into 얼음 동굴 (both to its ladder, warp 0)
assert len(north) == 2, north
for x, y in north:
    m.warp(x, y, 'asdal/icecave', 0, dir='down')
for (x, y), t in SIGNS.items():
    m.sign(x, y, t)
m.spawn = (P.w - 2, east[0][1])
m.arena = 'snow'
got = reachable(P, east[0], '.="')
for spot in ((8, 3), (30, 3), (4, 26), (34, 27), (6, 11)):
    assert spot in got, f'{spot} cannot be reached'
m.save()
