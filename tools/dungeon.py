#!/usr/bin/env python3
"""포켓몬 불가사의 던전 (client/src/game/games/dungeon): pictures from the real Mystery Dungeon games.

Tiles: ripped tilesets of the DS / GBA games (github.com/keldaan-ag/pokemon-mystery-dungeon-tilesets, a checkout given as argument),
24 px tiles, 47 ways a cell can join its neighbours. Pokemon: PMDCollab's SpriteCollab (Chunsoft's sprites and the collaborators',
CC BY-NC 4.0, credited in Settings). Downloads go to tools/town/cache/pmd (git-ignored).

  python3 -I tools/dungeon.py <tilesets checkout> <pmd-red checkout>   ->  client/public/dungeon/{tiles,mons}/*.png, portraits.png, client/src/data/dungeonmons.json

A new Pokemon in the dungeon = its line here, run again."""
import concurrent.futures as cf, json, os, re, sys, urllib.request
import xml.etree.ElementTree as ET
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE, OUT = ROOT + '/tools/town/cache/pmd', ROOT + '/client/public/dungeon'
RAW = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/'
TILES = {'forest': 'TREESHROUD_FOREST_01F_08F', 'darkforest': 'MYSTIFYING_FOREST', 'amethyst': 'CRYSTAL_CAVE_01F_05F', 'icecrystal': 'CRYSTAL_CROSSING', 'magma': 'MAGMA_CAVERN_08F_17F', 'skytower': 'SKY_TOWER'}
# national dex numbers, line by line
LINES = """1 2 3|4 5 6|7 8 9|152 153 154|155 156 157|158 159 160|252 253 254|255 256 257|258 259 260|387 388 389|390 391 392|393 394 395
172 25 26|403 404 405|447 448|265 266 267|163 164|43 44 45|161 162|285 286|273 274 275|46 47|127|214|123|280 281 282|167 168|198
41 42 169|74 75 76|304 305 306|302|303|296 297|299|95|207|337|338|361 362|220 221
218 219|322 323|228 229|126|324|58 59|77 78|37 38|333 334|227|177 178|371 372 373|147 148 149|142|374 375 376|355 356|359
251|719|384|352"""
NUMS = [int(n) for n in re.findall(r'\d+', LINES)]
ANIMS = ['Walk', 'Idle', 'Attack', 'Shoot', 'Hurt', 'Sleep']

def get(path):
    f = f'{CACHE}/{path}'
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        for k in range(4):
            try: data = urllib.request.urlopen(RAW + path, timeout=30).read(); break
            except Exception as e:
                if '404' in str(e): return None
                if k == 3: raise
        with open(f + '.tmp', 'wb') as o: o.write(data)
        os.replace(f + '.tmp', f)
    return f

def bake(frame, shadow, size):
    """A frame with its shadow under it: the sheet's coloured dots, by the Pokemon's shadow size (green < red < blue)."""
    out = Image.new('RGBA', frame.size); src, dst = shadow.load(), out.load()
    for y in range(frame.size[1]):
        for x in range(frame.size[0]):
            r, g, b, a = src[x, y]
            if a and ((r, g, b) == (255, 255, 255) or g and not r or (r and size >= 1 and not b) or (b and size >= 2)): dst[x, y] = (0, 0, 0, 84)
    out.alpha_composite(frame)
    return out

def mon(n):
    base = f'sprite/{n:04d}/'
    xml = get(base + 'AnimData.xml')
    if not xml: return n, None
    root = ET.parse(xml).getroot(); size = int(root.findtext('ShadowSize') or 1)
    by = {a.findtext('Name'): a for a in root.iter('Anim')}
    sheets, info = [], {}
    for name in ANIMS:
        a, src = by.get(name), name
        while a is not None and a.findtext('CopyOf'): src = a.findtext('CopyOf'); a = by.get(src)
        if a is None: continue
        fw, fh = int(a.findtext('FrameWidth')), int(a.findtext('FrameHeight'))
        dur = [int(d.text) for d in a.find('Durations')]
        pa, ps = get(f'{base}{src}-Anim.png'), get(f'{base}{src}-Shadow.png')
        if not pa or not ps: continue
        im, sh = Image.open(pa).convert('RGBA'), Image.open(ps).convert('RGBA')
        rows, cols = im.height // fh, im.width // fw
        assert cols >= len(dur) and rows in (1, 8), (n, name, rows, cols)
        fr = [[bake(im.crop((c * fw, r * fh, c * fw + fw, r * fh + fh)), sh.crop((c * fw, r * fh, c * fw + fw, r * fh + fh)), size) for c in range(len(dur))] for r in range(rows)]
        boxes = [f.getbbox() for row in fr for f in row if f.getbbox()]
        x0, y0, x1, y1 = min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)
        w, h = x1 - x0, y1 - y0
        sheet = Image.new('RGBA', (w * len(dur), h * rows))
        for r, row in enumerate(fr):
            for c, f in enumerate(row): sheet.paste(f.crop((x0, y0, x1, y1)), (c * w, r * h))
        hit = a.findtext('HitFrame')
        info[name.lower()] = dict(w=w, h=h, x=fw // 2 - x0, y=fh // 2 - y0, d=dur, r=rows, **({'hit': int(hit)} if hit else {}))
        sheets.append((name.lower(), sheet))
    if 'walk' not in info: return n, None
    W, y = max(s.width for _, s in sheets), 0
    img = Image.new('RGBA', (W, sum(s.height for _, s in sheets)))
    for k, s in sheets: img.paste(s, (0, y)); info[k]['t'] = y; y += s.height
    colors = img.getcolors(256)
    if colors: # an exact palette: a third of the size
        pal = [c for _, c in colors]; at = {c: i for i, c in enumerate(pal)}
        p = Image.new('P', img.size); p.putdata([at[c] for c in img.get_flattened_data()])
        p.putpalette([v for c in pal for v in c[:3]]); p.save(f'{OUT}/mons/{n}.png', transparency=bytes(c[3] for c in pal), optimize=True)
    else: img.save(f'{OUT}/mons/{n}.png', optimize=True)
    who = [l.split('\t')[1] for l in open(get(base + 'credits.txt'), encoding='utf8').read().splitlines() if '\t' in l] if get(base + 'credits.txt') else []
    return n, dict(a=info, who=who)

def traps(red):
    """Stairs and traps from Red Rescue Team's own data (github.com/pret/pmd-red): 29 pictures of 3x3 GBA tiles, two palettes."""
    t = open(red + '/data/dungeon/trappat.inc').read()
    part = lambda name: bytes(int(x, 16) for x in re.findall(r'0x([0-9a-f]{2})', re.search(name + r':\n(.*?)\n\n?\.global', t, re.S)[1]))
    raw, pal = part('trappat')[4:], part('gUnknown_84F4520')
    use = [int(x) for x in re.search(r'gUnknown_80F5F70\[.*?= \{(.*?)\}', open(red + '/src/dungeon_config.c').read())[1].split(',')]
    out = Image.new('RGBA', (24 * 29, 24)); px = out.load()
    for i in range(29):
        for n in range(9):
            for k in range(64):
                b = raw[(i * 9 + n) * 32 + k // 2]; c = b >> 4 if k & 1 else b & 15
                if c: px[i * 24 + n % 3 * 8 + k % 8, n // 3 * 8 + k // 8] = (*pal[((use[i] - 12) * 16 + c) * 4:][:3], 255)
    out.save(f'{OUT}/traps.png', optimize=True)

def tiles(src):
    ts = open(src + '/src/types/index.ts', encoding='utf8').read()
    coord = {m[0]: (int(m[1]), int(m[2])) for m in re.findall(r'^\s+(\w+): \{ x: (\d+), y: (\d+) \}', ts, re.M)}
    masks = sorted((int(a), b) for a, b in re.findall(r'^\s+(\d+): Mask\.(\w+)', ts, re.M))
    assert len(masks) == 47
    info = {}
    for key, name in TILES.items():
        heads = re.findall(r'Header\.(\w+)', re.search(name + r': \{.*?tileset: \[(.*?)\]', ts, re.S)[1])
        im = Image.open(f'{src}/public/tilesets/{name}.png').convert('RGBA')
        cell = lambda h, m: im.crop((((heads.index(h) * 3 + coord[m][0]) * 25 + 1), coord[m][1] * 25 + 1, (heads.index(h) * 3 + coord[m][0]) * 25 + 25, coord[m][1] * 25 + 25))
        rows = [h for h in heads if h.split('_')[0] in ('WALL', 'GROUND', 'WATER')]
        out, have = Image.new('RGBA', (47 * 24, len(rows) * 24)), []
        for r, h in enumerate(rows):
            got = []
            for i, (_, m) in enumerate(masks):
                c = cell(h, m)
                if c.getchannel('A').getextrema()[1] and c.getpixel((12, 12))[3]: out.paste(c, (i * 24, r * 24)); got.append(i)
            have.append(got)
            if h in ('WALL', 'GROUND', 'WATER'): assert len(got) == 47, (name, h, len(got))
        out.save(f'{OUT}/tiles/{key}.png', optimize=True)
        info[key] = [dict(k={'WALL': 'w', 'GROUND': 'g', 'WATER': 'a'}[h.split('_')[0]], **({} if len(have[r]) == 47 else {'m': have[r]})) for r, h in enumerate(rows)]
    return dict(masks=[m for m, _ in masks], sets=info)

if __name__ == '__main__':
    for d in ('mons', 'tiles'): os.makedirs(f'{OUT}/{d}', exist_ok=True)
    data = dict(tiles=(traps(sys.argv[2]), tiles(sys.argv[1]))[1], mons={}, portraits=[])
    with cf.ThreadPoolExecutor(20) as ex:
        list(ex.map(get, [f'{k}/{n:04d}/{f}' for n in NUMS for k, f in [('sprite', 'AnimData.xml'), ('sprite', 'credits.txt'), ('portrait', 'Normal.png'), ('portrait', 'credits.txt')] + [('sprite', f'{a}-{p}.png') for a in ANIMS for p in ('Anim', 'Shadow')]]))
    names = {l.split('\t')[1]: l.split('\t')[0] for l in open(get('credit_names.txt'), encoding='utf8').read().splitlines() if l.count('\t') >= 1}
    who, bad = set(), []
    with cf.ProcessPoolExecutor() as ex:
        for n, r in ex.map(mon, NUMS):
            if not r: bad.append(n); continue
            who |= set(r['who']); data['mons'][n] = r['a']
    assert not bad, f'no sprites: {bad}'
    sheet = Image.new('RGBA', (40 * 16, 40 * -(-len(NUMS) // 16)))
    for i, n in enumerate(NUMS):
        f = get(f'portrait/{n:04d}/Normal.png')
        if f: sheet.paste(Image.open(f).convert('RGBA'), (i % 16 * 40, i // 16 * 40)); data['portraits'].append(n)
        else: data['portraits'].append(0); print('no portrait', n)
        c = get(f'portrait/{n:04d}/credits.txt')
        if c: who |= {l.split('\t')[1] for l in open(c, encoding='utf8').read().splitlines() if '\t' in l}
    sheet.save(f'{OUT}/portraits.png', optimize=True)
    data['credits'] = sorted({n for w in who if w != 'CHUNSOFT' and (n := (names.get(w) or w).strip('"<>')) and not re.fullmatch(r'@!?\d+', n)}, key=str.lower) # ids nobody put a name to are left out
    json.dump(data.pop('credits'), open(ROOT + '/client/src/data/dungeoncredits.json', 'w', encoding='utf8'), ensure_ascii=False)
    json.dump(data, open(ROOT + '/client/src/data/dungeonmons.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(len(NUMS), 'Pokemon')
