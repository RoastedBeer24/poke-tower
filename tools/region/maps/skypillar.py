"""하늘기둥 정상 (wild area, 2026-12): the roof of Sky Pillar, reached from 고대 유적's carved door (ruins.py). Laid out as
Emerald's SkyPillar_Top (its clean layout, no cracks or holes): the sky above, the roof's top edge, the roof with rubble
heaps, the wall of the top storey with the stairs up from the lower ledge and the doorway down (warp 0, back to the
ruins), the ledge, its edge and the tower's side below.
Drawn by fixed rules (owner's call) on Sky Pillar's own tilesets (General + Pacifidlog), every piece read off
SkyPillar_Top / SkyPillar_Top_Clean."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, border_of

SKY, EDGE, EDGE_RUBBLE = 0x2c1, 0x264, 0x2ad
FLOOR, RUBBLE = 0x234, 0x20f
WALL_TOP, WALL_BOT = 0x227, 0x22f
STAIRS = [[0x26d, 0x29d, 0x29e, 0x26e], [0x26a, 0x29d, 0x29e, 0x26b]]   # with their side posts
DOORWAY = [[0x23b, 0x23c, 0x23d], [0x243, 0x24c, 0x245]]
LEDGE, LEDGE_RUBBLE = 0x235, 0x207    # the ledge's row along the wall foot
LEDGE_EDGE, TOWER = 0x25b, 0x2a2
WALK = {EDGE, FLOOR, LEDGE, 0x29d, 0x29e, 0x24c}

# The roof and the ledge as text, after SkyPillar_Top_Clean: heaps on every fourth cell of the top edge, short diagonal
# runs of rubble both ways on the roof (never closing a corner off: each run stands two cells clear of the next), the
# middle clear (where Rayquaza sleeps), the ledge's heaps along its ends: '-' the roof's top edge, '^' a heap on it,
# '.' floor, 'o' a rubble heap, 'x' a heap of small stones, '_' the ledge's row along the wall foot, 'v' a heap there.
ROOF_PLAN = """
-^----^---^^^-------^^^^---^----^---^---
..........x...............o.............
.o...o...oo....x......x.........o....o..
....o...x.....o.....x....o....o...x.....
..o......o..x.......x...............o...
.......o.....................o.o........
.o..o.......o...x.....x....o.......o..o.
..x.......o.....o........o....o....x....
...o..o.........x.......o..........o....
o.........o.o..................o.o....o.
"""
LEDGE_PLAN = """
_v__v_v__________________________v__v_v_
............x...........x...............
.o..o.o.............x............o.o..o.
"""
HEAP = 0x21f   # a heap of small stones (SkyPillar_Top's 0x21f)
PIECE = {'-': EDGE, '^': EDGE_RUBBLE, '.': FLOOR, 'o': RUBBLE, 'x': HEAP, '_': LEDGE, 'v': LEDGE_RUBBLE}
roof = [r for r in ROOF_PLAN.split('\n') if r]
ledge = [r for r in LEDGE_PLAN.split('\n') if r]
W = len(roof[0])
assert all(len(r) == W for r in roof + ledge), [len(r) for r in roof + ledge]
SKY_ROWS, TOWER_ROWS = 4, 5
EDGE_Y = SKY_ROWS
WALL_Y = EDGE_Y + len(roof)
LEDGE_Y = WALL_Y + 2
LEDGE_EDGE_Y = LEDGE_Y + len(ledge)
H = LEDGE_EDGE_Y + 1 + TOWER_ROWS
SX = 15                 # the stairs (4 wide), one wall piece, then the doorway (3 wide), as on SkyPillar_Top
DX = SX + 5
DOOR = (DX + 1, WALL_Y + 1)

cells = [[SKY] * W for _ in range(H)]
for y, r in enumerate(roof):
    cells[EDGE_Y + y] = [PIECE[c] for c in r]
for y, r in enumerate(ledge):
    cells[LEDGE_Y + y] = [PIECE[c] for c in r]
for x in range(W):
    cells[WALL_Y][x], cells[WALL_Y + 1][x] = WALL_TOP, WALL_BOT
    cells[LEDGE_EDGE_Y][x] = LEDGE_EDGE
    for y in range(LEDGE_EDGE_Y + 1, H):
        cells[y][x] = TOWER
for r in range(2):
    for i, t in enumerate(STAIRS[r]):
        cells[WALL_Y + r][SX + i] = t
    for i, t in enumerate(DOORWAY[r]):
        cells[WALL_Y + r][DX + i] = t
for x in range(SX - 1, DX + 4):   # the stairs' foot and the doorway's front stay clear
    assert cells[LEDGE_Y][x] == LEDGE and cells[WALL_Y - 1][x] == FLOOR, x

m = Map('asdal/skypillar', W, H, 'SkyPillar_Top', (5, 6), name='하늘기둥 정상')
for y in range(H):
    for x in range(W):
        t = cells[y][x]
        m.cells[y * W + x] = t | (0 if t in WALK else 1 << 10)
m.border = border_of('SkyPillar_Top')   # the sky all round

# every floor cell can be reached from the doorway
walk = {(x, y) for y in range(H) for x in range(W) if cells[y][x] in WALK}
start = (DOOR[0], DOOR[1] + 1)
seen, todo = {start}, [start]
while todo:
    x, y = todo.pop()
    for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if n in walk and n not in seen:
            seen.add(n)
            todo.append(n)
assert seen == walk, sorted(walk - seen)[:5]

m.warp(*DOOR, 'asdal/ruins', 1)          # 0: down, back to 고대 유적's carved door
m.spawn = start
m.arena = 'mountain'
m.save()
