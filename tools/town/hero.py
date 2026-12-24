"""The two protagonists (남/여): 심향 and 금선. Their sprites are HGSS's Ethan and Lyra wearing the illustrated portraits'
clothes and hair: hero_pl.py dresses the original frames with PixelLab (owner's call) into hero_src/pl/, and this script
builds from those (falling back to the plain originals when a pl/ file is missing).

Sources (hero_src/): the field sprites are HGSS's own overworld models HERO / HEROINE (pokeheartgold, read by hgss.py:
walk and real run frames); <g>_front.png the battle front (Pokemon Showdown's trainers/ethan, lyra: 80x80);
<g>_back.png the throw from behind (5 cells of 160x160; HGSS rip by Tsuka, formatted by Ozander, Eevee Expo
"HGSS Ethan and Lyra back sprites"); <g>_portrait.webp the illustrated card portrait (kept, owner's call);
<g>_masters.png Pokemon Masters EX's 심향 / 금선 icon (PoMaTools), a second avatar choice.

Field: client/public/town/chars/hero_<g>.png, 4 rows (DIRS) x 6 columns of 32 px cells: stand, walk 1, walk 2, then the run
frames run 1, run stand, run 2 (Town.tsx plays them like any HGSS person). Battle: client/public/trainers/hero_<g>.png/.json
(a one-frame PokeRogue atlas) and hero_<g>_back.png (the throw, 5 cells of 136:96, `battle.css` .hero-back).
Portraits: client/public/portraits/hero_<g>.png + _bust.png (the illustration) and hero_<g>_ms.png (Masters).
Run: python3 tools/town/hero.py
"""
import json
import os
import shutil
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'hero_src')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
PORTRAITS = os.path.join(HERE, '..', '..', 'client', 'public', 'portraits')
TRAINERS = os.path.join(HERE, '..', '..', 'client', 'public', 'trainers')
DIRS = ['down', 'left', 'up', 'right']
MODEL = {'m': 'HERO', 'f': 'HEROINE'}
# HGSS frame numbers (1-based) per direction: walk (stand, step, stand, step) then run (the same, 16 frames on).
WALK = {'up': 1, 'down': 5, 'left': 9, 'right': 13}
BACK_CELL = (160, 113)   # one throw frame (136:96, the page's aspect), cut from the bottom of each 160x160 source cell
SCALE = 2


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


def src(name):
    """hero_src/pl/<name> (the protagonist's own look, hero_pl.py) if there, else the original hero_src/<name>."""
    pl = os.path.join(SRC, 'pl', name)
    return pl if os.path.exists(pl) else os.path.join(SRC, name)


def build(g):
    """Field sheet: stand, walk 1, walk 2, run 1, run stand, run 2 per direction (the dressed one, else the HGSS model)."""
    if os.path.exists(src(f'{g}_field.png')):
        shutil.copyfile(src(f'{g}_field.png'), os.path.join(OUT, f'hero_{g}.png'))
        print('hero', g, 'dressed')
        return
    import hgss
    hgss.checkout()
    fr = hgss.frames(hgss.model_ids()[MODEL[g]])
    assert len(fr) >= 32, 'the protagonists have walk and run frames'
    sheet = Image.new('RGBA', (32 * 6, 32 * len(DIRS)))
    for row, d in enumerate(DIRS):
        w = WALK[d] - 1
        for col, i in enumerate((w, w + 1, w + 3, w + 17, w + 16, w + 19)):
            sheet.paste(fr[i], (col * 32, row * 32))
    sheet.save(os.path.join(SRC, f'{g}_hgss_field.png'), optimize=True)   # hero_pl.py's base
    sheet.save(os.path.join(OUT, f'hero_{g}.png'), optimize=True)
    print('hero', g, sheet.size)


def bike_sheet(g):
    """On the bike (2026-12, the bike shop): HGSS's CYCLEHERO / CYCLEHEROINE frames dressed by hero_pl.py (`pl/<g>_bike.png`,
    4 directions x 4 pedalling frames) laid out like the field sheet (stand, step, other step, step, stand, other step), so
    Town.tsx plays it like walking -> chars/hero_<g>_bike.png."""
    p = src(f'{g}_bike.png') if os.path.exists(src(f'{g}_bike.png')) else os.path.join(SRC, f'{g}_hgss_bike.png')
    if not os.path.exists(p):
        return
    base = Image.open(p).convert('RGBA')
    sheet = Image.new('RGBA', (32 * 6, 32 * 4))
    for row in range(4):
        for col, c in enumerate((0, 1, 3, 1, 0, 3)):
            sheet.alpha_composite(base.crop((c * 32, row * 32, c * 32 + 32, row * 32 + 32)), (col * 32, row * 32))
    sheet.save(os.path.join(OUT, f'hero_{g}_bike.png'), optimize=True)
    print('bike', g)


def battle(g):
    front = Image.open(src(f'{g}_front.png')).convert('RGBA')
    front = front.crop(front.getbbox())
    W, H = front.width + 4, front.height + 2
    cell = Image.new('RGBA', (W, H))
    cell.alpha_composite(front, (2, H - 1 - front.height))
    cell = cell.resize((W * SCALE, H * SCALE), Image.NEAREST)
    W, H = cell.size
    cell.save(os.path.join(TRAINERS, f'hero_{g}.png'), optimize=True)
    fr = {'filename': '0000', 'frame': {'x': 0, 'y': 0, 'w': W, 'h': H},
          'spriteSourceSize': {'x': 0, 'y': 0, 'w': W, 'h': H}, 'sourceSize': {'w': W, 'h': H}}
    json.dump({'frames': [fr]}, open(os.path.join(TRAINERS, f'hero_{g}.json'), 'w'))
    # The throw: the five source frames are already lined up; each keeps its bottom 136:96 part.
    back = Image.open(src(f'{g}_back.png')).convert('RGBA')
    n = back.width // 160
    bw, bh = BACK_CELL
    strip = Image.new('RGBA', (bw * n, bh))
    for i in range(n):
        strip.alpha_composite(back.crop((i * 160 + (160 - bw) // 2, 160 - bh, i * 160 + (160 + bw) // 2, 160)), (i * bw, 0))
    strip = strip.resize((strip.width * SCALE, strip.height * SCALE), Image.NEAREST)
    strip.save(os.path.join(TRAINERS, f'hero_{g}_back.png'), optimize=True)
    # The Masters EX icon as it is (128x128 bust).
    shutil.copyfile(os.path.join(SRC, f'{g}_masters.png'), os.path.join(PORTRAITS, f'hero_{g}_ms.png'))
    print('battle', g, (W, H), 'back', strip.size)


if __name__ == '__main__':
    for g in ('m', 'f'):
        build(g)
        bike_sheet(g)
        portrait(g)
        battle(g)
