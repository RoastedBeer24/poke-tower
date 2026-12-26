"""낚시 해변 (game/games/fishing.ts): west of 타워 광장, reached by walking off the plaza's west road. Drawn here from
scratch (owner's call: never pasted together from pieces of other maps) on Mauville's own tilesets (General + Mauville):
PLAN is the map as text and every cell is laid by FIXED rules from which of its neighbours are what (`piece`), with the
pieces Emerald itself uses for those shapes (read off Route 117 / 118 / 109):
  '#' trees (Emerald's two-metatile trees: even columns left halves, odd right; canopy / trunk edges like the plaza)
  '.' grass   ',' flowers   's' a signpost   '=' paved road (2+ wide)
  '~' water: the lake (north-west), the river (from the lake to the sea) and the sea (south), told apart by POOLS
  ':' sand (the beach)      'b' / 'k' a small rock on grass / sand (Route 118's: where the river's bank meets the beach)
  'R' a rock in the sea (2x2)     'H' the fishing house (General's own red-roof house, 4x4)
Water meets grass with the pond pieces on the water cells (top / sides) and the grass cell below it (the near shore);
sand meets water with the beach pieces on the SAND cells (sides, corners, inner corners) and grass with the sand-patch
edges, as in Emerald.  The fishing house's door leads to 낚시의 집 (Mr. Briney's cottage)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

PLAN = """
##############################################
##############################################
##................####..........,,,.......####
##..~~~~~~~~~~~...####.HHHH....,,,........####
##..~~~~~~~~~~~...##...HHHH.........,.....####
##..~~~~~~~~~~~........HHHH.s...####......####
##..~~~~~~~~~~~........HHHH.....####..,,,...##
##..~~~~~~~~~~~...,.....==......####..,,,...##
##.....~~~~.............==..................##
##...,,~~~~....s........==......,...........##
##.....~~~~.............==..................##
##..,..~~~~...,,,.......======================
##.....~~~~...,,,.......======================
##.....~~~~..........,...........,,,....,...##
##.....~~~~.....,................,,,........##
####...~~~~...........,,,....,..............##
####...~~~~...........,,,.......s.........####
####..b~~~~b....:::::.......:::::.........####
::::::::~~::::::::::::::::::::::::::::::::::::
::::::::~~::::k:::::::::::::::::::::::::::::::
::::::::~~:::::::::::::::::::::::::::::k::::::
::::::::~~::::::::::::::::::::::::::::::::::::
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~:::::~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~:::::~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~:::~~~~~~~~~~~~
~~~~~RR~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~RR~~~~
~~~~~RR~~~~~~~~~~~~RR~~~~~~~~~~~~~~~~~~~RR~~~~
~~~~~~~~~~~~~~~~~~~RR~~~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~RR~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~RR~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
"""
ROWS = PLAN.strip('\n').split('\n')
W, H = len(ROWS[0]), len(ROWS)
assert all(len(r) == W for r in ROWS), [len(r) for r in ROWS]
SEA_FROM = 18   # water at or below this row is the sea (and the river mouth); above it the lake or the river
LAKE = (4, 3, 11, 5)   # x, y, w, h: the lake's open water; the rest of the inland water is the river

# Pieces (General metatile ids), read off Emerald's maps on this tileset pair.
GRASS, SHORE, BUSH, SIGN = 0x001, 0x002, 0x025, 0x207
FLOWERS = [0x004, 0x208, 0x209, 0x20a, 0x20b, 0x20c, 0x20d, 0x20e, 0x20f, 0x210, 0x211, 0x212, 0x213]
TREE_TOP, TREE_BOTTOM, TREE_IN = (0x00e, 0x00f), (0x016, 0x017), (0x0c6, 0x0c7)
ROAD = {'c': 0x05e, 'tl': 0x100, 't': 0x101, 'tr': 0x102, 'l': 0x108, 'r': 0x10a, 'bl': 0x110, 'b': 0x111, 'br': 0x112}
WATER = 0x170
# Deep water to dive into (해저), Route 124's own dark patch: the ragged edge pieces round the dark middle.
DIVE_EDGE, DIVE = 0x14e, 0x14f
POND = {'tl': 0x188, 't': 0x189, 'tr': 0x18a, 'l': 0x190, 'r': 0x192}            # water cells with grass beside
SAND = 0x124
BEACH = {'n': 0x11c, 's': 0x12c, 'w': 0x123, 'e': 0x125,                         # sand cells with water beside
         'nw': 0x11b, 'ne': 0x11d, 'sw': 0x12b, 'se': 0x12d,
         'in_nw': 0x13d, 'in_ne': 0x13e, 'in_sw': 0x145, 'in_se': 0x146}           # ... or only on a diagonal
PATCH = {'n': 0x119, 's': 0x129, 'w': 0x120, 'e': 0x122,                          # sand cells with grass beside
         'nw': 0x118, 'ne': 0x11a, 'sw': 0x128, 'se': 0x12a}
ROCK_GRASS, ROCK_SAND = 0x0e0, 0x0e2                                              # Route 118's small rocks
ROCK = (0x150, 0x151, 0x158, 0x159)                                               # a rock in the sea, 2x2
HOUSE = [[0x008, 0x009, 0x009, 0x00a], [0x010, 0x011, 0x011, 0x012],
         [0x018, 0x019, 0x00b, 0x01a], [0x020, 0x021, 0x013, 0x022]]               # door = row 3, column 1
TREES = {*TREE_TOP, *TREE_BOTTOM, *TREE_IN, BUSH}


def at(x, y):
    """The plan's cell; off the map the edge cell carries on (the sea goes on south, the woods round the rest)."""
    return ROWS[min(max(y, 0), H - 1)][min(max(x, 0), W - 1)]


def wet(x, y):
    return at(x, y) in '~R'


def sandy(x, y):
    return at(x, y) in ':k'


def dive_patch(x0, y0, h):
    """A dark patch 4 cells wide with its corners cut, its top left corner at (x0, y0)."""
    out = {}
    for j in range(h):
        for i in range(4):
            edge = j in (0, h - 1)
            if edge and i in (0, 3):
                continue
            out[(x0 + i, y0 + j)] = DIVE_EDGE if edge or i in (0, 3) else DIVE
    assert all(at(*c) == '~' for c in out), 'the dive patch must lie on open water'
    return out


DIVE_AT = dive_patch(35, 22, 4)   # reached from the jetty's east side, (33,22) looking over the wet edge at (34,22): game/seaLife.ts DIVES


def piece(x, y):
    """(metatile, solid) for the plan cell at (x, y)."""
    c = at(x, y)
    if c == '#':
        half = x % 2
        # build check (owner's call: no tree cut in two): a wood starts on an even column and ends on an odd one
        assert at(x - half + (1 - half), y) == '#', f'half a tree at {x},{y}'
        # ...and both halves have their canopy top and trunk on the same rows (a single trunk sticking out = half a tree)
        pX = x - half + (1 - half)
        assert (at(x, y - 1) == '#') == (at(pX, y - 1) == '#') and (at(x, y + 1) == '#') == (at(pX, y + 1) == '#'), f'half a tree at {x},{y}: its partner column ends on another row'
        if at(x, y - 1) != '#':
            return TREE_TOP[half], True
        if at(x, y + 1) != '#':
            return TREE_BOTTOM[half], True
        return TREE_IN[half], True
    if c == 'R':
        i = (0 if at(x - 1, y) != 'R' else 1) + (0 if at(x, y - 1) != 'R' else 2)
        return ROCK[i], True
    if c == '~':
        if wet(x, y - 1) or sandy(x, y - 1):
            k = ''
        else:
            k = 't'
        side = 'l' if not wet(x - 1, y) and not sandy(x - 1, y) else 'r' if not wet(x + 1, y) and not sandy(x + 1, y) else ''
        k += side
        if (x, y) in DIVE_AT:
            assert not k, f'the dive patch touches grass at {x},{y}'
            return DIVE_AT[(x, y)], False
        return (POND[k] if k else WATER), False
    if c == ':':
        N, S, Wd, E = wet(x, y - 1), wet(x, y + 1), wet(x - 1, y), wet(x + 1, y)
        if N or S or Wd or E:
            assert not (N and S) and not (Wd and E), f'sand one cell wide at {x},{y}'
            k = ('n' if N else 's' if S else '') + ('w' if Wd else 'e' if E else '')
            return BEACH[k], False
        for k, (dx, dy) in (('in_nw', (-1, -1)), ('in_ne', (1, -1)), ('in_sw', (-1, 1)), ('in_se', (1, 1))):
            if wet(x + dx, y + dy):
                return BEACH[k], False
        g = lambda dx, dy: at(x + dx, y + dy) not in ':k~R'
        N, S, Wd, E = g(0, -1), g(0, 1), g(-1, 0), g(1, 0)
        if N or S or Wd or E:
            k = ('n' if N else 's' if S else '') + ('w' if Wd else 'e' if E else '')
            return PATCH[k], False
        return SAND, False
    if c == '=':
        road = lambda dx, dy: at(x + dx, y + dy) == '='
        u, d, l, r = road(0, -1), road(0, 1), road(-1, 0), road(1, 0)
        assert (l or r) and (u or d), f'road one cell wide at {x},{y}'
        k = ('t' if not u else 'b' if not d else '') + ('l' if not l else 'r' if not r else '')
        return ROAD[k or 'c'], False
    if c == ',':
        return FLOWERS[(x * 73856093 ^ y * 19349663) % len(FLOWERS)], False
    if c == 's':
        return SIGN, True
    if c == 'b':                       # a small rock on grass (Route 118 sets them where grass, sand and water meet)
        return ROCK_GRASS, True
    if c == 'k':                       # a small rock on the sand
        return ROCK_SAND, True
    if c in '.H':
        return (SHORE if at(x, y - 1) == '~' else GRASS), False
    raise ValueError(c)


def pool(x, y):
    """Which water a fishable cell is: 'sea', 'lake' or 'river'."""
    lx, ly, lw, lh = LAKE
    if y >= SEA_FROM:
        return 'sea'
    return 'lake' if lx <= x < lx + lw and ly <= y < ly + lh else 'river'


m = Map('asdal/beach', W, H, 'Route118', (0, 7), name='낚시 해변')
for y in range(H):
    for x in range(W):
        mid, solid = piece(x, y)
        m.cells[y * W + x] = mid | (1 << 10 if solid else 0)
hs = [(x, y) for y in range(H) for x in range(W) if ROWS[y][x] == 'H']
hx, hy = min(p[0] for p in hs), min(p[1] for p in hs)
assert len(hs) == 16
for j in range(4):
    for i in range(4):
        m.cells[(hy + j) * W + hx + i] = HOUSE[j][i] | (0 if (i, j) == (1, 3) else 1 << 10)
m.warp(hx + 1, hy + 3, 'asdal/fishhouse', 0)                         # 0: the fishing house's door
east = [y for y in range(H) if ROWS[y][W - 1] == '=']
for y in east:                                                        # 1-2: the road east to the plaza
    m.warp(W - 1, y, 'mauville', 11 + east.index(y), dir='left')
signs = [(x, y) for y in range(H) for x in range(W) if ROWS[y][x] == 's']
TEXTS = {
    (28, 5): '낚시의 집\n\n낚싯대와 미끼, 낚시 도구를 팝니다.',
    (15, 9): '고요 호수\n\n호수와 강, 바다에는 저마다 다른 포켓몬이 산다.',
    (32, 16): '물빛 해변\n\n파도가 거친 날에는 깊은 바다의 주인이 모습을 드러낸다고 한다…',
}
for p in signs:
    m.sign(p[0], p[1], TEXTS[p])
m.spawn = (W - 2, east[0])
m.arena = 'sea'
# build check (owner's call): 0x025 is half of an Emerald tree, never drawn on its own
assert not any((c & 0x3FF) == BUSH for c in m.cells), 'half a tree (0x025) on the beach'
m.save()

# 낚시의 집: Mr. Briney's seaside cottage, whole.
inside = Map.copy('asdal/fishhouse', 'Route104_MrBrineysHouse', name='낚시의 집')
inside.warp(5, 8, 'asdal/beach', 0); inside.warp(6, 8, 'asdal/beach', 0)
inside.npc('fish_shop', 6, 3, 'fisherman', '낚시의 집 주인', '…', story=True, face='down')
inside.save()
