"""Hand-drawn 아스달 buildings: 기와집 (tiled-roof hanok), 초가집 (thatched), 관아 (a hall for gyms, with a
name board), 신전 (an ancient stepped temple of sandstone), plus 돌담 (stone wall) and 기와 담장 pieces.
Drawn procedurally in a GBA-like palette so they sit next to the pokeemerald tiles.

build(kind, w, h) -> (image, door_x) ; the door is on the bottom row at tile door_x."""
from PIL import Image, ImageDraw

C = {
    'out': (36, 32, 40),
    'roof': (74, 84, 104), 'roof_l': (104, 116, 140), 'roof_d': (50, 56, 72), 'ridge': (40, 44, 56), 'tile_end': (130, 140, 160),
    'thatch': (196, 160, 88), 'thatch_l': (224, 196, 120), 'thatch_d': (150, 116, 60), 'rope': (120, 88, 48),
    'wood': (120, 72, 40), 'wood_l': (156, 100, 56), 'wood_d': (84, 48, 28), 'red': (168, 56, 44), 'red_d': (120, 36, 32), 'green': (64, 128, 104),
    'wall': (236, 228, 208), 'wall_d': (204, 194, 170), 'paper': (244, 236, 212), 'lattice': (132, 88, 52),
    'stone': (150, 146, 140), 'stone_l': (184, 180, 172), 'stone_d': (104, 100, 96),
    'sand': (214, 184, 128), 'sand_l': (236, 212, 160), 'sand_d': (168, 136, 88), 'gold': (232, 196, 88), 'gold_d': (176, 136, 48),
    'shadow': (0, 0, 0, 60), 'dark': (40, 32, 28), 'plaque': (52, 40, 32),
}


def _rect(d, x0, y0, x1, y1, col):
    d.rectangle([x0, y0, x1, y1], fill=col)


def _outline(img):
    """Dark 1px outline around the opaque shape (like the props)."""
    px = img.load()
    W, H = img.size
    out = img.copy()
    op = out.load()
    for y in range(H):
        for x in range(W):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < W and 0 <= yy < H and px[xx, yy][3] == 255:
                        op[x, y] = C['out'] + (255,)
                        break
    return out


def _walls(d, x0, x1, y0, y1, door_px, kind='hanok'):
    """Timber frame walls: posts, a beam, white plaster, lattice paper doors and windows, a stone footing."""
    _rect(d, x0, y0, x1, y1, C['wall'])
    _rect(d, x0, y1 - 3, x1, y1, C['stone'])
    for x in range(x0, x1, 6):
        _rect(d, x, y1 - 3, x + 4, y1 - 2, C['stone_l'])
    _rect(d, x0, y0, x1, y0 + 2, C['wood_d'])           # lintel beam
    step = 16
    posts = list(range(x0, x1 + 1, step))
    if posts[-1] != x1 - 2:
        posts.append(x1 - 2)
    for p in posts:
        _rect(d, p, y0, p + 2, y1 - 4, C['wood'])
        _rect(d, p, y0, p, y1 - 4, C['wood_l'])
    for a, b in zip(posts, posts[1:]):
        cx0, cx1 = a + 3, b - 1
        if cx1 - cx0 < 6:
            continue
        is_door = cx0 <= door_px + 8 <= cx1 + 3
        if is_door:   # 창호문: tall lattice double door
            _rect(d, cx0, y0 + 4, cx1, y1 - 4, C['lattice'])
            _rect(d, cx0 + 1, y0 + 5, cx1 - 1, y1 - 5, C['paper'])
            mid = (cx0 + cx1) // 2
            _rect(d, mid, y0 + 4, mid, y1 - 4, C['lattice'])
            for yy in range(y0 + 8, y1 - 5, 4):
                _rect(d, cx0 + 1, yy, cx1 - 1, yy, C['lattice'])
            for xx in (cx0 + 3, cx1 - 3):
                _rect(d, xx, y0 + 5, xx, y1 - 5, C['lattice'])
        else:         # 창: lattice window in plaster
            wy0, wy1 = y0 + 6, min(y1 - 8, y0 + 15)
            if wy1 - wy0 >= 5:
                _rect(d, cx0 + 1, wy0, cx1 - 1, wy1, C['lattice'])
                _rect(d, cx0 + 2, wy0 + 1, cx1 - 2, wy1 - 1, C['paper'])
                for xx in range(cx0 + 4, cx1 - 2, 3):
                    _rect(d, xx, wy0 + 1, xx, wy1 - 1, C['lattice'])
                _rect(d, cx0 + 2, (wy0 + wy1) // 2, cx1 - 2, (wy0 + wy1) // 2, C['lattice'])
            _rect(d, cx0, y1 - 7, cx1, y1 - 5, C['wall_d'])


def _tile_roof(d, x0, x1, y0, y1, ridge_inset):
    """기와 지붕: a trapezoid of grey tiles, eaves curving up at both ends, a dark ridge on top."""
    W = x1 - x0
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, y1 - y0)
        inset = int(ridge_inset * (1 - t) ** 1.3)
        lx, rx = x0 + inset, x1 - inset
        _rect(d, lx, y, rx, y, C['roof'])
        # tile furrows (골): lighter vertical lines
        for xx in range(lx + 2, rx - 1, 4):
            d.point((xx, y), fill=C['roof_l'])
        if (y - y0) % 5 == 4:
            _rect(d, lx, y, rx, y, C['roof_d'])
    # eaves: the curved, upturned ends (처마) and the row of round tile ends (막새)
    for k in range(5):
        _rect(d, x0 - 1 - k // 2, y1 - k, x0 + 2, y1 - k, C['roof'])
        _rect(d, x1 - 2, y1 - k, x1 + 1 + k // 2, y1 - k, C['roof'])
    for xx in range(x0, x1 + 1, 3):
        d.point((xx, y1), fill=C['tile_end'])
    _rect(d, x0, y1 + 1, x1, y1 + 1, C['roof_d'])
    # ridge (용마루) with raised ends
    rl, rr = x0 + ridge_inset - 2, x1 - ridge_inset + 2
    _rect(d, rl, y0 - 2, rr, y0, C['ridge'])
    _rect(d, rl - 2, y0 - 4, rl + 1, y0, C['ridge'])
    _rect(d, rr - 1, y0 - 4, rr + 2, y0, C['ridge'])
    _rect(d, rl + 2, y0 - 2, rr - 2, y0 - 2, C['roof_l'])
    return W


def _thatch_roof(d, x0, x1, y0, y1):
    """초가 지붕: a rounded straw roof tied with rope."""
    cx = (x0 + x1) / 2
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, y1 - y0)
        half = (x1 - x0) / 2 * (0.55 + 0.45 * (1 - (1 - t) ** 2))
        lx, rx = int(cx - half), int(cx + half)
        _rect(d, lx, y, rx, y, C['thatch'])
        for xx in range(lx, rx, 3):
            d.point((xx + (y % 2), y), fill=C['thatch_l'] if (xx + y) % 2 else C['thatch_d'])
    for k in range(3):
        yy = y0 + (y1 - y0) * (k + 1) // 4
        d.line([(x0 + 4, yy), (x1 - 4, yy)], fill=C['rope'])
    _rect(d, x0, y1, x1, y1 + 1, C['thatch_d'])


def build(kind, tw, th, door=None):
    """kind: 'giwa' | 'choga' | 'hall' | 'temple'. tw x th tiles. Door in the middle of the bottom row."""
    W, H = tw * 16, th * 16
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    door = tw // 2 if door is None else door
    door_px = door * 16
    if kind in ('giwa', 'hall', 'choga'):
        roof_h = int(H * (0.5 if kind != 'hall' else 0.52))
        wall_top = roof_h - 2
        # shadow under the eaves
        _rect(d, 3, wall_top, W - 4, wall_top + 3, (0, 0, 0, 0))
        _walls(d, 4, W - 5, wall_top, H - 1, door_px, kind)
        _rect(d, 4, wall_top + 3, W - 5, wall_top + 4, (150, 140, 120))
        if kind == 'choga':
            _thatch_roof(d, 1, W - 2, 3, roof_h)
        else:
            _tile_roof(d, 2, W - 3, 6, roof_h, max(6, W // 6))
        if kind == 'hall':   # 현판 (name board) under the eaves, and red-painted posts (단청)
            _rect(d, W // 2 - 10, roof_h - 9, W // 2 + 9, roof_h - 3, C['plaque'])
            _rect(d, W // 2 - 9, roof_h - 8, W // 2 + 8, roof_h - 4, C['gold_d'])
            for xx in range(W // 2 - 7, W // 2 + 7, 4):
                _rect(d, xx, roof_h - 7, xx + 1, roof_h - 5, C['plaque'])
            _rect(d, 4, wall_top + 1, W - 5, wall_top + 2, C['green'])
            for xx in range(6, W - 6, 6):
                d.point((xx, wall_top + 1), fill=C['red'])
    elif kind == 'temple':
        # 신전: a stepped sandstone platform (ziggurat), columns, a dark doorway, a gold sun disk.
        steps = 4
        for i in range(steps):
            y0 = H - (i + 1) * (H // (steps + 2))
            inset = i * (W // (steps * 3))
            _rect(d, inset, y0, W - 1 - inset, H - 1 - i * (H // (steps + 2)) + (H // (steps + 2)) - 1 if i else H - 1, C['sand'])
            _rect(d, inset, y0, W - 1 - inset, y0 + 1, C['sand_l'])
            for xx in range(inset + 3, W - inset - 3, 8):
                _rect(d, xx, y0 + 4, xx, y0 + H // (steps + 2) - 2, C['sand_d'])
        top = H - (steps + 1) * (H // (steps + 2))
        _rect(d, W // 4, top, W - 1 - W // 4, H - 6, C['sand'])
        for xx in range(W // 4 + 3, W - W // 4 - 3, 7):        # columns
            _rect(d, xx, top + 6, xx + 3, H - 8, C['sand_l'])
            _rect(d, xx + 3, top + 6, xx + 3, H - 8, C['sand_d'])
        _rect(d, W // 4 - 2, top, W - 1 - W // 4 + 2, top + 4, C['sand_d'])
        _rect(d, W // 2 - 5, top - 9, W // 2 + 4, top - 1, C['gold'])     # sun disk
        _rect(d, W // 2 - 3, top - 11, W // 2 + 2, top + 1, C['gold'])
        _rect(d, W // 2 - 2, top - 7, W // 2 + 1, top - 3, C['gold_d'])
        _rect(d, door_px + 2, H - 22, door_px + 13, H - 1, C['dark'])     # doorway
        _rect(d, door_px + 1, H - 24, door_px + 14, H - 22, C['sand_d'])
        _rect(d, 0, H - 2, W - 1, H - 1, C['sand_d'])
    return _outline(img), door


def wall_piece(kind):
    """A 16x16 wall tile: 'dol' (돌담: stacked field stones under a little tile cap) or 'giwa' (plaster + tiles)."""
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if kind == 'dol':
        _rect(d, 0, 4, 15, 15, C['stone_d'])
        stones = [(0, 5, 6, 9), (7, 5, 15, 8), (0, 10, 4, 15), (5, 9, 11, 15), (12, 9, 15, 15)]
        for x0, y0, x1, y1 in stones:
            _rect(d, x0 + 1, y0 + 1, x1 - 1, y1 - 1, C['stone'])
            _rect(d, x0 + 1, y0 + 1, x1 - 2, y0 + 1, C['stone_l'])
        _rect(d, 0, 1, 15, 4, C['roof'])
        for xx in range(0, 16, 3):
            d.point((xx, 4), fill=C['tile_end'])
    else:
        _rect(d, 0, 5, 15, 15, C['wall'])
        _rect(d, 0, 12, 15, 15, C['stone'])
        _rect(d, 0, 1, 15, 4, C['roof'])
        _rect(d, 0, 0, 15, 0, C['ridge'])
        for xx in range(0, 16, 3):
            d.point((xx, 4), fill=C['tile_end'])
    return img


if __name__ == '__main__':
    import sys
    sheet = Image.new('RGBA', (430, 130), (120, 176, 120, 255))
    x = 4
    for kind, w, h in (('giwa', 5, 4), ('choga', 4, 3), ('hall', 7, 5), ('temple', 8, 6)):
        im, _ = build(kind, w, h)
        sheet.alpha_composite(im, (x, 126 - im.height))
        x += im.width + 6
    for k in ('dol', 'giwa'):
        for i in range(3):
            sheet.alpha_composite(wall_piece(k), (x + i * 16, 110))
        x += 52
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])
