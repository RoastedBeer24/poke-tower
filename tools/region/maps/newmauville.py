"""뉴보라 발전소 (owner's pick 4, 2026-12): the old power plant under 타워 광장, reached by the ladder in the east gallery of 지하 발굴장
(underground.py warp 1). Indoor halls joined by corridors that electric beams shut: green and blue ones, turned by the floor
buttons of the same colour as in Emerald's New Mauville (a blue button = the blue beams go out and the green ones come on, and
the other way round). The beams and the pressed buttons are drawn by the game over this map, whose corridors are all open
(client: game/newMauville.ts, data/newmauville.json written here).

Drawn from scratch (owner's call: never pasted together from other maps): `ROOMS` / `CORRIDORS` below are this plant's own plan;
every wall, cap, shadow and corner is laid by one fixed rule read off New Mauville itself: which of the cells around a cell
(3 wide, from one above to two below) are floor decides its metatile (`RULE`). An outline New Mauville has no piece for fails
the build. The build also checks that from every cell, with either colour on, there is a way back out."""
import json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, source

W, H = 47, 35
# floor rectangles x0, y0, x1, y1 (inclusive)
ROOMS = {'entry': (18, 27, 27, 32), 'store': (3, 26, 12, 32), 'work': (33, 26, 42, 32), 'panel': (3, 14, 12, 20), 'coil': (33, 14, 42, 20),
         'hub': (18, 12, 27, 20), 'watch': (3, 3, 12, 8), 'generator': (18, 3, 34, 8), 'spare': (37, 4, 43, 9)}
CORRIDORS = [(13, 29, 17, 30), (28, 29, 32, 30), (13, 16, 17, 17), (28, 16, 32, 17), (13, 5, 17, 6),   # across: two rows, a beam each
             (6, 21, 7, 25), (38, 21, 39, 25), (9, 9, 10, 13), (39, 10, 40, 13)]                      # up and down: two wide
STAIR = 22   # the entry hall's stairs up (their column)
# beams: x and the corridor's first row
BEAMS = {'green': [(15, 29), (30, 16), (15, 5)], 'blue': [(30, 29), (15, 16)]}
BUTTONS = {'green': [(41, 15), (4, 7), (33, 7)], 'blue': [(22, 19), (11, 19), (35, 19)]}

floor = {(x, y) for x0, y0, x1, y1 in [*ROOMS.values(), *CORRIDORS] for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}

# --- the rule, learnt from New Mauville's own structure (its furniture cells are left out) ---
NM = 'NewMauville_Inside'
hexes = lambda s: {int(v, 16) for v in s.split()}
PLAIN = hexes('210 22f 237 275 27d 27e 27f 279 285 28d 28e 29d 29e 287 297')
STRUCT = PLAIN | hexes('208 21f 227 268 26a 270 272 278 27a 280 282 28b 28c 293 294 295 296 2a5 2a6 288 290 298 2a0 289 28a 291 292 260 261 2a7 29f')
FURNITURE = hexes('2c0 2c1 2c2 2c3 258 2c8 2e4 2e5 2ab 2ac 2dc 2dd 2d8 2d9 2da 2db 2e0 2e1 2e2 2e3 2e8 2e9 2ea 2eb 2c6 2c7 2ce 2cf 276 26e')
WINDOW = [(dx, dy) for dy in (-1, 0, 1, 2) for dx in (-1, 0, 1)]
SHAPE = lambda f, x, y: '/'.join(''.join('.' if f(x + dx, y + dy) else '#' for dx in (-1, 0, 1)) for dy in (-1, 0, 1, 2))
sw, sh, scells, tilesets = source(NM)
src = lambda x, y: scells[y * sw + x] & 0x3FF
is_floor = lambda x, y: 0 <= x < sw and 0 <= y < sh and (src(x, y) in PLAIN or (scells[y * sw + x] >> 10) & 3 == 0 or src(x, y) in FURNITURE)
RULE, votes = {}, {}
for y in range(sh):
    for x in range(sw):
        if src(x, y) in STRUCT:
            votes.setdefault(SHAPE(is_floor, x, y), []).append(src(x, y))
# where furniture's own shadow colours a cell New Mauville shows two pieces for one outline: the plain one
PICK = {'###/###/###/##.': 0x268, '###/###/###/.##': 0x26a, '###/###/##./##.': 0x270, '###/###/.##/.##': 0x272, '###/.../.../###': 0x22f, '###/.../.../...': 0x22f,
        '.../.../.../...': 0x210, '..#/..#/..#/..#': 0x210, '#../#../###/#..': 0x279, '##./.../.../...': 0x22f, '#.#/.../.../...': 0x27e, '.##/.../.../...': 0x27f, '#../#../#../#..': 0x27d}
for k, v in votes.items():
    RULE[k] = PICK[k] if k in PICK else v[0]
    assert k in PICK or len(set(v)) == 1, (k, [hex(t) for t in set(v)])

# a room's top right corner over a corridor two rows down: New Mauville has furniture there; its plain shadow, as on every top row
RULE['###/..#/..#/...'] = 0x22f

m = Map('asdal/newmauville', W, H, NM, (0, 0), outdoor=False, name='뉴보라 발전소')
missing = {}
for y in range(H):
    for x in range(W):
        k = SHAPE(lambda a, b: (a, b) in floor, x, y)
        if k not in RULE:
            missing.setdefault(k, []).append((x, y))
            continue
        m.cells[y * W + x] = RULE[k] | (0 if (x, y) in floor else 1 << 10)
assert not missing, missing
at = lambda x, y: m.cells[y * W + x] & 0x3FF
SOLID = 1 << 10
used = set()


def put(x, y, t, solid):
    assert (x, y) not in used, f'two things at {x},{y}'
    used.add((x, y))
    m.cells[y * W + x] = t | (SOLID if solid else 0)


def wall(x, y, *cols):
    """A piece against a room's north wall: `y` = the first floor row; cols = per column (cap or None, face, first floor row, solid?)."""
    for i, (cap, face, foot, solid) in enumerate(cols):
        assert at(x + i, y - 2) == 0x21f and at(x + i, y - 1) == 0x227 and at(x + i, y) == 0x22f, f'no plain wall at {x + i},{y}: {at(x+i,y-2):x} {at(x+i,y-1):x} {at(x+i,y):x}'
        if cap:
            put(x + i, y - 2, cap, True)
        put(x + i, y - 1, face, True)
        put(x + i, y, foot, solid)


SHELF = [(0x299, 0x2a1, 0x2a9, False), (0x29a, 0x2a2, 0x2aa, False)]
DESK = [(0x2a8, 0x2b0, 0x2b8, False), (None, 0x2b1, 0x2b9, False)]
PANEL, PANEL2 = (None, 0x2d6, 0x2de, False), (None, 0x2d7, 0x2df, False)
BOX_W, BOX_O = (None, 0x2b2, 0x2ba, False), (None, 0x2b3, 0x2bb, False)   # a closed / open box on the floor by the wall
STAND = (None, 0x2b4, 0x2bc, False)


def machine(x, y):
    wall(x, y, (None, 0x2d4, 0x2dc, True), (None, 0x2d5, 0x2dd, True))
    for i, t in enumerate((0x2e4, 0x2e5)):
        assert at(x + i, y + 1) == 0x210
        put(x + i, y + 1, t, True)


def on_floor(x, y, t, solid=True):
    left = at(x, y) == 0x27d
    assert at(x, y) == 0x210 or (left and t in (0x2c0, 0x2c1)), f'{x},{y} is {at(x, y):x}, not open floor'
    put(x, y, {0x2c0: 0x2c2, 0x2c1: 0x2c3}[t] if left else t, solid)


# the entry hall: stairs, a shelf each side
for (dx, dy), t in {(-1, -2): 0x25c, (0, -2): 0x26e, (1, -2): 0x25d, (-1, -1): 0x293, (0, -1): 0x276, (1, -1): 0x294}.items():
    put(STAIR + dx, 27 + dy, t, (dx, dy) != (0, -1))
wall(19, 27, *SHELF)
wall(25, 27, STAND, BOX_W)
on_floor(26, 31, 0x2c0); on_floor(27, 31, 0x2c1)
# the store room (west): boxes
wall(4, 26, BOX_O)
wall(9, 26, *SHELF)
for x, y, t in [(3, 28, 0x2c1), (3, 29, 0x2c0), (4, 29, 0x2c0), (3, 30, 0x2c0), (4, 30, 0x2c1), (3, 31, 0x2c0), (9, 29, 0x2c1), (10, 29, 0x2c0), (10, 28, 0x2c0), (11, 31, 0x2c1)]:
    on_floor(x, y, t)
# the workshop (east): a bench, tools
wall(34, 26, *DESK)
wall(41, 26, PANEL)
for i, (a, b) in enumerate(((0x2a3, 0x2ab), (0x2a4, 0x2ac))):
    on_floor(36 + i, 28, a, False); on_floor(36 + i, 29, b)
on_floor(37, 30, 0x2c8, False)
on_floor(40, 29, 0x258, False); on_floor(41, 31, 0x2c1); on_floor(40, 31, 0x2c0)
# the control room (panel) with its machine, the coil room
machine(4, 14)
wall(6, 14, PANEL, PANEL2)
on_floor(6, 16, 0x2c8, False)
on_floor(4, 19, 0x2c0); on_floor(5, 19, 0x2c1)
machine(34, 14)
wall(36, 14, PANEL2, PANEL)
on_floor(42, 19, 0x2c0); on_floor(41, 19, 0x2c1)
# the hub
wall(19, 12, *SHELF)
wall(24, 12, PANEL, PANEL2, STAND)
on_floor(19, 18, 0x2c1); on_floor(26, 18, 0x2c0); on_floor(26, 19, 0x2c1)
# the watch room
wall(4, 3, *DESK)
wall(7, 3, PANEL, *SHELF)
on_floor(11, 7, 0x2c0)
# the generator hall
machine(19, 3)
wall(22, 3, PANEL)
GX, GY = 25, 2   # the generator, 4x4 from the wall face down
for dy, row in enumerate(((0x2d0, 0x2d1, 0x2d2, 0x2d3), (0x2d8, 0x2d9, 0x2da, 0x2db), (0x2e0, 0x2e1, 0x2e2, 0x2e3), (0x2e8, 0x2e9, 0x2ea, 0x2eb))):
    for dx, t in enumerate(row):
        assert at(GX + dx, GY + dy) in (0x227, 0x22f, 0x210)
        put(GX + dx, GY + dy, t, True)
wall(29, 3, PANEL, PANEL2)
machine(32, 3)
on_floor(20, 7, 0x2c1); on_floor(20, 5, 0x2c8, False)
# the spare parts room
wall(39, 4, BOX_O, BOX_W, BOX_O)
for x, y, t in [(37, 7, 0x2c0), (37, 6, 0x2c1), (43, 6, 0x2c0), (43, 7, 0x2c1), (42, 7, 0x2c0)]:
    on_floor(x, y, t)
# the buttons
for c, t in (('green', 0x22e), ('blue', 0x236)):
    for x, y in BUTTONS[c]:
        on_floor(x, y, t, False)
for c in BEAMS:
    for x, y in BEAMS[c]:
        assert [at(x, y + d) for d in (-2, -1, 0, 1)] == [0x21f, 0x227, 0x22f, 0x237], (c, x, y, [hex(at(x, y + d)) for d in (-2, -1, 0, 1)])

# --- from anywhere, with either colour's beams out, there is a way back to the stairs ---
walk = {(x, y) for y in range(H) for x in range(W) if m.cells[y * W + x] >> 10 & 3 == 0 and ((x, y) in floor or (x, y) == (STAIR, 26))}
button = {p: c for c, ps in BUTTONS.items() for p in ps}
beam = {(x, y + d): c for c, ps in BEAMS.items() for x, y in ps for d in (0, 1)}
def step(s):
    (x, y), off = s
    for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if n in walk and (n not in beam or beam[n] == off):
            yield n, button.get(n, off)
def reach(s):
    dist, todo = {s: 0}, [s]
    for s in todo:
        for n in step(s):
            if n not in dist:
                dist[n] = dist[s] + 1; todo.append(n)
    return dist
START = ((STAIR, 27), 'blue')   # as you come in the blue beams are out
back = {}
for x, y in walk:
    for off in ('green', 'blue'):
        if (x, y) in beam and beam[(x, y)] != off:
            continue
        back.setdefault(((x, y), off), [])
        for n in step(((x, y), off)):
            back.setdefault(n, []).append(((x, y), off))
ok, todo = {(((STAIR, 27)), o) for o in ('green', 'blue')}, [((STAIR, 27), o) for o in ('green', 'blue')]
while todo:
    for p in back.get(todo.pop(), []):
        if p not in ok:
            ok.add(p); todo.append(p)
assert not [s for s in back if s not in ok], ('no way out from', [s for s in back if s not in ok][:4])
seen = reach(START)
assert {p for p, _ in seen} == walk, ('never reached', sorted(walk - {p for p, _ in seen})[:6])
print('  generator hall:', min(d for (p, _), d in seen.items() if p == (30, 6)), 'steps from the stairs')

m.warp(STAIR, 26, 'asdal/underground', 1, dir='down')   # 0: up the ladder to 지하 발굴장
m.spawn = (STAIR, 28)
m.arena = 'power_plant'
# wild Pokemon, finds and wanderers keep off the beams' cells and the buttons
m.keep = {(x, y + d) for ps in BEAMS.values() for x, y in ps for d in (0, 1)} | set(button)
m.save()

# The beams (the corridor's four cells: wall cap, wall, both floor rows) and a pressed button: New Mauville's own lit metatiles minus the dark ones.
from PIL import Image  # noqa: E402
import mapkit  # noqa: E402
CHARS = os.path.join(mapkit.OUT, '..', 'town', 'chars')
LIT = {'green': (0x2b6, 0x2be, 0x2c6, 0x2ce), 'blue': (0x2b7, 0x2bf, 0x2c7, 0x2cf)}
OFF = (0x21f, 0x227, 0x22f, 0x237)
t = Map('asdal/_beam', 5, 4, NM, (0, 0), outdoor=False)
index = os.path.join(mapkit.OUT, 'asdal', 'index.json')
kept = open(index).read()
for y in range(4):
    for x, c in enumerate((LIT['green'][y], LIT['blue'][y], OFF[y], 0x24f, 0x210)):
        t.cells[y * 5 + x] = c
t.save()
im = Image.open(os.path.join(mapkit.OUT, 'asdal', '_beam_below.png')).convert('RGBA')
im.alpha_composite(Image.open(os.path.join(mapkit.OUT, 'asdal', '_beam_above.png')).convert('RGBA'))
def minus(cx, ref, w, h):
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for y in range(h):
        for x in range(w):
            if im.getpixel((cx * 16 + x, y)) != im.getpixel((ref * 16 + x, y)):
                out.putpixel((x, y), im.getpixel((cx * 16 + x, y)))
    return out
minus(0, 2, 16, 64).save(os.path.join(CHARS, 'nm_beam_green.png'))
minus(1, 2, 16, 64).save(os.path.join(CHARS, 'nm_beam_blue.png'))
im.crop((3 * 16, 0, 4 * 16, 16)).save(os.path.join(CHARS, 'nm_button.png'))
for f in ('_beam.json', '_beam_below.png', '_beam_above.png'):
    os.remove(os.path.join(mapkit.OUT, 'asdal', f))
open(index, 'w').write(kept)
mapkit._built.pop()
json.dump({'beams': BEAMS, 'buttons': BUTTONS, 'start': 'blue'}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'client', 'src', 'data', 'newmauville.json'), 'w'))
