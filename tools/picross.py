"""Pokemon Picross puzzles: Gen 7 menu icons (PokeAPI sprites) -> silhouettes at 10x10 and 15x15, kept only when a
line solver finishes them (one solution, no guessing). Output: client/src/data/picross.json
[{ "n": dex number, "s": size, "g": rows as hex numbers (bit = filled, leftmost cell = top bit) joined by '.' }]. Downloads cached in tools/town/cache/icons7."""
import json, os, sys, urllib.request
from itertools import combinations
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'town', 'cache', 'icons7')
OUT = os.path.join(HERE, '..', 'client', 'src', 'data', 'picross.json')
URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-vii/icons/{}.png'

def icon(n):
    p = os.path.join(CACHE, f'{n}.png')
    if not os.path.exists(p):
        try:
            with urllib.request.urlopen(URL.format(n), timeout=30) as r: data = r.read()
        except Exception:
            return None
        open(p, 'wb').write(data)
    return Image.open(p).convert('RGBA')

def grid(im, size):
    a = im.getchannel('A')
    box = a.point(lambda v: 255 if v > 100 else 0).getbbox()
    if not box: return None
    im = im.crop(box)
    w, h = im.size
    k = size / max(w, h)
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    # coverage per cell (box filter on alpha), then threshold
    alpha = im.getchannel('A').point(lambda v: 255 if v > 100 else 0).resize((nw, nh), Image.BOX)
    ox, oy = (size - nw) // 2, size - nh  # stand on the bottom like a sprite
    g = [[0] * size for _ in range(size)]
    for y in range(nh):
        for x in range(nw):
            if alpha.getpixel((x, y)) >= 110: g[oy + y][ox + x] = 1
    return g

def clue(line):
    out, run = [], 0
    for v in line:
        if v: run += 1
        elif run: out.append(run); run = 0
    if run: out.append(run)
    return out

def placements(c, n, known):
    """Every line fitting clue c that agrees with known (-1 unknown)."""
    res = []
    def rec(i, pos, line):
        if i == len(c):
            l = line + [0] * (n - len(line))
            if all(k < 0 or k == v for k, v in zip(known, l)): res.append(l)
            return
        rest = sum(c[i + 1:]) + len(c) - i - 1
        for s in range(pos, n - rest - c[i] + 1):
            l = line + [0] * (s - len(line)) + [1] * c[i] + ([0] if i < len(c) - 1 else [])
            if any(known[j] >= 0 and known[j] != l[j] for j in range(len(line), len(l))): continue
            rec(i + 1, len(l), l)
            if len(res) > 4000: return
    rec(0, 0, [])
    return res

def solves(g):
    n = len(g)
    rows = [clue(r) for r in g]; cols = [clue([g[y][x] for y in range(n)]) for x in range(n)]
    k = [[-1] * n for _ in range(n)]
    changed = True
    while changed:
        changed = False
        for horiz in (True, False):
            for i in range(n):
                known = k[i] if horiz else [k[y][i] for y in range(n)]
                if -1 not in known: continue
                ps = placements(rows[i] if horiz else cols[i], n, known)
                if not ps: return False
                for j in range(n):
                    if known[j] >= 0: continue
                    v = ps[0][j]
                    if all(p[j] == v for p in ps):
                        if horiz: k[i][j] = v
                        else: k[j][i] = v
                        changed = True
    return all(v >= 0 for r in k for v in r)

def main():
    os.makedirs(CACHE, exist_ok=True)
    top = int(sys.argv[1]) if len(sys.argv) > 1 else 809
    out = []
    for n in range(1, top + 1):
        im = icon(n)
        if im is None: continue
        for size in (10, 15):
            g = grid(im, size)
            if not g: continue
            filled = sum(map(sum, g))
            if filled < size * size * 0.2 or filled > size * size * 0.65: continue
            if not solves(g): continue
            out.append({'n': n, 's': size, 'g': '.'.join(format(int(''.join(map(str, r)), 2), 'x') for r in g)})
    json.dump(out, open(OUT, 'w'), separators=(',', ':'))
    print(len(out), 'puzzles', sum(1 for p in out if p['s'] == 10), 'of 10x10')

if __name__ == '__main__': main()
