"""포켓슬론 props from pokeemerald's field objects (graphics/object_events/pics/misc): the Rock Smash rock (4 frames:
whole -> crumbled) for 블록 스매시 and the Cut tree for 허들 대시 -> client/public/athlon (palette index 0 = clear)."""
import os, urllib.request
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'town', 'cache', 'ath')
OUT = os.path.join(HERE, '..', 'client', 'public', 'athlon')
RAW = 'https://raw.githubusercontent.com/pret/pokeemerald/master/graphics/object_events/pics/misc/{}.png'
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
for src, name in (('breakable_rock', 'rock'),):   # hurdles = home_icons/fallen_log.png (never the Cut tree)
    c = os.path.join(CACHE, src + '.png')
    if not os.path.exists(c):
        with urllib.request.urlopen(RAW.format(src), timeout=60) as r: open(c, 'wb').write(r.read())
    im = Image.open(c)
    rgba = im.convert('RGBA')
    px = rgba.load(); ix = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if ix[x, y] == 0: px[x, y] = (0, 0, 0, 0)
    rgba.save(os.path.join(OUT, name + '.png'))
print(os.listdir(OUT))
