"""Emerald's PC box wallpapers (graphics/pokemon_storage/wallpapers, src/data/wallpapers.h): each one's tiles are its
frame.png tiles (the first -num_tiles of them, graphics_file_rules.mk) followed by bg.png's, drawn by tilemap.bin
(20x18 tiles) with the frame / bg palettes. Writes client/public/box/<name>.png (160x144).
Run: python3 tools/town/wallpapers.py"""
import os
import re
import struct
import urllib.request
from PIL import Image
from render import fetch

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'box')
NAMES = ['forest', 'city', 'desert', 'savanna', 'crag', 'volcano', 'snow', 'cave', 'beach', 'seafloor', 'river', 'sky',
         'polkadot', 'pokecenter', 'machine', 'plain']
RULES = 'https://raw.githubusercontent.com/pret/pokeemerald/master/graphics_file_rules.mk'


def tiles(im, limit=None):
    out = []
    for ty in range(im.height // 8):
        for tx in range(im.width // 8):
            out.append(im.crop((tx * 8, ty * 8, tx * 8 + 8, ty * 8 + 8)))
    return out[:limit] if limit else out


def palette(im):
    p = im.getpalette()
    return [tuple(p[i * 3:i * 3 + 3]) for i in range(16)]


def main():
    os.makedirs(OUT, exist_ok=True)
    rules = urllib.request.urlopen(RULES).read().decode()
    for name in NAMES:
        d = f'graphics/pokemon_storage/wallpapers/{name}/'
        limit = {}
        for part in ('frame', 'bg'):
            m = re.search(r'\$\(WALLPAPERGFXDIR\)/%s/%s\.4bpp: %%\.4bpp: %%\.png\n\t\$\(GFX\) \$< \$@ -num_tiles (\d+)' % (name, part), rules)
            limit[part] = int(m.group(1)) if m else None
        frame, bg = Image.open(fetch(d + 'frame.png')), Image.open(fetch(d + 'bg.png'))
        pals = [palette(frame), palette(bg)]
        ts = tiles(frame, limit['frame']) + tiles(bg, limit['bg'])
        raw = open(fetch(d + 'tilemap.bin'), 'rb').read()
        ents = struct.unpack('<%dH' % (len(raw) // 2), raw)
        w = 20
        h = len(ents) // w
        img = Image.new('RGBA', (w * 8, h * 8))
        for i, e in enumerate(ents):
            t = ts[e & 0x3FF] if (e & 0x3FF) < len(ts) else Image.new('P', (8, 8))
            if e >> 12 == 0: continue   # palette 0: nothing there (the corners beside the box name)
            pal = pals[(e >> 12) - 1]   # 1 = frame palette, 2 = bg palette
            px = t.load()
            tile = Image.new('RGBA', (8, 8))
            o = tile.load()
            for y in range(8):
                for x in range(8):
                    c = px[x, y] & 15
                    if c: o[x, y] = pal[c] + (255,)   # colour 0 is see-through on the GBA
            if e & 0x400: tile = tile.transpose(Image.FLIP_LEFT_RIGHT)
            if e & 0x800: tile = tile.transpose(Image.FLIP_TOP_BOTTOM)
            img.paste(tile, ((i % w) * 8, (i // w) * 8))
        img.save(os.path.join(OUT, name + '.png'))
        print(name, img.size, 'tiles', len(ts))


if __name__ == '__main__':
    main()
