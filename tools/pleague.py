"""포켓몬 퍼즐리그 panels: Scarlet/Violet's own type icons (PokeAPI sprites) -> client/public/pleague/panels.png (6 of 48x48 in a row:
fire, water, grass, electric, poison, steel). Run: python3 tools/pleague.py"""
import io
import os
import urllib.request
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'public', 'pleague')
URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-ix/scarlet-violet/small/%d.png'
out = Image.new('RGBA', (6 * 48, 48), (0, 0, 0, 0))
for i, t in enumerate((10, 11, 12, 13, 4, 9)):
    im = Image.open(io.BytesIO(urllib.request.urlopen(URL % t).read())).convert('RGBA')
    out.alpha_composite(im.resize((48, 48), Image.LANCZOS), (i * 48, 0))
os.makedirs(OUT, exist_ok=True)
out.save(os.path.join(OUT, 'panels.png'))
print('ok')
