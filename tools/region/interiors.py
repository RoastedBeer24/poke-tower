"""Hand-drawn hanok rooms: 장판 (oiled-paper) or 마루 (wood) floors, 한지 walls between timber posts, lattice
windows, and furniture (자개장, 반닫이, 병풍, 소반, 이불장, 책장, 서안, 혼천의, 부뚜막, 항아리, 진열장...).

room_image(w, h, floor, windows, doors, decor) -> the whole room as one image (w*16 x h*16).
The room: rows 0-1 are the back wall, columns 0 and w-1 and row h-1 the frame; doors are gaps in the bottom row.
FURN[name] = (draw(), tiles wide, tiles tall, solid rows from the bottom)."""
from PIL import Image, ImageDraw
from buildings import C, _outline

T = 16
F = {
    'frame': (52, 34, 24), 'frame_l': (86, 56, 36), 'void': (20, 16, 16),
    'jp': (218, 172, 98), 'jp_l': (232, 192, 120), 'jp_d': (190, 144, 76), 'jp_s': (176, 130, 66),
    'maru': (176, 116, 64), 'maru_l': (198, 138, 82), 'maru_d': (140, 88, 46), 'maru_s': (110, 66, 34),
    'hanji': (240, 230, 206), 'hanji_d': (214, 202, 176), 'post': (120, 76, 42), 'post_l': (154, 102, 60), 'post_d': (84, 52, 30),
    'lacq': (44, 30, 30), 'lacq_l': (70, 50, 46), 'nacre': (172, 220, 214), 'nacre2': (230, 196, 230),
    'brass': (214, 174, 70), 'brass_d': (150, 112, 40), 'ink': (60, 60, 64), 'silk': (236, 224, 190), 'silk_d': (200, 186, 150),
    'red': (160, 54, 42), 'red_d': (110, 34, 28), 'blue': (60, 82, 132), 'blue_l': (96, 120, 170), 'blue_d': (40, 54, 92), 'red_l': (196, 84, 66), 'green': (70, 120, 84),
    'pine': (54, 96, 64), 'clay': (128, 84, 56), 'clay_l': (164, 112, 74), 'clay_d': (92, 58, 40),
    'iron': (62, 62, 66), 'iron_l': (100, 100, 106), 'fire': (232, 120, 48), 'glass': (180, 214, 220), 'glass_d': (120, 160, 170),
    'bronze': (110, 140, 112), 'bronze_l': (150, 180, 146), 'bronze_d': (70, 96, 74), 'white': (248, 244, 232),
}


def R(d, x0, y0, x1, y1, col):
    d.rectangle([x0, y0, x1, y1], fill=col)


# --- room shell ---
def room_image(w, h, floor='jangpan', windows=(), doors=(), decor=(), wall='hanji'):
    """windows: wall bays (tile x) that get a lattice window; doors: bottom-row tile xs left open;
    decor: (name, x, y) floor/wall pieces drawn into the room (rugs, cushions, scrolls)."""
    im = Image.new('RGBA', (w * T, h * T), F['void'] + (255,))
    d = ImageDraw.Draw(im)
    x0, x1 = T, (w - 1) * T - 1
    fy0, fy1 = 2 * T, (h - 1) * T - 1
    # Floor.
    if floor == 'jangpan':
        R(d, x0, fy0, x1, fy1, F['jp'])
        for ty in range(2, h - 1):
            for tx in range(1, w - 1):
                px, py = tx * T, ty * T
                if (tx * 7 + ty * 3) % 5 == 0:
                    R(d, px + 3, py + 4, px + 9, py + 5, F['jp_l'])
                R(d, px, py + T - 1, px + T - 1, py + T - 1, F['jp_d'])
                R(d, px + T - 1, py, px + T - 1, py + T - 1, F['jp_d'])
    else:
        R(d, x0, fy0, x1, fy1, F['maru'])
        for ty in range(2, h - 1):
            for k in range(2):
                py = ty * T + k * 8
                R(d, x0, py, x1, py, F['maru_d'])
                R(d, x0, py + 1, x1, py + 1, F['maru_l'])
                off = (ty * 2 + k) % 3 * 16
                for sx in range(x0 + off, x1, 48):
                    R(d, sx, py, sx, py + 7, F['maru_s'])
    # Back wall: beam, 한지 between posts, a rail, 머름 panels at the foot.
    R(d, x0, 0, x1, 2 * T - 1, F['hanji'])
    R(d, x0, 0, x1, 4, F['post_d'])
    R(d, x0, 5, x1, 6, F['post'])
    R(d, x0, 16, x1, 17, F['post'])
    R(d, x0, 25, x1, 31, F['post'])
    R(d, x0, 25, x1, 25, F['post_l'])
    for bx in range(1, w - 2, 2):
        R(d, bx * T + 4, 27, bx * T + 27, 29, F['post_d'])
    for px in range(T, (w - 1) * T, 3 * T):
        R(d, px, 5, px + 2, 31, F['post_l'])
        R(d, px + 2, 5, px + 3, 31, F['post_d'])
    R(d, x1 - 3, 5, x1, 31, F['post_l'])
    if wall == 'stone':   # a quarried rock face instead of paper walls
        R(d, x0, 0, x1, 2 * T - 1, (70, 64, 60))
        for by in range(0, 2 * T, 8):
            off = (by // 8) % 2 * 8
            for bx in range(x0 - off, x1, 16):
                R(d, max(x0, bx + 1), by + 1, min(x1, bx + 14), by + 6, (108, 100, 94))
                R(d, max(x0, bx + 1), by + 1, min(x1, bx + 14), by + 1, (132, 124, 116))
        R(d, x0, 0, x1, 3, F['post_d']); R(d, x0, 26, x1, 31, F['post']); R(d, x0, 26, x1, 26, F['post_l'])
    for wx in windows:
        wl, wr = wx * T + 2, wx * T + 2 * T - 3
        R(d, wl, 7, wr, 23, F['post'])
        R(d, wl + 1, 8, wr - 1, 22, F['hanji'])
        for xx in range(wl + 4, wr - 1, 4):
            R(d, xx, 8, xx, 22, F['post'])
        for yy in (12, 17):
            R(d, wl + 1, yy, wr - 1, yy, F['post'])
        R(d, wl + 2, 9, wr - 2, 10, (255, 250, 236))  # daylight through the paper
    # Shadow under the wall.
    sh = Image.new('RGBA', (x1 - x0 + 1, 4), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rectangle([0, 0, sh.width, 1], fill=(0, 0, 0, 50))
    ImageDraw.Draw(sh).rectangle([0, 2, sh.width, 3], fill=(0, 0, 0, 24))
    im.alpha_composite(sh, (x0, fy0))
    # Frame: sides and the front sill, with door gaps (a stone step + threshold).
    for x in (0, (w - 1) * T):
        R(d, x, 0, x + T - 1, h * T - 1, F['frame'])
        R(d, x + (T - 3 if x == 0 else 0), 0, x + (T - 1 if x == 0 else 2), h * T - 1, F['frame_l'])
    R(d, 0, (h - 1) * T, w * T - 1, h * T - 1, F['frame'])
    R(d, 0, (h - 1) * T, w * T - 1, (h - 1) * T + 2, F['frame_l'])
    for dx in doors:
        px, py = dx * T, (h - 1) * T
        R(d, px, py, px + T - 1, py + T - 1, F['jp_s'] if floor == 'jangpan' else F['maru_s'])
        R(d, px + 1, py + 6, px + T - 2, py + T - 1, C['stone'])
        R(d, px + 1, py + 6, px + T - 2, py + 7, C['stone_l'])
    for name, x, y in decor:
        DECOR[name](d, im, x * T, y * T)
    return im


def paint(im, kind, x, y, below=None):
    """Repaint one floor tile: 'stone' (박석 flagstones), 'dais' (dressed stone), 'water', 'deck' (a plank bridge;
    below = what is under its south edge, for the shadow), 'lotus' (water with a lotus pad)."""
    d = ImageDraw.Draw(im)
    px, py = x * T, y * T
    if kind in ('stone', 'dais'):
        # 박석: big irregular flagstones laid on a 2x2-tile pattern, each stone its own shade.
        mortar = (112, 104, 96) if kind == 'stone' else (150, 140, 124)
        shades = [(150, 144, 134), (162, 154, 142), (140, 134, 126), (170, 162, 148)] if kind == 'stone' else \
            [(204, 194, 174), (214, 204, 184), (196, 186, 166), (222, 212, 194)]
        R(d, px, py, px + 15, py + 15, mortar)
        q = (x % 2, y % 2)
        stones = {  # rectangles inside a 32x32 block, (x0, y0, x1, y1)
            (0, 0): [(1, 1, 13, 10), (15, 1, 15, 15), (1, 12, 9, 15), (11, 12, 15, 15)],
            (1, 0): [(0, 1, 6, 15), (8, 1, 14, 8), (8, 10, 14, 15)],
            (0, 1): [(1, 0, 9, 5), (11, 0, 15, 7), (1, 7, 7, 14), (9, 9, 15, 14)],
            (1, 1): [(0, 0, 6, 7), (0, 9, 6, 14), (8, 0, 14, 14)],
        }[q]
        for i, (a0, b0, a1, b1) in enumerate(stones):
            col = shades[(x * 3 + y * 5 + i * 7) % 4]
            R(d, px + a0, py + b0, px + a1, py + b1, col)
            R(d, px + a0, py + b0, px + a1, py + b0, tuple(min(255, c + 18) for c in col))
            R(d, px + a0, py + b1, px + a1, py + b1, tuple(c - 16 for c in col))
    elif kind in ('water', 'lotus'):
        R(d, px, py, px + 15, py + 15, (56, 112, 152))
        v = (x * 7 + y * 5) % 3
        R(d, px + 2 + v * 3, py + 4 + v, px + 7 + v * 3, py + 4 + v, (96, 152, 192))
        R(d, px + 8 - v, py + 11 - v, px + 12 - v, py + 11 - v, (96, 152, 192))
        if kind == 'lotus':
            d.ellipse([px + 2, py + 3, px + 13, py + 12], fill=(64, 132, 80))
            R(d, px + 7, py + 3, px + 8, py + 7, (56, 112, 152))
            R(d, px + 9, py + 5, px + 11, py + 7, (236, 150, 176)); R(d, px + 10, py + 4, px + 10, py + 4, (250, 210, 220))
    elif kind == 'deck':
        R(d, px, py, px + 15, py + 15, F['maru'])
        for k in range(0, 16, 4):
            R(d, px, py + k, px + 15, py + k, F['maru_d'])
            R(d, px, py + k + 1, px + 15, py + k + 1, F['maru_l'])
        R(d, px + (y % 2) * 8 + 3, py + 1, px + (y % 2) * 8 + 3, py + 15, F['maru_s'])
        if below in ('water', 'lotus'):
            R(d, px, py + 13, px + 15, py + 15, F['maru_s'])
    return im


# --- decor drawn into the room (no collision) ---
def _rug(d, im, x, y, w=3, h=2, col='red'):
    R(d, x + 2, y + 2, x + w * T - 3, y + h * T - 3, F[col + '_d'])
    R(d, x + 4, y + 4, x + w * T - 5, y + h * T - 5, F[col])
    R(d, x + 6, y + 6, x + w * T - 7, y + h * T - 7, F[col + '_d'])
    R(d, x + 7, y + 7, x + w * T - 8, y + h * T - 8, F[col])


def _cushion(d, im, x, y, col='blue'):
    R(d, x + 2, y + 4, x + 13, y + 14, F['ink'])
    R(d, x + 3, y + 4, x + 12, y + 13, F[col])
    R(d, x + 5, y + 6, x + 10, y + 11, F[col + '_l'] if col + '_l' in F else F['silk'])
    R(d, x + 7, y + 8, x + 8, y + 9, F['red'])


def _scroll(d, im, x, y, kind='pine'):
    """족자 on the back wall (y = wall row 0)."""
    R(d, x + 4, y + 6, x + 11, y + 24, F['silk_d'])
    R(d, x + 5, y + 8, x + 10, y + 22, F['silk'])
    R(d, x + 3, y + 6, x + 12, y + 7, F['post_d'])
    R(d, x + 3, y + 23, x + 12, y + 24, F['post_d'])
    if kind == 'pine':
        R(d, x + 7, y + 12, x + 7, y + 21, F['ink'])
        R(d, x + 5, y + 12, x + 9, y + 13, F['pine'])
        R(d, x + 6, y + 15, x + 10, y + 16, F['pine'])
    elif kind == 'tower':   # the dream tower
        for i, yy in enumerate(range(y + 10, y + 21, 2)):
            R(d, x + 7 - i // 2, yy, x + 8 + i // 2, yy + 1, F['ink'])
        R(d, x + 7, y + 9, x + 8, y + 9, F['red'])
    else:                   # calligraphy
        for yy in range(y + 10, y + 21, 3):
            R(d, x + 6, yy, x + 9, yy + 1, F['ink'])


def _map(d, im, x, y):
    """A wide old map of 아스달 on the wall (2 tiles)."""
    R(d, x + 2, y + 7, x + 29, y + 23, F['silk_d'])
    R(d, x + 3, y + 8, x + 28, y + 22, F['silk'])
    for px, py in ((8, 18), (12, 14), (19, 15), (24, 11), (22, 19)):
        R(d, x + px, y + py, x + px + 1, y + py + 1, F['red'])
    R(d, x + 8, y + 17, x + 24, y + 17, F['jp_s'])
    R(d, x + 24, y + 10, x + 24, y + 17, F['jp_s'])
    R(d, x + 4, y + 20, x + 14, y + 21, F['blue'])


def _clock(d, im, x, y):
    R(d, x + 4, y + 7, x + 11, y + 18, F['post_d'])
    R(d, x + 5, y + 8, x + 10, y + 13, F['white'])
    R(d, x + 7, y + 9, x + 7, y + 11, F['ink']); R(d, x + 8, y + 11, x + 9, y + 11, F['ink'])
    R(d, x + 7, y + 15, x + 8, y + 17, F['brass'])


def _yo(d, im, x, y):
    """요와 이불: bedding laid out on the floor (2x1), a pillow at the head."""
    R(d, x + 1, y + 2, x + 30, y + 14, F['silk_d'])
    R(d, x + 9, y + 3, x + 29, y + 13, F['red'])
    R(d, x + 9, y + 3, x + 12, y + 13, F['white'])
    for xx in range(x + 15, x + 28, 5):
        R(d, xx, y + 6, xx + 1, y + 7, F['brass'])
    R(d, x + 2, y + 4, x + 7, y + 12, F['blue']); R(d, x + 2, y + 4, x + 3, y + 12, F['blue_l'])


DECOR = {
    'yo': _yo,
    'rug': _rug, 'rug_blue': lambda d, im, x, y: _rug(d, im, x, y, col='blue'),
    'rug_big': lambda d, im, x, y: _rug(d, im, x, y, w=5, h=3),
    'cushion': _cushion, 'cushion_red': lambda d, im, x, y: _cushion(d, im, x, y, 'red'),
    'scroll': _scroll, 'scroll_tower': lambda d, im, x, y: _scroll(d, im, x, y, 'tower'),
    'scroll_text': lambda d, im, x, y: _scroll(d, im, x, y, 'text'),
    'map': _map, 'clock': _clock,
}


# --- furniture (solid) ---
def _canvas(tw, th):
    im = Image.new('RGBA', (tw * T, th * T), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def _foot_shadow(d, x0, x1, y):
    d.rectangle([x0, y, x1, y + 1], fill=(0, 0, 0, 60))


def jagaejang():
    """자개장: black lacquer wardrobe inlaid with mother-of-pearl cranes and clouds."""
    im, d = _canvas(2, 2)
    R(d, 1, 2, 30, 29, F['lacq'])
    R(d, 2, 3, 29, 4, F['lacq_l'])
    R(d, 15, 5, 16, 27, F['ink'])
    for (px, py, c) in ((5, 8, 'nacre'), (8, 7, 'nacre2'), (10, 10, 'nacre'), (20, 9, 'nacre2'), (23, 7, 'nacre'),
                        (25, 12, 'nacre'), (6, 18, 'nacre2'), (9, 21, 'nacre'), (21, 19, 'nacre'), (24, 22, 'nacre2')):
        R(d, px, py, px + 2, py, F[c]); R(d, px + 1, py + 1, px + 1, py + 1, F[c])
    R(d, 12, 14, 13, 17, F['brass']); R(d, 18, 14, 19, 17, F['brass'])
    R(d, 2, 28, 4, 31, F['lacq']); R(d, 27, 28, 29, 31, F['lacq'])
    return _outline(im)


def bandaji():
    """반닫이: a wooden chest with a hinged front and brass fittings; a folded quilt on top."""
    im, d = _canvas(2, 2)
    R(d, 3, 4, 28, 13, F['blue']); R(d, 3, 4, 28, 5, F['blue_l'])
    R(d, 5, 9, 26, 10, F['silk'])
    R(d, 1, 14, 30, 29, F['post']); R(d, 1, 14, 30, 15, F['post_l'])
    R(d, 3, 17, 28, 18, F['post_d'])
    for px in (4, 25):
        R(d, px, 19, px + 2, 27, F['brass'])
    R(d, 13, 20, 18, 25, F['brass']); R(d, 15, 22, 16, 23, F['brass_d'])
    R(d, 2, 29, 4, 31, F['post_d']); R(d, 27, 29, 29, 31, F['post_d'])
    return _outline(im)


def byeongpung():
    """병풍: an eight-panel folding screen of pines and a mountain."""
    im, d = _canvas(3, 2)
    for i in range(6):
        x0 = 1 + i * 8
        R(d, x0, 2, x0 + 7, 29, F['red_d'])
        R(d, x0 + 1, 3, x0 + 6, 28, F['silk'])
    for i in range(10):   # a long mountain ridge across the panels
        R(d, 4 + i * 4, 18 - abs(5 - i) * 2 + 4, 6 + i * 4, 22, (170, 170, 170))
    for x in (8, 30, 38):
        R(d, x, 12, x, 26, F['ink'])
        R(d, x - 3, 13, x + 3, 14, F['pine']); R(d, x - 2, 17, x + 2, 18, F['pine'])
    R(d, 22, 7, 24, 9, F['red'])   # the sun
    _foot_shadow(d, 2, 46, 30)
    return _outline(im)


def soban():
    """소반: a small round table with a tea set."""
    im, d = _canvas(1, 1)
    R(d, 1, 6, 14, 9, F['red_d']); R(d, 2, 5, 13, 6, F['red'])
    R(d, 3, 10, 4, 14, F['red_d']); R(d, 11, 10, 12, 14, F['red_d'])
    R(d, 4, 2, 7, 5, F['white']); R(d, 5, 3, 6, 3, F['blue'])
    R(d, 9, 3, 11, 5, F['white'])
    return _outline(im)


def table():
    """두리반: a long low table with bowls (2x1)."""
    im, d = _canvas(2, 1)
    R(d, 1, 4, 30, 9, F['post']); R(d, 1, 4, 30, 5, F['post_l'])
    R(d, 3, 10, 5, 14, F['post_d']); R(d, 26, 10, 28, 14, F['post_d'])
    for px in (5, 13, 21):
        R(d, px, 1, px + 4, 4, F['white']); R(d, px + 1, 2, px + 3, 2, F['jp'])
    return _outline(im)


def ijuljang():
    """이불장: stacked bedding (yo, quilts) on a low stand."""
    im, d = _canvas(2, 2)
    cols = ('red', 'blue', 'green', 'silk', 'red')
    for i, c in enumerate(cols):
        y = 4 + i * 4
        R(d, 3, y, 28, y + 3, F[c]); R(d, 3, y, 28, y, F['white'] if c != 'silk' else F['silk_d'])
    R(d, 1, 24, 30, 29, F['post']); R(d, 1, 24, 30, 25, F['post_l'])
    R(d, 2, 29, 4, 31, F['post_d']); R(d, 27, 29, 29, 31, F['post_d'])
    return _outline(im)


def bookcase():
    """책장 / 사방탁자: shelves of bound books and scroll cases."""
    im, d = _canvas(2, 2)
    R(d, 1, 1, 30, 30, F['post']); R(d, 3, 3, 28, 28, F['post_d'])
    for sy in (3, 12, 21):
        R(d, 3, sy + 7, 28, sy + 8, F['post'])
        x = 4
        i = sy
        while x < 27:
            bw = 2 + (i % 3)
            col = ('blue', 'silk_d', 'red_d', 'jp_s', 'green')[i % 5]
            R(d, x, sy + 1, min(27, x + bw - 1), sy + 6, F[col])
            x += bw + 1
            i += 1
    return _outline(im)


def seoan():
    """서안: a low writing desk with a book, brush and inkstone."""
    im, d = _canvas(2, 1)
    R(d, 1, 5, 30, 9, F['post']); R(d, 1, 5, 30, 5, F['post_l'])
    R(d, 2, 10, 4, 14, F['post_d']); R(d, 27, 10, 29, 14, F['post_d'])
    R(d, 4, 1, 13, 4, F['silk']); R(d, 8, 1, 8, 4, F['silk_d'])
    R(d, 17, 2, 21, 4, F['ink']); R(d, 24, 1, 24, 4, F['post_d'])
    return _outline(im)


def pcdesk():
    """A plain modern desk with a PC on it — the one thing in the room from this century."""
    im, d = _canvas(2, 2)
    R(d, 7, 6, 24, 18, F['iron']); R(d, 9, 8, 22, 16, F['glass_d']); R(d, 10, 9, 15, 10, F['glass'])
    R(d, 14, 19, 17, 20, F['iron'])
    R(d, 1, 21, 30, 25, F['post']); R(d, 1, 21, 30, 21, F['post_l'])
    R(d, 2, 26, 4, 31, F['post_d']); R(d, 27, 26, 29, 31, F['post_d'])
    R(d, 6, 22, 14, 23, F['iron_l'])
    return _outline(im)


def honcheonui():
    """혼천의: a brass armillary sphere on a stand (the lab's centerpiece)."""
    im, d = _canvas(2, 2)
    cx, cy = 16, 13
    d.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], outline=F['brass'], width=2)
    d.ellipse([cx - 11, cy - 4, cx + 11, cy + 4], outline=F['brass_d'], width=1)
    d.ellipse([cx - 4, cy - 11, cx + 4, cy + 11], outline=F['brass_d'], width=1)
    d.line([cx - 9, cy + 7, cx + 9, cy - 7], fill=F['brass'], width=1)
    R(d, cx - 2, cy - 2, cx + 1, cy + 1, F['blue_l'])
    R(d, cx - 1, cy + 12, cx + 1, cy + 24, F['brass_d'])
    R(d, cx - 8, 25, cx + 8, 29, F['post']); R(d, cx - 8, 25, cx + 8, 25, F['post_l'])
    return _outline(im)


def machine():
    """A research analyzer: brass and glass, a mirror-shaped lens and dials."""
    im, d = _canvas(2, 2)
    R(d, 2, 6, 29, 29, F['iron']); R(d, 2, 6, 29, 7, F['iron_l'])
    d.ellipse([6, 9, 17, 20], fill=F['bronze_d']); d.ellipse([8, 11, 15, 18], fill=F['glass'])
    for i, px in enumerate((20, 24)):
        R(d, px, 10, px + 2, 12, F['brass']); R(d, px, 15, px + 2, 17, (90, 200, 120) if i else F['fire'])
    R(d, 5, 23, 26, 26, F['iron_l']); R(d, 7, 24, 14, 25, F['glass_d'])
    return _outline(im)


def buttumak():
    """부뚜막: a clay stove with a black iron cauldron, fire glowing in the mouth."""
    im, d = _canvas(2, 2)
    R(d, 1, 10, 30, 29, F['clay']); R(d, 1, 10, 30, 11, F['clay_l'])
    d.ellipse([7, 3, 24, 13], fill=F['iron']); d.ellipse([9, 4, 22, 9], fill=F['iron_l'])
    R(d, 14, 1, 17, 3, F['iron'])
    R(d, 9, 20, 22, 28, F['clay_d']); R(d, 11, 23, 20, 28, F['fire']); R(d, 13, 25, 18, 28, (250, 200, 90))
    return _outline(im)


def hangari():
    """장독: two earthen jars."""
    im, d = _canvas(1, 1)
    d.ellipse([0, 3, 9, 15], fill=F['clay_d']); d.ellipse([1, 4, 8, 13], fill=F['clay'])
    R(d, 2, 2, 7, 4, F['clay_d'])
    d.ellipse([7, 6, 15, 15], fill=F['clay_d']); d.ellipse([8, 7, 14, 13], fill=F['clay'])
    R(d, 9, 5, 13, 7, F['clay_d'])
    R(d, 3, 6, 4, 8, F['clay_l']); R(d, 10, 8, 10, 9, F['clay_l'])
    return _outline(im)


def hwabun():
    """분재: a potted pine."""
    im, d = _canvas(1, 1)
    R(d, 3, 10, 12, 14, F['blue']); R(d, 3, 10, 12, 10, F['blue_l'])
    R(d, 7, 5, 8, 10, F['post_d'])
    R(d, 2, 3, 9, 5, F['pine']); R(d, 7, 1, 13, 3, F['pine']); R(d, 3, 6, 7, 7, F['green'])
    return _outline(im)


def deungjan():
    """등잔: a standing oil lamp (2 tiles tall, only the base is solid)."""
    im, d = _canvas(1, 2)
    R(d, 7, 8, 8, 27, F['post_d'])
    R(d, 4, 6, 11, 8, F['brass']); R(d, 7, 2, 8, 5, F['fire']); R(d, 7, 4, 8, 5, (250, 220, 120))
    R(d, 3, 27, 12, 30, F['post'])
    return _outline(im)


def case(item):
    """진열장: a glass case on a plinth holding an artifact."""
    def f():
        im, d = _canvas(2, 2)
        R(d, 1, 20, 30, 30, F['post']); R(d, 1, 20, 30, 21, F['post_l'])
        R(d, 3, 4, 28, 19, F['glass_d']); R(d, 4, 5, 27, 19, F['glass'])
        R(d, 4, 5, 6, 19, (220, 240, 244))
        if item == 'mirror':
            d.ellipse([10, 7, 21, 18], fill=F['bronze_d']); d.ellipse([12, 9, 19, 16], fill=F['bronze'])
            R(d, 15, 9, 16, 16, F['bronze_l']); R(d, 10, 12, 15, 13, F['glass'])   # broken: half missing
        elif item == 'sword':
            R(d, 9, 12, 24, 13, F['bronze_l']); R(d, 7, 11, 9, 14, F['bronze_d']); R(d, 4, 12, 7, 13, F['post_d'])
        elif item == 'pot':
            d.ellipse([10, 8, 21, 19], fill=F['clay']); R(d, 12, 7, 19, 9, F['clay_d'])
            for yy in (12, 15):
                R(d, 11, yy, 20, yy, F['clay_d'])
        elif item == 'bell':
            R(d, 11, 8, 20, 18, F['bronze']); R(d, 14, 6, 17, 8, F['bronze_d']); R(d, 11, 16, 20, 18, F['bronze_d'])
        else:  # 'tablet': a clay tablet with wedge script
            R(d, 9, 8, 22, 18, F['clay_l'])
            for yy in (10, 13, 16):
                for xx in range(11, 21, 3):
                    R(d, xx, yy, xx + 1, yy, F['clay_d'])
        return _outline(im)
    return f


def stairs_up():
    """A steep wooden stair against the back wall, going up (1x2; the top tile is the warp)."""
    im, d = _canvas(1, 2)
    R(d, 0, 0, 15, 31, F['post_d'])
    for i, y in enumerate(range(2, 30, 4)):
        R(d, 1, y, 14, y + 2, F['post_l'] if i % 2 else F['post'])
    R(d, 0, 0, 1, 31, F['post']); R(d, 14, 0, 15, 31, F['post'])
    return im


def stairs_down():
    """A stair going down through the floor (1x1, the warp)."""
    im, d = _canvas(1, 1)
    R(d, 0, 0, 15, 15, F['void'])
    for i, y in enumerate(range(1, 15, 4)):
        R(d, 2, y, 13, y + 1, F['post'] if i % 2 else F['post_d'])
    R(d, 0, 0, 1, 15, F['post']); R(d, 14, 0, 15, 15, F['post'])
    return im


def counter():
    """A long wooden counter (3x1), e.g. the museum's front desk."""
    im, d = _canvas(3, 1)
    R(d, 0, 2, 47, 14, F['post']); R(d, 0, 2, 47, 4, F['post_l'])
    R(d, 2, 6, 45, 6, F['post_d'])
    return _outline(im)


def jangdok():
    """A bigger 장독대 cluster for kitchens (2x1)."""
    im, d = _canvas(2, 1)
    im.alpha_composite(hangari(), (0, 0)); im.alpha_composite(hangari(), (16, 0))
    return im


def nets():
    """Fishing nets and a coil of rope hung on a frame (2x2), for the boatman's house."""
    im, d = _canvas(2, 2)
    R(d, 2, 2, 3, 29, F['post']); R(d, 28, 2, 29, 29, F['post']); R(d, 2, 2, 29, 3, F['post'])
    for x in range(5, 27, 3):
        R(d, x, 4, x, 22, F['silk_d'])
    for y in range(6, 22, 3):
        R(d, 4, y, 27, y, F['silk_d'])
    d.ellipse([9, 22, 22, 30], outline=F['jp_s'], width=2)
    return _outline(im)


def tools_rack():
    """A stonemason's chisels and mallets on a rack (2x2)."""
    im, d = _canvas(2, 2)
    R(d, 1, 6, 30, 8, F['post']); R(d, 1, 24, 30, 29, F['post'])
    for i, x in enumerate(range(4, 28, 5)):
        R(d, x, 9, x + 1, 20, F['iron_l'] if i % 2 else F['post_l'])
        R(d, x - 1, 9, x + 2, 11, F['iron'])
    R(d, 6, 20, 25, 23, C['stone']); R(d, 6, 20, 25, 20, C['stone_l'])
    return _outline(im)


def boulder():
    im, d = _canvas(1, 1)
    d.ellipse([1, 3, 14, 15], fill=C['stone_d']); d.ellipse([2, 3, 13, 12], fill=C['stone'])
    R(d, 4, 5, 7, 6, C['stone_l']); R(d, 9, 9, 11, 9, C['stone_d'])
    return _outline(im)


def rock_big():
    im, d = _canvas(2, 2)
    d.polygon([(2, 30), (4, 12), (12, 3), (22, 5), (29, 14), (30, 30)], fill=C['stone_d'])
    d.polygon([(4, 27), (6, 13), (12, 6), (21, 7), (27, 15), (27, 26)], fill=C['stone'])
    d.line([(9, 10), (14, 7), (20, 9)], fill=C['stone_l'], width=2)
    d.line([(16, 14), (13, 22)], fill=C['stone_d'], width=1)
    return _outline(im)


def brazier():
    """화로대: an iron fire bowl on a tripod (1x2)."""
    im, d = _canvas(1, 2)
    R(d, 3, 18, 4, 30, F['iron']); R(d, 11, 18, 12, 30, F['iron']); R(d, 7, 18, 8, 29, F['iron_l'])
    R(d, 1, 14, 14, 18, F['iron']); R(d, 2, 14, 13, 14, F['iron_l'])
    d.polygon([(3, 14), (5, 7), (7, 10), (8, 3), (10, 9), (12, 6), (12, 14)], fill=F['fire'])
    d.polygon([(5, 14), (7, 9), (8, 12), (10, 10), (10, 14)], fill=(250, 210, 100))
    return _outline(im)


def pillar():
    """A red 기둥 on a stone base (1x2)."""
    im, d = _canvas(1, 2)
    R(d, 4, 0, 11, 26, F['red']); R(d, 4, 0, 5, 26, F['red_l']); R(d, 10, 0, 11, 26, F['red_d'])
    R(d, 3, 0, 12, 2, F['green'])
    R(d, 2, 26, 13, 31, C['stone']); R(d, 2, 26, 13, 27, C['stone_l'])
    return _outline(im)


FURN = {
    'boulder': (boulder, 1, 1, 1), 'rock_big': (rock_big, 2, 2, 2), 'brazier': (brazier, 1, 2, 1), 'pillar': (pillar, 1, 2, 1),
    'jagaejang': (jagaejang, 2, 2, 1), 'bandaji': (bandaji, 2, 2, 1), 'byeongpung': (byeongpung, 3, 2, 1),
    'soban': (soban, 1, 1, 1), 'table': (table, 2, 1, 1), 'ijuljang': (ijuljang, 2, 2, 1), 'bookcase': (bookcase, 2, 2, 1),
    'seoan': (seoan, 2, 1, 1), 'pcdesk': (pcdesk, 2, 2, 1), 'honcheonui': (honcheonui, 2, 2, 1), 'machine': (machine, 2, 2, 1),
    'buttumak': (buttumak, 2, 2, 1), 'hangari': (hangari, 1, 1, 1), 'jangdok': (jangdok, 2, 1, 1), 'hwabun': (hwabun, 1, 1, 1),
    'deungjan': (deungjan, 1, 2, 1), 'counter': (counter, 3, 1, 1), 'nets': (nets, 2, 2, 1), 'tools': (tools_rack, 2, 2, 1),
    'case_mirror': (case('mirror'), 2, 2, 1), 'case_sword': (case('sword'), 2, 2, 1), 'case_pot': (case('pot'), 2, 2, 1),
    'case_bell': (case('bell'), 2, 2, 1), 'case_tablet': (case('tablet'), 2, 2, 1),
    'stairs_up': (stairs_up, 1, 2, 0), 'stairs_down': (stairs_down, 1, 1, 0),
}
_cache = {}


def furniture(name):
    if name not in _cache:
        f, tw, th, solid = FURN[name]
        _cache[name] = (f(), tw, th, solid)
    return _cache[name]
