"""어두운 해구 (wild area, 2026-12, owner's pick 25): the deepest place of the game, reached through the dark way in the
seafloor's ship basin (seafloor.py). Drawn by the rules of underwater.py with the Sealed Chamber's trench pieces: a
winding cleft from the way up (north) past two hollows to the black bottom in the south-east, where the legends of the deep
are met. Dark: the game shows only a circle of light round the player (wider with a Pokemon of the Chinchou line)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from underwater import Floor, FACE, LIGHT, BOULDER, DOOR, flood

W, H = 46, 42
f = Floor(W, H)
f.put(':', 6, 6, 19, 14, (2, 1))              # under the way up
f.put(':', 8, 13, 12, 22)                     # down the cleft
f.put(':', 5, 20, 17, 30, (2, 1))             # the western hollow
f.put(':', 15, 24, 25, 28)
f.put(':', 22, 14, 27, 28)                    # up again to the narrow
f.put(':', 22, 12, 33, 17, (1,))
f.put(':', 30, 14, 34, 24)
f.put(':', 23, 21 + 11, 41, 37, (2, 1))       # the abyss
f.put(':', 28, 22, 41, 37, (0, 0))
f.put('#', 40, 22, 41, 22); f.put('#', 41, 36, 41, 37); f.put('#', 25, 18, 29, 23)
f.put('K', 30, 26, 38, 34)                    # its black bottom
f.put('K', 28, 34, 34, 35); f.put('K', 9, 23, 13, 27)
for x0, y0, x1, y1, cut in [(24, 2, 40, 8, (2, 1)), (0, 34, 18, 41, (2, 1)), (39, 8, 45, 18, (1,))]:
    f.put('^', x0, y0, x1, y1, cut, over='#')
f.trim()
DOOR_AT = (12, 5)
DEEP = (36, 33)                               # the day's find of the deep lies here (game/seaLife.ts)

bad = []
for y in range(H):
    for x in range(W):
        try:
            f.rock(x, y) if f.at(x, y) in '#^' else f.deep(x, y)
        except AssertionError as e:
            bad.append(str(e))
assert not bad, '\n'.join([''.join(r) for r in f.g] + bad)

m = Map('asdal/trench', W, H, 'Underwater_SealedChamber', (0, 0), outdoor=True, name='어두운 해구')
rocks = {p for p in f.boulders() if abs(p[0] - DOOR_AT[0]) > 3 or abs(p[1] - DOOR_AT[1]) > 3}
for y in range(H):
    for x in range(W):
        solid = f.at(x, y) in '#^'
        t = f.rock(x, y) if solid else f.deep(x, y)
        if (x, y) in rocks and t == LIGHT:
            t = BOULDER
        m.cells[y * W + x] = t | (1 << 10 if solid else 0)
for j, r in enumerate(DOOR):
    for i, t in enumerate(r):
        x, y = DOOR_AT[0] - 1 + i, DOOR_AT[1] - 1 + j
        assert m.cells[y * W + x] & 0x3ff == (FACE[':']['s'] if j else LIGHT), f'the way up needs a flat rock face at {x},{y}'
        m.cells[y * W + x] = t | (0 if (i, j) == (1, 1) else 1 << 10)
m.warp(DOOR_AT[0], DOOR_AT[1], 'asdal/seafloor', 0, dir='down')
m.spawn = (DOOR_AT[0], DOOR_AT[1] + 1)
m.under = True
m.arena = 'abyss'
got = flood(m.spawn, f.floor)
assert all((x, y) in got for y in range(H) for x in range(W) if f.floor(x, y)), 'a part of the trench is cut off'
assert f.at(*DEEP) == 'K'
m.save()
