"""마이 하우스 furniture from Emerald's secret base decorations (pokeemerald src/data/decoration/header.h + tiles.h): each
decoration's own metatiles from the secret base tilesets (gTileset_SecretBase + gTileset_SecretBaseBrownCave, whose
decoration tiles are shared by every cave colour), both layers drawn on a transparent background (colour 0 = clear)
-> client/public/town/chars/decor_<id>.png (one frame, the decoration's own size: 16 px a block) + chars.json.
Dolls and cushions are object events (already in chars/, from sprites.py). game/home.ts DECOR lists the same ids.
Run: python3 tools/town/decor.py"""
import json
import os
import re
from PIL import Image
from render import fetch, load_tileset

HERE = os.path.dirname(os.path.abspath(__file__))
CHARS = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')

# Which ones the house sells (game/home.ts DECOR): the small and middle ones that fit a room or the farm.
PICK = [
    'SMALL_DESK', 'POKEMON_DESK', 'SMALL_CHAIR', 'POKEMON_CHAIR', 'HEAVY_CHAIR', 'PRETTY_CHAIR', 'COMFORT_CHAIR',
    'RAGGED_CHAIR', 'BRICK_CHAIR', 'CAMP_CHAIR', 'HARD_CHAIR',
    'RED_PLANT', 'TROPICAL_PLANT', 'PRETTY_FLOWERS', 'COLORFUL_PLANT', 'BIG_PLANT', 'GORGEOUS_PLANT',
    'RED_BRICK', 'YELLOW_BRICK', 'BLUE_BRICK', 'RED_BALLOON', 'BLUE_BALLOON', 'YELLOW_BALLOON', 'SOLID_BOARD',
    'TIRE', 'SAND_ORNAMENT', 'TV', 'ROUND_TV', 'CUTE_TV',
    'GLITTER_MAT', 'JUMP_MAT', 'SPIN_MAT',
    'BALL_POSTER', 'GREEN_POSTER', 'RED_POSTER', 'BLUE_POSTER', 'CUTE_POSTER',
    'PIKA_POSTER', 'LONG_POSTER', 'SEA_POSTER', 'SKY_POSTER', 'KISS_POSTER',
]


def main():
    labels = {n: int(v, 16) for n, v in re.findall(r'#define METATILE_SecretBase_(\w+)\s+(0x[0-9A-Fa-f]+)', open(fetch('include/constants/metatile_labels.h')).read())}
    gfx = {k: re.findall(r'DECOR_TILE\((\w+)\)', body) for k, body in re.findall(r'DecorGfx_(\w+)\[\] = \{(.*?)\};', open(fetch('src/data/decoration/tiles.h')).read(), re.S)}
    shape = dict(re.findall(r'\.id = DECOR_(\w+),.*?\.shape = DECORSHAPE_(\d+x\d+)', open(fetch('src/data/decoration/header.h')).read(), re.S))
    p_tiles, p_meta, _, p_pals = load_tileset('primary', 'gTileset_SecretBase')
    s_tiles, s_meta, _, s_pals = load_tileset('secondary', 'gTileset_SecretBaseBrownCave')

    # The bottom layer under a decoration is the base's own cave floor or wall: those tiles are left out.
    from collections import Counter
    under = Counter(e & 0x3FF for d in PICK for n in gfx[d] for e in s_meta[labels[n] - 512][:4])
    ground = {t for t, k in under.items() if k >= 5}

    def metatile(mid):
        im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
        px = im.load()
        mt = p_meta[mid] if mid < 512 else s_meta[mid - 512]
        for k, e in enumerate(mt):
            t, hf, vf, pal = e & 0x3FF, (e >> 10) & 1, (e >> 11) & 1, e >> 12
            tile = p_tiles[t] if t < 512 else s_tiles[t - 512] if t - 512 < len(s_tiles) else None
            if tile is None or (k < 4 and t in ground):
                continue
            colours = p_pals[pal] if pal < 6 else s_pals[pal]
            ox, oy = (k % 4 % 2) * 8, (k % 4 // 2) * 8
            for y in range(8):
                for x in range(8):
                    c = tile[7 - y if vf else y][7 - x if hf else x]
                    if c:
                        px[ox + x, oy + y] = colours[c] + (255,)
        return im

    meta = json.load(open(os.path.join(CHARS, 'chars.json')))
    for d in PICK:
        w, h = (int(v) for v in shape[d].split('x'))
        names = gfx[d]
        out = Image.new('RGBA', (w * 16, h * 16), (0, 0, 0, 0))
        for i, n in enumerate(names[:w * h]):
            out.alpha_composite(metatile(labels[n]), ((i % w) * 16, (i // w) * 16))
        key = 'decor_' + d.lower()
        out.save(os.path.join(CHARS, key + '.png'))
        meta[key] = {'w': w * 16, 'h': h * 16, 'frames': 1}
    json.dump(meta, open(os.path.join(CHARS, 'chars.json'), 'w'))
    print('ok', len(PICK))


if __name__ == '__main__':
    main()
