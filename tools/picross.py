"""Pokemon Picross puzzles in colour: each Gen 7 menu icon (PokeAPI sprites) is used pixel for pixel (cropped to the
Pokemon, nothing scaled), its colours merged down to a few, and kept only when a colour line solver finishes it (one
solution, no guessing). Output: client/src/data/picross.json
[{ "n": dex number, "w": width, "h": height, "p": ["rrggbb", ...] (colour 1, 2, ...), "g": rows joined by '.', each row
one character per cell ('0' empty, '1'... colour) }]. Downloads cached in tools/town/cache/icons7.
Run: python3 tools/picross.py [last dex number] [--preview out.png]"""
import json, os, sys, urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'town', 'cache', 'icons7')
OUT = os.path.join(HERE, '..', 'client', 'src', 'data', 'picross.json')
URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-vii/icons/{}.png'
MAX_SIDE = 30   # bigger icons are left out (too small to tap on a phone)
MIN_SIDE = 12
MAX_COLORS = 5  # colours a puzzle uses (besides empty)
MIN_GAP = 150   # two colours this close are drawn further apart (the lighter one lighter), so clue boxes tell them apart

def icon(n):
    p = os.path.join(CACHE, f'{n}.png')
    if not os.path.exists(p):
        try:
            with urllib.request.urlopen(URL.format(n), timeout=30) as r: data = r.read()
        except Exception:
            return None
        open(p, 'wb').write(data)
    return Image.open(p).convert('RGBA')

def dist(a, b):
    # perceptual-ish distance (redmean)
    r = (a[0] + b[0]) / 2
    dr, dg, db = a[0] - b[0], a[1] - b[1], a[2] - b[2]
    return ((2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db) ** 0.5

def lum(c): return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

def reduce(counts, k):
    """Merge the closest colours (weighted by pixel count) until k are left. The darkest colour (the outline) is kept
    as it is: everything merged into it would blur the drawing."""
    cols = [[list(c), n, [c]] for c, n in counts.items()]
    while len(cols) > k:
        best = None
        dark = min(range(len(cols)), key=lambda i: lum(cols[i][0]))
        for i in range(len(cols)):
            for j in range(i + 1, len(cols)):
                d = dist(cols[i][0], cols[j][0])
                # small groups merge first: a big area keeps its colour
                d *= (min(cols[i][1], cols[j][1]) ** 0.35)
                if dark in (i, j): d *= 3
                if best is None or d < best[0]: best = (d, i, j)
        _, i, j = best
        a, b = cols[i], cols[j]
        keep, gone = (a, b) if (i == dark or (j != dark and a[1] >= b[1])) else (b, a)
        keep[1] += gone[1]; keep[2] += gone[2]
        cols.remove(gone)
    mapping = {}
    for idx, (c, n, members) in enumerate(cols):
        for m in members: mapping[m] = idx
    return [tuple(c[0]) for c in cols], mapping

def grid(im):
    a = im.getchannel('A')
    box = a.point(lambda v: 255 if v > 100 else 0).getbbox()
    if not box: return None
    im = im.crop(box)
    w, h = im.size
    if max(w, h) > MAX_SIDE or max(w, h) < MIN_SIDE: return None
    px = im.load()
    counts = {}
    for y in range(h):
        for x in range(w):
            r, g, b, al = px[x, y]
            if al > 100: counts[(r, g, b)] = counts.get((r, g, b), 0) + 1
    pal, mapping = reduce(counts, MAX_COLORS)
    # order: darkest first (the outline is colour 1)
    order = sorted(range(len(pal)), key=lambda i: lum(pal[i]))
    rank = {o: i + 1 for i, o in enumerate(order)}
    g = [[0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, gg, b, al = px[x, y]
            if al > 100: g[y][x] = rank[mapping[(r, gg, b)]]
    return spread([pal[o] for o in order]), g

def spread(pal):
    """Pull too-close colours apart: the lighter of a close pair is mixed toward white (dark greys of an outline and its
    shading look alike in a small clue box)."""
    out = [list(c) for c in pal]  # darkest first
    for i in range(1, len(out)):
        for _ in range(12):
            if all(dist(out[i], out[j]) >= MIN_GAP for j in range(i)): break
            out[i] = [min(255, round(v + (255 - v) * 0.12)) for v in out[i]]
    return [tuple(c) for c in out]

def clue(line):
    out, run, col = [], 0, 0
    for v in line:
        if v and v == col: run += 1
        else:
            if run: out.append((run, col))
            run, col = (1, v) if v else (0, 0)
    if run: out.append((run, col))
    return out

def line_solve(c, known):
    """Colour nonogram line solver. known[i] = set of colours still possible (0 = empty). Returns the narrowed sets or
    None if no line fits. Forward G[j][t]: blocks 0..j-1 placed within cells [0, t), the other cells empty;
    backward H[j][t]: blocks j.. placed within [t, n). Same-coloured neighbours need a gap; different ones may touch."""
    n, k = len(known), len(c)
    em = [0 in s for s in known]
    ok = [[col in known[i] for i in range(n)] for _, col in c] if c else []
    def fits(j, s):
        L = c[j][0]
        return s >= 0 and s + L <= n and all(ok[j][s:s + L])
    G = [[False] * (n + 1) for _ in range(k + 1)]
    G[0][0] = True
    for t in range(1, n + 1): G[0][t] = G[0][t - 1] and em[t - 1]
    for j in range(k):
        L = c[j][0]
        gap = 1 if j > 0 and c[j - 1][1] == c[j][1] else 0
        for t in range(n + 1):
            v = t > 0 and G[j + 1][t - 1] and em[t - 1]
            s = t - L
            if not v and s >= 0 and fits(j, s):
                v = (G[j][s - 1] and em[s - 1]) if gap else G[j][s]
                if gap and s == 0: v = False
            G[j + 1][t] = v
    if not G[k][n]: return None
    H = [[False] * (n + 2) for _ in range(k + 1)]
    H[k][n] = True
    for t in range(n - 1, -1, -1): H[k][t] = H[k][t + 1] and em[t]
    for j in range(k - 1, -1, -1):
        L = c[j][0]
        gap = 1 if j < k - 1 and c[j + 1][1] == c[j][1] else 0
        for t in range(n, -1, -1):
            v = t < n and H[j][t + 1] and em[t]
            if not v and fits(j, t):
                e = t + L
                v = (e < n and em[e] and H[j + 1][e + 1]) if gap else H[j + 1][e]
            H[j][t] = v
    out = [set() for _ in range(n)]
    for i in range(n):
        if em[i] and any(G[j][i] and H[j][i + 1] for j in range(k + 1)): out[i].add(0)
    for j in range(k):
        L, col = c[j]
        gp = 1 if j > 0 and c[j - 1][1] == col else 0
        gn = 1 if j < k - 1 and c[j + 1][1] == col else 0
        for s in range(0, n - L + 1):
            if not fits(j, s): continue
            pre = (s > 0 and em[s - 1] and G[j][s - 1]) if gp else G[j][s]
            if not pre: continue
            e = s + L
            post = (e < n and em[e] and H[j + 1][e + 1]) if gn else H[j + 1][e]
            if not post: continue
            for i in range(s, e): out[i].add(col)
    return out

def solves(g, ncol):
    h, w = len(g), len(g[0])
    rows = [clue(r) for r in g]; cols = [clue([g[y][x] for y in range(h)]) for x in range(w)]
    allc = set(range(ncol + 1))
    k = [[set(allc) for _ in range(w)] for _ in range(h)]
    dirty_r, dirty_c = set(range(h)), set(range(w))
    while dirty_r or dirty_c:
        for y in list(dirty_r):
            dirty_r.discard(y)
            r = line_solve(rows[y], k[y])
            if r is None: return False
            for x in range(w):
                if r[x] != k[y][x]: k[y][x] = r[x]; dirty_c.add(x)
        for x in list(dirty_c):
            dirty_c.discard(x)
            r = line_solve(cols[x], [k[y][x] for y in range(h)])
            if r is None: return False
            for y in range(h):
                if r[y] != k[y][x]: k[y][x] = r[y]; dirty_r.add(y)
    return all(len(s) == 1 for row in k for s in row)

def preview(out, path, cell=4):
    cols = 16
    W, H = MAX_SIDE * cell + 6, MAX_SIDE * cell + 6
    rows = (len(out) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * W, rows * H), (250, 246, 227))
    for i, p in enumerate(out):
        ox, oy = (i % cols) * W + 3, (i // cols) * H + 3
        pal = [tuple(int(c[k:k + 2], 16) for k in (0, 2, 4)) for c in p['p']]
        for y, r in enumerate(p['g'].split('.')):
            for x, ch in enumerate(r):
                if ch != '0':
                    for dy in range(cell):
                        for dx in range(cell): sheet.putpixel((ox + x * cell + dx, oy + y * cell + dy), pal[int(ch) - 1])
    sheet.save(path)

def main():
    os.makedirs(CACHE, exist_ok=True)
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    top = int(args[0]) if args else 809
    out, tried = [], 0
    for n in range(1, top + 1):
        im = icon(n)
        if im is None: continue
        r = grid(im)
        if not r: continue
        tried += 1
        pal, g = r
        h, w = len(g), len(g[0])
        filled = sum(1 for row in g for v in row if v)
        if filled < w * h * 0.3: continue
        if not solves(g, len(pal)): continue
        out.append({'n': n, 'w': w, 'h': h, 'p': ['%02x%02x%02x' % c for c in pal], 'g': '.'.join(''.join(map(str, row)) for row in g)})
    json.dump(out, open(OUT, 'w'), separators=(',', ':'))
    print(len(out), 'puzzles of', tried)
    if '--preview' in sys.argv: preview(out, sys.argv[sys.argv.index('--preview') + 1])

if __name__ == '__main__': main()
