"""Named trainers PokeRogue has no art for (they used a class stand-in): Showdown's trainer sprites
→ client/public/trainers/sd/<id>.png + one-frame atlas (same treatment as the heroes' battle front, tools/town/hero.py).
ids are this game's sprite ids (game/regions.ts, game/facility/facility.ts); `assets.ts` `SD_TRAINERS` lists them.
Run: python3 tools/sdtrainers.py (downloads go to tools/town/cache/sdtrainers)."""
import json, os, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, 'town', 'cache', 'sdtrainers')
OUT = os.path.join(ROOT, '..', 'client', 'public', 'trainers', 'sd')
URL = 'https://play.pokemonshowdown.com/sprites/trainers/{}.png'
SCALE = 2
# our id -> Showdown file
TRAINERS = {
    'silver': 'silver', 'n': 'n', 'tateandliza': 'tateandliza-gen6', 'hop': 'hop',
    'ilima': 'ilima', 'lana': 'lana', 'kiawe': 'kiawe', 'mallow': 'mallow', 'sophocles': 'sophocles', 'mina': 'mina',
    'nanu': 'nanu', 'hapu': 'hapu',
    'palmer': 'palmer', 'thorton': 'thorton', 'dahlia': 'dahlia', 'evelyn': 'evelyn', 'dana': 'dana', 'morgan': 'morgan', 'nita': 'nita',
}


def fetch(name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name + '.png')
    if not os.path.exists(path):
        subprocess.run(['curl', '-sfL', '-o', path, URL.format(name)], check=True)
    return path


def main():
    os.makedirs(OUT, exist_ok=True)
    for ours, sd in TRAINERS.items():
        im = Image.open(fetch(sd)).convert('RGBA')
        im = im.crop(im.getbbox())
        W, H = im.width + 4, im.height + 2
        cell = Image.new('RGBA', (W, H))
        cell.alpha_composite(im, (2, H - 1 - im.height))
        cell = cell.resize((W * SCALE, H * SCALE), Image.NEAREST)
        W, H = cell.size
        cell.save(os.path.join(OUT, ours + '.png'), optimize=True)
        fr = {'filename': '0000', 'frame': {'x': 0, 'y': 0, 'w': W, 'h': H},
              'spriteSourceSize': {'x': 0, 'y': 0, 'w': W, 'h': H}, 'sourceSize': {'w': W, 'h': H}}
        with open(os.path.join(OUT, ours + '.json'), 'w') as fh:
            json.dump({'frames': [fr]}, fh)
    print(len(TRAINERS), 'trainers')


if __name__ == '__main__':
    main()
