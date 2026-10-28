"""The two protagonists (남/여): clean the generated 8-direction sprite sheets in hero_src/ into game sheets.

Sources (green background, 8 rows x 3 frames): <g>_walk.webp, <g>_run.webp, and <g>_portrait.webp (white background).
Each frame is keyed out and trimmed; then, like hand-made pixel art rather than a blurred thumbnail: colours a little
brighter, the whole character reduced to one 16-colour palette (median cut over every frame), and each game pixel
takes the colour most of its source block has (no blended in-between colours; a mode filter that also smoothed thin
details away blurred the faces). Then a dark edge, and a 32x32 cell (27 px tall, a little over the HGSS people in
town), feet on the bottom row, head centred.
Only the 4 straight directions are used (like every other person in town).

Output client/public/town/chars/hero_<g>.png: 4 rows (DIRS) x 6 columns (stand, walk 1, walk 2, run 1-3), 32x32 each;
and client/public/portraits/hero_<g>.png (the trainer card portrait).
Run: python3 tools/town/hero.py
"""
import os
from collections import deque
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'hero_src')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
PORTRAITS = os.path.join(HERE, '..', '..', 'client', 'public', 'portraits')
DIRS = ['down', 'left', 'up', 'right']
RES = 2          # the field sheet is drawn at twice the pixel density of the map (64x64 frames shown in 32x32)
CELL, BODY = 32 * RES, 27 * RES
COLOURS = 24
OUTLINE = (34, 28, 40)
# Which source row shows which direction (None = mirror the opposite side). The sheets don't all agree.
ROWS = {   # source rows: down, down-left, left, up-left, up, up-right, right, down-right (m_run lacks a straight up: 3)
    'm_walk': [0, 2, 4, 6],
    'm_run': [0, 2, 3, 5],
    'f_walk': [0, 2, 4, 6],
    'f_run': [0, 2, 4, 6],
}


def key_green(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    # Only the chroma green: the art itself has greenish shading (a glove in shadow) that must stay.
    bg = (g > 150) & (g - np.maximum(r, b) > 90)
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
    sm = fr.resize((w, h), Image.LANCZOS)
    a = np.asarray(sm).copy()
    a[..., 3] = np.where(a[..., 3] >= 110, 255, 0)
    return Image.fromarray(a, 'RGBA')


def brighten(f):
    rgb, a = f.convert('RGB'), f.getchannel('A')
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(rgb).enhance(1.12)).enhance(1.05)   # gently: brighter blew the white hat out
    rgb.putalpha(a)
    return rgb


def palette_of(frames, n=COLOURS, method=Image.Quantize.MEDIANCUT):
    """One palette for a character: median cut over (a sample of) every opaque pixel of every frame."""
    px = np.concatenate([np.asarray(f)[np.asarray(f)[..., 3] > 0][:, :3][::7] for row in frames for f in row])
    q = Image.fromarray(px.reshape(1, -1, 3).astype(np.uint8), 'RGB').quantize(colors=n, method=method, dither=Image.Dither.NONE)
    return np.array(q.getpalette()[:n * 3], float).reshape(n, 3)


def pixelate(fr, scale, pal, smooth=1):
    """Shrink a big frame to game pixels: palette indices (optionally a mode filter of size `smooth`), then the
    commonest index of each block (a block counts as drawn when 45% of it is)."""
    a = np.asarray(fr)
    idx = (((a[..., :3].astype(float)[:, :, None, :] - pal[None, None]) ** 2).sum(-1)).argmin(-1).astype(np.uint8)
    idx[a[..., 3] == 0] = 255
    if smooth > 1:
        idx = np.asarray(Image.fromarray(idx, 'L').filter(ImageFilter.ModeFilter(smooth)))
    H, W = idx.shape
    w, h = max(1, round(W * scale)), max(1, round(H * scale))
    out = np.full((h, w), 255, np.uint8)
    for y in range(h):
        y0 = int(y / scale); y1 = max(y0 + 1, int((y + 1) / scale))
        for x in range(w):
            x0 = int(x / scale); x1 = max(x0 + 1, int((x + 1) / scale))
            blk = idx[y0:y1, x0:x1].ravel()
            if (blk != 255).mean() < 0.45:
                continue
            vals, cnt = np.unique(blk[blk != 255], return_counts=True)
            out[y, x] = vals[cnt.argmax()]
    res = np.zeros((h, w, 4), np.uint8)
    m = out != 255
    res[m, :3] = pal[out[m]]
    res[m, 3] = 255
    return Image.fromarray(res, 'RGBA')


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


def legs_under(top, step, hip=0.70):
    """`top`'s figure above the hip line (a share of its height from the head down), `step`'s legs below it,
    lined up on the hip: the step's lower part is moved so its hips sit under the top's."""
    a, b = np.asarray(top).copy(), np.asarray(step)
    ys = np.where(a[..., 3].any(1))[0]
    if not len(ys):
        return step
    y0, y1 = ys.min(), ys.max()
    cut = int(y0 + (y1 - y0) * hip)
    def mid(m, row):
        xs = np.where(m[row, :, 3] > 0)[0]
        return xs.mean() if len(xs) else m.shape[1] / 2
    dx = int(round(mid(a, cut) - mid(b, cut)))
    low = np.zeros_like(a)
    low[cut:] = np.roll(b[cut:], dx, axis=1)
    out = a.copy()
    out[cut:] = 0
    m = low[..., 3] > 0
    out[m] = low[m]
    return Image.fromarray(out, 'RGBA')


def build(g):
    walk, run = frames(f'{g}_walk'), frames(f'{g}_run')
    walk, run = [[brighten(f) for f in r] for r in walk], [[brighten(f) for f in r] for r in run]
    pal = palette_of(walk + run)
    sheet = Image.new('RGBA', (CELL * 6, CELL * len(DIRS)), (0, 0, 0, 0))
    for src, cols, rows in ((walk, (0, 1, 2), ROWS[f'{g}_walk']), (run, (3, 4, 5), ROWS[f'{g}_run'])):
        # One scale per sheet, from its median frame height, so walk and run match.
        hs = sorted(f.height for r in src for f in r)
        scale = (BODY - 1) / hs[len(hs) // 2]
        for di, r in enumerate(rows):
            for k, col in enumerate(cols):
                fr = pixelate(src[r][k], scale, pal)
                padded = Image.new('RGBA', (fr.width + 2 * RES, fr.height + 2 * RES))
                padded.paste(fr, (RES, RES))
                fr = padded   # room for the edge (it was clipped at the frame's bounding box)
                for _ in range(RES):   # the dark edge is one map pixel wide
                    fr = outline(fr)
                sheet.alpha_composite(place(fr), (col * CELL, di * CELL))
    # The generated frames are each drawn afresh, so hat, face and arms change from frame to frame and the
    # whole figure seemed to jump at every step. Keep one upper body per direction (the standing frame for
    # walking, the first run frame for running) and take only the legs from each step.
    for di in range(len(DIRS)):
        for base, cols in ((0, (1, 2)), (3, (4, 5))):
            top = sheet.crop((base * CELL, di * CELL, (base + 1) * CELL, (di + 1) * CELL))
            for col in cols:
                step = sheet.crop((col * CELL, di * CELL, (col + 1) * CELL, (di + 1) * CELL))
                sheet.paste(legs_under(top, step), (col * CELL, di * CELL))
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, f'hero_{g}.png'), optimize=True)
    print('hero', g, sheet.size)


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
    # A soft edge (a hard 0/255 cut looked ragged once scaled down), kept at a good size.
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.9))
    out = im.copy()
    out.putalpha(alpha)
    out = out.crop(out.getbbox())
    full = out.copy()
    full.thumbnail((900, 900), Image.LANCZOS)
    os.makedirs(PORTRAITS, exist_ok=True)
    full.save(os.path.join(PORTRAITS, f'hero_{g}.png'), optimize=True)
    # The bust for small places (avatars, the dialogue box): a square from the hat down to the shoulders.
    m = np.asarray(out)[..., 3] > 0
    ys = np.where(m.any(1))[0]
    top = ys.min()
    head = m[top: top + out.height // 3]
    xs = np.where(head.any(0))[0]
    side = int(min(out.width, (xs.max() - xs.min()) * 1.15))
    cx = (xs.min() + xs.max()) // 2
    box = (max(0, cx - side // 2), top, max(0, cx - side // 2) + side, top + side)
    sq = Image.new('RGBA', (side, side))
    sq.alpha_composite(out.crop(box))
    sq.resize((320, 320), Image.LANCZOS).save(os.path.join(PORTRAITS, f'hero_{g}_bust.png'), optimize=True)
    print('portrait', g, full.size)


def strip(name, n):
    """The n frames of a one-row sheet, left to right (each trimmed, RGBA). Frames may touch (an arm reaching into
    the next one), so each blob goes to the frame its centre falls in."""
    a = np.asarray(Image.open(os.path.join(SRC, name + '.webp')).convert('RGB'))
    fg = key_green(a)
    H, W = fg.shape
    lab = np.zeros((H, W), int)
    blobs = []
    for y in range(0, H):
        for x in np.where(fg[y] & (lab[y] == 0))[0]:
            if lab[y, x]:
                continue
            k = len(blobs) + 1
            q = deque([(y, x)]); lab[y, x] = k; pts = []
            while q:
                cy, cx = q.popleft(); pts.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    yy, xx = cy + dy, cx + dx
                    if 0 <= yy < H and 0 <= xx < W and fg[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = k; q.append((yy, xx))
            ys = np.array([p[0] for p in pts]); xs = np.array([p[1] for p in pts])
            blobs.append((k, len(pts), xs.mean()))
    big = max(b[1] for b in blobs)
    out = []
    for i in range(n):
        keep = [k for k, size, cx in blobs if size >= big * 0.01 and i * W / n <= cx < (i + 1) * W / n]
        m = np.isin(lab, keep)
        ys, xs = np.where(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        m = m[y0:y1, x0:x1]
        rgb = a[y0:y1, x0:x1].astype(int)
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        rgb[..., 1] = np.where(g > np.maximum(r, b) + 20, np.maximum(r, b), g)
        rgb[~m] = OUTLINE
        out.append(Image.fromarray(np.dstack([rgb, m * 255]).astype(np.uint8), 'RGBA'))
    return out


def battle(g):
    """Battle art, in the PokeRogue atlas format the game already draws trainers with (client/public/trainers/):
    hero_<g> (front, idle loop), hero_<g>_ball / hero_<g>_point (single poses, for cut-ins), and
    hero_<g>_back.png: the 5-frame Poke Ball throw seen from behind (a strip, played at the start of a battle)."""
    out = os.path.join(HERE, '..', '..', 'client', 'public', 'trainers')
    os.makedirs(out, exist_ok=True)

    def head_x(f):
        a = np.asarray(f)
        top = a[: max(1, int(f.height * 0.3)), :, 3] > 0
        return np.where(top)[1].mean() if top.any() else f.width / 2

    def fit(frames):
        """A cell wide enough that every frame fits with its head on the centre line (no clamping, no sliding)."""
        return int(max(2 * max(head_x(f), f.width - head_x(f)) for f in frames)) + 4

    def cell(f, w, h):
        c = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        c.alpha_composite(f, (int(round(w / 2 - head_x(f))), h - f.height))
        return c

    front = strip(f'{g}_front', 4)
    back = strip(f'{g}_back', 5)
    # Same treatment as the field sheets: one palette for the character, block-majority shrink (no blended pixels).
    pal = palette_of([front, back], 64, Image.Quantize.FASTOCTREE)   # octree keeps small colours (the hat's duck, skin)
    scale = 79 / max(f.height for f in front)
    front = [outline(pixelate(f, scale, pal)) for f in front]
    W, H = fit(front), 80

    def atlas(name, cells, seq):
        sheet = Image.new('RGBA', (W * len(cells), H), (0, 0, 0, 0))
        for i, c in enumerate(cells):
            sheet.alpha_composite(c, (i * W, 0))
        sheet.save(os.path.join(out, name + '.png'), optimize=True)
        frames = [{'filename': f'{k:04d}', 'frame': {'x': i * W, 'y': 0, 'w': W, 'h': H},
                   'spriteSourceSize': {'x': 0, 'y': 0, 'w': W, 'h': H}, 'sourceSize': {'w': W, 'h': H}} for k, i in enumerate(seq)]
        json.dump({'frames': frames}, open(os.path.join(out, name + '.json'), 'w'))

    cells = [cell(f, W, H) for f in front]
    atlas(f'hero_{g}', cells[:2], [0] * 36 + [1] * 12)   # standing, now and then the second pose (12 fps)
    atlas(f'hero_{g}_ball', [cells[2]], [0])
    atlas(f'hero_{g}_point', [cells[3]], [0])
    bs = 92 / max(f.height for f in back)
    back = [outline(pixelate(f, bs, pal)) for f in back]
    bw = max(fit(back), 136)   # one width for both heroes (the page sizes it by aspect ratio)
    sheet = Image.new('RGBA', (bw * 5, 96), (0, 0, 0, 0))
    for i, f in enumerate(back):
        sheet.alpha_composite(cell(f, bw, 96), (i * bw, 0))
    sheet.save(os.path.join(out, f'hero_{g}_back.png'), optimize=True)
    print('battle', g, (W, H), 'back', (bw, 96))


if __name__ == '__main__':
    import json
    for g in ('m', 'f'):
        build(g)
        portrait(g)
        battle(g)
