"""고대 유적 (wild area, 2026-12): inside the rock mound in the north-east of 모래바람 사막, a great chamber like Emerald's
Desert Ruins. Way in: the sand drift at the bottom (warp 0, from the desert's mound door). Ways on: the carved stone
door in the top wall (warp 1) climbs to 하늘기둥 정상 (skypillar.py), the hole in the east half (warp 2) drops into 대공동.
Drawn by fixed rules (owner's call: never pasted together from other maps) on the Desert Ruins' own tilesets (General +
Cave): every row of the chamber is one of Desert Ruins' row kinds (the rock above, the wall top with its notched
corners, the floor rows, the floor's bottom lip, the rock below), each a fixed left end, a middle piece repeated to the
chamber's width and a fixed right end, read off the Desert Ruins chamber (its lower room, x0-16, y18-32). The carved door
(Desert Ruins' braille facade round its dark doorway), the sand drift of the way in and the boulders are its pieces too."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

# Each row kind: (left end, middle piece, right end).
ROCK_TOP = ([0x2d9, 0x2d3], 0x2e1, [0x2d4, 0x2d9])                       # the rock above the chamber
ROCK_TOP2 = ([0x2d9, 0x309, 0x2d3], 0x2e1, [0x2d4, 0x308, 0x2d9])
WALL = ([0x2d3, 0x311, 0x2da, 0x21b], 0x219, [0x21c, 0x308, 0x310, 0x2d4])   # the wall face above the floor
FLOOR_T1 = ([0x309, 0x2d3, 0x2e2, 0x212], 0x201, [0x210, 0x310, 0x2d4, 0x308])   # the notched top corners
FLOOR_T2 = ([0x309, 0x2da, 0x21b, 0x21a], 0x201, [0x218, 0x21c, 0x308, 0x308])
FLOOR = ([0x309, 0x2da, 0x212], 0x201, [0x210, 0x308, 0x308])
FLOOR_B2 = ([0x309, 0x2da, 0x223, 0x20a], 0x201, [0x208, 0x224, 0x308, 0x308])   # the notched bottom corners
FLOOR_B1 = ([0x309, 0x2db, 0x2d2, 0x212], 0x201, [0x210, 0x2d0, 0x2dc, 0x308])
LIP = ([0x2db, 0x301, 0x2da, 0x223], 0x209, [0x224, 0x2d8, 0x300, 0x2dc])     # the floor's bottom lip
ROCK_BOT = ([0x2d9, 0x2da, 0x2db], 0x2d1, [0x2dc, 0x2d8, 0x2d9])
ROCK_BOT2 = ([0x2d9, 0x2db], 0x2d1, [0x2dc, 0x2d9])
VOID = 0x2d9            # the ground outside the rock (never reached: made solid)
FLOORS = 17             # plain floor rows
W = 33
ROWS = [ROCK_TOP, ROCK_TOP2, WALL, FLOOR_T1, FLOOR_T2] + [FLOOR] * FLOORS + [FLOOR_B2, FLOOR_B1, LIP, ROCK_BOT, ROCK_BOT2]
H = len(ROWS)
C = W // 2              # the middle column: the carved door above, the way in below
DOOR_Y, ENTRY_Y = 2, H - 4
# The carved door: Desert Ruins' braille facade, set into the rock above the wall (rows 0-2, centred on the door).
FACADE = {0: [0x2e3, 0x236, 0x236, 0x236, 0x2e4], 1: [0x2e3, 0x229, 0x22a, 0x22b, 0x22c, 0x229, 0x2e4],
          2: [0x229, 0x229, 0x232, 0x233, 0x234, 0x229, 0x229]}
ENTRY = 0x207           # the floor arrow warp (south)
DRIFT = [0x258, 0x259, 0x25a]   # the sand blown in over the lip below it
BOULDER = 0x2d5
# Boulders: one ring as round the Desert Ruins' Regi chamber (offsets from its centre) in the west half, the rest fallen
# loose by hand (never a mirrored copy: the two halves differ), the middle way kept clear.
RING = [(-2, -3), (2, -3), (-4, 0), (4, 0), (-2, 3), (2, 3)]
RINGS = [(9, 11)]
LOOSE = [(6, 6), (12, 5), (21, 7), (26, 6), (27, 12), (22, 14), (25, 18), (20, 20), (7, 19), (12, 17), (5, 15), (28, 21)]

m = Map('asdal/ruins', W, H, 'DesertRuins', (8, 5), outdoor=False, name='고대 유적')
cells = [[0] * W for _ in range(H)]
for y, (left, mid, right) in enumerate(ROWS):
    n = W - len(left) - len(right)
    assert n > 0
    row = left + [mid] * n + right
    assert len(row) == W
    cells[y] = row
for dy, piece in FACADE.items():
    half = len(piece) // 2
    for i, t in enumerate(piece):
        x = C - half + i
        assert cells[dy][x] in (0x2e1, 0x219), f'the facade at {x},{dy} must sit in the rock / the wall'
        cells[dy][x] = t
assert cells[ENTRY_Y][C] == 0x201 and cells[ENTRY_Y + 1][C] == 0x209
cells[ENTRY_Y][C] = ENTRY
for i, t in enumerate(DRIFT):
    assert cells[ENTRY_Y + 1][C - 1 + i] == 0x209
    cells[ENTRY_Y + 1][C - 1 + i] = t
for cx, cy in RINGS:
    for dx, dy in RING:
        x, y = cx + dx, cy + dy
        assert cells[y][x] == 0x201 and abs(x - C) > 2, f'boulder at {x},{y} must stand on the floor off the middle way'
        cells[y][x] = BOULDER
for x, y in LOOSE:
    assert cells[y][x] == 0x201 and abs(x - C) > 2, f'boulder at {x},{y} must stand on the floor off the middle way'
    cells[y][x] = BOULDER
HOLE = (24, 10)
WALK = {0x201, ENTRY, 0x233}
for y in range(H):
    for x in range(W):
        t = cells[y][x]
        m.cells[y * W + x] = t | (0 if t in WALK else 1 << 10)

# every floor cell can be reached from the way in
floor = {(x, y) for y in range(H) for x in range(W) if cells[y][x] in WALK}
seen, todo = {(C, ENTRY_Y)}, [(C, ENTRY_Y)]
while todo:
    x, y = todo.pop()
    for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if n in floor and n not in seen:
            seen.add(n)
            todo.append(n)
assert seen == floor, sorted(floor - seen)[:5]

m.warp(C, ENTRY_Y, 'asdal/desert', 2, dir='up')        # 0: out to the desert's mound door
m.warp(C, DOOR_Y, 'asdal/skypillar', 0, dir='down')    # 1: up to 하늘기둥 정상
HX, HY = HOLE                                          # the hole in the floor (Granite Cave's), down to 대공동 (crater_top.py)
assert all(cells[HY + dy][HX + dx] == 0x201 for dx in (-1, 0, 1) for dy in (-1, 0, 1))
m.cells[HY * W + HX] = 0x23F
m.warp(HX, HY, 'asdal/crater_top', 0, dir='down')      # 2: down to 대공동 상층
m.spawn = (C, ENTRY_Y - 1)
m.arena = 'ruins'
m.save()
