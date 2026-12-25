"""Shared rules of the sea floor maps (maps/seafloor.py, trench.py; 2026-12, owner's pick 25), drawn from scratch on
Emerald's Underwater tileset (General + Underwater), every piece read off Routes 105 / 124 / 126 / 127, the Seafloor Cavern
and the Sealed Chamber's trench:
  '#' the light rock (never walked)   '^' a step higher on it (a terrace)
  'o' the bright floor (where the light from above falls)   '.' the dim floor   's' / 'w' seaweed on the dim / bright floor
  '<' '>' '^'.. currents are kept apart (seafloor.py FLOW), the ground under them is the dim floor
  ':' the trench's floor   'K' its blackest bottom
A rock cell's piece is chosen by which of its neighbours are floor (sides first, then a single corner); a rock one cell thin
between two floors has no piece and stops the build."""
LIGHT = 0x213
N8 = ((0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1))
# sides on which the lower ground lies -> piece, per kind of lower ground
FACE = {
    'o': {'s': 0x21b, 'w': 0x212, 'e': 0x214, 'n': 0x20b, 'nw': 0x20a, 'ne': 0x20c, 'sw': 0x21a, 'se': 0x21c},
    '.': {'s': 0x284, 'w': 0x28e, 'e': 0x28d, 'n': 0x27c, 'nw': 0x27d, 'ne': 0x27e, 'sw': 0x285, 'se': 0x286},
    ':': {'s': 0x21e, 'w': 0x210, 'e': 0x211, 'n': 0x220, 'nw': 0x202, 'ne': 0x203, 'sw': 0x218, 'se': 0x219},
    '#': {'s': 0x21e, 'w': 0x215, 'e': 0x217, 'n': 0x20e, 'nw': 0x20d, 'ne': 0x20f, 'sw': 0x21d, 'se': 0x21f},
}
CORNER = {'sw': 0x207, 'se': 0x206, 'nw': 0x222, 'ne': 0x223}
KIND = {'o': 'o', 'w': 'o', '.': '.', 's': '.', ':': ':', 'K': ':'}
# the dim floor where it meets the bright one (sides on which the bright one lies)
DIM = {'n': 0x279, 's': 0x289, 'w': 0x280, 'e': 0x282, 'nw': 0x278, 'ne': 0x27a, 'sw': 0x288, 'se': 0x28a}
# the trench's floor below the rock, and its blackest bottom below that floor: one rule, two sets of colours
LOW = {':': {'n': 0x2c3, 'w': 0x2bc, 'e': 0x2ba, 'nw': 0x2c0, 'ne': 0x2c1, 'in_nw': 0x2c4, 'in_ne': 0x2c2, 'w0': 0x2b4, 'e0': 0x2b2, '': 0x2d3},
       'K': {'n': 0x2db, 'w': 0x2d4, 'e': 0x2d2, 'nw': 0x2d0, 'ne': 0x2d1, 'in_nw': 0x2dc, 'in_ne': 0x2da, 'w0': 0x2cc, 'e0': 0x2ca, '': 0x2d6}}
RIM = 0x2cb          # the trench's floor just south of the black bottom
BOULDER = 0x22f
DOOR = ((0x265, 0x266, 0x267), (0x26d, 0x26e, 0x26f))   # a dark way in through a rock face (Route 126's, Sootopolis)


def sides(low, x, y, what):
    n, s, w, e = low(x, y - 1), low(x, y + 1), low(x - 1, y), low(x + 1, y)
    assert not (n and s) and not (w and e), f'{what} one cell thin at {x},{y}'
    return ('n' if n else 's' if s else '') + ('w' if w else 'e' if e else '')


def corner(low, x, y, what):
    c = [k for k, (dx, dy) in (('nw', (-1, -1)), ('ne', (1, -1)), ('sw', (-1, 1)), ('se', (1, 1))) if low(x + dx, y + dy)]
    assert len(c) <= 1, f'{what} pinched at {x},{y} ({c})'
    return c[0] if c else ''


class Floor:
    """The plan as cells; carve() cuts stepped basins into the rock, piece() gives a cell's metatile."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.g = [['#'] * w for _ in range(h)]

    def at(self, x, y):
        return self.g[min(max(y, 0), self.h - 1)][min(max(x, 0), self.w - 1)]

    def put(self, c, x0, y0, x1, y1, cut=(), over=None):
        """Cells x0-x1, y0-y1 become c; cut = how far in each of the first / last rows starts (stepped corners)."""
        for y in range(y0, y1 + 1):
            d = min(y - y0, y1 - y)
            k = cut[d] if d < len(cut) else 0
            for x in range(x0 + k, x1 - k + 1):
                if over is None or self.g[y][x] in over:
                    self.g[y][x] = c

    def trim(self):
        """Terraces keep two cells off any floor and are at least three cells wide and tall everywhere."""
        up = {(x, y) for y in range(self.h) for x in range(self.w) if self.g[y][x] == '^'
              and not any(self.floor(x + dx, y + dy) for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2))}
        clamp = lambda x, y: (min(max(x, 0), self.w - 1), min(max(y, 0), self.h - 1))
        sq = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
        core = {(x, y) for x, y in up if all(clamp(x + dx, y + dy) in up for dx, dy in sq)}
        keep = {clamp(x + dx, y + dy) for x, y in core for dx, dy in sq}
        for y in range(self.h):
            for x in range(self.w):
                if self.g[y][x] == '^' and (x, y) not in keep:
                    self.g[y][x] = '#'

    def floor(self, x, y):
        return self.at(x, y) in KIND

    def rock(self, x, y):
        me = self.at(x, y)
        fl = self.floor
        k = sides(fl, x, y, 'rock')
        if k or (c := corner(fl, x, y, 'rock')):
            assert me == '#', f'a terrace at the water\'s edge at {x},{y}'
            if not k:
                return CORNER[c]
            near = [KIND[self.at(x + dx, y + dy)] for q, (dx, dy) in (('n', (0, -1)), ('s', (0, 1)), ('w', (-1, 0)), ('e', (1, 0))) if q in k]
            # where the two floors meet beside one rock its long side decides (the first letter: n / s)
            return FACE[near[0]][k]
        if me == '^':
            low = lambda X, Y: self.at(X, Y) != '^'
            k = sides(low, x, y, 'terrace')
            if k:
                return FACE['#'][k]
            c = corner(low, x, y, 'terrace')
            return CORNER[c] if c else LIGHT
        return LIGHT

    def problem(self, x, y):
        try:
            self.rock(x, y) if self.at(x, y) in '#^' else self.dim(x, y) if self.at(x, y) == '.' else None
        except AssertionError as e:
            return e

    def dim(self, x, y):
        k = sides(lambda X, Y: KIND.get(self.at(X, Y)) == 'o', x, y, 'dim floor')
        return DIM[k] if k else 0x2a9

    def deep(self, x, y):
        """The Sealed Chamber's shading: a cell lies in the shadow of whatever stands north / west / east of it; beside the
        top row of a rock there is none yet, and the row under it starts the shadow."""
        me = self.at(x, y)
        black = lambda X, Y: self.at(X, Y) == 'K'
        if me == ':':
            up = lambda X, Y: self.at(X, Y) in '#^'
            top = lambda X, Y: up(X, Y) and not up(X, Y - 1)       # a rock's northern edge
        else:
            up = lambda X, Y: self.at(X, Y) != 'K'
            top = lambda X, Y: False
        k = sides(lambda X, Y: up(X, Y) and Y <= y, x, y, 'the deep floor')
        P = LOW[me]
        if k in ('w', 'e'):
            d = -1 if k == 'w' else 1
            if top(x + d, y):
                k = ''
            elif (top(x + d, y - 1) if me == ':' else black(x + d, y - 1)):
                k += '0'
        elif not k:
            k = 'in_nw' if up(x - 1, y - 1) and not top(x - 1, y - 1) else 'in_ne' if up(x + 1, y - 1) and not top(x + 1, y - 1) else ''
        if me == ':' and black(x, y - 1):
            assert not k, f'the black bottom too near the rock at {x},{y}'
            return RIM
        return P[k]

    def boulders(self, step=9):
        """Loose boulders on open rock, thinly and never in a row (by a fixed hash, so the map is the same each build)."""
        out = set()
        for y in range(2, self.h - 2):
            for x in range(2, self.w - 2):
                if (x * 73856093 ^ y * 19349663) % 23 or any(abs(x - a) + abs(y - b) < step for a, b in out):
                    continue
                if all(self.at(x + dx, y + dy) == self.at(x, y) and not self.floor(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                    out.add((x, y))
        return out


def flood(start, ok):
    seen, todo = {start}, [start]
    while todo:
        x, y = todo.pop()
        for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if n not in seen and ok(*n):
                seen.add(n)
                todo.append(n)
    return seen
