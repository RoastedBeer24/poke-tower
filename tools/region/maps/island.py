"""외딴 섬 (wild area, 2026-12): a small island out at sea, reached only by the Lapras ferry from 물빛 해변 (an NPC on
each side, client TownLobby `FERRY`; paid in TP). Sea all round, a sandy shore three cells wide, grass inland with little
woods, a lagoon of fresh water, tall grass, flowers and rocks in the sea. Drawn from scratch by fixed rules (owner's call)
on Mauville's tilesets (General + Mauville), with the beach's pieces (maps/beach.py):
  '~' water: the sea, or the lagoon inland (pond pieces where grass meets it)   ':' sand (the beach pieces against the
  sea, the sand-patch edges against grass)   '#' trees   '.' grass   ',' flowers   '"' tall grass   'R' a rock in the sea
  's' a signpost
The plan is painted from rectangles (sand island, grass inside it), so every shore is three cells of sand."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map
from outdoor import reachable

W, H = 44, 34
G = [['~'] * W for _ in range(H)]


def paint(x0, y0, x1, y1, ch, on=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if on is None or G[y][x] in on:
                G[y][x] = ch


# the island: sand, then grass three cells in from every shore
for r in ((8, 6, 35, 27), (5, 10, 38, 23), (12, 4, 31, 29), (6, 8, 37, 25), (10, 5, 33, 28)):
    paint(*r, ':')
for r in ((11, 9, 32, 24), (8, 13, 35, 20), (15, 7, 28, 26), (9, 11, 34, 22), (13, 8, 30, 25)):
    paint(*r, '.')
# little woods (even first column, odd last, two rows or more: no tree cut in two)
for r in ((16, 8, 23, 10), (10, 14, 13, 16), (30, 10, 31, 12), (24, 21, 27, 23), (30, 17, 33, 19)):
    paint(*r, '#')
# the lagoon (fresh water, grass all round it)
paint(18, 14, 24, 17, '~', on='.')
# tall grass and flowers
for r in ((25, 9, 29, 13), (12, 19, 16, 22), (27, 14, 29, 16), (9, 16, 11, 19), (19, 21, 22, 23)):
    paint(*r, '"', on='.')
for x, y in ((14, 9), (15, 10), (26, 18), (27, 18), (32, 21), (31, 22), (16, 12), (17, 12), (24, 12), (23, 19), (24, 19), (13, 12)):
    if G[y][x] == '.':
        G[y][x] = ','
# rocks in the sea
for x, y in ((2, 2), (38, 3), (40, 28), (3, 30), (36, 31)):
    paint(x, y, x + 1, y + 1, 'R')
SIGN_AT = (19, 26)
G[SIGN_AT[1]][SIGN_AT[0]] = 's'
FERRY = (21, 29)      # the ferryman stands here on the sand (TownLobby), his Lapras on the water below
ARRIVE = (22, 28)
LAGOON = (18, 14, 24, 17)

ROWS = [''.join(r) for r in G]


def at(x, y):
    return ROWS[min(max(y, 0), H - 1)][min(max(x, 0), W - 1)]


GRASS, SHORE, BUSH, SIGN, TALL = 0x001, 0x002, 0x025, 0x207, 0x00d
FLOWERS = [0x004, 0x208, 0x209, 0x20a, 0x20b, 0x20c, 0x20d, 0x20e, 0x20f, 0x210, 0x211, 0x212, 0x213]
TREE_TOP, TREE_BOTTOM, TREE_IN = (0x00e, 0x00f), (0x016, 0x017), (0x0c6, 0x0c7)
WATER = 0x170
DIVE_EDGE, DIVE = 0x14e, 0x14f   # deep water to dive into (해저), Route 124's own dark patch
POND = {'tl': 0x188, 't': 0x189, 'tr': 0x18a, 'l': 0x190, 'r': 0x192}
SAND = 0x124
BEACH = {'n': 0x11c, 's': 0x12c, 'w': 0x123, 'e': 0x125, 'nw': 0x11b, 'ne': 0x11d, 'sw': 0x12b, 'se': 0x12d,
         'in_nw': 0x13d, 'in_ne': 0x13e, 'in_sw': 0x145, 'in_se': 0x146}
PATCH = {'n': 0x119, 's': 0x129, 'w': 0x120, 'e': 0x122, 'nw': 0x118, 'ne': 0x11a, 'sw': 0x128, 'se': 0x12a}
ROCK = (0x150, 0x151, 0x158, 0x159)

wet = lambda x, y: at(x, y) in '~R'
sandy = lambda x, y: at(x, y) == ':'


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


DIVE_AT = dive_patch(25, 30, 3)   # reached from the south shore, (26,28) and (27,28) looking down over the wet edge: game/seaLife.ts DIVES


def piece(x, y):
    c = at(x, y)
    if c == '#':
        half = x % 2
        pX = x - half + (1 - half)
        assert at(pX, y) == '#', f'half a tree at {x},{y}'
        assert (at(x, y - 1) == '#') == (at(pX, y - 1) == '#') and (at(x, y + 1) == '#') == (at(pX, y + 1) == '#'), f'half a tree at {x},{y}'
        assert at(x, y - 1) == '#' or at(x, y + 1) == '#', f'a wood one row tall at {x},{y}'
        if at(x, y - 1) != '#':
            return TREE_TOP[half], True
        if at(x, y + 1) != '#':
            return TREE_BOTTOM[half], True
        return TREE_IN[half], True
    if c == 'R':
        for dx in (-1, 0, 1, 2):
            for dy in (-1, 0, 1, 2):
                assert at(x + dx, y + dy) in '~R', f'rock at {x},{y} must stand in open sea'
        return ROCK[(0 if at(x - 1, y) != 'R' else 1) + (0 if at(x, y - 1) != 'R' else 2)], True
    if c == '~':
        k = '' if wet(x, y - 1) or sandy(x, y - 1) else 't'
        k += 'l' if not wet(x - 1, y) and not sandy(x - 1, y) else 'r' if not wet(x + 1, y) and not sandy(x + 1, y) else ''
        if (x, y) in DIVE_AT:
            assert not k, f'the dive patch touches grass at {x},{y}'
            return DIVE_AT[(x, y)], False
        return (POND[k] if k else WATER), False
    if c == ':':
        N, S, Wd, E = wet(x, y - 1), wet(x, y + 1), wet(x - 1, y), wet(x + 1, y)
        if N or S or Wd or E:
            assert not (N and S) and not (Wd and E), f'sand one cell wide at {x},{y}'
            return BEACH[('n' if N else 's' if S else '') + ('w' if Wd else 'e' if E else '')], False
        for k, (dx, dy) in (('in_nw', (-1, -1)), ('in_ne', (1, -1)), ('in_sw', (-1, 1)), ('in_se', (1, 1))):
            if wet(x + dx, y + dy):
                return BEACH[k], False
        g = lambda dx, dy: at(x + dx, y + dy) not in ':~R'
        N, S, Wd, E = g(0, -1), g(0, 1), g(-1, 0), g(1, 0)
        if N or S or Wd or E:
            assert not (N and S) and not (Wd and E), f'sand between grass one cell wide at {x},{y}'
            return PATCH[('n' if N else 's' if S else '') + ('w' if Wd else 'e' if E else '')], False
        return SAND, False
    if c == ',':
        return FLOWERS[(x * 73856093 ^ y * 19349663) % len(FLOWERS)], False
    if c == '"':
        return TALL, False
    if c == 's':
        return SIGN, True
    if c == '.':
        assert not any(at(x + dx, y + dy) == ':' and wet(x + 2 * dx, y + 2 * dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))), f'grass at {x},{y} too near the sea'
        return (SHORE if at(x, y - 1) == '~' else GRASS), False
    raise ValueError(c)


m = Map('asdal/island', W, H, 'Route118', (0, 7), name='외딴 섬')
for y in range(H):
    for x in range(W):
        mid, solid = piece(x, y)
        m.cells[y * W + x] = mid | (1 << 10 if solid else 0)
assert not any((c & 0x3FF) == BUSH for c in m.cells), 'half a tree (0x025)'
assert at(*FERRY) == ':' and wet(FERRY[0], FERRY[1] + 1) and at(*ARRIVE) == ':', 'the ferry stands on the south shore'
m.sign(*SIGN_AT, '외딴 섬\n\n라프라스 연락선이 닿는 작은 섬. 남쪽 바다의 포켓몬이 쉬어 간다.\n가운데의 석호에서는 민물 포켓몬도 낚을 수 있다.')
m.spawn = ARRIVE
m.arena = 'beach'
got = reachable(type('P', (), {'w': W, 'h': H, 'g': [list(r) for r in ROWS]})(), ARRIVE, ':.,"')
for y in range(H):
    for x in range(W):
        if ROWS[y][x] in ':.,"':
            assert (x, y) in got, f'{x},{y} cannot be reached'
m.save()
print('\n'.join(ROWS))
