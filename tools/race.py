"""Track and obstacle art for the 전차 경주 (client/src/ui/components/Race.tsx), cut from real Emerald maps:
a ground tile per course (repeated under the lanes) and the obstacles. Run from the repo root: python3 tools/race.py"""
import os, sys, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'region'))
os.chdir(os.path.join(HERE, 'region'))
from mapkit import Map
from PIL import Image

OUT = os.path.join(HERE, '..', 'client', 'public', 'race')
TMP = os.path.join(HERE, '..', 'client', 'public', 'region', 'zzrace')
T = 16
# name: (source map, x, y, w, h) in tiles
CUTS = {
    'ground_grass': ('Route117', 53, 0, 2, 2),
    'ground_dirt': ('Route111', 0, 0, 2, 2),
    'ground_rock': ('Route113', 43, 2, 2, 2),
    'ground_road': ('Route110', 20, 30, 2, 2),
    'tallgrass': ('Route117', 40, 0, 1, 1),
    'fence': ('Route110', 10, 2, 1, 2),
}
os.makedirs(OUT, exist_ok=True)
rendered = {}
for name, (src, x, y, w, h) in CUTS.items():
    if src not in rendered:
        m = Map.copy('zzrace/' + src, src)
        m.save()
        b = Image.open(f'{TMP}/{src}_below.png').convert('RGBA')
        b.alpha_composite(Image.open(f'{TMP}/{src}_above.png').convert('RGBA'))
        rendered[src] = b
    rendered[src].crop((x * T, y * T, (x + w) * T, (y + h) * T)).save(f'{OUT}/{name}.png')
shutil.rmtree(TMP)
# The Rock Smash rock and the Strength boulder: first frame of the overworld objects.
for name, obj in (('rock', 'breakable_rock'), ('boulder', 'pushable_boulder')):
    Image.open(os.path.join(HERE, '..', 'client', 'public', 'town', 'chars', obj + '.png')).crop((0, 0, 16, 16)).save(f'{OUT}/{name}.png')
print('race art:', sorted(os.listdir(OUT)))
