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
from render import fetch, load_tileset, NUM_PRIMARY_TILES, NUM_PRIMARY_PALS, NUM_PRIMARY_METATILES  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'region')
MB_TALL_GRASS, MB_LONG_GRASS = 0x02, 0x03
_layouts = None


def source(map_name):
    """(width, height, cells, (primary, secondary)) of a pokeemerald map."""
    global _layouts
    _layouts = _layouts or json.load(open(fetch('data/layouts/layouts.json')))['layouts']
    meta = json.load(open(fetch(f'data/maps/{map_name}/map.json')))
    lay = next(l for l in _layouts if l['id'] == meta['layout'])
    raw = open(fetch(lay['blockdata_filepath']), 'rb').read()
    return lay['width'], lay['height'], list(struct.unpack(f'<{len(raw) // 2}H', raw)), (lay['primary_tileset'], lay['secondary_tileset'])


class Map:
    def __init__(self, key, w, h, tileset_from, base, outdoor=True, name=''):
        """tileset_from: a pokeemerald map whose tileset pair we use; base: (src_x, src_y) of the fill cell."""
        self.key, self.w, self.h, self.outdoor, self.name = key, w, h, outdoor, name
        sw, sh, scells, self.tilesets = source(tileset_from)
        self.cells = [scells[base[1] * sw + base[0]]] * (w * h)
        self.warps, self.signs, self.npcs, self.marks = [], [], [], []
        self.spawn = None  # where fast travel drops you
        self.props = []
        self.wild = []  # (species, min level, max level, weight, 'day' | 'night' | None)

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
        m.props = []
        meta = json.load(open(fetch(f'data/maps/{src_map}/map.json')))
        m.src_warps = [(w['x'], w['y']) for w in meta['warp_events']]
        # The room's furniture you can check (PCs, bookshelves, clocks...) becomes signs.
        for b in meta.get('bg_events', []):
            text = next((t for k, t in FURNITURE.items() if k in (b.get('script') or '')), None)
            if text:
                m.signs.append({'x': b['x'], 'y': b['y'], 'text': text})
        return m

    @classmethod
    def room(cls, key, w, h, name='', floor='jangpan', door=None, windows=(), decor=(), wall='hanji'):
        """A hand-drawn hanok room (interiors.py): back wall on rows 0-1, a frame round the sides and front,
        the door in the bottom row at x = door (default: the middle). Add furniture with furn()."""
        from interiors import room_image
        m = cls('', w, h, 'LittlerootTown_BrendansHouse_1F', base=(4, 4), outdoor=False, name=name)
        m.key = key
        m.door = None if door is False else door if door is not None else w // 2
        m.bg = room_image(w, h, floor, windows, () if m.door is None else (m.door,), decor, wall)
        m.floor = {}
        m.blocks = {(x, y) for y in range(h) for x in range(w) if y < 2 or x in (0, w - 1) or y == h - 1}
        m.opens = set()
        m.src_warps = [] if m.door is None else [(m.door, h - 1)]
        return m

    def paint(self, kind, x, y, w=1, h=1):
        """Repaint room floor tiles (interiors.paint); water can't be walked on."""
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.floor[(xx, yy)] = kind
        for yy in range(y - 1, y + h):   # the tile above may need its shadow redrawn
            for xx in range(x, x + w):
                if (xx, yy) in self.floor:
                    self._paint_tile(xx, yy)

    def _paint_tile(self, x, y):
        from interiors import paint
        kind = self.floor[(x, y)]
        paint(self.bg, kind, x, y, self.floor.get((x, y + 1)))
        if kind in ('water', 'lotus'):
            self.blocks.add((x, y))
        else:
            self.blocks.discard((x, y))

    def furn(self, name, x, y, text=None):
        """A piece of hand-drawn furniture whose bottom-left tile is (x, y); text makes it checkable.
        Stairs (solid 0) are drawn into the floor and their top tile left open for the warp."""
        from interiors import furniture
        im, tw, th, solid = furniture(name)
        # Inside the room: between the side frames, above the front sill (the top may lean on the back wall).
        if not (1 <= x and x + tw <= self.w - 1 and y <= self.h - 2 and y - th + 1 >= 0):
            raise ValueError(f'{self.key}: {name} at ({x}, {y}) sticks out of the room')
        if solid:
            self.props.append((im, x, y, tw, th, solid))
        else:
            self.bg.alpha_composite(im, (x * 16, (y - th + 1) * 16))
            self.opens.add((x, y - th + 1))
        if text:
            self.sign(x, y, text)
        return (x, y - th + 1)

    # --- painting ---
    def stamp(self, src_map, sx, sy, sw, sh, x, y):
        """Copy a sw x sh rectangle from (sx, sy) of src_map to (x, y)."""
        w, h, cells, ts = source(src_map)
        assert ts == self.tilesets, f'{src_map} uses {ts}, map uses {self.tilesets}'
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

    def building(self, kind, x, y, w, h):
        """A hand-drawn building (buildings.py) with its top-left tile at (x, y); returns its door tile.
        The top row stays walkable (you pass behind the roof, as in the games)."""
        from buildings import build
        im, door = build(kind, w, h)
        self.props.append((im, x, y + h - 1, w, h, h - 1))
        return (x + door, y + h - 1)

    def wall(self, kind, x, y, n, vertical=False):
        """A run of n wall tiles (buildings.wall_piece: 'dol' 돌담 / 'giwa' 기와 담장); solid."""
        from buildings import wall_piece
        im = wall_piece(kind)
        for i in range(n):
            self.props.append((im, x + (0 if vertical else i), y + (i if vertical else 0), 1, 1, 1))

    def prop(self, name, x, y):
        """A hand-drawn prop (props.py) whose bottom-left tile is at (x, y)."""
        self.props.append((name, x, y))

    # --- events ---
    def warp(self, x, y, to, to_warp=0, dir=None):
        """A door or a map edge. dir: which way you walk off this warp when you arrive here (edges)."""
        self.warps.append({'x': x, 'y': y, 'to': to, 'id': to_warp, **({'dir': dir} if dir else {})})
        return len(self.warps) - 1

    def sign(self, x, y, text):
        self.signs.append({'x': x, 'y': y, 'text': text})

    def npc(self, id, x, y, gfx, name, text, **extra):
        """A person. extra: wander, face, when='flag' (only once set), unless='flag' (gone once set), story=True
        (the game gives them a scripted role by id)."""
        self.npcs.append({'id': id, 'x': x, 'y': y, 'gfx': gfx, 'name': name, 'text': text, **extra})

    def item(self, id, x, y, item, n=1, text=''):
        """An item ball on the ground (picked up once). item: a bag id (asdalBag SHOP) or 'won' (n = money);
        text: a line shown after picking it up (whose it was, a hint...)."""
        self.npc(id, x, y, 'item_ball', '', text, item={'id': item, 'n': n})

    def trainer(self, id, x, y, gfx, name, title, team, sprite, intro, lose, after, face='down', sight=4, reward=8, skill=2, boss=False, **extra):
        """A trainer who battles you once when they see you (or you talk to them). team: [(species, level), ...];
        sprite: battle trainer sprite; after: what they say once beaten."""
        self.npc(id, x, y, gfx, name, after, face=face, trainer={
            'title': title, 'team': [list(t) for t in team], 'sprite': sprite, 'intro': intro, 'lose': lose,
            'sight': sight, 'reward': reward, 'skill': skill, **({'boss': True} if boss else {})}, **extra)

    # --- output ---
    def save(self):
        p_tiles, p_meta, p_attr, p_pals = load_tileset('primary', self.tilesets[0])
        s_tiles, s_meta, s_attr, s_pals = load_tileset('secondary', self.tilesets[1])
        tiles = p_tiles[:NUM_PRIMARY_TILES] + [None] * max(0, NUM_PRIMARY_TILES - len(p_tiles)) + s_tiles
        pals = p_pals[:NUM_PRIMARY_PALS] + s_pals[NUM_PRIMARY_PALS:]

        def metatile(i):
            if i < NUM_PRIMARY_METATILES:
                return (p_meta[i], p_attr[i]) if i < len(p_meta) else ((0,) * 8, 0)
            j = i - NUM_PRIMARY_METATILES
            return (s_meta[j], s_attr[j]) if j < len(s_meta) else ((0,) * 8, 0)

        W, H = self.w, self.h
        below = Image.new('RGBA', (W * 16, H * 16), (0, 0, 0, 0))
        above = Image.new('RGBA', (W * 16, H * 16), (0, 0, 0, 0))
        bp, ap = below.load(), above.load()

        def draw(px, entry, ox, oy):
            idx = entry & 0x3FF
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

        walk, grass = [], []
        for y in range(H):
            wr, gr = '', ''
            for x in range(W):
                v = self.cells[y * W + x]
                mid, coll = v & 0x3FF, (v >> 10) & 3
                m, attr = metatile(mid)
                wr += '1' if coll == 0 else '0'
                gr += '1' if (attr & 0xFF) in (MB_TALL_GRASS, MB_LONG_GRASS) else '0'
                layer = (attr >> 12) & 0xF
                for k in range(4):
                    draw(bp, m[k], x * 16 + (k % 2) * 8, y * 16 + (k // 2) * 8)
                for k in range(4):
                    draw(bp if layer == 1 else ap, m[4 + k], x * 16 + (k % 2) * 8, y * 16 + (k // 2) * 8)
            walk.append(wr)
            grass.append(gr)
        # Props: the blocked bottom rows go under people, the rest over them (so you can walk behind).
        from props import PROPS
        for p in self.props:
            if isinstance(p[0], str):
                name, x, y = p
                im, tw, th, solid = PROPS[name]
            else:
                im, x, y, tw, th, solid = p
            left, top = x * 16, (y - th + 1) * 16
            cut = (th - solid) * 16
            below.alpha_composite(im.crop((0, cut, im.width, im.height)), (left, top + cut))
            if cut:
                above.alpha_composite(im.crop((0, 0, im.width, cut)), (left, top))
            for dy in range(solid):
                row = list(walk[y - dy])
                for dx in range(tw):
                    row[x + dx] = '0'
                walk[y - dy] = ''.join(row)
        bg = Image.new('RGBA', below.size, tuple(p_pals[0][0]) + (255,))
        bg.alpha_composite(below)
        if getattr(self, 'bg', None) is not None:   # hand-drawn room: its picture replaces the tiles
            bg = self.bg.copy()
            for y in range(H):
                walk[y] = ''.join('0' if (x, y) in self.blocks and (x, y) not in self.opens else '1' for x in range(W))
            # furniture again, over the room picture
            for p in self.props:
                im, x, y, tw, th, solid = (PROPS[p[0]][0], p[1], p[2], *PROPS[p[0]][1:]) if isinstance(p[0], str) else p
                left, top = x * 16, (y - th + 1) * 16
                cut = (th - solid) * 16
                bg.alpha_composite(im.crop((0, cut, im.width, im.height)), (left, top + cut))
                for dy in range(solid):
                    walk[y - dy] = ''.join('0' if x <= xx < x + tw else c for xx, c in enumerate(walk[y - dy]))
        os.makedirs(os.path.join(OUT, os.path.dirname(self.key)) if '/' in self.key else OUT, exist_ok=True)
        base = os.path.join(OUT, self.key)
        bg.save(base + '_below.png', optimize=True)
        above.save(base + '_above.png', optimize=True)
        data = {'w': W, 'h': H, 'pad': 0, 'outdoor': self.outdoor, 'name': self.name, 'walk': walk, 'grass': grass,
                'warps': self.warps, 'signs': self.signs, 'npcs': self.npcs, **({'spawn': {'x': self.spawn[0], 'y': self.spawn[1]}} if self.spawn else {})}
        for n in self.npcs:
            if walk[n['y']][n['x']] != '1':
                print(f'  ! {self.key}: {n["id"]} stands on a blocked tile ({n["x"]}, {n["y"]})')
        json.dump(data, open(base + '.json', 'w'), ensure_ascii=False)
        # The region index: every map's name, people and signs (the game builds its talk spots from it).
        region = self.key.split('/')[0]
        ip = os.path.join(OUT, region, 'index.json')
        index = json.load(open(ip)) if os.path.exists(ip) else {}
        entry = {'name': self.name, 'outdoor': self.outdoor, 'npcs': self.npcs, 'signs': self.signs}
        if self.wild:
            entry['wild'] = [{'species': w[0], 'min': w[1], 'max': w[2], 'weight': w[3], **({'time': w[4]} if len(w) > 4 and w[4] else {})} for w in self.wild]
            entry['grass'] = [[x, y] for y in range(H) for x in range(W) if grass[y][x] == '1']
        index[self.key] = entry
        json.dump(dict(sorted(index.items())), open(ip, 'w'), ensure_ascii=False, indent=1)

        print(self.key, W, H, 'grass cells', sum(r.count('1') for r in grass))
        self.walk_grid = walk
        _built.append(self)


_built = []


def check():
    """After building: every warp must lead to a built map and an existing warp there."""
    keys = {m.key: m for m in _built}
    bad = 0
    for m in _built:
        for w in m.warps:
            if w['to'].startswith('MAP_'):
                continue  # into the old town (송학시티); checked by hand
            t = keys.get(w['to'])
            if not t or w['id'] >= len(t.warps):
                print(f'  ! {m.key}: warp at ({w["x"]}, {w["y"]}) -> {w["to"]}#{w["id"]} goes nowhere')
                bad += 1
                continue
            # Where you come out must be a tile you can stand on (same rule as the game).
            tw = t.warps[w['id']]
            if tw['to'] != m.key:
                print(f'  ! {m.key}: warp at ({w["x"]}, {w["y"]}) -> {w["to"]}#{w["id"]}, which leads to {tw["to"]}, not back here')
                bad += 1
            d = {'up': (0, -1), 'down': (0, 1), 'left': (-1, 0), 'right': (1, 0)}
            ax, ay = (tw['x'] + d[tw['dir']][0], tw['y'] + d[tw['dir']][1]) if tw.get('dir') else (tw['x'], tw['y'] + (1 if t.outdoor else -1))
            if not (0 <= ay < t.h and 0 <= ax < t.w and t.walk_grid[ay][ax] == '1'):
                print(f'  ! {m.key}: warp at ({w["x"]}, {w["y"]}) lands on a blocked tile ({ax}, {ay}) in {t.key}')
                bad += 1
    # Everyone you must talk to (and every trainer) has to be reachable on foot from a door or edge.
    for m in _built:
        W, H, g = m.w, m.h, m.walk_grid
        solid = {(n['x'], n['y']) for n in m.npcs}
        seen, todo = set(), []
        d4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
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
        for n in m.npcs:
            if not (n.get('trainer') or n.get('story') or n.get('item')):
                continue
            # Talking across a counter: the tile two steps away counts too.
            near = [(n['x'] + dx * k, n['y'] + dy * k) for dx, dy in d4 for k in (1, 2)]
            if not any(c in seen for c in near):
                print(f'  ! {m.key}: {n["id"]} at ({n["x"]}, {n["y"]}) cannot be reached on foot')
                bad += 1
    print('warps ok' if not bad else f'{bad} problems')


FURNITURE = {
    'Bookshelf': '아스달의 옛이야기에 관한 책이 빽빽이 꽂혀 있다.',
    'Book': '펼쳐진 책이다. 「하늘에서 내려온 이가 신단수 아래 도읍을 세우니…」',
    'Machine': '포켓몬을 조사하는 복잡한 기계다.',
    'PC': 'PC다. 외부 박스의 포켓몬은 X 메뉴의 "포켓몬"에서 볼 수 있다.',
    'Notebook': '공책이다. 탑에 대한 꿈 이야기가 적혀 있다.',
    'WallClock': '벽시계가 째깍째깍 가고 있다.',
    'GameCube': '게임기다! 오늘은 그만하자.',
    'TV': 'TV에서 송학시티 배틀 시설 소식이 나오고 있다.',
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
