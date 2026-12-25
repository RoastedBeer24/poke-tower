"""마이 하우스 놀이 가구 (owner's pick H10, 2026-12) and the bowl / memorial pieces, all from Emerald's own pictures:
the secret base's Slide, Red / Blue Tent, Surf Mat (= a paddling pool), Glass Ornament and Gold Shield (= the memorial frame),
the Safari Zone's Pokeblock feeder (= the food bowl), the field's item ball, Route 111's sand patch, and the farm's own fallen log.
-> client/public/town/chars/decor_g_<id>.png + chars.json. Even widths get 16 clear pixels on the left, so the picture covers
the piece's own tile and the one to its right. game/home.ts PLAY_DECOR lists the same ids.
Run: python3 tools/town/playdecor.py"""
import json
import os
import tempfile
from PIL import Image
import decor
from render import load_tileset

CHARS = decor.CHARS
SECRET = {'slide': 'SLIDE', 'tent_red': 'RED_TENT', 'tent_blue': 'BLUE_TENT', 'pool': 'SURF_MAT', 'glass': 'GLASS_ORNAMENT', 'keep': 'GOLD_SHIELD'}
SAND = ((0x118, 0x119, 0x11a), (0x120, 0x121, 0x122), (0x128, 0x129, 0x12a))   # tools/region/outdoor.py PATCH / DSAND


def field(mid, keep):
    pt, pm, _, pp = load_tileset('primary', 'gTileset_General')
    st, sm, _, sp = load_tileset('secondary', 'gTileset_Lilycove')
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = im.load()
    for k, e in enumerate(pm[mid] if mid < 512 else sm[mid - 512]):
        t, hf, vf, pal = e & 0x3FF, (e >> 10) & 1, (e >> 11) & 1, e >> 12
        if k < 4 and not keep and t in {g & 0x3FF for g in pm[1][:4]}:
            continue
        tile = pt[t] if t < 512 else st[t - 512] if t - 512 < len(st) else None
        if tile is None:
            continue
        cols = pp[pal] if pal < 6 else sp[pal]
        ox, oy = (k % 4 % 2) * 8, (k % 4 // 2) * 8
        for y in range(8):
            for x in range(8):
                c = tile[7 - y if vf else y][7 - x if hf else x]
                if c or (k < 4 and keep):
                    px[ox + x, oy + y] = cols[c] + (255,)
    return im


def main():
    out = {}
    with tempfile.TemporaryDirectory() as tmp:
        json.dump({}, open(os.path.join(tmp, 'chars.json'), 'w'))
        decor.CHARS, decor.PICK = tmp, decor.PICK + list(SECRET.values())
        decor.main()
        for k, d in SECRET.items():
            out[k] = Image.open(os.path.join(tmp, f'decor_{d.lower()}.png')).convert('RGBA')
    out['bowl'] = field(0x310, False)
    out['ball'] = Image.open(os.path.join(CHARS, 'item_ball.png')).convert('RGBA').crop((0, 0, 16, 16))
    out['log'] = Image.open(os.path.join(CHARS, 'fallen_log.png')).convert('RGBA')
    sand = Image.new('RGBA', (48, 48))
    for j, row in enumerate(SAND):
        for i, mid in enumerate(row):
            sand.paste(field(mid, True), (i * 16, j * 16))
    out['sand'] = sand
    path = os.path.join(CHARS, 'chars.json')
    meta = json.load(open(path))
    for k, im in out.items():
        if im.width % 32 == 0:
            pad = Image.new('RGBA', (im.width + 16, im.height), (0, 0, 0, 0))
            pad.paste(im, (16, 0))
            im = pad
        im.save(os.path.join(CHARS, f'decor_g_{k}.png'))
        meta[f'decor_g_{k}'] = {'w': im.width, 'h': im.height, 'frames': 1}
        print(k, im.size)
    json.dump(meta, open(path, 'w'))


if __name__ == '__main__':
    main()
