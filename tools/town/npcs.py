"""Owner-supplied town people (not from a Pokemon game): sheets in npc_src/ made into the layout the town draws
HGSS people and the protagonists with (chars/hg/<gfx>.png: 4 rows down/left/up/right x 6 columns stand, walk 1,
walk 2, walk 1, stand, walk 2), at twice the map's pixel density like the protagonists (64x64 cells shown in 32x32);
and their dialogue busts (portraits/npc/<gfx>.png).

Sources: npc_src/<gfx>_walk.webp — 4 rows (front, left, right, back) x 5 frames (stand, step, stand, other step,
stand) on a pure black background; npc_src/<gfx>_portrait.webp — a picture on a white background.
Pixel-art people (`PIXEL`) come one direction per file instead: npc_src/<gfx>_<down|left|right|up>.webp (stand, step,
other step on black) and npc_src/<gfx>_battle.webp (full figure on chroma green), shrunk like the protagonists.
The others are not pixel art (the owner's call): frames are scaled smoothly, alpha kept sharp, with a thin dark edge.
Run: python3 tools/town/npcs.py   (adds `"hg": true` entries to chars/chars.json)
"""
import json
import os
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'npc_src')
TOWN = os.path.join(HERE, '..', '..', 'client', 'public', 'town')
BUSTS = os.path.join(HERE, '..', '..', 'client', 'public', 'portraits', 'npc')
TRAINERS = os.path.join(HERE, '..', '..', 'client', 'public', 'trainers')
CELL, BODY = 64, 54          # cell and figure height (27 map pixels, like the protagonists)
SRC_ROWS = {'down': 0, 'left': 1, 'right': 2, 'up': 3}
OUT_ROWS = ['down', 'left', 'up', 'right']
EDGE = (24, 20, 28)
PEOPLE = ['office_f', 'giwon_m', 'giwon_f']
PIXEL = {'giwon_m', 'giwon_f'}   # pixel-art sheets, one file per direction (`strips`), and battle art (`battle`)
PIXEL_RES = 2         # their field cells are 128 px (4x the map's pixel density, near the generated art's own grid)
BATTLE_H = 200        # their battle art height; the battle fits any atlas into the trainer's box
PALE = {'giwon_m', 'giwon_f'}   # light hair (see `matte`)
# Light things walled in by dark hair that are part of the picture, not gaps (x0, y0, x1, y1 in the source).
KEEP = {'office_f': [(368, 115, 412, 165)],   # the hair clip
        'giwon_f': [(180, 380, 320, 510)]}   # the Poke Ball
# Background left walled in where neither rule finds it (x0, y0, x1, y1 in the source).
CUT = {'giwon_f': [(400, 375, 500, 440)]}   # between the hair ends and the shoulder


def flood(bgmask):
    """Background = the bgmask pixels connected to the image edge."""
    h, w = bgmask.shape
    bg = np.zeros_like(bgmask)
    q = deque([(y, x) for y in (0, h - 1) for x in range(w)] + [(y, x) for x in (0, w - 1) for y in range(h)])
    while q:
        y, x = q.popleft()
        if 0 <= y < h and 0 <= x < w and bgmask[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    return bg


def runs(v, min_len=40):
    out, s = [], None
    for i, x in enumerate(list(v) + [False]):
        if x and s is None:
            s = i
        elif not x and s is not None:
            if i - s >= min_len:
                out.append((s, i))
            s = None
    return out


def frames(gfx):
    a = np.asarray(Image.open(os.path.join(SRC, gfx + '_walk.webp')).convert('RGB')).astype(int)
    fg = ~flood(a.sum(2) <= 9)
    rows, cols = runs(fg.any(1)), runs(fg.any(0))
    assert len(rows) == 4 and len(cols) == 5, (len(rows), len(cols))
    out = {}
    for d, r in SRC_ROWS.items():
        y0, y1 = rows[r]
        out[d] = []
        for x0, x1 in cols:
            m = fg[y0:y1, x0:x1]
            ys, xs = np.where(m)
            sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
            rgba = np.dstack([a[y0:y1, x0:x1][sl], m[sl] * 255]).astype(np.uint8)
            out[d].append(Image.fromarray(rgba, 'RGBA'))
    return out


def strips(gfx):
    """Pixel-art people made one direction at a time: npc_src/<gfx>_<down|left|right|up>.webp, each a row of 3 equal
    cells (stand, step, other step) on black. Same shape as `frames`: [stand, step, stand, other step, stand]."""
    from hero import biggest
    out = {}
    for d in SRC_ROWS:
        a = np.asarray(Image.open(os.path.join(SRC, f'{gfx}_{d}.webp')).convert('RGB')).astype(int)
        fg = a.max(2) > 24
        W = a.shape[1] // 3
        cells = []
        for i in range(3):
            m = biggest(fg[:, i * W:(i + 1) * W])
            ys, xs = np.where(m)
            sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
            rgba = np.dstack([a[:, i * W:(i + 1) * W][sl], m[sl] * 255]).astype(np.uint8)
            cells.append(Image.fromarray(rgba, 'RGBA'))
        stand, step1, step2 = cells
        out[d] = [stand, step1, stand, step2, stand]
    return out


def pixel_shrink(frames, scale):
    """`scale`: one for every frame, or one per row of `frames`."""
    return _pixel_shrink(frames, scale)


def _pixel_shrink(frames, scale):
    """Pixel-art sources: average each block (the generated art is noisy, a majority vote speckles it), then snap to one
    palette for the character with a dark outline, like the protagonists' (`hero.py`)."""
    from hero import palette_of, outline
    pal = palette_of(frames, 32, Image.Quantize.FASTOCTREE)

    def one(f, scale):
        w, h = max(1, round(f.width * scale)), max(1, round(f.height * scale))
        a = np.asarray(f).astype(float)
        rgb = Image.fromarray((a[..., :3] * a[..., 3:] / 255).astype(np.uint8)).resize((w, h), Image.BOX)
        al = np.asarray(f.getchannel('A').resize((w, h), Image.BOX)).astype(float)
        c = np.asarray(rgb).astype(float) / np.maximum(al[..., None] / 255, 1e-3)
        idx = ((c[:, :, None, :] - pal[None, None]) ** 2).sum(-1).argmin(-1)
        out = np.zeros((h, w, 4), np.uint8)
        m = al >= 110
        out[m, :3] = pal[idx[m]]
        out[m, 3] = 255
        out = np.pad(out, ((1, 1), (1, 1), (0, 0)))   # room for the outline (the hair touched the edge: a flat, cut-looking top)
        return outline(Image.fromarray(out, 'RGBA'))
    scales = scale if isinstance(scale, (list, tuple)) else [scale] * len(frames)
    return [[one(f, sc) for f in row] for row, sc in zip(frames, scales)]


def shrink(fr, scale):
    w, h = max(1, round(fr.width * scale)), max(1, round(fr.height * scale))
    # Premultiply so the black background does not bleed into the edge colours.
    rgb = Image.fromarray((np.asarray(fr)[..., :3] * (np.asarray(fr)[..., 3:] / 255)).astype(np.uint8))
    rgb = rgb.resize((w, h), Image.LANCZOS)
    al = fr.getchannel('A').resize((w, h), Image.LANCZOS)
    a = np.asarray(al).astype(float)
    c = np.asarray(rgb).astype(float) / np.maximum(a[..., None] / 255, 1e-3)
    out = np.dstack([np.clip(c, 0, 255), np.where(a >= 100, 255, 0)]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def edge(img):
    a = np.asarray(img).copy()
    op = a[..., 3] > 0
    ring = np.zeros_like(op)
    ring[1:] |= op[:-1]; ring[:-1] |= op[1:]; ring[:, 1:] |= op[:, :-1]; ring[:, :-1] |= op[:, 1:]
    a[ring & ~op] = EDGE + (255,)
    return Image.fromarray(a, 'RGBA')


def place(fr, cx, size=CELL):
    cell = Image.new('RGBA', (size, size))
    cell.alpha_composite(fr, (int(round(size / 2 - cx)), size - 1 - fr.height))
    return cell


def sheet(gfx):
    pixel = gfx in PIXEL
    k = PIXEL_RES if pixel else 1   # the town draws any cell size into 32x32 (`Town.tsx` drawPerson)
    C = CELL * k
    fr = strips(gfx) if pixel else frames(gfx)
    stand_h = sorted(f[0].height for f in fr.values())
    scale = (BODY * k - 2) / stand_h[len(stand_h) // 2]
    if pixel:
        done = dict(zip(fr, pixel_shrink(list(fr.values()), scale)))
    out = Image.new('RGBA', (C * 6, C * 4))
    for row, d in enumerate(OUT_ROWS):
        small = done[d] if pixel else [edge(shrink(f, scale)) for f in fr[d]]
        # Line every frame up on the standing frame's head (the top 40%), so only the legs move.
        def head_x(im):
            al = np.asarray(im)[: max(1, int(im.height * 0.4)), :, 3] > 0
            return np.where(al)[1].mean() if al.any() else im.width / 2
        cx = [head_x(s) for s in small]
        stand, step1, _, step2, _ = small
        for col, (im, i) in enumerate(((stand, 0), (step1, 1), (step2, 3), (step1, 1), (stand, 0), (step2, 3))):
            out.alpha_composite(place(im, cx[i], C), (col * C, row * C))
    path = os.path.join(TOWN, 'chars', 'hg', gfx + '.png')
    out.save(path, optimize=True)
    meta_path = os.path.join(TOWN, 'chars', 'chars.json')
    meta = json.load(open(meta_path))
    meta[gfx] = {'w': 16, 'h': 32, 'frames': 9, 'hg': True}
    json.dump(meta, open(meta_path, 'w'))
    print('sheet', gfx, out.size)


def dilate(m, n=1):
    for _ in range(n):
        d = m.copy()
        d[1:] |= m[:-1]; d[:-1] |= m[1:]; d[:, 1:] |= m[:, :-1]; d[:, :-1] |= m[:, 1:]
        m = d
    return m


def components(mask):
    """[(ys, xs)] of the 4-connected parts of a mask."""
    lab = np.zeros(mask.shape, int)
    out = []
    for y, x in zip(*np.where(mask)):
        if lab[y, x]:
            continue
        lab[y, x] = len(out) + 1
        q, pts = deque([(y, x)]), []
        while q:
            cy, cx = q.popleft()
            pts.append((cy, cx))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = cy + dy, cx + dx
                if 0 <= yy < mask.shape[0] and 0 <= xx < mask.shape[1] and mask[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = len(out) + 1
                    q.append((yy, xx))
        out.append((np.array([p[0] for p in pts]), np.array([p[1] for p in pts])))
    return out


def matte(im, band=3, keep=(), pale=False, cut=()):
    """A picture on a plain light background -> RGBA without a light fringe.
    The background is what is close to the background colour and touches the border, plus small closed-in gaps
    whose surroundings are mostly dark (between strands of hair; light skin between the bangs is surrounded by
    hair only in part, and stays). Along the edge each pixel is a mix of the figure's colour (taken from the nearest solid pixel inside)
    and the background: its alpha is how far it is from the background towards that colour, and its colour is
    un-mixed, so dark hair does not keep a pale rim."""
    c = np.asarray(im.convert('RGB')).astype(float)
    H, W = c.shape[:2]
    border = np.concatenate([c[0], c[-1], c[:, 0], c[:, -1]])
    bgc = np.median(border, 0)
    dist = np.abs(c - bgc).max(2)
    near = dist < 14
    bg = flood(near)
    lum = c.min(2)
    if pale:   # light hair: gaps between its strands are walled in by hair of its own colour (the top of the figure)
        rows = np.where((~bg).any(1))[0]
        top = c[rows[0]: rows[0] + H // 12][~bg[rows[0]: rows[0] + H // 12]]
        hair = np.median(top, 0)
        hairy = np.abs(c - hair).max(2) < 40
        rim = dilate(bg, 40)   # near the outline: gaps between the outer strands
    def dark_round(ys, xs):
        m = np.zeros((H, W), bool); m[ys, xs] = True
        ring = dilate(m, 6) & ~dilate(m, 3)   # a little way out, past the gap's own soft edge
        if pale:
            ring &= ~bg
            return rim[ys, xs].any() or (ring.any() and hairy[ring].mean() > 0.6)
        return (lum[ring] < 90).mean() > 0.6
    kept = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in keep:
        kept[y0:y1, x0:x1] = True
    for ys, xs in components(near & ~bg & ~kept):
        if len(ys) <= H * W * 0.01 and dark_round(ys, xs):
            bg[ys, xs] = True
    # Slivers of light grey between the last thin strands: small, right at the outside edge. (Not further in:
    # a hair clip, the whites of the eyes and the ear are light and walled in by dark lines too.)
    outside = dilate(bg, 4)
    for ys, xs in components((dist < 40) & ~bg & ~kept):
        if len(ys) <= 80 and outside[ys, xs].any() and dark_round(ys, xs):
            bg[ys, xs] = True
    for x0, y0, x1, y1 in cut:   # a white gap walled in by hair and shoulder (by hand: it touches neither rule)
        bg[y0:y1, x0:x1] |= c[y0:y1, x0:x1].min(2) > 232
    edge = dilate(bg, band) & ~bg
    solid = ~bg & ~edge
    # The figure's own colour along the edge: grown outward from the solid inside.
    fcol = np.where(solid[..., None], c, 0.0)
    known = solid.copy()
    for _ in range(band + 2):
        acc = np.zeros_like(c); cnt = np.zeros((H, W))
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            sk = np.roll(np.roll(known, dy, 0), dx, 1)
            sc = np.roll(np.roll(fcol, dy, 0), dx, 1)
            acc += sc * sk[..., None]; cnt += sk
        grow = ~known & (cnt > 0) & edge
        fcol[grow] = acc[grow] / cnt[grow][:, None]
        known |= grow
    # Thin strands standing alone in the edge never meet the solid inside: their colour is the darkest figure
    # pixel close by.
    lost = edge & ~known
    if lost.any():
        best = np.full((H, W), 999.0); bcol = np.zeros_like(c)
        figure = ~bg
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                sl = np.roll(np.roll(lum, dy, 0), dx, 1)
                sf = np.roll(np.roll(figure, dy, 0), dx, 1)
                sc = np.roll(np.roll(c, dy, 0), dx, 1)
                better = sf & (sl < best)
                best[better] = sl[better]; bcol[better] = sc[better]
        fcol[lost] = bcol[lost]
        known |= lost
    alpha = np.where(bg, 0.0, 1.0)
    reach = np.abs(fcol - bgc).max(2)
    e = edge & known
    a = np.clip(dist / np.maximum(reach, 1), 0, 1)
    light = reach < 40   # a light figure colour next to the background: no un-mixing, keep it solid unless it is background
    alpha[e] = np.where(light[e], (dist[e] >= 14).astype(float), a[e])
    # A light figure (shirt, skin) next to the background: its outermost, still pale ring fades by how far it is
    # from the background colour (no dark colour to un-mix with).
    rim = e & light & dilate(bg, 1) & (dist < 60)
    alpha[rim] = dist[rim] / 60
    col = c.copy()
    safe = e & (alpha > 0.05) & ~light
    col[safe] = np.clip((c[safe] - (1 - alpha[safe, None]) * bgc) / alpha[safe, None], 0, 255)
    col[e & ~safe & ~light] = fcol[e & ~safe & ~light]
    out = np.dstack([col, alpha * 255]).round().astype(np.uint8)
    return Image.fromarray(out, 'RGBA'), bg


def bust(gfx):
    """Head and shoulders, the background matted off (`matte`), 256 px square."""
    im = Image.open(os.path.join(SRC, gfx + '_portrait.webp')).convert('RGB')
    rgba, bg = matte(im, keep=KEEP.get(gfx, ()), pale=gfx in PALE, cut=CUT.get(gfx, ()))
    ys, xs = np.where(~bg)
    top = ys.min()
    # The head is about the top quarter of a standing figure: take a square from the hair down to the chest.
    head_rows = ~bg[top: top + im.height // 4]
    hx = np.where(head_rows.any(0))[0]
    cx = int((hx.min() + hx.max()) / 2)
    side = int(im.height * 0.48)
    box = (cx - side // 2, max(0, top - side // 20), cx + side // 2, max(0, top - side // 20) + side)
    out = Image.new('RGBA', (box[2] - box[0], box[3] - box[1]))
    out.alpha_composite(rgba.crop(box))
    out = out.resize((256, 256), Image.LANCZOS)
    os.makedirs(BUSTS, exist_ok=True)
    out.save(os.path.join(BUSTS, gfx + '.png'), optimize=True)
    print('bust', gfx, out.size)


def battle(gfx):
    """Battle art from npc_src/<gfx>_battle.webp (a pixel-art figure on chroma green) -> a one-frame PokeRogue atlas
    in client/public/trainers, `BATTLE_H` tall (the battle scales any atlas into the trainer's box)."""
    from hero import key_green, biggest
    a = np.asarray(Image.open(os.path.join(SRC, gfx + '_battle.webp')).convert('RGB')).astype(int)
    m = biggest(key_green(a))
    ys, xs = np.where(m)
    sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    rgb, m = a[sl].copy(), m[sl]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    rgb[..., 1] = np.where(g > np.maximum(r, b) + 20, np.maximum(r, b), g)   # green spill on the edges
    fig = Image.fromarray(np.dstack([rgb, m * 255]).astype(np.uint8), 'RGBA')
    H = BATTLE_H
    spr = pixel_shrink([[fig]], (H - 4) / fig.height)[0][0]
    W = spr.width + 4
    cell = Image.new('RGBA', (W, H))
    cell.alpha_composite(spr, ((W - spr.width) // 2, H - 1 - spr.height))
    cell.save(os.path.join(TRAINERS, gfx + '.png'), optimize=True)
    fr = {'filename': '0000', 'frame': {'x': 0, 'y': 0, 'w': W, 'h': H},
          'spriteSourceSize': {'x': 0, 'y': 0, 'w': W, 'h': H}, 'sourceSize': {'w': W, 'h': H}}
    json.dump({'frames': [fr]}, open(os.path.join(TRAINERS, gfx + '.json'), 'w'))
    print('battle', gfx, (W, H))


if __name__ == '__main__':
    for g in PEOPLE:
        if g in PIXEL or os.path.exists(os.path.join(SRC, g + '_walk.webp')):
            sheet(g)
        bust(g)
        if g in PIXEL:
            battle(g)
