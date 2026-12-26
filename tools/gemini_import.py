"""Pictures drawn outside (Gemini etc., owner's call 2026-12 when PixelLab's allowance ran out) -> the game's pixel sizes.

  python3 tools/gemini_import.py <picture> <id>

<id> is one of SPECS below. The picture should be one object on a flat magenta (#FF00FF) or green (#00FF00) background
(transparent PNGs work too). It is cut out, cropped, scaled down by area to fit the target box keeping its shape,
reduced to a small palette, given hard alpha, and saved where the builds read it:
  furniture  -> tools/home_icons/g_<x>.png        then `python3 tools/farm_pl.py build`
  icons      -> tools/home_icons/<x>.png          then `python3 tools/home.py`
  building   -> tools/home_icons/bld_mill.png     then `python3 tools/home.py`
  crop stage -> tools/crops/wheat_<stage>.png     then `python3 tools/crops_pl.py build`
Finally take the ids out of client/src/game/home.ts ART_PENDING."""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OWN, CROPS = os.path.join(HERE, 'home_icons'), os.path.join(HERE, 'crops')
# id -> (folder, file name, box w, box h, colours, stand on the bottom?)
SPECS = {
    'g_fountain': (OWN, 'g_fountain.png', 16, 32, 14, True),
    'g_campfire': (OWN, 'g_campfire.png', 16, 16, 12, True),
    'g_feeder': (OWN, 'g_feeder.png', 16, 32, 12, True),
    'g_scarecrow': (OWN, 'g_scarecrow.png', 16, 32, 14, True),
    'gramophone': (OWN, 'gramophone.png', 16, 32, 20, True),
    'bld_mill': (OWN, 'bld_mill.png', 48, 64, 20, True),
    'mill': (OWN, 'mill.png', 24, 24, 16, False),
    'wheat': (OWN, 'wheat.png', 24, 24, 14, False),
    'flour': (OWN, 'flour.png', 24, 24, 12, False),
    # crops get a ring outline OUTSIDE the plant like the PixelLab crops beside them on the field (RING)
    'wheat_young': (CROPS, 'wheat_young.png', 16, 16, 8, True),
    'wheat_grown': (CROPS, 'wheat_grown.png', 16, 24, 10, True),
    'wheat_ripe': (CROPS, 'wheat_ripe.png', 16, 32, 12, True),
}


def cut(im: Image.Image) -> Image.Image:
    im = im.convert('RGBA')
    px = im.load()
    w, h = im.size
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg = max(set(corners), key=corners.count)
    if bg[3] == 0:
        return im
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) < 90:
                px[x, y] = (0, 0, 0, 0)
    return im


def edge_dark(im: Image.Image, k: float = 0.55, lim: int = 70) -> Image.Image:
    """Scaling down thins the drawn outline away: darken the light pixels on the edge, as the game's sprites have a dark rim."""
    out = im.copy(); px = out.load(); src = im.load(); w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = src[x, y]
            if not a: continue
            edge = any(not (0 <= x + dx < w and 0 <= y + dy < h) or src[x + dx, y + dy][3] == 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge and r * .3 + g * .59 + b * .11 > lim:
                px[x, y] = (int(r * k), int(g * k), int(b * k), a)
    return out


RING = {'wheat_young', 'wheat_grown', 'wheat_ripe'}


def ring(im: Image.Image) -> Image.Image:
    """A 1 px dark outline round the opaque shape (in the empty pixels beside it), tinted by the colour it borders."""
    out = im.copy(); px = out.load(); src = im.load(); w, h = im.size
    for y in range(h):
        for x in range(w):
            if src[x, y][3]: continue
            nb = [src[x + dx, y + dy] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < w and 0 <= y + dy < h and src[x + dx, y + dy][3]]
            if nb:
                r, g, b, _ = nb[0]
                px[x, y] = (int(r * .28), int(g * .28), int(b * .28), 255)
    return out


def fit(im: Image.Image, bw: int, bh: int, colours: int, bottom: bool, outline: bool = False) -> Image.Image:
    im = im.crop(im.getbbox())
    if outline:   # leave room for the ring: 1 px each side, 1 on top (the plant stands on the bottom edge)
        bw -= 2; bh -= 1
    k = min(bw / im.width, bh / im.height)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    # premultiplied area average so the cut-out edge doesn't pick up the background colour
    small = im.resize((w, h), Image.BOX, reducing_gap=None)
    a = small.getchannel('A').point(lambda v: 255 if v >= 110 else 0)
    rgb = small.convert('RGB').quantize(colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    small = rgb.convert('RGBA'); small.putalpha(a)
    if outline:
        out = Image.new('RGBA', (bw + 2, bh + 1))
        out.alpha_composite(small, ((bw - w) // 2 + 1, bh + 1 - h if bottom else (bh - h) // 2 + 1))
        return ring(out)
    small = edge_dark(small)
    out = Image.new('RGBA', (bw, bh))
    out.alpha_composite(small, ((bw - w) // 2, bh - h if bottom else (bh - h) // 2))
    return out


if __name__ == '__main__':
    src, id_ = sys.argv[1], sys.argv[2]
    folder, name, bw, bh, colours, bottom = SPECS[id_]
    out = fit(cut(Image.open(src)), bw, bh, colours, bottom, id_ in RING)
    os.makedirs(folder, exist_ok=True)
    out.save(os.path.join(folder, name))
    out.resize((bw * 8, bh * 8), Image.NEAREST).save(os.path.splitext(src)[0] + '_preview.png')   # beside the source, x8
    print('saved', os.path.join(folder, name))
