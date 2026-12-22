"""마이 하우스 낫 (owner's call, 2026-12): the farm's weeds and cut flower beds, cut from Emerald's own maps (no drawing).
  chars/farm_weed.png  = the tall grass metatile (0x00D) as Route 101 draws it (below + above layer)
  chars/farm_grass.png = a plain grass cell of the farm (asdal/home, drawn by maps/home.py), laid over a flower cell once it is cut
Run after maps/home.py (build.py)."""
import json, os, shutil
from PIL import Image
from mapkit import Map, OUT

CHARS = os.path.join(OUT, '..', 'town', 'chars')
TALL = 0x00D
m = Map.copy('farmtmp/r101', 'Route101')
m.save()
below = Image.open(os.path.join(OUT, 'farmtmp', 'r101_below.png')).convert('RGBA')
above = Image.open(os.path.join(OUT, 'farmtmp', 'r101_above.png')).convert('RGBA')
cell = next(i for i, c in enumerate(m.cells) if c & 0x3FF == TALL)
x, y = (cell % m.w) * 16, (cell // m.w) * 16  # region maps have no pad
im = below.crop((x, y, x + 16, y + 16))
im.alpha_composite(above.crop((x, y, x + 16, y + 16)))
im.save(os.path.join(CHARS, 'farm_weed.png'))
shutil.rmtree(os.path.join(OUT, 'farmtmp'), ignore_errors=True)
ground = json.load(open(os.path.join(OUT, 'asdal', 'home.json')))
pad = ground['pad']
till = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'src', 'data', 'farmground.json')))['till']
gx, gy = next((x, y) for y, r in enumerate(till) for x, c in enumerate(r) if c == '0' and y > 2)
farm = Image.open(os.path.join(OUT, 'asdal', 'home_below.png')).convert('RGBA')
farm.crop(((gx + pad) * 16, (gy + pad) * 16, (gx + pad + 1) * 16, (gy + pad + 1) * 16)).save(os.path.join(CHARS, 'farm_grass.png'))
print('weed from Route101 cell', cell, 'grass from farm', (gx, gy))
