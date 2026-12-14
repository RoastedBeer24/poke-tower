"""지하 발굴장: the mine south of the smithy, entered by the cave mouth at the end of the old south road (Mauville warp 8).
A cave of our own laid out here and drawn with Granite Cave's walls (Map.cave): the entry hall with the ladder up and the
guide, three galleries, and three deep rooms at the far ends (sandy floor) with the rare spots.

Spots (TownLobby.tsx; game/mine.ts): sparkling walls m.dig(...) open the Platinum digging minigame (ui/components/Dig.tsx),
ore veins m.ore(...) the timing-strike minigame (ui/components/Vein.tsx). Once worked a spot is gone for everyone (online)
and comes back later: ids with `_r` (the deep rooms) after an hour, the others after 10 minutes."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

W, H = 46, 35
ROOMS = [
    (17, 3, 12, 8),                  # the entry hall
    (9, 6, 8, 2), (2, 6, 7, 11),     # west gallery
    (29, 5, 8, 2), (37, 5, 7, 11),   # east gallery
    (21, 11, 3, 6), (14, 17, 18, 7),  # south gallery
    (4, 17, 2, 9), (2, 26, 9, 7),    # the deep rooms: south-west,
    (40, 16, 2, 10), (35, 26, 9, 7),  # south-east,
    (22, 24, 2, 3), (18, 27, 10, 6),  # south
]
DEEP = [(2, 26, 9, 7), (35, 26, 9, 7), (18, 27, 10, 6)]
cells = lambda r: {(x, y) for x in range(r[0], r[0] + r[2]) for y in range(r[1], r[1] + r[3])}
floor = set().union(*map(cells, ROOMS))

m = Map.cave('asdal/underground', W, H, floor, name='지하 발굴장')
for r in DEEP:   # the deep rooms' floor is sandy (the lower floor of Granite Cave B2F)
    for x, y in cells(r):
        if m.cells[y * W + x] & 0x3FF == 0x211:
            m.cells[y * W + x] = 0x201 | (m.cells[y * W + x] & 0xC00)
m.cells[3 * W + 22] = 0x23E   # the ladder up, on the hall's top row (Granite Cave's ladder)
m.spawn = (22, 4)
m.warp(22, 3, 'mauville', 8, dir='down')   # 0: up to the cave mouth in town (tools/town/render.py MINE_WARP_TO)
m.npc('ug_guide', 19, 5, 'hiker', '발굴장 안내원', '…', story=True, face='down')

# Sparkling walls (on the rock beside the floor) and ore veins (Rock Smash rocks on the floor). Kinds: what a vein gives.
DIG = {'dig_0': (20, 2), 'dig_1': (26, 2), 'dig_2': (5, 5), 'dig_3': (1, 11), 'dig_4': (40, 4), 'dig_5': (44, 10),
       'dig_6': (16, 16), 'dig_7': (29, 16), 'dig_8': (13, 20),
       'dig_r0': (7, 25), 'dig_r1': (1, 29), 'dig_r2': (37, 25), 'dig_r3': (44, 30), 'dig_r4': (25, 26), 'dig_r5': (17, 30)}
ORE = {'ore_0': (27, 4, ['copper', 'iron']), 'ore_1': (2, 15, ['iron', 'coal']), 'ore_2': (8, 10, ['copper', 'coal']),
       'ore_3': (43, 6, ['copper', 'coal']), 'ore_4': (37, 14, ['iron', 'copper']), 'ore_5': (14, 23, ['coal', 'iron']),
       'ore_6': (31, 18, ['copper', 'iron']), 'ore_7': (26, 21, ['iron', 'coal']), 'ore_8': (21, 13, ['coal', 'copper']),
       'ore_r0': (3, 27, ['gold', 'silver']), 'ore_r1': (9, 31, ['gem', 'silver']), 'ore_r2': (36, 31, ['gold', 'gem']),
       'ore_r3': (43, 27, ['silver', 'gold']), 'ore_r4': (19, 28, ['gem', 'gold']), 'ore_r5': (27, 32, ['silver', 'gem'])}
for id, (x, y) in DIG.items():
    m.dig(id, x, y)
for id, (x, y, kinds) in ORE.items():
    m.ore(id, x, y, kinds)
m.arena = "cave"
m.save()
