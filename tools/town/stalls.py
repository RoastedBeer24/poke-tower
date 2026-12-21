"""노점 거리 (타워 광장) stalls: the PixelLab pictures in tools/stalls/<id>.png (64x48, tools/stalls_pl.py; owner's call) made
4 tiles tall for the town: 16 rows of the stall's back wall are repeated under the awning, so the vendor standing behind
the counter (game/bazaar.ts vendorAt) fits under it. Writes client/public/town/chars/stall_<id>.png (the whole stall, drawn
flat) and stall_<id>_top.png (only the awning, drawn over the vendor), both 80x64 (64 wide, a tile of padding on the right
so the town centres them on x0 + 2), and adds them to chars.json."""
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'stalls')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
# per picture: (rows of the awning, the plain back-wall rows repeated to make the stall 16 px taller)
CUT = {'tools': (20, (20, 28)), 'garden': (20, (20, 28)), 'ore': (18, (18, 26)), 'decor': (24, (24, 27))}
IDS = list(CUT)


def main():
    meta = json.load(open(os.path.join(OUT, 'chars.json')))
    for k in list(meta):
        if k.startswith('stall_'):
            del meta[k]
    for f in os.listdir(OUT):
        if f.startswith('stall_'):
            os.remove(os.path.join(OUT, f))
    for i in IDS:
        src = Image.open(os.path.join(SRC, f'{i}.png')).convert('RGBA')
        assert src.size == (64, 48), src.size
        AWNING, (w0, w1) = CUT[i]
        tall = Image.new('RGBA', (80, 64), (0, 0, 0, 0))
        tall.paste(src.crop((0, 0, 64, w0)), (0, 0))
        for k in range(16):
            tall.paste(src.crop((0, w0 + k % (w1 - w0), 64, w0 + k % (w1 - w0) + 1)), (0, w0 + k))
        tall.paste(src.crop((0, w0, 64, 48)), (0, w0 + 16))
        top = Image.new('RGBA', (80, 64), (0, 0, 0, 0))
        top.paste(tall.crop((0, 0, 80, AWNING)), (0, 0))
        tall.save(os.path.join(OUT, f'stall_{i}.png'))
        top.save(os.path.join(OUT, f'stall_{i}_top.png'))
        meta[f'stall_{i}'] = meta[f'stall_{i}_top'] = {'w': 80, 'h': 64, 'frames': 1}
    json.dump(meta, open(os.path.join(OUT, 'chars.json'), 'w'))
    print('ok', IDS)


if __name__ == '__main__':
    main()
