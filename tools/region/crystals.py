"""대공동 하층's crystals (the owner's Gemini pictures, 2026-12) -> the map's own pixels.

  python3 -I tools/region/crystals.py <folder with 0.png (small), 1.png (medium), 2.png (large)>

The pictures are pixel art drawn many screen pixels to the pixel: each is read back to its own grid (the median colour of
each cell's middle), given one shared small palette, and saved in tools/region/assets/crystals/. `maps/crater_low.py`
stands them on the map (`Map.props`)."""
import os, sys
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'crystals')
SETS = [('small', '0.png', 16, 22), ('medium', '1.png', 27, 27), ('large', '2.png', 38, 42)]


def read(path, w, h):
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.getchannel('A').getbbox()); px = im.load()
    out = Image.new('RGBA', (w, h)); op = out.load()
    for y in range(h):
        for x in range(w):
            cell = [px[i, j] for j in range(int((y + .25) * im.height / h), int((y + .75) * im.height / h))
                    for i in range(int((x + .25) * im.width / w), int((x + .75) * im.width / w))]
            solid = [c for c in cell if c[3]]
            if len(solid) * 2 < len(cell):
                continue
            r, g, b = (sorted(c[k] for c in solid)[len(solid) // 2] for k in range(3))
            if r > g:                              # what was left of the magenta backdrop on the outline
                r, g, b = 12, 38, 52
            op[x, y] = (r, g, b, 255)
    return out


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    ims = [(n, read(os.path.join(sys.argv[1], f), w, h)) for n, f, w, h in SETS]
    row = Image.new('RGB', (sum(i.width for _, i in ims), 42), (12, 38, 52)); x = 0
    for _, i in ims:
        row.paste(i, (x, 0), i); x += i.width
    pal = row.quantize(12, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    for n, i in ims:
        q = i.convert('RGB').quantize(palette=pal, dither=Image.Dither.NONE).convert('RGBA')
        q.putalpha(i.getchannel('A')); q.save(os.path.join(OUT, n + '.png'))
        print(n, q.size, len(q.getcolors()))
