"""Owner-supplied town people (not from a Pokemon game): sheets in npc_src/ made into the layout the town draws
HGSS people and the protagonists with (chars/hg/<gfx>.png: 4 rows down/left/up/right x 6 columns stand, walk 1,
walk 2, walk 1, stand, walk 2), at twice the map's pixel density like the protagonists (64x64 cells shown in 32x32);
and their dialogue busts (portraits/npc/<gfx>.png).

Sources: npc_src/<gfx>_walk.webp — 4 rows (front, left, right, back) x 5 frames (stand, step, stand, other step,
stand) on a pure black background; npc_src/<gfx>_portrait.webp — a picture on a white background.
Not pixel art (the owner's call): frames are scaled smoothly, alpha kept sharp, with a thin dark edge.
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
CELL, BODY = 64, 54          # cell and figure height (27 map pixels, like the protagonists)
SRC_ROWS = {'down': 0, 'left': 1, 'right': 2, 'up': 3}
OUT_ROWS = ['down', 'left', 'up', 'right']
EDGE = (24, 20, 28)
PEOPLE = ['office_f']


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


def place(fr, cx):
    cell = Image.new('RGBA', (CELL, CELL))
    cell.alpha_composite(fr, (int(round(CELL / 2 - cx)), CELL - 1 - fr.height))
    return cell


def sheet(gfx):
    fr = frames(gfx)
    stand_h = sorted(f[0].height for f in fr.values())
    scale = (BODY - 2) / stand_h[len(stand_h) // 2]
    out = Image.new('RGBA', (CELL * 6, CELL * 4))
    for row, d in enumerate(OUT_ROWS):
        small = [edge(shrink(f, scale)) for f in fr[d]]
        # Line every frame up on the standing frame's head (the top 40%), so only the legs move.
        def head_x(im):
            al = np.asarray(im)[: max(1, int(im.height * 0.4)), :, 3] > 0
            return np.where(al)[1].mean() if al.any() else im.width / 2
        cx = [head_x(s) for s in small]
        stand, step1, _, step2, _ = small
        for col, (im, k) in enumerate(((stand, 0), (step1, 1), (step2, 3), (step1, 1), (stand, 0), (step2, 3))):
            out.alpha_composite(place(im, cx[k]), (col * CELL, row * CELL))
    path = os.path.join(TOWN, 'chars', 'hg', gfx + '.png')
    out.save(path, optimize=True)
    meta_path = os.path.join(TOWN, 'chars', 'chars.json')
    meta = json.load(open(meta_path))
    meta[gfx] = {'w': 16, 'h': 32, 'frames': 9, 'hg': True}
    json.dump(meta, open(meta_path, 'w'))
    print('sheet', gfx, out.size)


def bust(gfx):
    """Head and shoulders, white background taken off with a soft edge, 256 px square."""
    im = Image.open(os.path.join(SRC, gfx + '_portrait.webp')).convert('RGB')
    a = np.asarray(im).astype(int)
    white = a.min(2) > 238
    bg = flood(white)
    # White gaps between hair strands are background too, though the hair walls them in: small pure-white
    # pockets in the upper part (above the collar, which is white as well).
    pocket = white & ~bg
    pocket[int(im.height * 0.38):] = False
    lab = np.zeros(pocket.shape, int)
    k = 0
    for y, x in zip(*np.where(pocket)):
        if lab[y, x]:
            continue
        k += 1
        q, pts = deque([(y, x)]), []
        lab[y, x] = k
        while q:
            cy, cx = q.popleft()
            pts.append((cy, cx))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = cy + dy, cx + dx
                if 0 <= yy < pocket.shape[0] and 0 <= xx < pocket.shape[1] and pocket[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = k
                    q.append((yy, xx))
        if len(pts) < pocket.size * 0.01:
            for cy, cx in pts:
                bg[cy, cx] = True
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
    rgba = im.copy()
    rgba.putalpha(alpha)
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


if __name__ == '__main__':
    for g in PEOPLE:
        sheet(g)
        bust(g)
