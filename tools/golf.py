#!/usr/bin/env python3
"""찌리리공 골프 (client/src/game/games/golf.ts): the 27 holes, a golf ground of its own (owner's call, 2026-12: never views of the town's maps).

  python3 tools/golf.py [--sheet out.png]   ->  client/src/data/golf.json, client/public/golf/<course>_<n>.png

A hole = 26x16 cells painted from rectangles (`HOLES`): everything not painted is outside, and the white kerb runs by itself along every edge
between the two (half a cell thick, laid from Emerald's own kerb pieces, corner by corner), also round islands left open in the middle. The
ball's ground is kept per HALF cell, so it bounces off the kerb exactly where it is drawn. Each THEME says which Emerald pieces a ground is
laid with and what stands outside. Never our own drawings: every pixel is a piece of the game's tilesets.
Grounds: '.' the plain ground, ',' long grass, ':' sand, 'd' deep sand, 'm' marsh, '~' water / lava (swallows the ball), 'i' ice, '<>^v' arrow
plates (they push the ball), 'O' a rock (solid), 'g' the light green round a cup, ' ' outside.
After changing a hole: GOLFPAR=1 npx vitest run tests/golf.test.ts (a solver sets the pars), then GOLF_PAR in achievements.ts."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, 'region'), os.path.join(HERE, 'town')]
from PIL import Image, ImageDraw
import mapkit
from outdoor import POND, PATCH, DEEP, TREE_TOP, TREE_BOTTOM, TREE_IN, FLOWERS
ROOT = os.path.join(HERE, '..', 'client')
W, H = 26, 16
def mon(sp, *path, v=2.2, kick=0): return {'sp': sp, 'path': [list(p) for p in path], 'v': v, **({'kick': kick} if kick else {})}

# ---------------- pieces ----------------
class Tiles:
    """The metatiles of a tileset pair, as pictures."""
    cache = {}
    def __init__(self, of, primary=None):
        ts = mapkit.source(of)[3]
        ts = (primary or ts[0], ts[1])
        self.pt, self.pm, _, pp = mapkit.primary_of(ts[0]); st, self.sm, _, sp = mapkit.load_tileset('secondary', ts[1])
        NT, self.NM, NP = mapkit.primary_sizes(ts[0])
        self.tiles = self.pt[:NT] + [None] * max(0, NT - len(self.pt)) + st; self.pals = pp[:NP] + sp[NP:]; self.got = {}
    def __call__(self, i, top=False):
        """top: only the upper layer (a rock without its own ground)."""
        if (i, top) not in self.got:
            m = self.pm[i] if i < self.NM else self.sm[i - self.NM]
            im = Image.new('RGBA', (16, 16)); px = im.load()
            for k, e in enumerate(m[:8]):
                if top and k < 4: continue
                t = self.tiles[e & 1023] if (e & 1023) < len(self.tiles) else None
                if not t: continue
                pal = self.pals[(e >> 12) & 15]
                for y in range(8):
                    for x in range(8):
                        c = t[7 - y if e >> 11 & 1 else y][7 - x if e >> 10 & 1 else x]
                        if c: px[k % 2 * 8 + x, (k % 4) // 2 * 8 + y] = (*pal[c], 255)
            self.got[i, top] = im
        return self.got[i, top]
def tiles(of, primary=None):
    return Tiles.cache.setdefault((of, primary), None) or Tiles.cache.__setitem__((of, primary), Tiles(of, primary)) or Tiles.cache[of, primary]
GENERAL, SNOW, FORTREE, CAVE = ('Route118',), ('Route118', 'snow:gTileset_General'), ('Route120',), ('ShoalCave_LowTideIceRoom',)
LAVA, TRICK, MOSS, SKY = ('MtChimney',), ('Route110_TrickHousePuzzle1',), ('MossdeepCity_Gym',), ('SkyPillar_Top',)

def ring(P, x, y, inside, what):
    """n / s / w / e / corners of a shape whose cells are `inside`; the kerb never makes an edge (the ground runs on under it)."""
    f = lambda dx, dy: P(x + dx, y + dy) not in inside and P(x + dx, y + dy) != ' '
    N, S, L, R = f(0, -1), f(0, 1), f(-1, 0), f(1, 0)
    assert not (N and S) and not (L and R), f'{what} one cell wide at {x},{y}'
    return ('n' if N else 's' if S else '') + ('w' if L else 'e' if R else '')
def speck(x, y, n): return (x * 73856093 ^ y * 19349663) % n

def meadow(P, x, y, c, base=GENERAL):
    if c == ',': return base, 0x00d
    if c == '~': return base, {'': 0x0d1, 'nw': 0x0c8, 'n': 0x0c9, 'ne': 0x0ca, 'w': 0x0d0, 'e': 0x0d2, 'sw': 0x0d8, 's': 0x0d9, 'se': 0x0da}[ring(P, x, y, '~', 'water')]
    if c == ':': k = ring(P, x, y, ':', 'sand'); return base, PATCH[k] if k else 0x121
    if c == 'g': return base, {'': 0x1d9, 'nw': 0x1d0, 'n': 0x1d1, 'ne': 0x1d2, 'w': 0x1d8, 'e': 0x1da, 'sw': 0x1e0, 's': 0x1e1, 'se': 0x1e2}[ring(P, x, y, 'g', 'green')]
    return base, 0x001
BEACH = {'n': 0x11c, 's': 0x12c, 'w': 0x123, 'e': 0x125, 'nw': 0x11b, 'ne': 0x11d, 'sw': 0x12b, 'se': 0x12d}
def beach(P, x, y, c):
    if c == '~': return GENERAL, 0x170
    if c in 'O.' or c in '<>^v':
        wet = lambda dx, dy: P(x + dx, y + dy) == '~'
        k = ('n' if wet(0, -1) else 's' if wet(0, 1) else '') + ('w' if wet(-1, 0) else 'e' if wet(1, 0) else '')
        if k: return GENERAL, BEACH[k]
        for d, t in (((-1, -1), 0x13d), ((1, -1), 0x13e), ((-1, 1), 0x145), ((1, 1), 0x146)):
            if wet(*d): return GENERAL, t
    return GENERAL, 0x124
def desert(P, x, y, c):
    if c == 'd': return GENERAL, DEEP[ring(P, x, y, 'd', 'deep sand') or 'c']
    return GENERAL, 0x121
def volcano(P, x, y, c):
    if c == '~': return LAVA, {'': 0x2bd if speck(x, y, 4) else 0x333, 'nw': 0x32a, 'n': 0x32b, 'ne': 0x32c, 'w': 0x332, 'e': 0x334, 'sw': 0x33a, 's': 0x33b, 'se': 0x33c}[ring(P, x, y, '~', 'lava')]
    return LAVA, 0x271
MARSH = {'nw': 0x288, 'n': 0x289, 'ne': 0x28a, 'w': 0x290, '': 0x291, 'e': 0x292, 'sw': 0x298, 's': 0x299, 'se': 0x29a}
def marsh(P, x, y, c):
    if c == 'm': return FORTREE, MARSH[ring(P, x, y, 'm', 'marsh')]
    return meadow(P, x, y, c, FORTREE)
def ice(P, x, y, c):
    if c == 'i': return CAVE, 0x38d
    if c != 'i':
        for (dx, dy), t in (((0, 1), 0x387), ((0, -1), 0x38f), ((-1, 0), 0x38e), ((1, 0), 0x38c)):
            if P(x + dx, y + dy) == 'i': return CAVE, t
    return CAVE, 0x386 if speck(x, y, 7) == 0 else 0x385
def trick(P, x, y, c): return TRICK, 0x273
def space(P, x, y, c): return MOSS, (0x201, 0x202, 0x209, 0x20a)[speck(x, y, 4)]
def sky(P, x, y, c): return SKY, 0x234

# theme: ground, the arrow plates, the rocks, the outside: its ground and what stands there (wood = whole trees, two cells wide)
WHITE_ARROWS = lambda first: {'>': first, 'v': first + 1, '<': first + 2, '^': first + 3}
ORANGE, BLUE, RED, GREEN = (MOSS, WHITE_ARROWS(0x270)), (MOSS, WHITE_ARROWS(0x258)), (TRICK, WHITE_ARROWS(0x2b8)), (MOSS, WHITE_ARROWS(0x260))
THEMES = {
    'meadow': dict(ground=meadow, arrows=ORANGE, rock=(GENERAL, 0x0c5), out=(GENERAL, 0x001), wood=GENERAL, bits=[(GENERAL, f) for f in FLOWERS]),
    'beach': dict(ground=beach, arrows=BLUE, rock=(GENERAL, 0x0e2), out=(GENERAL, 0x170), bits=[(GENERAL, 0x18c)], rare=9),
    'desert': dict(ground=desert, arrows=RED, rock=(GENERAL, 0x0e2), out=(GENERAL, 0x251), bits=[(GENERAL, 0x251)]),
    'volcano': dict(ground=volcano, arrows=BLUE, rock=(GENERAL, 0x0e2), out=(LAVA, 0x271), ash=True, bits=[(LAVA, 0x271)]),
    'marsh': dict(ground=marsh, arrows=ORANGE, rock=(GENERAL, 0x0c5), out=(GENERAL, 0x001), wood=GENERAL, bits=[(GENERAL, 0x00d), (GENERAL, 0x015), (GENERAL, 0x004)]),
    'ice': dict(ground=ice, arrows=RED, rock=(CAVE, 0x37d), out=(CAVE, 0x385), bits=[(CAVE, 0x37d), (CAVE, 0x37e), (CAVE, 0x385)], rare=2),
    'trick': dict(ground=trick, arrows=RED, rock=(TRICK, 0x214), out=(TRICK, 0x26b), bits=[(TRICK, 0x26b)]),
    'space': dict(ground=space, arrows=BLUE, rock=(MOSS, 0x204), out=(MOSS, 0x208), bits=[(MOSS, 0x208)]),
    'sky': dict(ground=sky, arrows=GREEN, rock=(SKY, 0x20f), out=(SKY, 0x2c1), bits=[(SKY, 0x2c1)]),
}

# ---------------- the holes ----------------
# paint: (character, x0, y0, x1, y1), one over the other. tee / cup / Pokemon / Abra (x, y, x, y) / wind (x, y, w, h, push x, push y)
HOLES = [
 ('park', '초록 코스', [
  dict(name='첫 티샷', theme='meadow', tee=(4, 8), cup=(21, 8), paint=[('.', 2, 5, 23, 11), (':', 11, 5, 13, 7), (',', 15, 9, 17, 11)]),
  dict(name='숲을 꺾어서', theme='meadow', tee=(4, 4), cup=(20, 12), paint=[('.', 2, 2, 22, 6), ('.', 17, 7, 22, 13), (':', 17, 8, 18, 10), ('~', 9, 5, 12, 6)]),
  dict(name='두 갈래 다리', theme='meadow', tee=(4, 11), cup=(21, 4), paint=[('.', 2, 2, 23, 13), ('~', 10, 2, 13, 5), ('~', 10, 9, 13, 13), (',', 17, 9, 20, 11)], mons=[mon('psyduck', (11, 6), (11, 8), v=1.6)]),
  dict(name='화살표 언덕길', theme='meadow', tee=(3, 3), cup=(21, 13), paint=[('.', 2, 2, 23, 4), ('.', 20, 5, 23, 9), ('.', 2, 7, 23, 9), ('.', 2, 10, 5, 14), ('.', 2, 12, 23, 14), ('>', 10, 3, 12, 3), ('v', 22, 5, 22, 6), ('<', 11, 8, 13, 8), ('v', 3, 10, 3, 11), ('>', 9, 13, 10, 13)]),
  dict(name='연못 둘레길', theme='meadow', tee=(5, 12), cup=(20, 3), paint=[('.', 2, 1, 23, 14), ('~', 8, 5, 17, 10), (':', 8, 12, 11, 13), (',', 3, 5, 5, 7), (':', 14, 2, 15, 3)], mons=[mon('marill', (20, 11), (20, 7), v=2)]),
  dict(name='선착장 갈지자', theme='beach', tee=(3, 12), cup=(22, 11), paint=[('.', 2, 10, 9, 13), ('.', 7, 3, 9, 9), ('.', 10, 3, 17, 5), ('.', 15, 6, 17, 13), ('.', 18, 10, 23, 13)], mons=[mon('krabby', (11, 4), (14, 4), v=2)]),
  dict(name='파도 웅덩이', theme='beach', tee=(4, 4), cup=(21, 11), paint=[('.', 2, 2, 23, 13), ('~', 8, 4, 11, 6), ('~', 14, 8, 17, 11), ('~', 6, 10, 9, 11), ('O', 18, 4, 18, 5), ('O', 13, 3, 13, 3)], mons=[mon('wingull', (19, 7), (21, 7), v=2.4)]),
  dict(name='순간이동 섬', theme='beach', tee=(4, 8), cup=(21, 4), paint=[('.', 2, 3, 10, 12), ('.', 15, 2, 23, 13), ('O', 6, 6, 6, 9), ('O', 18, 3, 18, 6)], warps=[(9, 4, 16, 11), (9, 11, 20, 8)]),
  dict(name='소라 껍데기', theme='beach', tee=(3, 3), cup=(16, 8), paint=[('.', 1, 2, 24, 4), ('.', 21, 5, 24, 14), ('.', 2, 12, 24, 14), ('.', 2, 7, 5, 11), ('.', 2, 7, 18, 9), ('v', 23, 6, 23, 8), ('<', 15, 13, 17, 13)], mons=[mon('corsola', (9, 7), (9, 9), v=1.4)]),
 ]),
 ('trail', '모험 코스', [
  dict(name='모래 함정', theme='desert', tee=(3, 10), cup=(22, 5), paint=[('.', 1, 3, 24, 12), ('d', 7, 3, 10, 8), ('d', 14, 7, 18, 12), ('O', 12, 5, 12, 6), ('O', 20, 5, 20, 7), ('O', 11, 11, 11, 11)], mons=[mon('sandile', (12, 9), (12, 7), v=1.6)]),
  dict(name='모래바람 고개', theme='desert', tee=(4, 12), cup=(21, 12), paint=[('.', 2, 2, 7, 14), ('.', 2, 2, 23, 6), ('.', 18, 2, 23, 14), ('d', 18, 8, 20, 9)], wind=[(9, 2, 8, 5, -8, 0)], mons=[mon('trapinch', (22, 7), (22, 9), v=1.2)]),
  dict(name='돌기둥 숲', theme='desert', tee=(3, 8), cup=(22, 8), paint=[('.', 1, 2, 24, 13), *[('O', x, y, x, y) for x, y in ((7, 4), (7, 8), (7, 12), (11, 2), (11, 6), (11, 10), (15, 4), (15, 8), (15, 12), (19, 2), (19, 6), (19, 10))], ('d', 21, 11, 24, 13)], mons=[mon('claydol', (13, 5), (13, 11), v=2)]),
  dict(name='용암 다리', theme='volcano', tee=(3, 4), cup=(22, 8), paint=[('.', 1, 2, 24, 13), ('~', 7, 2, 11, 5), ('~', 7, 9, 11, 13), ('~', 15, 5, 18, 10)], mons=[mon('slugma', (13, 4), (13, 11), v=1.8)]),
  dict(name='분화구 고리', theme='volcano', tee=(4, 3), cup=(21, 12), paint=[('.', 2, 1, 23, 14), ('~', 7, 5, 18, 10), ('O', 11, 2, 11, 2), ('O', 14, 4, 14, 4), ('O', 10, 12, 10, 12), ('O', 14, 13, 14, 14)], mons=[mon('hitmonlee', (21, 5), kick=1.5), mon('torkoal', (4, 9), (4, 12), v=1)]),
  dict(name='화산 계단', theme='volcano', tee=(3, 3), cup=(22, 13), paint=[('.', 1, 2, 9, 4), ('.', 7, 2, 9, 8), ('.', 7, 6, 16, 8), ('.', 14, 6, 16, 12), ('.', 14, 10, 24, 14), ('v', 8, 5, 8, 5), ('v', 15, 9, 15, 9), ('~', 18, 10, 19, 11)], mons=[mon('numel', (12, 6), (12, 8), v=1.4)]),
  dict(name='늪지 징검다리', theme='marsh', tee=(3, 5), cup=(22, 11), paint=[('.', 1, 2, 24, 13), ('m', 6, 2, 9, 9), ('m', 13, 6, 17, 13), ('~', 10, 11, 11, 13), ('~', 14, 2, 17, 3), (',', 19, 5, 22, 7)], mons=[mon('croagunk', (11, 5), (11, 9), v=2)]),
  dict(name='울타리 미로', theme='marsh', tee=(3, 3), cup=(22, 4), paint=[('.', 1, 1, 24, 14), (' ', 6, 1, 6, 10), (' ', 11, 5, 11, 14), (' ', 16, 1, 16, 10), ('m', 7, 5, 8, 7), ('~', 14, 11, 15, 12), (',', 17, 6, 19, 8)], mons=[mon('stunfisk', (8, 12), (10, 12), v=1.2), mon('hitmonchan', (22, 9), kick=1.4)]),
  dict(name='늪 건너 화살표', theme='marsh', tee=(3, 12), cup=(21, 3), paint=[('.', 1, 9, 10, 14), ('.', 7, 1, 10, 8), ('.', 7, 1, 24, 5), ('.', 15, 9, 24, 14), ('.', 21, 6, 24, 8), ('.', 11, 12, 14, 14), ('m', 3, 9, 6, 10), ('^', 8, 7, 8, 9), ('>', 11, 13, 12, 13), ('^', 23, 9, 23, 11), ('m', 13, 1, 16, 3), ('~', 18, 12, 20, 13)], mons=[mon('quagsire', (18, 2), (18, 4), v=1.2)]),
 ]),
 ('master', '극한 코스', [
  dict(name='미끄럼 연습', theme='ice', tee=(3, 8), cup=(22, 5), paint=[('.', 1, 3, 5, 12), ('i', 6, 3, 18, 12), ('.', 19, 3, 24, 12), ('O', 11, 5, 11, 5), ('O', 14, 9, 14, 9), ('O', 9, 10, 9, 10)], mons=[mon('bergmite', (16, 4), (16, 11), v=1.8)]),
  dict(name='얼음 당구대', theme='ice', tee=(3, 12), cup=(21, 3), paint=[('i', 2, 2, 23, 13), ('.', 2, 11, 5, 13), ('.', 20, 2, 23, 5), (' ', 9, 6, 10, 10), (' ', 15, 2, 16, 7), (' ', 15, 11, 16, 13)], mons=[mon('cubchoo', (13, 4), (13, 11), v=2)]),
  dict(name='빙글빙글 얼음길', theme='ice', tee=(3, 2), cup=(12, 8), paint=[('i', 1, 1, 24, 4), ('i', 21, 1, 24, 14), ('i', 1, 11, 24, 14), ('i', 1, 6, 4, 14), ('i', 1, 6, 15, 9), ('.', 1, 1, 4, 4), ('.', 10, 6, 15, 9), ('.', 21, 11, 24, 14)], mons=[mon('hitmontop', (13, 13), kick=1.4), mon('spheal', (12, 2), (18, 2), v=2.4)]),
  dict(name='화살표 저택', theme='trick', tee=(3, 8), cup=(22, 8), paint=[('.', 1, 1, 24, 14), ('^', 8, 6, 8, 9), ('v', 12, 3, 12, 6), ('^', 16, 9, 16, 12), ('<', 19, 7, 19, 8), (' ', 10, 9, 10, 14), (' ', 14, 1, 14, 6), ('O', 20, 5, 20, 6), ('O', 20, 9, 20, 10)]),
  dict(name='네 개의 방', theme='trick', tee=(3, 3), cup=(22, 12), paint=[('.', 1, 1, 11, 6), ('.', 14, 1, 24, 6), ('.', 1, 9, 11, 14), ('.', 14, 9, 24, 14), ('O', 6, 3, 6, 4), ('O', 18, 11, 18, 13), ('v', 17, 2, 17, 3), ('>', 5, 12, 6, 12)], warps=[(10, 2, 2, 10), (10, 13, 23, 2), (15, 5, 15, 13)], mons=[mon('mimejr', (20, 2), (20, 5), v=1.8)]),
  dict(name='우주 정거장', theme='space', tee=(3, 13), cup=(22, 2), paint=[('.', 1, 11, 24, 14), ('.', 21, 7, 24, 14), ('.', 1, 6, 24, 9), ('.', 1, 1, 4, 9), ('.', 1, 1, 24, 4), ('>', 10, 12, 14, 12), ('^', 22, 9, 22, 10), ('<', 13, 7, 16, 7), ('^', 3, 4, 3, 5), ('>', 9, 2, 11, 2), ('O', 8, 13, 8, 13), ('O', 18, 11, 18, 11)], mons=[mon('elgyem', (18, 1), (18, 4), v=2.2), mon('beldum', (9, 6), (9, 9), v=2)]),
  dict(name='구름 위 돌밭', theme='sky', tee=(3, 4), cup=(22, 11), paint=[('.', 1, 2, 24, 13), *[('O', x, y, x, y) for x, y in ((7, 3), (6, 7), (9, 10), (10, 5), (17, 4), (18, 8), (19, 12), (20, 6))]], wind=[(12, 2, 5, 12, 0, 9)], mons=[mon('altaria', (14, 12), (14, 8), v=1.6)]),
  dict(name='맞바람 활주로', theme='sky', tee=(3, 8), cup=(23, 8), paint=[('.', 1, 5, 24, 11), ('>', 7, 6, 7, 6), ('>', 12, 10, 12, 10), ('>', 17, 6, 17, 6), ('O', 10, 8, 10, 8), ('O', 15, 8, 15, 8), ('O', 20, 7, 20, 9)], wind=[(5, 5, 15, 7, -9, 0)], mons=[mon('swablu', (22, 6), (22, 10), v=3)]),
  dict(name='정상 결전', theme='sky', tee=(3, 13), cup=(12, 8), paint=[('.', 1, 10, 5, 14), ('.', 1, 1, 4, 14), ('.', 1, 1, 24, 4), ('.', 21, 1, 24, 14), ('.', 8, 11, 24, 14), ('.', 8, 6, 11, 14), ('.', 8, 6, 18, 9), ('^', 2, 8, 2, 9), ('>', 8, 2, 9, 2), ('v', 22, 6, 22, 7), ('<', 18, 12, 19, 12), ('O', 14, 1, 14, 2), ('O', 14, 12, 14, 12)], wind=[(12, 1, 7, 4, 0, 6)], mons=[mon('hitmonlee', (23, 10), kick=1.5), mon('drampa', (16, 6), (16, 9), v=1.4)]),
 ]),
]

# ---------------- drawing ----------------
def wood(P, free):
    """Cells of whole trees: pairs of columns (even, odd) free over at least two rows."""
    T = set()
    for x in range(0, W, 2):
        run = []
        for y in range(H + 1):
            if y < H and free(x, y) and free(x + 1, y): run.append(y); continue
            if len(run) >= 2: T |= {(x + i, r) for r in run for i in (0, 1)}
            run = []
    return T
def draw(h):
    th = THEMES[h['theme']]; g = [[' '] * W for _ in range(H)]
    for c, x0, y0, x1, y1 in h['paint']:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): g[y][x] = c
    if h['theme'] in ('meadow', 'marsh'):   # the green round the cup
        cx, cy = h['cup']
        for y in range(cy - 1, cy + 2):
            for x in range(cx - 1, cx + 2):
                if g[y][x] == '.': g[y][x] = 'g'
        around = [g[y][x] for y in range(cy - 1, cy + 2) for x in range(cx - 1, cx + 2)]
        assert set(around) <= {'g', ' '}, (h['name'], 'something stands on the green', around)
    P = lambda x, y: g[y][x] if 0 <= x < W and 0 <= y < H else ' '
    im = Image.new('RGBA', (W * 16, H * 16)); put = lambda src, x, y: im.alpha_composite(tiles(*src[0])(src[1]), (x * 16, y * 16))
    near = lambda x, y: any(P(x + dx, y + dy) != ' ' for dx in (-1, 0, 1) for dy in (-1, 0, 1))
    trees = wood(P, lambda x, y: P(x, y) == ' ' and not near(x, y)) if th.get('wood') else set()
    for y in range(H):
        for x in range(W):
            c = P(x, y)
            if c == ' ':
                put(th['out'], x, y)
                if near(x, y): continue
                if (x, y) in trees:
                    up, dn = (x, y - 1) not in trees, (x, y + 1) not in trees   # whole trees, also at the picture's edge
                    put((th['wood'], (TREE_TOP if up else TREE_BOTTOM if dn else TREE_IN)[x % 2]), x, y)
                elif th.get('ash') and speck(x, y // 5, 3): pass
                elif speck(x, y, th.get('rare', 3)) == 0: put(th['bits'][speck(x + 5, y, len(th['bits']))], x, y)
            else:
                put(th['ground'](P, x, y, c), x, y)
                if c == 'O': im.alpha_composite(tiles(*th['rock'][0])(th['rock'][1], th['ground'] is not ice), (x * 16, y * 16))
                elif c in '<>^v': put((th['arrows'][0], th['arrows'][1][c]), x, y)
    if th.get('ash'):   # ash trees: one cell wide, three rows tall
        for x in range(W):
            for y in range(0, H - 2, 4):
                yy = y + speck(x, y, 2)
                if speck(x * 3, y, 5) < 2 and all(yy + i < H and P(x, yy + i) == ' ' and not near(x, yy + i) for i in range(3)):
                    for i, t in enumerate((0x2c4, 0x2cd, 0x2cc)): put((LAVA, t), x, yy + i)
    # the kerb: half cells outside that touch the ground, each from the matching quarter of Emerald's kerb pieces
    K = tiles(*GENERAL); X = lambda x, y: P(x // 2, y // 2) != ' '
    quarter = lambda t, qx, qy: K(t).crop((qx * 8, qy * 8, qx * 8 + 8, qy * 8 + 8))
    solid = [[' '] * (W * 2) for _ in range(H * 2)]
    for y in range(H * 2):
        for x in range(W * 2):
            if X(x, y): c = P(x // 2, y // 2); solid[y][x] = '#' if c == 'O' else '.' if c == 'g' else c; continue
            solid[y][x] = '#'
            if not any(X(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)): continue
            n, s, w, e = X(x, y - 1), X(x, y + 1), X(x - 1, y), X(x + 1, y)
            if (n or s) and (w or e): t = (0x3d, 0, 0) if n and w else (0x3f, 1, 0) if n else (0x4d, 0, 1) if w else (0x4f, 1, 1)
            elif n or s: t = (0x3e, x % 2, 0) if y % 2 == 0 else (0x4e, x % 2, 1)
            elif w or e: t = (0x45, 0, y % 2) if x % 2 == 0 else (0x47, 1, y % 2)
            else: t = (0x3d, 0, 0) if X(x + 1, y + 1) else (0x3f, 1, 0) if X(x - 1, y + 1) else (0x4d, 0, 1) if X(x + 1, y - 1) else (0x4f, 1, 1)
            im.alpha_composite(quarter(*t), (x * 8, y * 8))
    return g, [''.join(r) for r in solid], im

def check(h, g):
    at = lambda x, y: g[y][x]
    for what in ('tee', 'cup'): assert at(*h[what]) not in ' ~O', (h['name'], what)
    for m in h.get('mons', []):
        (ax, ay), (bx, by) = m['path'][0], m['path'][-1]
        for y in range(min(ay, by), max(ay, by) + 1):
            for x in range(min(ax, bx), max(ax, bx) + 1): assert at(x, y) not in ' O~', (h['name'], m['sp'], x, y, at(x, y))
    for w in h.get('warps', []): assert at(*w[:2]) not in ' ~O' and at(*w[2:]) not in ' ~O', (h['name'], w)

def build():
    path = os.path.join(ROOT, 'src', 'data', 'golf.json'); pics = os.path.join(ROOT, 'public', 'golf'); os.makedirs(pics, exist_ok=True)
    pars = {(c['id'], h['name']): h.get('par') for c in json.load(open(path)) for h in c['holes']} if os.path.exists(path) else {}
    out, sheets, size = [], [], 0
    for cid, cname, holes in HOLES:
        hs = []
        for i, h in enumerate(holes):
            g, rows, im = draw(h); check(h, g)
            pic = f'{cid}_{i + 1}'; f = os.path.join(pics, pic + '.png'); im.convert('RGB').quantize(255, dither=0).save(f, optimize=True); size += os.path.getsize(f)
            hs.append({'name': h['name'], 'pic': pic, 'theme': h['theme'], 'tee': list(h['tee']), 'cup': list(h['cup']), 'rows': rows,
                       **{k: h[k] for k in ('mons', 'warps', 'wind') if h.get(k)}, **({'par': pars[cid, h['name']]} if pars.get((cid, h['name'])) else {})})
            sheets.append((h, im))
        out.append({'id': cid, 'name': cname, 'holes': hs})
    json.dump(out, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(os.path.getsize(path), 'bytes of data,', size, 'bytes of pictures')
    return sheets

if __name__ == '__main__':
    sheets = build()
    if '--sheet' in sys.argv:
        cols = 3; S = Image.new('RGB', (W * 16 * cols, H * 16 * ((len(sheets) + cols - 1) // cols)))
        for i, (h, v) in enumerate(sheets):
            v = v.copy(); d = ImageDraw.Draw(v); C = lambda p: (p[0] * 16 + 8, p[1] * 16 + 8)
            for r in h.get('wind', []): d.rectangle([r[0] * 16, r[1] * 16, (r[0] + r[2]) * 16, (r[1] + r[3]) * 16], outline=(255, 255, 255))
            for m in h.get('mons', []): d.line([C(p) for p in m['path']] * 2, fill=(255, 0, 255), width=2); a = C(m['path'][0]); d.ellipse([a[0] - 6, a[1] - 6, a[0] + 6, a[1] + 6], outline=(255, 0, 255), width=2)
            for w in h.get('warps', []): d.line([C(w[:2]), C(w[2:])], fill=(255, 255, 0))
            t, c = C(h['tee']), C(h['cup']); d.ellipse([t[0] - 5, t[1] - 5, t[0] + 5, t[1] + 5], fill=(255, 60, 60)); d.ellipse([c[0] - 5, c[1] - 5, c[0] + 5, c[1] + 5], fill=(0, 0, 0), outline=(255, 255, 0))
            d.text((4, 2), str(i + 1), fill=(255, 255, 0)); S.paste(v.convert('RGB'), (i % cols * W * 16, i // cols * H * 16))
        S.save(sys.argv[sys.argv.index('--sheet') + 1])
