"""Asdal map kit: build new maps out of pokeemerald metatiles.

A map is written in Python (see maps/*.py): fill a base tile, paint tiles, and drop "stamps" - rectangles
of metatiles cut from real pokeemerald maps that share the map's tileset pair (houses, trees, grass...).
Collision comes with the copied cells. `save()` writes client/public/region/<key>.json + _below/_above.png
in the format the town engine already walks on, plus a Tiled .tmj next to the source for viewing.
"""
import json
import os
import struct
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'town'))
from render import fetch, load_tileset, primary_sizes, NUM_PRIMARY_METATILES  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'region')
# Field weather (m.weather = [(kind, % of days), ...]; the rest is clear). A wild row's 5th item is a time ('day' /
# 'night') or a weather: it shows only then.
WEATHERS = ('rain', 'fog', 'snow', 'sand')



def row(w):
    extra = w[4] if len(w) > 4 else None
    # 5th item: a weather, 'day' / 'night', or a story flag the row waits for (e.g. 'ch4': only after 4장)
    key = 'weather' if extra in WEATHERS else 'time' if extra in ('day', 'night') else 'when'
    return {'species': w[0], 'min': w[1], 'max': w[2], 'weight': w[3], **({key: extra} if extra else {})}
MB_TALL_GRASS, MB_LONG_GRASS = 0x02, 0x03
MB_SAND, MB_DEEP_SAND = 0x21, 0x06
MB_FISHABLE = {0x10, 0x11, 0x12, 0x14, 0x15}   # pond, interior deep, deep, Sootopolis deep, ocean water
MB_ICE = 0x20   # Shoal Cave's ice floor: you slide over it (the town's icy movement, Town.tsx)
MB_SURF = MB_FISHABLE | {0x13, 0x19, 0x50, 0x51, 0x52, 0x53}   # + waterfall, no-surfacing, the four currents
TAAR = os.path.join(HERE, 'assets', 'taar')
_layouts = None
_taar = {}


def load_taar(slug):
    """A fan-made triple-layer secondary tileset (assets/taar/<slug>, Team Aqua's Asset Repo): tiles, metatiles
    as 12 entries (bottom, middle, top layer), attributes, palettes 6-12."""
    if slug not in _taar:
        from render import read_pal
        d = os.path.join(TAAR, slug)
        im = Image.open(os.path.join(d, 'tiles.png'))
        px, (w, h) = im.load(), im.size
        tiles = [[[px[tx * 8 + x, ty * 8 + y] & 15 for x in range(8)] for y in range(8)] for ty in range(h // 8) for tx in range(w // 8)]
        raw = open(os.path.join(d, 'metatiles.bin'), 'rb').read()
        meta = [struct.unpack_from('<12H', raw, i * 24) for i in range(len(raw) // 24)]
        ar = open(os.path.join(d, 'metatile_attributes.bin'), 'rb').read()
        attrs = [struct.unpack_from('<H', ar, i * 2)[0] for i in range(len(ar) // 2)]
        pals = {i: read_pal(os.path.join(d, 'palettes', f'{i:02d}.pal')) for i in range(6, 13)}
        _taar[slug] = (tiles, meta, attrs, pals)
    return _taar[slug]


SNOW = os.path.join(HERE, 'assets', 'snow_general')


def load_snow_general():
    """'snow:gTileset_General': Emerald's General primary recoloured for snow (Team Aqua's Asset Repo, "Primary General
    Tileset Snow Recolour": Ryu's winter theme and palette from Archie's Emerald Slide, Pawkkie's tile / palette changes;
    assets/snow_general). Its metatiles come triple-layer; each is turned back into Emerald's two layers the way the
    original metatile was laid (an empty bottom = middle + top keeping the original layer type, an empty top = bottom +
    middle both under the player), so collision, behaviour and what covers the player stay Emerald's."""
    from render import read_pal
    tiles, meta, attrs, pals = load_tileset('primary', 'gTileset_General')
    im = Image.open(os.path.join(SNOW, 'tiles.png'))
    px, (w, h) = im.load(), im.size
    tiles = [[[px[tx * 8 + x, ty * 8 + y] & 15 for x in range(8)] for y in range(8)] for ty in range(h // 8) for tx in range(w // 8)]
    raw = open(os.path.join(SNOW, 'metatiles.bin'), 'rb').read()
    tri = [struct.unpack_from('<12H', raw, i * 24) for i in range(len(raw) // 24)]
    meta, attrs = list(meta), list(attrs)
    for i, t in enumerate(tri[:len(meta)]):
        bottom, middle, top = t[0:4], t[4:8], t[8:12]
        if not any(bottom):
            meta[i] = middle + top
        elif not any(top):
            meta[i] = bottom + middle
            attrs[i] = (attrs[i] & ~0xF000) | (1 << 12)
        else:   # all three used: keep the two the original metatile had
            meta[i] = bottom + top
    # the grey rock (0x0bd): its ground layer is the un-recoloured soil / water tiles (a square patch in the snow);
    # under the rock goes the plain snow ground of metatile 0x001 instead
    meta[0x0bd] = tuple(tri[0x001][4:8]) + tuple(meta[0x0bd][4:8])
    pals = list(pals)
    for n in (2, 3, 5):
        pals[n] = read_pal(os.path.join(SNOW, f'{n:02d}.pal'))
    return tiles, meta, attrs, pals


def primary_of(name):
    return load_snow_general() if name == 'snow:gTileset_General' else load_tileset('primary', name)


def game(name):
    """'fr:' for a FireRed map / tileset name (pokefirered), else '' (pokeemerald)."""
    return 'fr:' if name.startswith('fr:') else ''


def layouts(g=''):
    global _layouts
    _layouts = _layouts or {}
    if g not in _layouts:
        _layouts[g] = json.load(open(fetch(g + 'data/layouts/layouts.json')))['layouts']
    return _layouts[g]


def map_meta(map_name):
    g = game(map_name)
    return json.load(open(fetch(f'{g}data/maps/{map_name[len(g):]}/map.json')))


def source(map_name):
    """(width, height, cells, (primary, secondary)) of a pokeemerald map ('fr:<map>' = a pokefirered map; its
    tileset names keep the 'fr:' prefix)."""
    g = game(map_name)
    meta = map_meta(map_name)
    lay = next(l for l in layouts(g) if l.get('id') == meta['layout'])
    raw = open(fetch(g + lay['blockdata_filepath']), 'rb').read()
    return lay['width'], lay['height'], list(struct.unpack(f'<{len(raw) // 2}H', raw)), (g + lay['primary_tileset'], g + lay['secondary_tileset'])



def border_of(map_name):
    """The 2x2 border blocks the game draws all round a map (trees, sea...)."""
    g = game(map_name)
    meta = map_meta(map_name)
    lay = next(l for l in layouts(g) if l.get('id') == meta['layout'])
    return list(struct.unpack('<4H', open(fetch(g + lay['border_filepath']), 'rb').read()[:8]))


_pairs = {}


def neighbours(tilesets, wide=False):
    """Which metatiles sit next to which in the original maps on this tileset pair: (right pairs, down pairs,
    the usual collision of each metatile). wide: also learn pairs of primary-tileset metatiles from every map on
    the same primary (more water / shore shapes than one secondary's maps show)."""
    if (tilesets, wide) in _pairs:
        return _pairs[(tilesets, wide)]
    g = game(tilesets[0])
    H, V, coll = set(), set(), {}
    NM = primary_sizes(tilesets[0])[1]
    for l in layouts(g):
        same = (g + str(l.get('primary_tileset')), g + str(l.get('secondary_tileset'))) == tilesets
        if not same and not (wide and g + str(l.get('primary_tileset')) == tilesets[0]):
            continue
        raw = open(fetch(g + l['blockdata_filepath']), 'rb').read()
        c = struct.unpack(f'<{len(raw) // 2}H', raw)
        W, Hh = l['width'], l['height']
        ok = (lambda t: True) if same else (lambda t: (t & 0x3FF) < NM)
        for y in range(Hh):
            for x in range(W):
                t = c[y * W + x]
                if not ok(t):
                    continue
                coll.setdefault(t & 0x3FF, {}).setdefault(t & 0xC00, 0)
                coll[t & 0x3FF][t & 0xC00] += 1
                if x + 1 < W and ok(c[y * W + x + 1]):
                    H.add((t & 0x3FF, c[y * W + x + 1] & 0x3FF))
                if y + 1 < Hh and ok(c[(y + 1) * W + x]):
                    V.add((t & 0x3FF, c[(y + 1) * W + x] & 0x3FF))
    _pairs[(tilesets, wide)] = (H, V, {t: max(v, key=v.get) for t, v in coll.items()})
    return _pairs[(tilesets, wide)]


# Map.cave(): which caves teach the walls (Granite Cave's look), and which ones fill in outlines it lacks.
# Granite Cave's rock (gTileset_Cave metatiles, read off GraniteCave_B1F / B2F): every piece of rock is a mesa whose
# top is plain, with a lip along its top row, side walls and a cliff face along its bottom row. Keys: which sides are
# floor. The deep rooms' floor is B1F's rough ground ('rough'), whose lip piece differs (lip_rough).
CAVE_TILES = {
    'top': 0x211, 'face': 0x219, 'face_l': 0x218, 'face_r': 0x21a, 'side_l': 0x210, 'side_r': 0x212,
    'lip': 0x209, 'lip_l': 0x208, 'lip_r': 0x20a, 'in_sw': 0x21c, 'in_se': 0x21b, 'in_n': 0x223,
    'lip_rough': 0x221,
    'floor': 0x201, 'rough': 0x22f, 'rock': 0x202, 'rock2': 0x203,
    'ladder': 0x23E,
}


def cave_piece(solid, rough, x, y):
    """The rock metatile for a solid cell from which of its neighbours are floor (solid(x, y) -> bool, outside the map
    = rock). Raises on outlines Granite Cave has no piece for (rock one cell thick between two floors)."""
    T = CAVE_TILES
    f = lambda dx, dy: not solid(x + dx, y + dy)
    N, S, W, E = f(0, -1), f(0, 1), f(-1, 0), f(1, 0)
    if (N and S) or (W and E):
        raise ValueError(f'rock only one cell thick at ({x}, {y})')
    if S:
        return T['face_l'] if W else T['face_r'] if E else T['face']
    if N:
        return T['lip_l'] if W else T['lip_r'] if E else T['lip_rough' if rough(x, y - 1) else 'lip']
    if W:
        return T['side_l']
    if E:
        return T['side_r']
    if f(-1, 1) and f(1, 1):
        raise ValueError(f'rock tip with floor on both lower corners at ({x}, {y})')
    if f(-1, 1):
        return T['in_sw']
    if f(1, 1):
        return T['in_se']
    if f(-1, -1) or f(1, -1):
        return T['in_n']
    return T['top']


class Map:
    def __init__(self, key, w, h, tileset_from, base, outdoor=True, name=''):
        """tileset_from: a pokeemerald map whose tileset pair we use; base: (src_x, src_y) of the fill cell."""
        self.key, self.w, self.h, self.outdoor, self.name = key, w, h, outdoor, name
        self.sec = None   # where it sits on the region map (an Emerald MAPSEC without the prefix); copy() takes the source's
        sw, sh, scells, self.tilesets = source(tileset_from)
        self.cells = [scells[base[1] * sw + base[0]]] * (w * h)
        self.warps, self.signs, self.npcs, self.marks = [], [], [], []
        self.spawn = None  # where fast travel drops you
        self.wild = []  # (species, min level, max level, weight, 'day' | 'night' | a weather | None)
        self.fish = []  # (species, min level, max level, weight): what bites in this map's water
        self.surfwild = []  # (species, min, max, weight[, time]): met on the water while surfing
        self.arena = None  # battle background (a PokeRogue arena: 'sea', 'cave', 'dojo', 'ruins'...)

    @classmethod
    def taar(cls, key, w, h, slug, base, outdoor=True, name='', walkable=()):
        """A map on Emerald's general primary + a fan-made secondary (assets/taar/<slug>), filled with metatile `base`.
        Place pieces with block() (rectangles of the tileset's 8-wide sheet); walkable: metatile ids you can stand on
        (everything else from the secondary is solid unless block() says otherwise)."""
        m = cls.__new__(cls)
        m.key, m.w, m.h, m.outdoor, m.name = key, w, h, outdoor, name
        m.sec = None
        m.tilesets = ('gTileset_General', 'taar:' + slug)
        m.walkable = set(walkable) | {base}
        m.cells = [base | (0 if base in m.walkable else 1 << 10)] * (w * h)
        m.under = base   # drawn beneath every cell: these sheets leave the ground out of many pieces
        m.warps, m.signs, m.npcs, m.marks = [], [], [], []
        m.spawn = None
        m.wild, m.fish = [], []
        return m

    def block(self, top_left, w, h, x, y, walk=None):
        """A w x h rectangle of a fan-made sheet (8 metatiles a row) whose top-left metatile is `top_left`, at (x, y).
        walk: rows of '1' (walkable) / '0' (solid) / '.' (by the tileset's walkable list); default: the list."""
        for dy in range(h):
            for dx in range(w):
                X, Y = x + dx, y + dy
                if not (0 <= X < self.w and 0 <= Y < self.h):
                    continue
                mid = top_left + dy * 8 + dx
                c = walk[dy][dx] if walk else '.'
                ok = mid in self.walkable if c == '.' else c == '1'
                self.cells[Y * self.w + X] = mid | (0 if ok else 1 << 10)

    def tile(self, mid, x, y, w=1, h=1, walk=None):
        """Fill a rectangle with one metatile (ground, floor). walk: True / False / None = the walkable list."""
        ok = (mid in getattr(self, 'walkable', set())) if walk is None else walk
        for Y in range(y, y + h):
            for X in range(x, x + w):
                if 0 <= X < self.w and 0 <= Y < self.h:
                    self.cells[Y * self.w + X] = mid | (0 if ok else 1 << 10)

    def solid(self, x, y, w=1, h=1, on=True):
        """Make cells solid (or walkable with on=False) without changing how they look."""
        for Y in range(y, y + h):
            for X in range(x, x + w):
                v = self.cells[Y * self.w + X] & ~(3 << 10)
                self.cells[Y * self.w + X] = v | (1 << 10 if on else 0)

    @classmethod
    def copy(cls, key, src_map, name=''):
        """A whole pokeemerald map (rooms), with its warps' positions listed in .src_warps."""
        m = cls.__new__(cls)
        m.key, m.outdoor, m.name = key, False, name
        m.w, m.h, cells, m.tilesets = source(src_map)
        m.cells = list(cells)
        m.warps, m.signs, m.npcs, m.marks = [], [], [], []
        m.spawn = None
        m.wild = []
        m.fish = []
        meta = map_meta(src_map)
        m.sec = meta.get('region_map_section', '').replace('MAPSEC_', '') or None
        m.src_warps = [(w['x'], w['y']) for w in meta['warp_events']]
        m.border = border_of(src_map)
        # The room's furniture you can check (PCs, bookshelves, clocks...) becomes signs.
        for b in meta.get('bg_events', []):
            text = next((t for k, t in FURNITURE.items() if k in (b.get('script') or '')), None)
            if text:
                m.signs.append({'x': b['x'], 'y': b['y'], 'text': text})
        return m

    @classmethod
    def from_layout(cls, key, layout_id, name=''):
        """A room straight from a pokeemerald layout that no map file uses on its own (the secret bases)."""
        m = cls.__new__(cls)
        m.key, m.outdoor, m.name = key, False, name
        lay = next(l for l in layouts() if l.get('id') == layout_id)
        raw = open(fetch(lay['blockdata_filepath']), 'rb').read()
        m.w, m.h, m.tilesets = lay['width'], lay['height'], (lay['primary_tileset'], lay['secondary_tileset'])
        m.cells = list(struct.unpack(f'<{len(raw) // 2}H', raw))
        m.warps, m.signs, m.npcs, m.marks = [], [], [], []
        m.spawn, m.wild, m.fish, m.sec, m.src_warps = None, [], [], None, []
        m.border = list(struct.unpack('<4H', open(fetch(lay['border_filepath']), 'rb').read()[:8]))
        return m

    def crop(self, x, y, w, h):
        """Keep only the w x h part at (x, y) (a stretch of a long route); src_warps move along, those left out drop."""
        self.cells = [self.cells[(y + r) * self.w + x + c] for r in range(h) for c in range(w)]
        self.src_warps = [(a - x, b - y) for a, b in self.src_warps if x <= a < x + w and y <= b < y + h]
        self.signs = [dict(s, x=s['x'] - x, y=s['y'] - y) for s in self.signs if x <= s['x'] < x + w and y <= s['y'] < y + h]
        self.w, self.h = w, h
        return self

    @classmethod
    def sheet_room(cls, key, w, h, name='', door=None):
        """A room drawn from the fan-made smithy tile sheet (sheetroom.py) instead of pokeemerald metatiles.
        Furniture: obj(). The door is a gap in the front frame at x = door (default: the middle)."""
        from sheetroom import build
        m = cls('', w, h, 'LittlerootTown_BrendansHouse_1F', base=(4, 4), outdoor=False, name=name)
        m.key = key
        m.door = w // 2 if door is None else door
        m.sheet = build(w, h, m.door)
        m.src_warps = [(m.door, h - 1)]
        return m

    @classmethod
    def cave(cls, key, w, h, floor, deep=(), name='', tileset_from='GraniteCave_B1F'):
        """A new cave from a floor plan: `floor` = the set of (x, y) you can walk on (deep: those with B1F's rough ground),
        everything else is rock, drawn with Granite Cave's own pieces (cave_piece)."""
        m = cls('', w, h, tileset_from, base=(1, 1), outdoor=False, name=name)
        m.key = key
        T = CAVE_TILES
        deep = set(deep)
        solid = lambda x, y: (x, y) not in floor
        for y in range(h):
            for x in range(w):
                if (x, y) in floor:
                    m.cells[y * w + x] = T['rough'] if (x, y) in deep else T['floor']
                else:
                    m.cells[y * w + x] = cave_piece(solid, lambda X, Y: (X, Y) in deep, x, y) | (1 << 10)
        m.src_warps = []
        return m

    def rough(self, cells):
        """B1F's rough floor on these floor cells (kept off cells next to rock, whose lip pieces expect plain floor)."""
        for x, y in cells:
            i = y * self.w + x
            near = any(not (0 <= x + dx < self.w and 0 <= y + dy < self.h) or self.cells[(y + dy) * self.w + x + dx] >> 10 & 3
                       for dx in (-1, 0, 1) for dy in (-1, 0, 1))
            if self.cells[i] & 0x3FF == CAVE_TILES['floor'] and not near:
                self.cells[i] = CAVE_TILES['rough']

    def deco(self, kind, x, y):
        """A small boulder ('rock' / 'rock2', solid) on a floor cell."""
        i = y * self.w + x
        assert not self.cells[i] >> 10 & 3, (kind, x, y)
        self.cells[i] = CAVE_TILES[kind] | (1 << 10)

    def obj(self, name, x, y, text=None):
        """A piece of furniture from the smithy sheet, bottom-left tile at (x, y); text makes it checkable."""
        from sheetroom import place
        below, above, blocks = self.sheet
        place(below, above, blocks, name, x, y)
        if text:
            self.sign(x, y, text)

    # --- painting ---
    def solve(self, cells, tiles=None, wide=False, limit=400000):
        """Redraw `cells` so that every pair of side-by-side metatiles (with each other and with the cells around
        them) is one that sits side by side somewhere in Emerald: a constraint search (arc consistency, then
        smallest domain first with backtracking). tiles: the metatiles allowed (default: all seen on this
        tileset pair). Returns the cells left unsolved ([] = all solved); on failure nothing is changed."""
        H, V, coll = neighbours(self.tilesets, wide)
        cells = [(x, y) for x, y in dict.fromkeys(cells) if 0 <= x < self.w and 0 <= y < self.h]
        free = set(cells)
        g = lambda x, y: self.cells[y * self.w + x] & 0x3FF
        pool_of = (lambda c: tiles.get(c, coll)) if isinstance(tiles, dict) else (lambda c: tiles if tiles is not None else coll)
        DIRS = ((1, 0, H, False), (-1, 0, H, True), (0, 1, V, False), (0, -1, V, True))
        ok = lambda t, u, P, rev: ((u, t) if rev else (t, u)) in P
        inside = lambda x, y: 0 <= x < self.w and 0 <= y < self.h
        D = {}
        for c in cells:
            D[c] = {t for t in pool_of(c) if all(ok(t, g(c[0] + dx, c[1] + dy), P, rev) for dx, dy, P, rev in DIRS
                                         if inside(c[0] + dx, c[1] + dy) and (c[0] + dx, c[1] + dy) not in free)}
        nbr = {c: [((c[0] + dx, c[1] + dy), P, rev) for dx, dy, P, rev in DIRS if (c[0] + dx, c[1] + dy) in free] for c in cells}

        def consistent(D, queue):
            while queue:
                c = queue.pop()
                for n, P, rev in nbr[c]:
                    keep = {u for u in D[n] if any(ok(t, u, P, rev) for t in D[c])}
                    if keep != D[n]:
                        if not keep:
                            return False
                        D[n] = keep
                        queue.append(n)
            return True
        empty = [c for c in cells if not D[c]]
        if empty:
            return empty
        if not consistent(D, list(cells)):
            return [c for c in cells if not D[c]] or cells
        steps = [0]

        def search(D):
            open_ = [c for c in cells if len(D[c]) > 1]
            if not open_:
                return D
            c = min(open_, key=lambda c: len(D[c]))
            # Prefer the tile the cell already had, then the most common ones.
            for t in sorted(D[c], key=lambda t: (t != g(*c), t)):
                steps[0] += 1
                if steps[0] > limit:
                    return None
                D2 = {k: set(v) for k, v in D.items()}
                D2[c] = {t}
                if consistent(D2, [c]):
                    r = search(D2)
                    if r:
                        return r
            return None
        res = search(D)
        if not res:
            return cells
        for c in cells:
            t = next(iter(res[c]))
            self.cells[c[1] * self.w + c[0]] = t | coll[t]
        return []

    def mend(self, cells, rounds=3, loose=False, wide=False):
        """Redraw the given cells (where pieces were put together) with the metatiles that fit their neighbours
        best, judged by which metatiles sit next to each other in the original maps: no tree cut in half, no
        pond or cliff that stops dead. Each cell keeps the usual collision of its new metatile."""
        H, V, coll = neighbours(self.tilesets, wide)
        g = lambda x, y: self.cells[y * self.w + x] & 0x3FF
        cells = [(x, y) for x, y in cells if 0 <= x < self.w and 0 <= y < self.h]
        # loose: a neighbour that is being redrawn too counts as fitting any tile that has some partner on that side,
        # so whole runs of edge pieces (a shoreline) can appear at once; the last round is strict again.
        mine = set(cells) if loose else set()
        Hl, Hr = {a for a, _ in H}, {b for _, b in H}
        Vu, Vd = {a for a, _ in V}, {b for _, b in V}
        for r in range(rounds):
            wild = mine if r < rounds - 1 else set()
            for x, y in cells:
                def fit(t, wild=wild):
                    n = 0
                    if x > 0: n += (t in Hr) if (x - 1, y) in wild else (g(x - 1, y), t) in H
                    if x + 1 < self.w: n += (t in Hl) if (x + 1, y) in wild else (t, g(x + 1, y)) in H
                    if y > 0: n += (t in Vd) if (x, y - 1) in wild else (g(x, y - 1), t) in V
                    if y + 1 < self.h: n += (t in Vu) if (x, y + 1) in wild else (t, g(x, y + 1)) in V
                    return n
                cur = g(x, y)
                best = max(coll, key=lambda t: (fit(t), t == cur))
                if fit(best) > fit(cur, set()):   # the current tile is judged strictly
                    self.cells[y * self.w + x] = best | coll[best]

    def stamp(self, src_map, sx, sy, sw, sh, x, y):
        """Copy a sw x sh rectangle from (sx, sy) of src_map to (x, y)."""
        w, h, cells, ts = source(src_map)
        prim_only = ts[0] == self.tilesets[0] and all((cells[(sy + dy) * w + sx + dx] & 0x3FF) < primary_sizes(ts[0])[1] for dy in range(sh) for dx in range(sw))
        assert ts == self.tilesets or prim_only, f'{src_map} uses {ts}, map uses {self.tilesets}'
        for dy in range(sh):
            for dx in range(sw):
                if 0 <= x + dx < self.w and 0 <= y + dy < self.h:
                    self.cells[(y + dy) * self.w + x + dx] = cells[(sy + dy) * w + sx + dx]

    def put(self, stamp, x, y):
        self.stamp(*STAMPS[stamp], x, y)

    def fill(self, stamp, x, y, w, h):
        """Tile a 1x1 / 2x2 stamp over a rectangle."""
        sm, sx, sy, sw, sh = STAMPS[stamp]
        for yy in range(y, y + h, sh):
            for xx in range(x, x + w, sw):
                self.stamp(sm, sx, sy, min(sw, x + w - xx), min(sh, y + h - yy), xx, yy)

    def place(self, name, x, y):
        """A real pokeemerald building (BUILDINGS) with its top-left tile at (x, y); returns its door tile."""
        src, sx, sy, w, h, dx, dy = BUILDINGS[name]
        self.stamp(src, sx, sy, w, h, x, y)
        return (x + dx, y + dy)

    # --- events ---
    def warp(self, x, y, to, to_warp=0, dir=None):
        """A door or a map edge. dir: which way you walk off this warp when you arrive here (edges)."""
        self.warps.append({'x': x, 'y': y, 'to': to, 'id': to_warp, **({'dir': dir} if dir else {})})
        return len(self.warps) - 1

    def close(self, x, y, text=None):
        """Shut a door / staircase that leads nowhere in this game (solid; optionally checkable)."""
        self.cells[y * self.w + x] |= 1 << 10
        self.closed = getattr(self, 'closed', set()) | {(x, y)}
        if text:
            self.sign(x, y, text)

    def sign(self, x, y, text):
        self.signs.append({'x': x, 'y': y, 'text': text})

    def npc(self, id, x, y, gfx, name, text, **extra):
        """A person. extra: wander, face, when='flag' (only once set), unless='flag' (gone once set), story=True
        (the game gives them a scripted role by id)."""
        if 'later' in extra:   # [(flag, text), ...] -> lists for the JSON
            extra['later'] = [list(t) for t in extra['later']]
        self.npcs.append({'id': id, 'x': x, 'y': y, 'gfx': gfx, 'name': name, 'text': text, **extra})

    def item(self, id, x, y, item, n=1, text='', **extra):
        """An item ball on the ground (picked up once). item: a bag id (asdalBag SHOP) or 'won' (n = money);
        text: a line shown after picking it up (whose it was, a hint...)."""
        self.npc(id, x, y, 'item_ball', '', text, item={'id': item, 'n': n}, **extra)

    def thing(self, id, x, y, kind, text):
        """A pokeemerald field object you can check: 'boulder' (the Strength boulder) or 'rock' (a Rock Smash rock)."""
        self.npc(id, x, y, {'boulder': 'pushable_boulder', 'rock': 'breakable_rock'}[kind], '', text)

    def ore(self, id, x, y, kinds):
        """A mining spot (a Rock Smash rock): with the 곡괭이 from 투발 장인, 1-3 ores of these kinds once a day."""
        self.npc(id, x, y, 'breakable_rock', '', '', ore=list(kinds))

    def dig(self, id, x, y):
        """A sparkling wall in 지하대동굴 (on a wall tile next to the floor): the Platinum digging minigame, once a day."""
        self.npc(id, x, y, 'dig_sparkle', '', '', dig=True)

    def fixture(self, id, x, y, **extra):
        """Something drawn in the map itself (a statue, a sealed door) that the story makes checkable: an invisible
        person on that (solid) tile; the game gives it a role by id (asdal.ts)."""
        self.npc(id, x, y, 'none', '', '', fixture=True, story=True, **extra)

    def berry(self, id, x, y, kind):
        """A berry tree (berries.py sprites): a few berries once a day, into the adventure bag."""
        self.npc(id, x, y, f'berry_{kind}', '', '', berry=kind)

    def obstacle(self, id, x, y, kind, group=None):
        """A field obstacle the player clears once they hold the badge for it (then it is gone for good, flag
        cleared:<id>): 'rock' = 바위깨기 (고인돌 배지), 'boulder' = 괴력 (물보라 배지)."""
        need, move, gfx = {'rock': ('badge:rock', '바위깨기', 'breakable_rock'), 'boulder': ('badge:water', '괴력', 'pushable_boulder')}[kind]
        self.npc(id, x, y, gfx, '', '', obstacle={'need': need, 'move': move, 'kind': kind}, unless=f'cleared:{id}', **({'group': group} if group else {}))

    def trainer(self, id, x, y, gfx, name, title, team, sprite, intro, lose, after, face='down', sight=4, reward=8, skill=2, boss=False, **extra):
        """A trainer who battles you once when they see you (or you talk to them). team: [(species, level), ...];
        sprite: battle trainer sprite; after: what they say once beaten."""
        last = extra.pop('last', None)   # said when they send out their last Pokemon (gym leaders, bosses)
        self.npc(id, x, y, gfx, name, after, face=face, trainer={
            'title': title, 'team': [list(t) for t in team], 'sprite': sprite, 'intro': intro, 'lose': lose, **({'last': last} if last else {}),
            'sight': sight, 'reward': reward, 'skill': skill, **({'boss': True} if boss else {})}, **extra)

    # --- output ---
    def steam_frames(self, top, low):
        """Lavaridge's steam animation (data/tilesets/secondary/lavaridge/anim/steam) as one strip: public/town/fx_steam.png."""
        from render import fetch
        strip = Image.new('RGBA', (64, 16)); px = strip.load()
        for f in range(4):
            im = Image.open(fetch(f'data/tilesets/secondary/lavaridge/anim/steam/{f}.png')).load()
            for y in range(16):
                for x in range(16):
                    if im[x, y]:
                        px[f * 16 + x, y] = (*(top if y < 8 else low)[im[x, y]], 255)
        strip.save(os.path.join(OUT, '..', 'town', 'fx_steam.png'), optimize=True)

    def save(self, img_suffix=None):
        """img_suffix: only draw the layers, as <key><suffix>_below.png / _above.png (a seasonal look of a map saved already)."""
        p_tiles, p_meta, p_attr, p_pals = primary_of(self.tilesets[0])
        if self.tilesets[1].startswith('taar:'):
            s_tiles, s_meta, s_attr, tp = load_taar(self.tilesets[1][5:])
            s_pals = [tp.get(i, p_pals[i]) for i in range(16)]
        else:
            s_tiles, s_meta, s_attr, s_pals = load_tileset('secondary', self.tilesets[1])
        NT, NM, NP = primary_sizes(self.tilesets[0])
        tiles = p_tiles[:NT] + [None] * max(0, NT - len(p_tiles)) + s_tiles
        pals = p_pals[:NP] + s_pals[NP:]

        def metatile(i):
            if i < NM:
                return (p_meta[i], p_attr[i]) if i < len(p_meta) else ((0,) * 8, 0)
            j = i - NM
            return (s_meta[j], s_attr[j]) if j < len(s_meta) else ((0,) * 8, 0)

        W, H = self.w, self.h
        below = Image.new('RGBA', (W * 16, H * 16), (0, 0, 0, 0))
        above = Image.new('RGBA', (W * 16, H * 16), (0, 0, 0, 0))
        bp, ap = below.load(), above.load()

        steam = []

        def draw(px, entry, ox, oy):
            idx = entry & 0x3FF
            # Lavaridge's steam (tiles 800-803, and 804-807 half a round later) moves in the game: left out of the picture,
            # its places go into the map JSON (`steam`: px, px, phase) and the town plays the game's own four frames
            if getattr(self, 'steam', False) and 800 <= idx < 808:
                if idx % 4 == 0:
                    steam.append([ox, oy, 0 if idx < 804 else 2])
                    self.steam_frames(pals[(entry >> 12) & 15], pals[3])   # the puff's lower half has its own palette
                return
            hf, vf = (entry >> 10) & 1, (entry >> 11) & 1
            pal = pals[(entry >> 12) & 15]
            t = tiles[idx] if idx < len(tiles) else None
            if not t:
                return
            for yy in range(8):
                for xx in range(8):
                    c = t[7 - yy if vf else yy][7 - xx if hf else xx]
                    if c:
                        r, g, b = pal[c]
                        px[ox + xx, oy + yy] = (r, g, b, 255)

        walk, grass, roam = [], [], []
        sand = getattr(self, 'roam', None) == 'sand'   # a desert: wild Pokemon roam the sand instead of tall grass
        self.behav = [[0] * W for _ in range(H)]
        for y in range(H):
            wr, gr, rr = '', '', ''
            for x in range(W):
                v = self.cells[y * W + x]
                mid, coll = v & 0x3FF, (v >> 10) & 3
                m, attr = metatile(mid)
                # `mix`: a piece with another ground under it (불꽃산's hot spring rocks on ash): {(x, y): (ground, behaviour)}
                mix = getattr(self, 'mix', {}).get((x, y))
                if mix:
                    if mix[0] is not None:
                        m = tuple(metatile(mix[0])[0][:4]) + tuple(m[4:8])
                    attr = 0x1000 | (mix[1] if mix[1] is not None else attr & 0xFF)
                wr += '1' if coll == 0 and ((attr & 0xFF) not in MB_SURF or getattr(self, 'under', False)) else '0'
                gr += '1' if (attr & 0xFF) in (MB_TALL_GRASS, MB_LONG_GRASS) else '0'
                rr += '1' if sand and coll == 0 and (attr & 0xFF) in (MB_SAND, MB_DEEP_SAND) else '0'
                self.behav[y][x] = attr & 0xFF
                layer = (attr >> 12) & 0xF
                if getattr(self, 'under', None) is not None and mid != self.under:
                    um, _ = metatile(self.under)
                    for k in range(len(um) - 4):
                        draw(bp, um[k], x * 16 + (k % 2) * 8, y * 16 + ((k % 4) // 2) * 8)
                if len(m) == 12:   # triple-layer metatile: bottom and middle under the player, top above
                    for k in range(8):
                        draw(bp, m[k], x * 16 + (k % 2) * 8, y * 16 + ((k % 4) // 2) * 8)
                    for k in range(4):
                        draw(ap, m[8 + k], x * 16 + (k % 2) * 8, y * 16 + (k // 2) * 8)
                    continue
                for k in range(4):
                    draw(bp, m[k], x * 16 + (k % 2) * 8, y * 16 + (k // 2) * 8)
                for k in range(4):
                    draw(bp if layer == 1 else ap, m[4 + k], x * 16 + (k % 2) * 8, y * 16 + (k // 2) * 8)
            walk.append(wr)
            grass.append(gr)
            roam.append(rr)
        bg = Image.new('RGBA', below.size, tuple(p_pals[0][0]) + (255,))
        bg.alpha_composite(below)
        # Outside the map the game repeats the layout's 2x2 border blocks (trees, sea...): drawn round small maps.
        border = None
        if self.outdoor and getattr(self, 'border', None):
            border = Image.new('RGBA', (32, 32), tuple(p_pals[0][0]) + (255,))
            bpx = border.load()
            for i, v in enumerate(self.border):
                m, _ = metatile(v & 0x3FF)
                for k in range(8):
                    draw(bpx, m[k], (i % 2) * 16 + (k % 2) * 8, (i // 2) * 16 + ((k % 4) // 2) * 8)
        if getattr(self, 'sheet', None):   # a room from the smithy sheet: its own picture, collision and doorway
            bg, above, blocks = self.sheet
            walk = [''.join('0' if (x, y) in blocks else '1' for x in range(W)) for y in range(H)]
            self.behav = [[0x65 if (x, y) == (self.door, H - 1) else 0 for x in range(W)] for y in range(H)]
        if getattr(self, 'recolour', None):   # a whole map in other colours (대공동 하층): (r, g, b) -> (r, g, b)
            seen = {}
            for im in (bg, above):
                px = im.load()
                for y in range(im.height):
                    for x in range(im.width):
                        c = px[x, y]
                        if c[3]:
                            px[x, y] = seen.setdefault(c[:3], tuple(self.recolour(*c[:3]))) + (c[3],)
        # pictures standing on the map (대공동 하층's crystals): (image, left cell, foot row, cells wide, rows deep). Their feet
        # (the solid rows) lie under people, the rest over whoever walks behind; the ones further south cover those behind
        for im, cx, cy, wide, deep in sorted(getattr(self, 'props', []), key=lambda p: p[2]):
            ox, oy = cx * 16 + (wide * 16 - im.width) // 2, (cy + 1) * 16 - im.height
            cut = min(im.height, max(0, im.height - deep * 16))
            above.alpha_composite(im.crop((0, 0, im.width, cut)), (ox, oy)) if cut else None
            foot = im.crop((0, cut, im.width, im.height))
            bg.alpha_composite(foot, (ox, oy + cut))
        os.makedirs(os.path.join(OUT, os.path.dirname(self.key)) if '/' in self.key else OUT, exist_ok=True)
        base = os.path.join(OUT, self.key)
        if img_suffix:
            bg.save(base + img_suffix + '_below.png', optimize=True)
            above.save(base + img_suffix + '_above.png', optimize=True)
            return
        bg.save(base + '_below.png', optimize=True)
        if border:
            border.save(base + '_border.png', optimize=True)
        elif os.path.exists(base + '_border.png'):
            os.remove(base + '_border.png')
        above.save(base + '_above.png', optimize=True)
        # Doors (opening frames in <key>_doors.png), ledges, PCs, escalators (tools/town/doors.py).
        from doors import specials
        if getattr(self, 'sheet', None):
            extra, dsheet = {}, None
        else:
            taar = self.tilesets[1].startswith(('taar:', 'fr:'))   # fan / FireRed tilesets: their ids are not Emerald's door metatiles
            extra, dsheet = specials(lambda x, y: self.behav[y][x], lambda x, y: -1 if self.tilesets[0].startswith('fr:') or (taar and (self.cells[y * W + x] & 0x3FF) >= NUM_PRIMARY_METATILES) else self.cells[y * W + x] & 0x3FF, pals, W, H)
        self.ledge_cells = extra.get('ledges', [])
        if dsheet:
            dsheet.save(base + '_doors.png', optimize=True)
        elif os.path.exists(base + '_doors.png'):
            os.remove(base + '_doors.png')
        water = [''.join('1' if self.behav[y][x] in MB_FISHABLE else '0' for x in range(W)) for y in range(H)]
        ice = [''.join('1' if self.behav[y][x] == MB_ICE and ((self.cells[y * W + x] >> 10) & 3) == 0 else '0' for x in range(W)) for y in range(H)]
        # Water you can cross with 파도타기 (collision-free cells whose behaviour is water).
        surf = [''.join('1' if not getattr(self, 'under', False) and self.behav[y][x] in MB_SURF and ((self.cells[y * W + x] >> 10) & 3) == 0 else '0' for x in range(W)) for y in range(H)]
        # Ladders and side doors in copied rooms: where the usual landing (above an indoor warp, below an outdoor one) is
        # blocked, arrive on the open tile next to the warp instead (m.autodir = True).
        if getattr(self, 'autodir', False):
            free = lambda x, y: 0 <= x < W and 0 <= y < H and (walk[y][x] == '1' or surf[y][x] == '1') and (x, y) not in {(w['x'], w['y']) for w in self.warps}
            for w in self.warps:
                if w.get('dir'):
                    continue
                dx, dy = 0, (1 if self.outdoor else -1)
                if free(w['x'] + dx, w['y'] + dy):
                    continue
                for d, (ex, ey) in (('down', (0, 1)), ('up', (0, -1)), ('left', (-1, 0)), ('right', (1, 0))):
                    if free(w['x'] + ex, w['y'] + ey):
                        w['dir'] = d
                        break
        data = {'w': W, 'h': H, 'pad': 0, 'outdoor': self.outdoor, 'name': self.name, 'walk': walk, 'grass': grass, **({'border': True} if border else {}),
                **({'roam': roam} if sand else {}),
                **({'water': water} if any('1' in r for r in water) else {}),
                **({'surf': surf} if any('1' in r for r in surf) else {}),
                **({'ice': ice} if any('1' in r for r in ice) else {}),
                **({'steam': steam} if steam else {}),   # a hot spring's steam puffs
                 **({'flow': self.flow} if getattr(self, 'flow', None) else {}),   # currents (해저): where each cell carries you
                **({'under': True} if getattr(self, 'under', False) else {}),   # under water: everyone floats (Town.tsx)
                **({'keep': [''.join('1' if (x, y) in self.keep else '0' for x in range(W)) for y in range(H)]} if getattr(self, 'keep', None) else {}),   # nobody wanders or appears here (뉴보라 발전소's beams)
                **extra, 'warps': self.warps, 'signs': self.signs, 'npcs': self.npcs, **({'spawn': {'x': self.spawn[0], 'y': self.spawn[1]}} if self.spawn else {})}
        for n in self.npcs:
            if walk[n['y']][n['x']] != '1' and not n.get('dig') and not n.get('fixture') and surf[n['y']][n['x']] != '1':
                print(f'  ! {self.key}: {n["id"]} stands on a blocked tile ({n["x"]}, {n["y"]})')
        json.dump(data, open(base + '.json', 'w'), ensure_ascii=False)
        # The region index: every map's name, people and signs (the game builds its talk spots from it).
        region = self.key.split('/')[0]
        ip = os.path.join(OUT, region, 'index.json')
        index = json.load(open(ip)) if os.path.exists(ip) else {}
        entry = {'name': self.name, 'outdoor': self.outdoor, 'npcs': self.npcs, 'signs': self.signs, **({'sec': self.sec} if getattr(self, 'sec', None) else {})}
        if getattr(self, 'dark', None):
            entry['dark'] = self.dark
        if self.fish:
            entry['fish'] = [{'species': f[0], 'min': f[1], 'max': f[2], 'weight': f[3], **({'rod': f[4]} if len(f) > 4 else {})} for f in self.fish]
        if getattr(self, 'arena', None):
            entry['arena'] = self.arena
        if getattr(self, 'surfwild', None):
            entry['surfwild'] = [row(w) for w in self.surfwild]
            entry['sea'] = [[x, y] for y in range(H) for x in range(W) if surf[y][x] == '1']
        if self.wild:
            entry['wild'] = [row(w) for w in self.wild]
        if getattr(self, 'weather', None):
            assert all(k in WEATHERS for k, _ in self.weather), self.weather
            entry['weather'] = [list(w) for w in self.weather]
            spots = roam if sand else grass
            entry['grass'] = [[x, y] for y in range(H) for x in range(W) if spots[y][x] == '1']
        index[self.key] = entry
        json.dump(dict(sorted(index.items())), open(ip, 'w'), ensure_ascii=False, indent=1)

        print(self.key, W, H, 'grass cells', sum(r.count('1') for r in grass))
        self.walk_grid = walk
        self.surf_grid = surf
        _built.append(self)


_built = []


def check():
    """After building: every warp must lead to a built map and an existing warp there."""
    keys = {m.key: m for m in _built}
    bad = 0
    for m in _built:
        for w in m.warps:
            if w['to'].startswith('MAP_') or '/' not in w['to']:
                continue  # into the tower town (타워 광장); checked by hand
            t = keys.get(w['to'])
            if not t or w['id'] >= len(t.warps):
                print(f'  ! {m.key}: warp at ({w["x"]}, {w["y"]}) -> {w["to"]}#{w["id"]} goes nowhere')
                bad += 1
                continue
            # Where you come out must be a tile you can stand on (same rule as the game).
            tw = t.warps[w['id']]
            if tw['to'] != m.key.removesuffix('_flood'):   # a season's version of a map (river.py) shares its warps
                print(f'  ! {m.key}: warp at ({w["x"]}, {w["y"]}) -> {w["to"]}#{w["id"]}, which leads to {tw["to"]}, not back here')
                bad += 1
            d = {'up': (0, -1), 'down': (0, 1), 'left': (-1, 0), 'right': (1, 0)}
            ax, ay = (tw['x'] + d[tw['dir']][0], tw['y'] + d[tw['dir']][1]) if tw.get('dir') else (tw['x'], tw['y'] + (1 if t.outdoor else -1))
            if not (0 <= ay < t.h and 0 <= ax < t.w and (t.walk_grid[ay][ax] == '1' or t.surf_grid[ay][ax] == '1')):
                print(f'  ! {m.key}: warp at ({w["x"]}, {w["y"]}) lands on a blocked tile ({ax}, {ay}) in {t.key}')
                bad += 1
    # Everyone you must talk to (and every trainer) has to be reachable on foot from a door or edge.
    for m in _built:
        W, H = m.w, m.h
        g = [''.join('1' if a == '1' or b == '1' else '0' for a, b in zip(r1, r2)) for r1, r2 in zip(m.walk_grid, m.surf_grid)]   # on foot or surfing
        solid = {(n['x'], n['y']) for n in m.npcs if not n.get('obstacle')}
        seen, todo = set(), []
        d4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
        hops = {(l[0], l[1], {'right': (1, 0), 'left': (-1, 0), 'up': (0, -1), 'down': (0, 1)}[l[2]]) for l in getattr(m, 'ledge_cells', [])}
        if m.spawn:   # maps you arrive in without a door (지하대동굴, reached with the 탐사 키트)
            todo.append(tuple(m.spawn))
        for w in m.warps:
            for dx, dy in d4:
                x, y = w['x'] + dx, w['y'] + dy
                if 0 <= x < W and 0 <= y < H and g[y][x] == '1' and (x, y) not in solid:
                    todo.append((x, y))
        while todo:
            c = todo.pop()
            if c in seen:
                continue
            seen.add(c)
            for dx, dy in d4:
                x, y = c[0] + dx, c[1] + dy
                if 0 <= x < W and 0 <= y < H and g[y][x] == '1' and (x, y) not in solid and (x, y) not in seen:
                    todo.append((x, y))
                # Hopping down a ledge (one way) to the tile beyond it.
                if (x, y, (dx, dy)) in hops and 0 <= x + dx < W and 0 <= y + dy < H and g[y + dy][x + dx] == '1' and (x + dx, y + dy) not in solid:
                    todo.append((x + dx, y + dy))
        # No dead ends: from everywhere you can get to, a door or edge must still be reachable (ledges are one way).
        if hops and m.warps:
            back, todo = set(), []
            for w in m.warps:
                for dx, dy in d4:
                    x, y = w['x'] + dx, w['y'] + dy
                    if (x, y) in seen:
                        todo.append((x, y))
            while todo:
                c = todo.pop()
                if c in back:
                    continue
                back.add(c)
                for dx, dy in d4:
                    x, y = c[0] + dx, c[1] + dy
                    if (x, y) in seen and (x, y) not in back:
                        todo.append((x, y))
                    # reverse hop: someone standing two tiles back over a ledge could have jumped here
                    ox, oy = c[0] - 2 * dx, c[1] - 2 * dy
                    if (c[0] - dx, c[1] - dy, (dx, dy)) in hops and (ox, oy) in seen and (ox, oy) not in back:
                        todo.append((ox, oy))
            stuck = seen - back
            if stuck:
                print(f'  ! {m.key}: {len(stuck)} tiles past a ledge have no way out, e.g. {sorted(stuck)[:3]}')
                bad += 1
        for n in m.npcs:
            if not (n.get('trainer') or n.get('story') or n.get('item') or n.get('obstacle') or n.get('dig')):
                continue
            # Talking across a counter: the tile two steps away counts too.
            near = [(n['x'] + dx * k, n['y'] + dy * k) for dx, dy in d4 for k in ((1,) if n.get('dig') or n.get('fixture') else (1, 2))]
            if not any(c in seen for c in near):
                print(f'  ! {m.key}: {n["id"]} at ({n["x"]}, {n["y"]}) cannot be reached on foot')
                bad += 1
    # Things the player sees but can't use: signs on bare ground, doors / stairs without a warp,
    # warps on tiles that aren't doors, people standing in walls.
    WARP_MB = set(range(0x60, 0x70)) | {0x0D, 0x0E, 0x0F}   # + Battle Pyramid / Mossdeep gym warp pads, Mt Pyre holes
    for m in _built:
        ws = {(w['x'], w['y']) for w in m.warps}
        for s in m.signs:
            if m.walk_grid[s['y']][s['x']] == '1':
                print(f'  ! {m.key}: sign at ({s["x"]}, {s["y"]}) is on bare ground (nothing to read): {s["text"][:16]!r}')
                bad += 1
        for y, row in enumerate(m.behav):
            for x, b in enumerate(row):
                if b in (0x60, 0x69) and (x, y) not in ws and (x, y) not in getattr(m, 'closed', set()):
                    print(f'  ! {m.key}: door at ({x}, {y}) leads nowhere (add a warp or m.close())')
                    bad += 1
        for w in m.warps:
            if not w.get('dir') and m.behav[w['y']][w['x']] not in WARP_MB and not m.tilesets[0].startswith('fr:'):   # FireRed pads: trust the source
                print(f'  ! {m.key}: warp at ({w["x"]}, {w["y"]}) is not on a door tile')
                bad += 1
        for n in m.npcs:
            if n.get('dig'):
                if m.walk_grid[n['y']][n['x']] == '1':
                    print(f'  ! {m.key}: dig spot {n["id"]} is on open floor, not in a wall ({n["x"]}, {n["y"]})')
                    bad += 1
            elif m.walk_grid[n['y']][n['x']] != '1' and not n.get('fixture') and m.surf_grid[n['y']][n['x']] != '1':
                print(f'  ! {m.key}: {n["id"]} stands on a blocked tile ({n["x"]}, {n["y"]})')
                bad += 1
    # Gates (guards, obstacles, seals) must actually cut the way: with them in place, the tiles on their
    # sides may not all join up again around them (you could just walk past).
    import re as _re
    for m in _built:
        W, H = m.w, m.h
        stand = {(n['x'], n['y']) for n in m.npcs if not n.get('item') and not n.get('dig')}
        groups = {}
        for n in m.npcs:
            if n.get('obstacle') or _re.search(r'gate|guard|road\d|cave_grunt|seal|rp_door', n['id']):
                groups.setdefault(n.get('group') or n.get('unless') or n['id'], []).append((n['x'], n['y']))
        wtiles = {(w['x'], w['y']) for w in m.warps}   # a door the gate stands in front of is a side of its own
        ledge = set()   # ledges only lead out (you can't climb back up them), so they never get you past a gate
        for key, cells in groups.items():
            cut = set(cells)
            def ok(x, y):
                return 0 <= x < W and 0 <= y < H and (x, y) not in cut and (x, y) not in (stand - cut) and (m.walk_grid[y][x] == '1' or (x, y) in ledge or m.surf_grid[y][x] == '1' or (x, y) in wtiles)
            near = [(x + dx, y + dy) for x, y in cells for dx, dy in d4 if ok(x + dx, y + dy)]
            if len(near) < 2:
                continue
            seen, todo = set(), [near[0]]
            while todo:
                c = todo.pop()
                if c in seen:
                    continue
                seen.add(c)
                todo.extend((c[0] + dx, c[1] + dy) for dx, dy in d4 if ok(c[0] + dx, c[1] + dy))
            if all(c in seen for c in near):
                print(f'  ! {m.key}: gate {key} {cells} can be walked around')
                bad += 1
    print('warps ok' if not bad else f'{bad} problems')


FURNITURE = {
    'Bookshelf': '아스달의 옛이야기에 관한 책이 빽빽이 꽂혀 있다.',
    'Book': '펼쳐진 책이다. 「하늘에 닿는 계단을 쌓은 이들이 별을 우러러 첫 도읍을 세우니…」',
    'Machine': '포켓몬을 조사하는 복잡한 기계다.',
    'PC': 'PC다. 외부 박스의 포켓몬은 X 메뉴의 "포켓몬"에서 볼 수 있다.',
    'Notebook': '공책이다. 탑에 대한 꿈 이야기가 적혀 있다.',
    'WallClock': '벽시계가 째깍째깍 가고 있다.',
    'GameCube': '게임기다! 오늘은 그만하자.',
    'TV': 'TV에서 첨탑시티 배틀 시설 소식이 나오고 있다.',
}


# Real buildings: (source map, x, y, w, h, door x, door y) - the door relative to the top-left.
# Littleroot/Oldale = General+Petalburg, Rustboro = General+Rustboro, Dewford = General+Dewford.
BUILDINGS = {
    'lr_house_a': ('LittlerootTown', 2, 4, 5, 5, 3, 4),      # Brendan's house
    'lr_house_b': ('LittlerootTown', 13, 4, 5, 5, 1, 4),     # May's house
    'lr_lab': ('LittlerootTown', 3, 12, 7, 5, 4, 4),         # Birch's lab
    'od_house': ('OldaleTown', 4, 4, 4, 4, 1, 3),
    'od_house_b': ('OldaleTown', 14, 13, 4, 4, 1, 3),
    'od_center': ('OldaleTown', 5, 13, 4, 4, 1, 3),
    'od_mart': ('OldaleTown', 13, 3, 4, 4, 1, 3),
    'rb_devon': ('RustboroCity', 7, 7, 10, 9, 4, 8),         # Devon Corp. (two doors: dx 4 and 5)
    'rb_gym': ('RustboroCity', 24, 15, 6, 5, 3, 4),
    'rb_house': ('RustboroCity', 31, 15, 5, 5, 2, 4),
    'rb_center': ('RustboroCity', 15, 35, 4, 4, 1, 3),
    'rb_mart': ('RustboroCity', 15, 42, 4, 4, 1, 3),
    'rb_cutter': ('RustboroCity', 7, 34, 5, 5, 2, 4),
    'rb_house2': ('RustboroCity', 28, 24, 5, 5, 2, 4),
    'rb_school': ('RustboroCity', 24, 30, 7, 5, 3, 4),
    'rb_house3': ('RustboroCity', 24, 42, 6, 5, 2, 4),
    'df_hall': ('DewfordTown', 1, 0, 5, 4, 2, 3),
    'df_center': ('DewfordTown', 1, 7, 4, 4, 1, 3),
    'df_house': ('DewfordTown', 7, 5, 4, 4, 1, 3),
    'df_house_b': ('DewfordTown', 16, 11, 4, 4, 1, 3),
    'df_gym': ('DewfordTown', 5, 13, 6, 5, 3, 4),
}

# Stamps: (source map, x, y, w, h). All from maps on the General + Petalburg tileset pair.
STAMPS = {
    'grass': ('LittlerootTown', 9, 3, 1, 1),
    'path': ('OldaleTown', 9, 1, 1, 1),
    'tallgrass': ('Route101', 2, 3, 1, 1),
    'tree': ('LittlerootTown', 0, 0, 2, 2),
    'flowers': ('LittlerootTown', 0, 8, 1, 1),
    'sign': ('LittlerootTown', 7, 8, 1, 1),
    'house': ('LittlerootTown', 2, 4, 5, 5),      # door at (3, 4) inside the stamp
    'lab': ('LittlerootTown', 3, 12, 7, 6),        # door at (4, 5)
    'house_small': ('OldaleTown', 4, 4, 4, 4),    # door at (1, 3)
    'center': ('OldaleTown', 5, 13, 4, 4),        # door at (1, 3)
    'mart': ('OldaleTown', 13, 3, 4, 4),          # door at (1, 3)
    'ledge': ('Route101', 3, 7, 3, 1),
}
