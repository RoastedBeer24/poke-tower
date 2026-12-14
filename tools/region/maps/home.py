"""마이 하우스 (game/home.ts): the player's own farm and house, reached by the Corviknight taxi from 타워 광장.
The farm is laid out here on Littleroot's own tilesets (General + Petalburg): Brendan's house stamped block for block,
a sandy field (its plots are drawn by the game: tilled soil and crops are berry-tree sprites), a pond with fish, and an
old tree with a secret base in it (Emerald's tree base entrance, opened by the last house upgrade).
Rooms, by house level (the farm door's warp names 'asdal/home_in'; ui/screens/TownLobby.tsx picks the room):
  0 오두막 = LAYOUT_HOUSE_WITH_BED, 1 단층집 = Brendan's 1F (stairs shut), 2 2층집 = 1F + 2F, 3 = + the secret base
  (LAYOUT_SECRET_BASE_SHRUB4)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

W, H = 30, 24
FIELD = (13, 4, 8, 8)   # the sandy field (x, y, w, h); plots are its inner 6 x 6 (game/home.ts PLOT_AT)
POND_TL, POND = 0x188, {'tl': 0x188, 't': 0x189, 'tr': 0x18a, 'l': 0x190, 'r': 0x192, 'c': 0x170}
TREE_TOP = (0x00e, 0x00f)
BASE_TREE = (0x036, 0x037)   # MB_SECRET_BASE_SPOT_TREE_LEFT/RIGHT_OPEN: the trunk with the hole

farm = Map('asdal/home', W, H, 'LittlerootTown', (9, 3), name='마이 하우스')
# A wood all round.
farm.fill('tree', 0, 0, W, 2); farm.fill('tree', 0, H - 2, W, 2)
farm.fill('tree', 0, 2, 2, H - 4); farm.fill('tree', W - 2, 2, 2, H - 4)
door = farm.place('lr_house_a', 4, 3)
farm.warp(door[0], door[1], 'asdal/home_in', 0)                 # warp 0: the house door
fx, fy, fw, fh = FIELD
farm.fill('path', fx, fy, fw, fh)
farm.fill('path', 7, 8, 1, 4); farm.fill('path', 8, 11, 5, 1)    # house -> field
farm.fill('path', 14, 12, 2, 8)                                  # field -> taxi stand
for x, y in [(3, 9), (4, 9), (9, 9), (10, 9), (22, 4), (23, 4), (22, 11), (23, 11), (3, 13), (24, 20), (25, 20)]:
    farm.put('flowers', x, y)
# The pond (General's pond pieces, as on the plaza).
px, py, pw, ph = 4, 15, 6, 4
for y in range(py, py + ph):
    for x in range(px, px + pw):
        k = ('t' if y == py else 'c') if x not in (px, px + pw - 1) else ('tl' if x == px else 'tr') if y == py else ('l' if x == px else 'r')
        farm.tile(POND[k], x, y, walk=False)
# The old tree with the secret base (warp 1).
farm.tile(TREE_TOP[0], 24, 14, walk=False); farm.tile(TREE_TOP[1], 25, 14, walk=False)
farm.tile(BASE_TREE[0], 24, 15, walk=False); farm.tile(BASE_TREE[1], 25, 15, walk=False)
farm.warp(24, 15, 'asdal/home_base', 0)
farm.put('sign', 8, 8); farm.put('sign', 13, 19)
farm.sign(8, 8, '마이 하우스\n\nX 메뉴의 「마이 하우스」에서 집과 밭을 돌볼 수 있다.')
farm.sign(13, 19, '택시 승강장\n\n아머까오 택시가 타워 광장까지 태워 준다.')
farm.spawn = (15, 18)
farm.save()

# 0 오두막
cabin = Map.from_layout('asdal/home_cabin', 'LAYOUT_HOUSE_WITH_BED', name='마이 하우스')
cabin.warp(3, 7, 'asdal/home', 0); cabin.warp(4, 7, 'asdal/home', 0)
cabin.save()
# 1 단층집 (the stairs lead nowhere yet) and 2 2층집
for key, stairs in [('asdal/home_1f', False), ('asdal/home_1f2', True)]:
    m = Map.copy(key, 'LittlerootTown_BrendansHouse_1F', name='마이 하우스')
    m.warp(8, 8, 'asdal/home', 0); m.warp(9, 8, 'asdal/home', 0)
    m.autodir = True
    if stairs:
        m.warp(8, 2, 'asdal/home_2f', 0)
    else:
        m.close(8, 2, '위층은 아직 없다. 집을 2층으로 늘리면 올라갈 수 있다.')
    m.save()
up = Map.copy('asdal/home_2f', 'LittlerootTown_BrendansHouse_2F', name='마이 하우스 2층')
up.warp(7, 1, 'asdal/home_1f2', 2)
up.autodir = True
up.save()
# 3 비밀기지 (the tree on the farm)
base = Map.from_layout('asdal/home_base', 'LAYOUT_SECRET_BASE_SHRUB4', name='비밀기지')
for i, c in enumerate(base.cells):
    if c & 0x3FF in (0x222, 0x223):    # the hole Emerald leaves for a base's ladder
        base.cells[i] = 0x20a
    if base.cells[i] & 0x3FF == 0x20a:
        base.cells[i] = 0x20a          # floor: walkable
base.warp(11, 9, 'asdal/home', 1)
base.save()
