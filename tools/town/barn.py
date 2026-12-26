"""축사 (home_barn: the Pokemon Day Care's house on Route 117) and 버섯 재배장 (home_mush: Route 113's Glass Workshop), 마이 하우스,
2026-12: cut out of Emerald's own maps block for block
(its grass left out) -> client/public/town/chars/home_barn.png (4 tiles wide, one empty tile on the right as tools/home.py
does for even widths) and the menu icon public/home/items/barn.png (the same picture at a quarter).
Run: python3 tools/town/barn.py"""
import json
import os
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'region'), HERE]
import mapkit  # noqa: E402
from render import load_tileset  # noqa: E402

PUB = os.path.join(HERE, '..', '..', 'client', 'public')
# name -> (map, x, y, w, h): barn = the house on Route 117 (its door is (51, 5)), mush = Route 113's (door (33, 5))
HOUSES = {'barn': ('Route117', 50, 2, 4, 4), 'mush': ('Route113', 32, 2, 4, 4)}


def main(name):
    MAP, X, Y, W, H = HOUSES[name]
    w, _, cells, (p, s) = mapkit.source(MAP)
    pt, pm, _, pp = load_tileset('primary', p)
    st, sm, _, sp = load_tileset('secondary', s)
    grass = {e & 0x3FF for e in pm[1][:4]}
    out = Image.new('RGBA', ((W + 1) * 16, H * 16), (0, 0, 0, 0))
    px = out.load()
    for j in range(H):
        for i in range(W):
            m = cells[(Y + j) * w + X + i] & 0x3FF
            for k, e in enumerate(pm[m] if m < 512 else sm[m - 512]):
                t, hf, vf, pal = e & 0x3FF, (e >> 10) & 1, (e >> 11) & 1, e >> 12
                if k < 4 and t in grass:
                    continue
                tile = pt[t] if t < 512 else st[t - 512] if t - 512 < len(st) else None
                if tile is None:
                    continue
                cols = pp[pal] if pal < 6 else sp[pal]
                for y in range(8):
                    for x in range(8):
                        c = tile[7 - y if vf else y][7 - x if hf else x]
                        if c:
                            px[i * 16 + (k % 4 % 2) * 8 + x, j * 16 + (k % 4 // 2) * 8 + y] = cols[c] + (255,)
    # grass showing through at the corners (the house's own tiles carry it): flood from the border
    ground = {pp[(e >> 12)][c] for e in pm[1][:4] for row in pt[e & 0x3FF] for c in row if c}
    todo = [(x, y) for x in range(W * 16) for y in (0, H * 16 - 1)] + [(x, y) for y in range(H * 16) for x in (0, W * 16 - 1)]
    seen = set()
    while todo:
        x, y = todo.pop()
        if (x, y) in seen or not (0 <= x < W * 16 and 0 <= y < H * 16):
            continue
        seen.add((x, y))
        if px[x, y][3] and px[x, y][:3] not in ground:
            continue
        px[x, y] = (0, 0, 0, 0)
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    if name == 'mush':   # Route 113's ash and the house's cast shadow on it, outside the house's own outline
        for y in range(H * 16):
            for x in range(W * 16):
                if y in (0, H * 16 - 1) or (y >= 39 and (x < 2 or x >= 62)):
                    px[x, y] = (0, 0, 0, 0)
    path = os.path.join(PUB, 'town', 'chars', 'chars.json')
    meta = json.load(open(path))
    out.save(os.path.join(PUB, 'town', 'chars', f'home_{name}.png'))
    meta[f'home_{name}'] = {'w': out.width, 'h': out.height, 'frames': 1}
    json.dump(meta, open(path, 'w'))
    pic = out.crop(out.getbbox())
    icon = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    small = pic.resize((22, round(22 * pic.height / pic.width)), Image.LANCZOS)
    small.putalpha(small.getchannel('A').point(lambda a: 255 if a > 127 else 0))
    icon.alpha_composite(small, (1, (24 - small.height) // 2))
    icon.save(os.path.join(PUB, 'home', 'items', f'{name}.png'))
    print(name, out.size, pic.size)


if __name__ == '__main__':
    for n in sys.argv[1:] or HOUSES:
        main(n)
