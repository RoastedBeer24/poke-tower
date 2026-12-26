#!/usr/bin/env python3
"""전설 보스전 (client/src/game/legend): pictures from the real games.

Pokemon: PMDCollab's SpriteCollab (Chunsoft's sprites and the collaborators', CC BY-NC 4.0, credited in Settings), eight directions; the bosses with every gesture they
have (`BOSS`), the player's own Pokemon with three (`ALLY`): every last-stage Pokemon that has a set, its Megas and regional forms too. No shadows: the scene draws those.
Ground and rocks: Emerald's own cave tiles. Downloads go to tools/town/cache/pmd (git-ignored).

  python3 -I tools/legend.py [--mons] [--places]   ->  client/public/legend/{mons,places}, client/src/data/legendmons.json, legendcredits.json

A new boss = its line in BOSS, run again (it needs the species list first: `cd client && npx vite-node ../tools/legendspecies.ts`)."""
import concurrent.futures as cf, json, os, shutil, sys, urllib.request
import xml.etree.ElementTree as ET
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE, OUT, DATA = ROOT + '/tools/town/cache/pmd', ROOT + '/client/public/legend', ROOT + '/client/src/data'
RAW = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/'
ALLY = ['Walk', 'Idle', 'Attack']
# species id: sprite folder
BOSS = {'groudon': '0383', 'groudonprimal': '0383/0001', 'kyogre': '0382', 'kyogreprimal': '0382/0001', 'mewtwo': '0150', 'mewtwomegay': '0150/0002'}
GEST = ['Walk', 'Idle', 'Attack', 'Shoot', 'Hurt', 'Swing', 'Hop', 'Charge', 'Rotate', 'Emit', 'Rumble', 'Stomp', 'Swell', 'Hover']

def get(path):
    f = f'{CACHE}/{path}'
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        for k in range(4):
            try: data = urllib.request.urlopen(RAW + path, timeout=30).read(); break
            except Exception as e:
                if '404' in str(e): return None
                if k == 3: raise
        with open(f + f'.{os.getpid()}.tmp', 'wb') as o: o.write(data)
        os.replace(f + f'.{os.getpid()}.tmp', f)
    return f

def mon(job):
    sid, folder, anims = job; base = f'sprite/{folder}/'
    xml = get(base + 'AnimData.xml')
    if not xml: return sid, None
    root = ET.parse(xml).getroot(); size = int(root.findtext('ShadowSize') or 1)
    by = {a.findtext('Name'): a for a in root.iter('Anim')}; sheets, info, done = [], {}, {}
    for name in anims:
        a, src = by.get(name), name
        while a is not None and a.findtext('CopyOf'): src = a.findtext('CopyOf'); a = by.get(src)
        if a is None: continue
        if src in done: info[name.lower()] = done[src]; continue
        fw, fh = int(a.findtext('FrameWidth')), int(a.findtext('FrameHeight')); dur = [int(d.text) for d in a.find('Durations')]
        pa, ps = get(f'{base}{src}-Anim.png'), get(f'{base}{src}-Shadow.png')
        if not pa or not ps: continue
        im, sh = Image.open(pa).convert('RGBA'), Image.open(ps).convert('RGBA'); rows, cols = im.height // fh, im.width // fw
        if cols < len(dur) or rows not in (1, 8): continue
        b = sh.crop((0, 0, fw, fh)).getbbox() or (fw // 2 - 1, fh // 2 - 1, fw // 2 + 1, fh // 2 + 1); ax, ay = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
        fr = [[im.crop((c * fw, r * fh, c * fw + fw, r * fh + fh)) for c in range(len(dur))] for r in range(rows)]
        boxes = [q for q in (f.getbbox() for row in fr for f in row) if q]
        if not boxes: continue
        x0, y0, x1, y1 = min(q[0] for q in boxes), min(q[1] for q in boxes), max(q[2] for q in boxes), max(q[3] for q in boxes); w, h = x1 - x0, y1 - y0
        sheet = Image.new('RGBA', (w * len(dur), h * rows))
        for r, row in enumerate(fr):
            for c, f in enumerate(row): sheet.paste(f.crop((x0, y0, x1, y1)), (c * w, r * h))
        hit = a.findtext('HitFrame'); i = dict(w=w, h=h, x=ax - x0, y=ay - y0, d=dur, r=rows, **({'hit': int(hit)} if hit else {})); info[name.lower()] = done[src] = i; sheets.append((i, sheet))
    if 'walk' not in info: return sid, None
    img = Image.new('RGBA', (max(s.width for _, s in sheets), sum(s.height for _, s in sheets))); y = 0
    for i, s in sheets: img.paste(s, (0, y)); i['t'] = y; y += s.height
    colors = img.getcolors(256)
    if colors:
        pal = [c for _, c in colors]; at = {c: i for i, c in enumerate(pal)}
        p = Image.new('P', img.size); p.putdata([at[c] for c in img.get_flattened_data()]); p.putpalette([v for c in pal for v in c[:3]]); p.save(f'{OUT}/mons/{sid}.png', transparency=bytes(c[3] for c in pal), optimize=True)
    else: img.save(f'{OUT}/mons/{sid}.png', optimize=True)
    cr = get(base + 'credits.txt')
    return sid, dict(s=size, a=info, who=[l.split('\t')[1] for l in open(cr, encoding='utf8').read().splitlines() if '\t' in l] if cr else [])

def folders():
    """Which folder of the collection is which of the game's Pokemon."""
    tr = json.load(open(get('tracker.json'))); out = {}
    want = {'Mega': 'Mega', 'Mega-X': 'Mega_X', 'Mega-Y': 'Mega_Y', 'Alola': 'Alola', 'Galar': 'Galar', 'Hisui': 'Hisui', 'Paldea': 'Paldea', 'Primal': 'Primal', 'Origin': 'Origin'}
    for s in json.load(open(CACHE + '/species.json')):
        n = f'{s["num"]:04d}'; t = tr.get(n)
        if not t or s['evo'] and not s['mega']: continue
        if not s['forme']:
            if t['sprite_files'] or s['all']: out[s['id']] = n
        elif s['forme'] in want:
            k = next((k for k, v in t['subgroups'].items() if v['name'] == want[s['forme']] and 'Walk' in v['sprite_files']), None)
            if k: out[s['id']] = f'{n}/{k}'
        elif s['all']:        # a form that plays differently (Rotom's, Lycanroc's...), never a mere look
            k = next((k for k, v in t['subgroups'].items() if v['name'].lower().replace('_', '').replace('-', '') == s['forme'].lower().replace('-', '') and 'Walk' in v['sprite_files']), None)
            if k: out[s['id']] = f'{n}/{k}'
    return out

def mons():
    shutil.rmtree(OUT + '/mons', ignore_errors=True); os.makedirs(OUT + '/mons'); f = folders()
    jobs = [(k, v, GEST) for k, v in BOSS.items()] + [(k, v, ALLY) for k, v in f.items() if k not in BOSS]
    # one process a core for the pictures, after everything is fetched (threads)
    with cf.ThreadPoolExecutor(24) as p: list(p.map(fetch, jobs))
    with cf.ProcessPoolExecutor() as p: res = dict(p.map(mon, jobs, chunksize=8))
    info = {k: v for k, v in sorted(res.items()) if v}; who = sorted({w for v in info.values() for w in v.pop('who')})
    ids = [w for w in who if w not in ('CHUNSOFT',)]
    names = {}
    cn = get('credit_names.txt')
    for l in open(cn, encoding='utf8').read().splitlines()[1:]:
        c = l.split('\t')
        if len(c) > 1: names[c[1]] = c[0]
    pack = lambda i: [i['w'], i['h'], i['x'], i['y'], i['r'], i['t'], i.get('hit', -1), *i['d']]
    json.dump({k: [v['s'], {a: pack(i) for a, i in v['a'].items()}] for k, v in info.items()}, open(DATA + '/legendmons.json', 'w'), separators=(',', ':'))
    json.dump(sorted({names.get(w) or w for w in ids if not (names.get(w) or w).startswith('<@')}, key=str.lower), open(DATA + '/legendcredits.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(info), 'sets;', 'without:', len([j for j in jobs if j[0] not in info]), 'MB', sum(os.path.getsize(f'{OUT}/mons/{x}') for x in os.listdir(OUT + '/mons')) / 1e6)

def fetch(job):
    sid, folder, anims = job; base = f'sprite/{folder}/'; xml = get(base + 'AnimData.xml')
    if not xml: return
    root = ET.parse(xml).getroot(); by = {a.findtext('Name'): a for a in root.iter('Anim')}; get(base + 'credits.txt')
    for name in anims:
        a, src = by.get(name), name
        while a is not None and a.findtext('CopyOf'): src = a.findtext('CopyOf'); a = by.get(src)
        if a is not None: get(f'{base}{src}-Anim.png'); get(f'{base}{src}-Shadow.png')

if __name__ == '__main__':
    if '--mons' in sys.argv: mons()
    if '--places' in sys.argv:
        sys.path[:0] = [ROOT + '/tools', ROOT + '/tools/region', ROOT + '/tools/town']
        import legendplaces; legendplaces.build(OUT)
