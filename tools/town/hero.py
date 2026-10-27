"""The two protagonists (남/여): clean the generated 8-direction sprite sheets in hero_src/ into game sheets.

Sources (green background, 8 rows x 3 frames): <g>_walk.webp, <g>_run.webp, and <g>_portrait.webp (white background).
Each frame is keyed out, trimmed, scaled so the character is ~28 game px tall at 2x detail (56 px), given a dark
edge, reduced to one shared palette per character and set in a 64x64 cell, feet on the bottom row, head centred.

Output client/public/town/chars/hero_<g>.png: 8 rows (DIRS) x 6 columns (stand, walk 1, walk 2, run 1-3), 64x64 each,
drawn at half size by the town engine; and client/public/portraits/hero_<g>.png (the trainer card portrait).
Run: python3 tools/town/hero.py
"""
import os
from collections import deque
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'hero_src')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
PORTRAITS = os.path.join(HERE, '..', '..', 'client', 'public', 'portraits')
DIRS = ['down', 'down_left', 'left', 'up_left', 'up', 'up_right', 'right', 'down_right']
CELL, BODY = 64, 56
OUTLINE = (34, 28, 40)
# Which source row shows which direction (None = mirror the opposite side). The sheets don't all agree.
ROWS = {
    'm_walk': [0, 1, 2, 3, 4, 5, 6, 7],
    'm_run': [0, 1, 2, ('mirror', 4), 3, 4, 5, 6],
    'f_walk': [0, 1, 2, 3, 4, 5, 6, 7],
    'f_run': [0, 1, 2, 3, 4, 5, 6, 7],
}


def key_green(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    bg = (g > 120) & (g - r > 45) & (g - b > 45)
    return ~bg


def bands(v, min_gap=6):
    out, s, gap = [], None, 0
    for i, x in enumerate(v):
        if x:
            if s is None:
                s = i
            gap = 0
        elif s is not None:
            gap += 1
            if gap >= min_gap:
                out.append((s, i - gap + 1))
                s, gap = None, 0
    if s is not None:
        out.append((s, len(v)))
    return [b for b in out if b[1] - b[0] > 40]


def biggest(mask):
    """Keep the largest connected blob plus anything big near it (drops specks and stray pixels)."""
    h, w = mask.shape
    lab = np.zeros((h, w), int)
    sizes = [0]
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not lab[y, x]:
                n = len(sizes)
                q = deque([(y, x)])
                lab[y, x] = n
                c = 0
                while q:
                    cy, cx = q.popleft()
                    c += 1
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        yy, xx = cy + dy, cx + dx
                        if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                            lab[yy, xx] = n
                            q.append((yy, xx))
                sizes.append(c)
    keep = [i for i, s in enumerate(sizes) if i and s >= max(200, max(sizes) * 0.02)]
    return np.isin(lab, keep)


def frames(name):
    """[[frame RGBA image, ...] per source row]."""
    im = Image.open(os.path.join(SRC, name + '.webp')).convert('RGB')
    a = np.asarray(im)
    fg = key_green(a)
    rows = bands(fg.sum(1) > 3, min_gap=2)
    out = []
    for y0, y1 in rows:
        cols = bands(fg[y0:y1].sum(0) > 2)
        row = []
        for x0, x1 in cols:
            m = biggest(fg[y0:y1, x0:x1])
            ys, xs = np.where(m)
            m = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            rgb = a[y0 + ys.min():y0 + ys.max() + 1, x0 + xs.min():x0 + xs.max() + 1].astype(int)
            # Green spill on the edges -> neutral.
            r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
            spill = g > np.maximum(r, b) + 20
            rgb[..., 1] = np.where(spill, np.maximum(r, b), g)
            rgb[~m] = OUTLINE
            rgba = np.dstack([rgb, m * 255]).astype(np.uint8)
            row.append(Image.fromarray(rgba, 'RGBA'))
        out.append(row)
    assert len(out) == 8 and all(len(r) == 3 for r in out), (name, [len(r) for r in out])
    return out


def shrink(fr, scale):
    w, h = max(1, round(fr.width * scale)), max(1, round(fr.height * scale))
    sm = fr.resize((w, h), Image.BOX)
    a = np.asarray(sm).copy()
    alpha = a[..., 3]
    a[..., 3] = np.where(alpha >= 110, 255, 0)
    # Pixels half on the edge read as outline: darken them toward the outline colour.
    edge = (alpha >= 110) & (alpha < 200)
    for c in range(3):
        a[..., c] = np.where(edge, (a[..., c].astype(int) * 0.35 + OUTLINE[c] * 0.65).astype(np.uint8), a[..., c])
    return Image.fromarray(a, 'RGBA')


def outline(img):
    """A 1px dark outline round the opaque shape where the source had none."""
    a = np.asarray(img).copy()
    op = a[..., 3] > 0
    ring = np.zeros_like(op)
    ring[1:] |= op[:-1]; ring[:-1] |= op[1:]; ring[:, 1:] |= op[:, :-1]; ring[:, :-1] |= op[:, 1:]
    ring &= ~op
    a[ring] = OUTLINE + (255,)
    return Image.fromarray(a, 'RGBA')


def place(fr):
    """Into a CELL x CELL cell: feet on the bottom row, the head (top 40%) centred."""
    a = np.asarray(fr)
    top = a[: max(1, int(fr.height * 0.4)), :, 3] > 0
    cx = np.where(top)[1].mean() if top.any() else fr.width / 2
    cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    x = int(round(CELL / 2 - cx))
    cell.alpha_composite(fr, (max(0, min(CELL - fr.width, x)) if fr.width <= CELL else 0, CELL - 1 - fr.height))
    return cell


def build(g):
    walk, run = frames(f'{g}_walk'), frames(f'{g}_run')
    sheet = Image.new('RGBA', (CELL * 6, CELL * 8), (0, 0, 0, 0))
    for src, cols, rows in ((walk, (0, 1, 2), ROWS[f'{g}_walk']), (run, (3, 4, 5), ROWS[f'{g}_run'])):
        # One scale per sheet, from its median frame height, so walk and run match.
        hs = sorted(f.height for r in src for f in r)
        scale = (BODY - 1) / hs[len(hs) // 2]
        for di, r in enumerate(rows):
            flip = isinstance(r, tuple)
            row = src[r[1] if flip else r]
            for k, col in enumerate(cols):
                fr = row[k]
                if flip:
                    fr = fr.transpose(Image.FLIP_LEFT_RIGHT)
                fr = outline(shrink(fr, scale))
                sheet.alpha_composite(place(fr), (col * CELL, di * CELL))
    # One palette for the whole character (keeps colours steady between frames).
    alpha = sheet.getchannel('A')
    q = sheet.convert('RGB').quantize(colors=64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA')
    q.putalpha(alpha)
    os.makedirs(OUT, exist_ok=True)
    q.save(os.path.join(OUT, f'hero_{g}.png'), optimize=True)
    print('hero', g, q.size)


def portrait(g):
    """Card portrait: white background flood-filled away from the edges, trimmed, max 512 px."""
    im = Image.open(os.path.join(SRC, f'{g}_portrait.webp')).convert('RGB')
    a = np.asarray(im).astype(int)
    white = (a.min(2) > 232)
    h, w = white.shape
    bg = np.zeros_like(white)
    q = deque([(y, x) for y in (0, h - 1) for x in range(w)] + [(y, x) for x in (0, w - 1) for y in range(h)])
    while q:
        y, x = q.popleft()
        if 0 <= y < h and 0 <= x < w and white[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    rgba = np.dstack([a, np.where(bg, 0, 255)]).astype(np.uint8)
    out = Image.fromarray(rgba, 'RGBA')
    out = out.crop(out.getbbox())
    out.thumbnail((512, 512), Image.LANCZOS)
    os.makedirs(PORTRAITS, exist_ok=True)
    out.save(os.path.join(PORTRAITS, f'hero_{g}.png'), optimize=True)
    print('portrait', g, out.size)


if __name__ == '__main__':
    for g in ('m', 'f'):
        build(g)
        portrait(g)
