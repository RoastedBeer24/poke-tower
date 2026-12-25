"""마이 하우스 농장 꾸미기 (owner's pick 11, 2026-12): garden pieces cut from Emerald's own metatiles (General, Mauville,
Petalburg): flower beds, the log fence, flower boxes, a wooden sign, bushes and a stone path. Plain grass tiles under a
piece are left out (the farm's own grass shows), except for the flower beds and the path, which are ground themselves.
-> client/public/town/chars/decor_g_<id>.png (16x16) + chars.json. game/home.ts GARDEN lists the same ids.
Run: python3 tools/town/farmdecor.py"""
import json
import os
from PIL import Image
from render import load_tileset

HERE = os.path.dirname(os.path.abspath(__file__))
CHARS = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
# id: (secondary tileset, metatile, keep the ground)
PIECES = {
    'flower_red': ('gTileset_Mauville', 0x004, True),
    'flower_pink': ('gTileset_Mauville', 0x208, True),
    'flower_yellow': ('gTileset_Mauville', 0x210, True),
    'flower_blue': ('gTileset_Mauville', 0x212, True),
    'fence': ('gTileset_Mauville', 0x291, False),
    'fence_post': ('gTileset_Mauville', 0x288, False),
    'flowerbox': ('gTileset_Mauville', 0x2b3, False),
    'flowerbox_red': ('gTileset_Mauville', 0x2b4, False),
    'sign': ('gTileset_Mauville', 0x207, False),
    'bush_round': ('gTileset_Petalburg', 0x202, False),
    'bush': ('gTileset_Petalburg', 0x204, False),
    'path': ('gTileset_Mauville', 0x05e, True),
    'rocks': ('gTileset_Mauville', 0x0c5, False),   # 바위 정원: General's grey boulder on grass
}


def main():
    G = load_tileset('primary', 'gTileset_General')
    secs = {n: load_tileset('secondary', n) for n in {p[0] for p in PIECES.values()}}
    ground = set(e & 0x3FF for e in G[1][0x001][:4])

    def metatile(sec, mid, keep):
        pt, pm, _, pp = G
        st, sm, _, sp = secs[sec]
        im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
        px = im.load()
        m = pm[mid] if mid < 512 else sm[mid - 512]
        for k, e in enumerate(m):
            t, hf, vf, pal = e & 0x3FF, (e >> 10) & 1, (e >> 11) & 1, e >> 12
            if k < 4 and t in ground and not keep:
                continue
            tile = pt[t] if t < 512 else (st[t - 512] if t - 512 < len(st) else None)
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

    meta = json.load(open(os.path.join(CHARS, 'chars.json')))
    for k, (sec, mid, keep) in PIECES.items():
        key = 'decor_g_' + k
        metatile(sec, mid, keep).save(os.path.join(CHARS, key + '.png'))
        meta[key] = {'w': 16, 'h': 16, 'frames': 1}
    json.dump(meta, open(os.path.join(CHARS, 'chars.json'), 'w'))
    print('ok', len(PIECES))


if __name__ == '__main__':
    main()
