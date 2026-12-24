"""불꽃산 기슭 (wild area, 2026-12): north of 초록 숲길, the ash-covered foot of a volcano: Mt. Chimney's ash ground and
ash trees, little ash ridges, and the crater's lava running off the top of the map between its rock walls.
Ways out: south = 초록 숲길, west = 은빛 설원 (snowfield.py). Drawn from scratch on Lavaridge's tilesets (General + Lavaridge) by fixed rules (owner's call):
  '#' ash trees (one metatile wide: top / middle / trunk, read off Mt. Chimney)
  '.' ash ground   '-' an ash ridge (one row: left end, middle, right end)   's' a signpost
  'L' lava (the crater, open to the top edge): the cell left of it is the rock wall facing right, right of it the wall
      facing left, below it the ash bank, read off Mt. Chimney's crater."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import Plan, lay, edge_warps, reachable

ASH, SIGN = 0x271, 0x207
ATREE = {'top': 0x2c4, 'mid': 0x2cd, 'bottom': 0x2cc}
RIDGE = {'l': 0x278, 'm': 0x274, 'r': 0x27c}
LAVA, LAVA_B = 0x2bd, 0x21c
WALL_L, WALL_R, BANK, BANK_L, BANK_R = 0x31c, 0x289, 0x3a3, 0x215, 0x213

ROWS = """
##############LLLLLLLLLLL###############
##############LLLLLLLLLLL###############
######....##..LLLLLLLLLLL..##....#######
####.......#..LLLLLLLLLLL...#.......####
###...........LLLLLLLLLLL.............##
##.............LLLLLLLLL..............##
##..---.........LLLLLLL......----.....##
##..............................#.....##
##....##.......................##.....##
##...###....#..........---.....##....###
###..###...##..................#.....###
###...#....##.....##..................##
##..........#.....##.......##.........##
##..----..........#........###...---..##
##.........................###........##
...........##...........-----.........##
..........###.........................##
##........##..........................##
###..................##......##.......##
###......----.......###......##.......##
##..................##...............###
##.........................----......###
##...##..........##..................###
##...##.........###.........##.......###
###..#..........##.........###........##
####.......................#..#.......##
####......---................##.......##
#####........................#.....#####
######..........##..........############
##########......##......################
###################..###################
###################..###################
"""
P = Plan(40, 32)
P.g = [list(r) for r in ROWS.strip('\n').split('\n')]
assert all(len(r) == 40 for r in P.g), [len(r) for r in P.g]
# a strip of ash between the wood and the crater, so the crater's rock walls stand on ash, never beside a tree
for y in range(P.h):
    for x in range(1, P.w - 1):
        if P.g[y][x] == '#' and (P.g[y][x + 1] == 'L' or P.g[y][x - 1] == 'L'):
            P.g[y][x] = '.'


def lava(x, y):
    return P.at(x, y) == 'L'


def piece(P, x, y):
    c = P.at(x, y)
    if c == 'L':
        # the crater narrows downward with Mt. Chimney's corner pieces on the lava's last cell of a row
        if not lava(x, y + 1) and y + 1 < P.h and not lava(x - 1, y):
            return BANK_L, True
        if not lava(x, y + 1) and y + 1 < P.h and not lava(x + 1, y):
            return BANK_R, True
        return (LAVA_B if (x * 7 + y * 13) % 5 == 0 else LAVA), True
    if c == '#':
        up, down = P.at(x, y - 1) == '#', P.at(x, y + 1) == '#'
        assert up or down, f'an ash tree one row tall at {x},{y}'
        return ATREE['mid' if up and down else 'top' if not up else 'bottom'], True
    if c == '-':
        l, r = P.at(x - 1, y) == '-', P.at(x + 1, y) == '-'
        assert l or r, f'a ridge one cell long at {x},{y}'
        return RIDGE['m' if l and r else 'l' if not l else 'r'], True
    if c == 's':
        return SIGN, True
    if c == '.':
        # round the crater: the rock wall beside the lava, the ash bank under it (not under a corner piece)
        if lava(x + 1, y):
            return WALL_L, True
        if lava(x - 1, y):
            return WALL_R, True
        if lava(x, y - 1) and lava(x - 1, y - 1) and lava(x + 1, y - 1):
            return BANK, True
        return ASH, False
    raise ValueError(c)


m = Map('asdal/volcano', P.w, P.h, 'MtChimney', (4, 33), name='불꽃산 기슭')
lay(m, P, piece)
south = edge_warps(m, P, 's', '.', 'asdal/forest', 2, 'up')     # 0-1: the forest's north path
west = edge_warps(m, P, 'w', '.', 'asdal/snowfield', 0, 'right')  # 2-3: the snowfield's east path (snowfield.py)
assert len(south) == 2 and len(west) == 2, (south, west)
m.spawn = (south[0][0], P.h - 2)
m.arena = 'volcano'
got = reachable(P, south[0], '.')
assert (5, 5) in got and (34, 5) in got and west[0] in got
m.save()
