"""The two protagonists (남/여): the owner's pixel art in hero_src/ (made like every original sprite, after the 기원단
grunts' look; docs/sprite-prompts.md) into game assets.

Sources: <g>_walk_<down|left|right|up>.png (3 frames each on black: stand, step, other step; no run frames, owner's call:
the town runs the walk cycle faster), <g>_battle.png (front, on chroma green), <g>_throw.png (5 frames from behind, on green), <g>_portrait.webp
(the illustrated card portrait, white background).

Field: client/public/town/chars/hero_<g>.png, 4 rows (DIRS) x 6 columns (stand, walk 1, walk 2, and again walk 1, stand, walk 2 where other sheets have run frames) of 128 px cells
(the town draws any cell size into 32x32), shrunk like the grunts (`npcs.pixel_shrink`: block average, one palette,
dark outline), every frame lined up on its head. Battle: client/public/trainers/hero_<g>.png/.json (a one-frame
PokeRogue atlas, `npcs.BATTLE_H` tall) and hero_<g>_back.png (the throw, 5 cells of 136:96, `battle.css` .hero-back).
Portraits: client/public/portraits/hero_<g>.png + _bust.png.
Run: python3 tools/town/hero.py
"""
import json
import os
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'hero_src')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
PORTRAITS = os.path.join(HERE, '..', '..', 'client', 'public', 'portraits')
TRAINERS = os.path.join(HERE, '..', '..', 'client', 'public', 'trainers')
DIRS = ['down', 'left', 'up', 'right']
OUTLINE = (34, 28, 40)
COLOURS = 24
BACK = (136 * 3, 96 * 3)   # one throw cell (the page sizes the strip by this aspect ratio)


def key_green(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    # Only the chroma green: the art itself has greenish shading (a glove in shadow) that must stay.
    bg = (g > 150) & (g - np.maximum(r, b) > 90)
    return ~bg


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


def palette_of(frames, n=COLOURS, method=Image.Quantize.MEDIANCUT):
    """One palette for a character: median cut over (a sample of) every opaque pixel of every frame."""
    px = np.concatenate([np.asarray(f)[np.asarray(f)[..., 3] > 0][:, :3][::7] for row in frames for f in row])
    q = Image.fromarray(px.reshape(1, -1, 3).astype(np.uint8), 'RGB').quantize(colors=n, method=method, dither=Image.Dither.NONE)
    return np.array(q.getpalette()[:n * 3], float).reshape(n, 3)


def outline(img):
    """A 1px dark outline round the opaque shape where the source had none."""
    a = np.asarray(img).copy()
    op = a[..., 3] > 0
    ring = np.zeros_like(op)
    ring[1:] |= op[:-1]; ring[:-1] |= op[1:]; ring[:, 1:] |= op[:, :-1]; ring[:, :-1] |= op[:, 1:]
    ring &= ~op
    a[ring] = OUTLINE + (255,)
    return Image.fromarray(a, 'RGBA')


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


def cells(path, n, green=False):
    """The n equal cells of a one-row source, each trimmed to its figure (RGBA). Black or chroma-green background.
    A figure may reach into the next cell (a thrown arm, a run stride) or have a loose piece (a shoe cut off from its leg,
    the ball in the air), so the n biggest blobs are the figures and every other piece joins the nearest figure."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    fg = key_green(a) if green else a.max(2) > 24
    H, W = fg.shape
    lab = np.zeros((H, W), int)
    blobs = []   # [label, size, x0, x1, y0, y1]
    for y in range(H):
        for x in np.where(fg[y] & (lab[y] == 0))[0]:
            if lab[y, x]:
                continue
            k = len(blobs) + 1
            q = deque([(y, x)]); lab[y, x] = k; n_px = 0; bx = [x, x, y, y]
            while q:
                cy, cx = q.popleft(); n_px += 1
                bx = [min(bx[0], cx), max(bx[1], cx), min(bx[2], cy), max(bx[3], cy)]
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    yy, xx = cy + dy, cx + dx
                    if 0 <= yy < H and 0 <= xx < W and fg[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = k; q.append((yy, xx))
            blobs.append([k, n_px] + bx)
    figs = sorted(sorted(blobs, key=lambda b: -b[1])[:n], key=lambda b: b[2])   # left to right
    groups = [[f[0]] for f in figs]
    gap = lambda b, f: max(0, f[2] - b[3], b[2] - f[3]) + max(0, f[4] - b[5], b[4] - f[5])
    for b in blobs:
        if b in figs or b[1] < max(200, min(f[1] for f in figs) * 0.02):
            continue
        groups[min(range(n), key=lambda i: gap(b, figs[i]))].append(b[0])
    out = []
    for keep in groups:
        m = np.isin(lab, keep)
        ys, xs = np.where(m)
        sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        rgb = a[sl].copy()
        if green:
            r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
            rgb[..., 1] = np.where(g > np.maximum(r, b) + 20, np.maximum(r, b), g)   # green spill on the edges
        out.append(Image.fromarray(np.dstack([rgb, m[sl] * 255]).astype(np.uint8), 'RGBA'))
    return out


def head_x(im):
    al = np.asarray(im)[: max(1, int(im.height * 0.4)), :, 3] > 0
    return np.where(al)[1].mean() if al.any() else im.width / 2


def build(g):
    from npcs import pixel_shrink, place, CELL, BODY, PIXEL_RES
    src = {d: (lambda w: w + [w[1], w[0], w[2]])(cells(os.path.join(SRC, f'{g}_walk_{d}.png'), 3)) for d in DIRS}
    C = CELL * PIXEL_RES
    # Each source file was drawn at its own size: every direction's standing frame comes out the same height.
    scales = [(BODY * PIXEL_RES - 2) / src[d][0].height for d in DIRS]
    done = dict(zip(DIRS, pixel_shrink([src[d] for d in DIRS], scales)))
    sheet = Image.new('RGBA', (C * 6, C * len(DIRS)))
    for row, d in enumerate(DIRS):
        for col, im in enumerate(done[d]):
            sheet.alpha_composite(place(im, head_x(im), C), (col * C, row * C))
    sheet.save(os.path.join(OUT, f'hero_{g}.png'), optimize=True)
    print('hero', g, sheet.size)


def battle(g):
    from npcs import pixel_shrink, BATTLE_H
    front = cells(os.path.join(SRC, f'{g}_battle.png'), 1, green=True)[0]
    back = cells(os.path.join(SRC, f'{g}_throw.png'), 5, green=True)
    H = BATTLE_H
    spr = pixel_shrink([[front]], (H - 4) / front.height)[0][0]
    W = spr.width + 4
    cell = Image.new('RGBA', (W, H))
    cell.alpha_composite(spr, ((W - spr.width) // 2, H - 1 - spr.height))
    cell.save(os.path.join(TRAINERS, f'hero_{g}.png'), optimize=True)
    fr = {'filename': '0000', 'frame': {'x': 0, 'y': 0, 'w': W, 'h': H},
          'spriteSourceSize': {'x': 0, 'y': 0, 'w': W, 'h': H}, 'sourceSize': {'w': W, 'h': H}}
    json.dump({'frames': [fr]}, open(os.path.join(TRAINERS, f'hero_{g}.json'), 'w'))
    # The throw: one scale for the five frames (the tallest fills the cell), each lined up on its head, feet down.
    bw, bh = BACK
    small = pixel_shrink([back], (bh - 4) / max(f.height for f in back))[0]
    strip = Image.new('RGBA', (bw * 5, bh))
    for i, f in enumerate(small):
        strip.alpha_composite(f, (i * bw + int(round(bw / 2 - head_x(f))), bh - 1 - f.height))
    strip.save(os.path.join(TRAINERS, f'hero_{g}_back.png'), optimize=True)
    print('battle', g, (W, H), 'back', strip.size)


if __name__ == '__main__':
    for g in ('m', 'f'):
        build(g)
        portrait(g)
        battle(g)
