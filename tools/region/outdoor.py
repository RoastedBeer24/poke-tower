"""Shared rules for the outdoor wild areas drawn from scratch (maps/forest.py, desert.py, volcano.py; owner's call: never
pasted together from other maps' pieces). A map is a PLAN of characters; every cell is laid by FIXED rules from its
neighbours with the pieces Emerald itself uses for those shapes (read off Route 110 / 111 / 117 / 118 and Mt. Chimney).

Plan() starts as a wood ('#') and areas are carved out of it with rectangles. A carve that touches the wood must start on
an even column and end on an odd one, so an Emerald tree (two metatiles wide) is never cut in two; the build also checks
every tree's partner column (same as the plaza / beach).

General (+ Mauville) pieces, shared by the forest and the desert:
  '#' trees   '.' grass   ',' flowers   '"' tall grass (wild Pokemon)   '=' paved road (2+ wide)   's' signpost
  '~' pond (Emerald's pond pieces on the water cells, the near shore below)
  ':' desert sand (grass meets it with the sand-patch edges)   'd' deep sand (ripples; inside sand, rectangles)
  'B' a 2x2 boulder on sand   'r' a small rock on sand
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# --- General / Mauville metatiles (the plaza's and the beach's) ---
GRASS, SHORE, BUSH, SIGN, TALL = 0x001, 0x002, 0x025, 0x207, 0x00d
FLOWERS = [0x004, 0x208, 0x209, 0x20a, 0x20b, 0x20c, 0x20d, 0x20e, 0x20f, 0x210, 0x211, 0x212, 0x213]
TREE_TOP, TREE_BOTTOM, TREE_IN = (0x00e, 0x00f), (0x016, 0x017), (0x0c6, 0x0c7)
ROAD = {'c': 0x05e, 'tl': 0x100, 't': 0x101, 'tr': 0x102, 'l': 0x108, 'r': 0x10a, 'bl': 0x110, 'b': 0x111, 'br': 0x112}
WATER = 0x170
POND = {'tl': 0x188, 't': 0x189, 'tr': 0x18a, 'l': 0x190, 'r': 0x192}
# Route 111's desert: firm sand, the grass edge round it, the rippled deep sand and its edge, boulders and rocks
DSAND = 0x121
PATCH = {'n': 0x119, 's': 0x129, 'w': 0x120, 'e': 0x122, 'nw': 0x118, 'ne': 0x11a, 'sw': 0x128, 'se': 0x12a}
DEEP = {'c': 0x251, 'nw': 0x248, 'n': 0x249, 'ne': 0x24a, 'w': 0x250, 'e': 0x252, 'sw': 0x258, 's': 0x259, 'se': 0x25a}
BOULDER = (0x0a3, 0x0a4, 0x0ab, 0x0ac)
ROCK = 0x0e2


class Plan:
    def __init__(self, w, h, fill='#'):
        self.w, self.h = w, h
        self.g = [[fill] * w for _ in range(h)]

    @classmethod
    def coarse(cls, rows):
        """A plan from rows at tree resolution: each character is two columns ('#' wood, anything else open grass '.')."""
        rows = [r for r in rows if r]
        assert all(len(r) == len(rows[0]) for r in rows), [len(r) for r in rows]
        P = cls(len(rows[0]) * 2, len(rows))
        for y, r in enumerate(rows):
            for i, c in enumerate(r):
                P.g[y][2 * i] = P.g[y][2 * i + 1] = '#' if c == '#' else '.'
        return P

    def blob(self, ch, rects, on='.'):
        """Paint ch over the union of rectangles (x0, y0, x1, y1), only on cells that are `on` (grass by default)."""
        for x0, y0, x1, y1 in rects:
            for y in range(max(0, y0), min(self.h, y1 + 1)):
                for x in range(max(0, x0), min(self.w, x1 + 1)):
                    if self.g[y][x] in on:
                        self.g[y][x] = ch

    def carve(self, x0, y0, x1, y1, ch='.'):
        """Open a rectangle (inclusive) out of the wood: even first column, odd last column."""
        assert x0 % 2 == 0 and x1 % 2 == 1, f'carve {x0}-{x1} would cut a tree in two'
        self.paint(x0, y0, x1, y1, ch)

    def paint(self, x0, y0, x1, y1, ch):
        for y in range(max(0, y0), min(self.h, y1 + 1)):
            for x in range(max(0, x0), min(self.w, x1 + 1)):
                self.g[y][x] = ch

    def dot(self, x, y, ch):
        assert self.g[y][x] != '#', f'{ch} at {x},{y} is in the wood'
        self.g[y][x] = ch

    def at(self, x, y):
        """Off the map the edge cell carries on."""
        return self.g[min(max(y, 0), self.h - 1)][min(max(x, 0), self.w - 1)]

    def rows(self):
        return [''.join(r) for r in self.g]


def tree(P, x, y, top=TREE_TOP, bottom=TREE_BOTTOM, inside=TREE_IN):
    half = x % 2
    pX = x - half + (1 - half)
    # build checks (owner's call: no tree cut in two)
    assert P.at(pX, y) == '#', f'half a tree at {x},{y}'
    assert (P.at(x, y - 1) == '#') == (P.at(pX, y - 1) == '#') and (P.at(x, y + 1) == '#') == (P.at(pX, y + 1) == '#'), f'half a tree at {x},{y}: its partner column ends on another row'
    assert P.at(x, y - 1) == '#' or P.at(x, y + 1) == '#', f'a wood one row tall at {x},{y} (a canopy with no trunk)'
    if P.at(x, y - 1) != '#':
        return top[half], True
    if P.at(x, y + 1) != '#':
        return bottom[half], True
    return inside[half], True


def general(P, x, y):
    """(metatile, solid) of a General-tileset cell, or None when the character isn't one of these."""
    c = P.at(x, y)
    if c == '#':
        return tree(P, x, y)
    if c == '~':
        k = '' if P.at(x, y - 1) == '~' else 't'
        k += 'l' if P.at(x - 1, y) != '~' else 'r' if P.at(x + 1, y) != '~' else ''
        return (POND[k] if k else WATER), False
    if c == '=':
        road = lambda dx, dy: P.at(x + dx, y + dy) == '='
        u, d, l, r = road(0, -1), road(0, 1), road(-1, 0), road(1, 0)
        assert (l or r) and (u or d), f'road one cell wide at {x},{y}'
        k = ('t' if not u else 'b' if not d else '') + ('l' if not l else 'r' if not r else '')
        return ROAD[k or 'c'], False
    if c == ',':
        return FLOWERS[(x * 73856093 ^ y * 19349663) % len(FLOWERS)], False
    if c == '"':
        return TALL, False
    if c == 's':
        return SIGN, True
    if c == '.':
        return (SHORE if P.at(x, y - 1) == '~' else GRASS), False
    if c in ':Br':
        sandy = lambda dx, dy: P.at(x + dx, y + dy) in ':dBr'
        if c == 'B':
            i = (0 if P.at(x - 1, y) != 'B' else 1) + (0 if P.at(x, y - 1) != 'B' else 2)
            return BOULDER[i], True
        if c == 'r':
            return ROCK, True
        N, S, W, E = not sandy(0, -1), not sandy(0, 1), not sandy(-1, 0), not sandy(1, 0)
        # (an inner corner, grass only on a diagonal, is the plain sand piece: Route 111's stepped paths do the same)
        if N or S or W or E:
            assert not (N and S) and not (W and E), f'sand one cell wide at {x},{y}'
            return PATCH[('n' if N else 's' if S else '') + ('w' if W else 'e' if E else '')], False
        return DSAND, False
    if c == 'd':
        deep = lambda dx, dy: P.at(x + dx, y + dy) == 'd'
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
            assert P.at(x + dx, y + dy) in ':d', f'deep sand at {x},{y} must sit inside sand'
        N, S, W, E = not deep(0, -1), not deep(0, 1), not deep(-1, 0), not deep(1, 0)
        k = ('n' if N else 's' if S else '') + ('w' if W else 'e' if E else '')
        assert not (N and S) and not (W and E), f'deep sand one cell wide at {x},{y}'
        # deep sand areas are rectangles (no inner corners in Route 111's set)
        for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            if deep(dx, 0) and deep(0, dy):
                assert deep(dx, dy), f'deep sand at {x},{y} has an inner corner'
        return DEEP[k or 'c'], False
    return None


def lay(m, P, piece):
    """Fill Map m's cells from the plan with piece(P, x, y) -> (metatile, solid)."""
    for y in range(P.h):
        for x in range(P.w):
            mid, solid = piece(P, x, y)
            m.cells[y * P.w + x] = mid | (1 << 10 if solid else 0)
    assert not any((c & 0x3FF) == BUSH for c in m.cells), 'half a tree (0x025)'


def edge_warps(m, P, side, ch, to, first_id, arrive):
    """Warps on the map edge where the plan has `ch` (a road / path running off it), in order, to `to` ids from first_id."""
    if side in ('w', 'e'):
        x = 0 if side == 'w' else P.w - 1
        cells = [(x, y) for y in range(P.h) if P.g[y][x] == ch]
    else:
        y = 0 if side == 'n' else P.h - 1
        cells = [(x, y) for x in range(P.w) if P.g[y][x] == ch]
    assert cells, f'no {ch} on the {side} edge'
    for i, (x, y) in enumerate(cells):
        m.warp(x, y, to, first_id + i, dir=arrive)
    return cells


def reachable(P, start, walk):
    """Every cell reachable from start over cells whose character is in walk."""
    seen, todo = {start}, [start]
    while todo:
        x, y = todo.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < P.w and 0 <= ny < P.h and (nx, ny) not in seen and P.g[ny][nx] in walk:
                seen.add((nx, ny))
                todo.append((nx, ny))
    return seen
