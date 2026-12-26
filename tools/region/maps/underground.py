"""지하 발굴장: the mine south of the smithy, entered by the cave mouth at the end of the old south road (Mauville warp 8).
A cave of our own, its plan drawn by hand below (PLAN) and its rock laid with Granite Cave's own pieces by fixed rules
(mapkit.cave_piece): the entry hall with the ladder up and the guide, galleries west, east and south, and three deep rooms
at the bottom (B1F's rough ground) with the rare spots.

Spots (TownLobby.tsx; game/mine.ts): sparkling walls m.dig(...) open the Platinum digging minigame (ui/components/Dig.tsx),
ore veins m.ore(...) the timing-strike minigame (ui/components/Vein.tsx). Once worked a spot is gone for everyone (online)
and comes back later: ids with `_r` (the deep rooms) after an hour, the others after 10 minutes."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, CAVE_TILES

# The plan, drawn here by hand ('#' rock, '.' floor, 's' the deep rooms' rough ground). Rock is never one cell thick
# between two floors (Granite Cave has no piece for that: mapkit.cave_piece raises).
PLAN = """
############################################
############################################
############################################
###############..............###############
###############..............###############
###..........##..............##..........###
###..........##..............##..........###
###......................................###
###..........##..............##..........###
###..........##..............##..........###
###..........######......######..........###
###...#############......#####.......#######
###...#############......#####.......#######
###...##############.....######......#######
###...........######.....######..........###
###...........######.....######..........###
######...................................###
######.......##############.......##########
######.......##############.......##########
#####...######...........###........########
#####...######...........###........########
#####...######.......................#######
#####...######...........######.....########
####.....######..........######.....########
####.....######...........#####.....########
####.....######...........#####.....########
###sssssss######...ssssss######sssssss######
###sssssss######..sssssss######ssssssss#####
###sssssss######..sssssss######sssssss######
###sssssss######..ssssssssss#####ssss#######
###sssssss########ssssssssss#####ssss#######
###sssssssss######sssssssssss####sssssss####
###sssssssss######sssssssssss####sssssss####
############################################
############################################
############################################
"""
ROWS = PLAN.strip('\n').split('\n')
W, H = len(ROWS[0]), len(ROWS)
floor = {(x, y) for y, r in enumerate(ROWS) for x, c in enumerate(r) if c != '#'}
deep = {(x, y) for y, r in enumerate(ROWS) for x, c in enumerate(r) if c == 's'}
m = Map.cave('asdal/underground', W, H, floor, deep, name='지하 발굴장')
m.cells[3 * W + 21] = CAVE_TILES['ladder']   # the ladder up, on the hall's top row (Granite Cave's ladder)
m.spawn = (21, 4)
m.warp(21, 3, 'mauville', 8, dir='down')   # 0: up to the cave mouth in town (tools/town/render.py MINE_WARP_TO)
HOLE = (38, 8)       # the ladder down in the east gallery (Granite Cave's hole with a ladder) to 뉴보라 발전소 (newmauville.py)
assert HOLE in floor
m.cells[HOLE[1] * W + HOLE[0]] = 0x23F
m.warp(*HOLE, 'asdal/newmauville', 0, dir='down')   # 1
m.npc('ug_guide', 18, 5, 'hiker', '발굴장 안내원', '…', story=True, face='down')
# Granite Cave's small boulders, off the paths.
for kind, x, y in [('rock', 3, 10), ('rock2', 12, 10), ('rock', 40, 10), ('rock2', 31, 5), ('rock', 6, 18), ('rock2', 35, 24),
                   ('rock', 25, 25), ('rock2', 3, 32), ('rock', 37, 26)]:
    m.deco(kind, x, y)

# Sparkling walls (on rock beside the floor) and ore veins (Rock Smash rocks on the floor). Kinds: what a vein gives.
DIG = {'dig_0': (17, 2), 'dig_1': (26, 2), 'dig_2': (7, 4), 'dig_3': (2, 12), 'dig_4': (36, 4), 'dig_5': (38, 13),
       'dig_6': (19, 18), 'dig_7': (34, 18), 'dig_8': (10, 13),
       'dig_r0': (9, 25), 'dig_r1': (2, 29), 'dig_r2': (39, 27), 'dig_r3': (40, 31), 'dig_r4': (28, 29), 'dig_r5': (17, 31)}
ORE = {'ore_0': (27, 5, ['copper', 'iron']), 'ore_1': (4, 9, ['iron', 'coal']), 'ore_2': (11, 5, ['copper', 'coal']),
       'ore_3': (40, 5, ['copper', 'coal']), 'ore_4': (39, 15, ['iron', 'copper']), 'ore_5': (8, 15, ['coal', 'iron']),
       'ore_6': (35, 19, ['copper', 'iron']), 'ore_7': (24, 24, ['iron', 'coal']), 'ore_8': (15, 20, ['coal', 'copper']),
       'ore_r0': (4, 27, ['gold', 'silver']), 'ore_r1': (10, 32, ['gem', 'silver']), 'ore_r2': (32, 27, ['gold', 'gem']),
       'ore_r3': (39, 32, ['silver', 'gold']), 'ore_r4': (20, 28, ['gem', 'gold']), 'ore_r5': (27, 31, ['silver', 'gem'])}
for id, (x, y) in DIG.items():
    assert (x, y) not in floor and any((x + dx, y + dy) in floor for dx, dy in ((0, 1), (1, 0), (-1, 0))), id
    m.dig(id, x, y)
for id, (x, y, kinds) in ORE.items():
    assert (x, y) in floor, id
    m.ore(id, x, y, kinds)

# Every spot can be reached from the ladder with every vein still standing (veins and boulders block).
blocked = {(x, y) for x, y, _ in ORE.values()} | {(x, y) for y in range(H) for x in range(W) if m.cells[y * W + x] >> 10 & 3}
seen, todo = {m.spawn}, [m.spawn]
while todo:
    x, y = todo.pop()
    for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if n in floor and n not in blocked and n not in seen:
            seen.add(n); todo.append(n)
for id, (x, y, *_) in {**{k: (*v, 0) for k, v in DIG.items()}, **ORE}.items():
    assert any(n in seen for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))), f'{id} cannot be reached'
m.arena = "cave"
m.save()
