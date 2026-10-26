"""Battle Poke Ball sprites (16x48: closed, opening, open) from pokeemerald-expansion into client/public/balls.
Palette index 0 is the GBA transparent colour. Run: python3 tools/balls.py"""
import io, os, urllib.request
from PIL import Image

RAW = 'https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/master/graphics/balls/'
NAMES = 'poke great ultra master safari level lure moon friend love heavy fast sport premier repeat timer nest net dive luxury heal quick dusk cherish dream beast strange park'.split()
OUT = os.path.join(os.path.dirname(__file__), '../client/public/balls')
os.makedirs(OUT, exist_ok=True)
for n in NAMES:
    im = Image.open(io.BytesIO(urllib.request.urlopen(RAW + n + '.png').read()))
    idx = im.load()
    rgba = im.convert('RGBA')
    px = rgba.load()
    for y in range(im.height):
        for x in range(im.width):
            if idx[x, y] == 0:
                px[x, y] = (0, 0, 0, 0)
    rgba.save(os.path.join(OUT, n + 'ball.png'))
print(len(NAMES), 'balls')
