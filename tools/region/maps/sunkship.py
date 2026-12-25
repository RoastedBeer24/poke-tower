"""가라앉은 배 안 (2026-12, owner's pick 25): the ship on the sea floor (seafloor.py), drawn from scratch with the Abandoned
Ship's own underwater pieces (InsideShip's blue set): the lower deck by the gangway, a gap in the bulkhead at its east end, and
the upper deck back to the west, where the captain's chest stands (one find a day, game/seaLife.ts).
  'W' the wall (two rows; portholes whole and broken)  '#' nothing (black)  '.' floor  ',' floor where light falls in
  'o' a hole in the planks (two cells wide, never walked)  'M' the way out"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from underwater import flood

PLAN = """
WWWWWWWWWWWWWWWWWWWWWWWW
WWWWWWWWWWWWWWWWWWWWWWWW
..,,,,..........oo......
.,,,,,,.................
.,,,,,,...oo............
..,,,,..........oo......
oo........oo............
##################......
WWWWWWWWWWWWWWWWWW......
WWWWWWWWWWWWWWWWWW......
...oo........,,,........
............,,,,,.....oo
......oo...,,oo,,.......
............,,,,,.......
oo......MM...,,,...oo...
""".strip('\n').split('\n')
W, H = len(PLAN[0]), len(PLAN)
assert all(len(r) == W for r in PLAN)
CHEST = (3, 3)
at = lambda x, y: PLAN[y][x] if 0 <= x < W and 0 <= y < H else '#'
TOP, LOW = (0x2cc, 0x2ce, 0x2cd, 0x2ce), (0x2d4, 0x2d6, 0x2d5, 0x2d7)


def piece(x, y):
    c = at(x, y)
    if c == 'W':
        top = at(x, y + 1) == 'W'
        assert top or at(x, y - 1) == 'W', f'a wall is two rows tall at {x},{y}'
        k = (x + 2 * (y > 4)) % 4
        return (TOP if top else LOW)[k], True
    if c == '#':
        return 0x201, True
    if c == 'M':
        return 0x2ca if at(x + 1, y) == 'M' else 0x2cb, False
    if c == 'o':
        run = 0
        while at(x - run - 1, y) == 'o':
            run += 1
        assert at(x - run + 1, y) == 'o' and at(x - run + 2, y) != 'o', f'a hole is two cells wide at {x},{y}'
        lit = at(x - run - 1, y) == ','
        return (0x2d2 if lit else 0x2d0) + run, True
    return 0x2c9 if c == ',' else 0x2cf, False


m = Map('asdal/sunkship', W, H, 'AbandonedShip_Underwater2', (0, 2), outdoor=False, name='가라앉은 배')
for y in range(H):
    for x in range(W):
        t, solid = piece(x, y)
        m.cells[y * W + x] = t | (1 << 10 if solid else 0)
for i, x in enumerate(x for x in range(W) if at(x, H - 1) == 'M'):
    m.warp(x, H - 1, 'asdal/seafloor', 1)
m.spawn = (8, H - 2)
m.under = True
m.arena = 'abyss'
walk = lambda x, y: at(x, y) in '.,M'
got = flood(m.spawn, walk)
assert all((x, y) in got for y in range(H) for x in range(W) if walk(x, y)), 'a part of the ship is cut off'
m.save()
