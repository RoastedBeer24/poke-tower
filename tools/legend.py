#!/usr/bin/env python3
"""전설 보스전 (client/src/game/legend): pictures from the real games.

Pokemon: PMDCollab's SpriteCollab (Chunsoft's sprites and the collaborators', CC BY-NC 4.0, credited in Settings), eight directions; the bosses with every gesture they
have (`BOSS`), the player's own Pokemon with three (`ALLY`): every last-stage Pokemon that has a set, its Megas and regional forms too. No shadows: the scene draws those.
The places are drawn by tools/legendplaces (pixelfx). Downloads go to tools/town/cache/pmd (git-ignored).

  python3 -I tools/legend.py [--mons]   ->  client/public/legend/mons, client/src/data/legendmons.json, legendcredits.json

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
BASE = {'articuno': 144, 'zapdos': 145, 'moltres': 146, 'mew': 151, 'raikou': 243, 'entei': 244, 'suicune': 245, 'lugia': 249, 'hooh': 250, 'celebi': 251, 'regirock': 377, 'regice': 378, 'registeel': 379, 'latias': 380, 'latios': 381, 'rayquaza': 384, 'jirachi': 385, 'deoxys': 386,
    'uxie': 480, 'mesprit': 481, 'azelf': 482, 'dialga': 483, 'palkia': 484, 'heatran': 485, 'regigigas': 486, 'giratina': 487, 'cresselia': 488, 'phione': 489, 'manaphy': 490, 'darkrai': 491, 'shaymin': 492, 'arceus': 493, 'victini': 494, 'cobalion': 638, 'terrakion': 639, 'virizion': 640, 'tornadus': 641, 'thundurus': 642, 'reshiram': 643, 'zekrom': 644, 'landorus': 645, 'kyurem': 646, 'keldeo': 647, 'meloetta': 648, 'genesect': 649,
    'xerneas': 716, 'yveltal': 717, 'zygarde': 718, 'diancie': 719, 'hoopa': 720, 'volcanion': 721, 'typenull': 772, 'silvally': 773, 'tapukoko': 785, 'tapulele': 786, 'tapubulu': 787, 'tapufini': 788, 'cosmog': 789, 'cosmoem': 790, 'solgaleo': 791, 'lunala': 792, 'nihilego': 793, 'buzzwole': 794, 'pheromosa': 795, 'xurkitree': 796, 'celesteela': 797, 'kartana': 798, 'guzzlord': 799, 'necrozma': 800, 'magearna': 801, 'marshadow': 802, 'poipole': 803, 'naganadel': 804, 'stakataka': 805, 'blacephalon': 806, 'zeraora': 807, 'meltan': 808, 'melmetal': 809,
    'zacian': 888, 'zamazenta': 889, 'eternatus': 890, 'kubfu': 891, 'urshifu': 892, 'zarude': 893, 'regieleki': 894, 'regidrago': 895, 'glastrier': 896, 'spectrier': 897, 'calyrex': 898, 'enamorus': 905, 'wochien': 1001, 'chienpao': 1002, 'tinglu': 1003, 'chiyu': 1004, 'koraidon': 1007, 'miraidon': 1008, 'okidogi': 1014, 'munkidori': 1015, 'fezandipiti': 1016, 'ogerpon': 1017, 'terapagos': 1024, 'pecharunt': 1025,
    'greattusk': 984, 'screamtail': 985, 'brutebonnet': 986, 'fluttermane': 987, 'slitherwing': 988, 'sandyshocks': 989, 'irontreads': 990, 'ironbundle': 991, 'ironhands': 992, 'ironjugulis': 993, 'ironmoth': 994, 'ironthorns': 995, 'roaringmoon': 1005, 'ironvaliant': 1006, 'walkingwake': 1009, 'ironleaves': 1010, 'gougingfire': 1020, 'ragingbolt': 1021, 'ironboulder': 1022, 'ironcrown': 1023}
BOSS.update({k: f'{n:04d}' for k, n in BASE.items()}); BOSS.update({'tinglu': '1003/0001', 'miraidon': '1008/0001'})
BOSS.update({'articunogalar': '0144/0001', 'zapdosgalar': '0145/0001', 'moltresgalar': '0146/0001', 'latiasmega': '0380/0001', 'latiosmega': '0381/0001', 'rayquazamega': '0384/0001', 'deoxysattack': '0386/0001', 'deoxysdefense': '0386/0002', 'deoxysspeed': '0386/0003', 'dialgaorigin': '0483/0001', 'palkiaorigin': '0484/0001', 'giratinaorigin': '0487/0001',
    'darkraimega': '0491/0002', 'shayminsky': '0492/0001', 'landorustherian': '0645/0001', 'kyuremblack': '0646/0001', 'kyuremwhite': '0646/0002', 'meloettapirouette': '0648/0001', 'genesectdouse': '0649/0001', 'genesectshock': '0649/0002', 'genesectburn': '0649/0003', 'genesectchill': '0649/0004', 'zygarde10': '0718/0001', 'zygardecomplete': '0718/0002', 'dianciemega': '0719/0001', 'hoopaunbound': '0720/0001',
    'necrozmaultra': '0800/0003', 'zeraoramega': '0807/0001', 'zaciancrowned': '0888/0001', 'zamazentacrowned': '0889/0001', 'eternatuseternamax': '0890/0001', 'urshifurapidstrike': '0892/0001', 'enamorustherian': '0905/0001', 'ogerponwellspring': '1017/0001', 'ogerponhearthflame': '1017/0002', 'ogerponcornerstone': '1017/0003', 'terapagosterastal': '1024/0001'})
_T = 'bug dark dragon electric fighting fire flying ghost grass ground ice poison psychic rock steel water fairy'.split()
BOSS.update({f'arceus{t}': f'0493/{i + 1:04d}' for i, t in enumerate(_T)}); BOSS.update({f'silvally{t}': f'0773/{i + 1:04d}' for i, t in enumerate('fighting flying poison ground rock bug ghost steel fire water grass electric psychic ice dragon dark fairy'.split())})
BOSS.update({'ursalunabloodmoon': '0901/0001', 'lucariopomona': '0448'})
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

def pomona(im):
    """포모나's Lucario = the original's own frames in its colours: blue fur black, grey fur grey, the tips of the ears gold (as its battle and town pictures have them)."""
    M = {(0, 103, 183): (45, 45, 46), (31, 167, 231): (72, 72, 74), (127, 207, 255): (104, 104, 106), (71, 103, 111): (58, 57, 56), (127, 143, 151): (98, 97, 95), (175, 183, 191): (136, 136, 134), (199, 143, 79): (184, 134, 44), (255, 215, 135): (232, 195, 99), (255, 247, 175): (252, 232, 160)}
    G = {(0, 103, 183): (184, 134, 44), (31, 167, 231): (232, 195, 99), (127, 207, 255): (252, 232, 160)}
    b, px = im.getbbox(), im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, bl, a = px[x, y]
            if a: c = (r, g, bl); px[x, y] = (*(G.get(c) if b and y < b[1] + 5 and c in G else M.get(c, c)), a)
    return im
PAINT = {'lucariopomona': pomona}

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
        if sid in PAINT: fr = [[PAINT[sid](f) for f in row] for row in fr]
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

def raid():
    """레이드: the hand-made five-star bosses with every gesture (client/public/raid/mons, raidmons.json), and the few sets the ally list lacks. `python3 -I tools/legend.py --raid`"""
    global OUT
    made = open(ROOT + '/client/src/game/raid/stars.ts', encoding='utf8').read(); ids = [w for l in __import__('re').findall(r"'([a-z ]{60,})'", made) for w in l.split()]; f = folders(); f['floetteeternal'] = '0670/0005'
    ids += [w for l in __import__("re").findall(r"'([a-z ]*mega[a-z ]*)'", open(ROOT + "/client/src/game/raid/second.ts", encoding="utf8").read()) for w in l.split() if w.endswith(("mega", "megax", "megay")) and len(w) > 5]; ids += [__import__("re").sub("mega[xy]?$", "", w) for w in ids if w.endswith(("mega", "megax", "megay")) and w != "floettemega"] + ["floetteeternal"]; ids = list(dict.fromkeys(ids))
    OUT = ROOT + '/client/public/raid'; shutil.rmtree(OUT + '/mons', ignore_errors=True); os.makedirs(OUT + '/mons'); jobs = [(k, f[k], GEST) for k in ids if k in f]
    with cf.ThreadPoolExecutor(16) as p: list(p.map(fetch, jobs))
    with cf.ProcessPoolExecutor(2) as p: res = dict(p.map(mon, jobs, chunksize=4))
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import raidmegas; res.update({k: raidmegas.made(k, f'{OUT}/mons/{k}.png') for k in ids if raidmegas.kept(k)})  # the owner's own (tools/raidmegas.py)
    pack = lambda i: [i['w'], i['h'], i['x'], i['y'], i['r'], i['t'], i.get('hit', -1), *i['d']]
    json.dump({k: [v['s'], {a: pack(i) for a, i in v['a'].items()}] for k, v in sorted(res.items()) if v}, open(DATA + '/raidmons.json', 'w'), separators=(',', ':'))
    print(len(ids), 'wanted', len([1 for v in res.values() if v]), 'made; without:', [k for k in ids if k not in f or not res.get(k)], sum(os.path.getsize(f'{OUT}/mons/{x}') for x in os.listdir(OUT + '/mons')) / 1e6, 'MB')

if __name__ == '__main__':
    if '--raid' in sys.argv: raid(); sys.exit()
    if '--mons' in sys.argv: mons()
