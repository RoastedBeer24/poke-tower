"""아스달 옛글 (the ancient script): pokeemerald's Unown party icons (graphics/pokemon/unown/<form>/icon.png, first frame)
as carved silhouettes, one per letter: client/public/glyph/<a-z>.png. The cipher itself is game/oldScript.ts.
Run: python3 tools/town/glyphs.py"""
import os
import string
from PIL import Image
from render import fetch

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'glyph')
INK = (58, 42, 30, 255)


def main():
    os.makedirs(OUT, exist_ok=True)
    for c in string.ascii_lowercase:
        im = Image.open(fetch(f'graphics/pokemon/unown/{c}/icon.png'))
        idx = im.crop((0, 0, 32, 32)).load()          # palette index 0 = see-through
        rgb = im.convert('RGB').crop((0, 0, 32, 32)).load()
        out = Image.new('RGBA', (32, 32))
        o = out.load()
        for y in range(32):
            for x in range(32):
                # Dark body = carved ink; the light eye stays a hole in the stone.
                if idx[x, y] and sum(rgb[x, y]) < 360:
                    o[x, y] = INK
        out = out.crop(out.getbbox())
        out.save(os.path.join(OUT, c + '.png'))
    print('glyphs', len(string.ascii_lowercase))


if __name__ == '__main__':
    main()
