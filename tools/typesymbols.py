"""The type symbols on the maze's round touch buttons: Scarlet/Violet's own type icons (PokeAPI sprites), only the white symbol, all eighteen
in a row by their number -> client/public/maze/types.png (18 of 40x40). Run: python3 tools/typesymbols.py"""
import io
import os
import urllib.request
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'public', 'maze')
URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-ix/scarlet-violet/small/%d.png'
out = Image.new('RGBA', (18 * 40, 40), (0, 0, 0, 0))
for i in range(18):
    im = Image.open(io.BytesIO(urllib.request.urlopen(URL % (i + 1)).read())).convert('RGBA')
    back = im.getpixel((im.width // 2, 2))[:3]  # the icon's own colour: what is not it is the symbol
    far = max(sum(255 - c for c in back), 1)
    a = Image.new('L', im.size)
    a.putdata([min(255, round(255 * max(0, sum(c - b for c, b in zip(p[:3], back))) / far)) * p[3] // 255 for p in im.getdata()])
    white = Image.new('RGBA', im.size, (255, 255, 255, 0))
    white.putalpha(a)
    out.alpha_composite(white.resize((40, 40), Image.LANCZOS), (i * 40, 0))
out.save(os.path.join(OUT, 'types.png'))
print('ok', back)
