"""얼음 동굴 (wild area, 2026-12, owner's pick 7): a cave under the north of 은빛 설원, its floor one sheet of ice like
Shoal Cave's ice room. Way in: the ladder in the top wall (warp 0), reached by walking off the snowfield's north edge
(snowfield.py warps 2-3). A step onto the ice slides on until a rock, the wall or bare ground stops you (Town.tsx `ice`):
the way to the deep platform at the bottom right (the day's treasure, ice Pokemon and Regice more often) is a puzzle.
Drawn by fixed rules (owner's call: never pasted together) on Shoal Cave's own tilesets (General + Cave), read off
ShoalCave_LowTideIceRoom: the frame (top 0x389 with corners 0x37b / 0x37c, sides 0x382 / 0x380, bottom 0x379 with
0x383 corners), ice 0x38d, the ice rocks 0x37d / 0x37e, the bare patches on the ice 0x28f (they stop a slide), cave
ground 0x385 / 0x386 with its edges where it meets the ice (0x387 ice below, 0x38f ice above, 0x38e ice to the west,
0x38c ice to the east) and the ladder 0x377 / 0x37f.
The rocks were laid out once by a search (seeded) for the longest shortest way to the treasure; the build checks it
again: every bare cell can be reached from the ladder, and from anywhere you can reach you can get back (no way to
get stuck), counting slides exactly as the town moves.
  '#' the frame   '.' ice   'o' an ice rock   '*' a bare patch on the ice   'g' cave ground
  'L' the ladder (way in)   'T' the day's treasure (on the deep platform)"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from collections import deque
from mapkit import Map

PLAN = """
########################
#gLgg...............o..#
#gggg..................#
#.......o.........o*..*#
#.o........*.......o...#
#......................#
#......................#
#...............o..o.o.#
#......................#
#.................o....#
#..................gggg#
#........o.........gggg#
#.o................gggg#
#.....*........o.......#
#.........o............#
#......................#
#......................#
#.......o...........o..#
#.o.o.....o........o.o.#
#.....................o#
#........o.....o.......#
#.........o......gggggg#
#.o..............gggggg#
#................gggTgg#
#.......o.o.o...*gggggg#
########################
""".strip('\n').split('\n')
H, W = len(PLAN), len(PLAN[0])
assert all(len(r) == W for r in PLAN)
at = lambda x, y: PLAN[y][x] if 0 <= x < W and 0 <= y < H else '#'
ICE_LIKE = set('.o*')
GROUND = set('gLT')
LADDER = next((x, y) for y in range(H) for x in range(W) if at(x, y) == 'L')
TREASURE = next((x, y) for y in range(H) for x in range(W) if at(x, y) == 'T')
assert LADDER[1] == 1 and at(LADDER[0], 0) == '#', 'the ladder stands against the top wall'


def piece(x, y):
    """(metatile, solid) of a cell."""
    c = at(x, y)
    if c == '#':
        if y == 0:
            return (0x377 if (x, y + 1) == LADDER else 0x37b if x == 0 else 0x37c if x == W - 1 else 0x389), True
        if y == H - 1:
            return (0x383 if x in (0, W - 1) else 0x379), True
        assert x in (0, W - 1), f'rock inside the cave at {x},{y}: only the frame is drawn'
        return (0x382 if x == 0 else 0x380), True
    if c == '.':
        return 0x38d, False
    if c == 'o':
        return (0x37d if (x * 7 + y * 3) % 2 else 0x37e), True
    if c == '*':
        return 0x28f, False
    assert c in GROUND, c
    if c == 'L':
        return 0x37f, False
    if at(x, y + 1) in ICE_LIKE:
        return 0x387, False
    if at(x, y - 1) in ICE_LIKE:
        return 0x38f, False
    if at(x - 1, y) in ICE_LIKE:
        return 0x38e, False
    if at(x + 1, y) in ICE_LIKE:
        return 0x38c, False
    return (0x386 if (x * 5 + y * 11) % 7 == 0 else 0x385), False


# ---- the puzzle check: moves exactly as Town.tsx slides (blocked = the frame and the rocks) ----
BLOCK = set('#o')


def moves(x, y):
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if at(nx, ny) in BLOCK:
            continue
        while at(nx, ny) == '.' and at(nx + dx, ny + dy) not in BLOCK:
            nx, ny = nx + dx, ny + dy
        yield nx, ny


dist, rev, todo = {LADDER: 0}, {}, deque([LADDER])
while todo:
    p = todo.popleft()
    for n in moves(*p):
        rev.setdefault(n, set()).add(p)
        if n not in dist:
            dist[n] = dist[p] + 1
            todo.append(n)
bare = {(x, y) for y in range(H) for x in range(W) if at(x, y) in GROUND | {'*'}}
assert not bare - set(dist), f'cells the ladder cannot reach: {sorted(bare - set(dist))[:6]}'
back, todo = {LADDER}, deque([LADDER])
while todo:
    p = todo.popleft()
    for n in rev.get(p, ()):
        if n not in back:
            back.add(n)
            todo.append(n)
assert set(dist) <= back, f'you could get stuck at {sorted(set(dist) - back)[:6]}'
assert dist[TREASURE] >= 15, f'the treasure is too easy ({dist[TREASURE]} moves)'

m = Map('asdal/icecave', W, H, 'ShoalCave_LowTideIceRoom', (2, 2), outdoor=False, name='얼음 동굴')
for y in range(H):
    for x in range(W):
        t, solid = piece(x, y)
        m.cells[y * W + x] = t | (1 << 10 if solid else 0)
m.warp(LADDER[0], LADDER[1], 'asdal/snowfield', 2, dir='down')    # 0: up the ladder to the snowfield's north edge
m.spawn = (LADDER[0], LADDER[1] + 1)
m.arena = 'ice_cave'
m.save()
print('  icecave: treasure in', dist[TREASURE], 'moves')
