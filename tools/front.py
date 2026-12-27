#!/usr/bin/env python3
"""전선 (client/src/game/games/front): the Pokemon of the tower defense and the autobattle, from PMDCollab's SpriteCollab (as tools/maze.py; tools/legend.py does the work).

  cd client && npx vite-node ../tools/frontspecies.ts     # which species: tools/front_species.json
  python3 -I tools/front.py                               ->  client/public/front/mons, client/src/data/frontmons.json, frontcredits.json

Species 시공의 미궁 already has (client/src/data/mazemons.json) are read from there by the game and left out here."""
import concurrent.futures as cf, importlib.util, json, os, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sp = importlib.util.spec_from_file_location('legend', ROOT + '/tools/legend.py'); L = importlib.util.module_from_spec(sp); sp.loader.exec_module(L)
L.OUT = ROOT + '/client/public/front'
GEST = ['Walk', 'Idle', 'Attack', 'Shoot', 'Hurt', 'Charge', 'Sleep']

def main():
    want = json.load(open(ROOT + '/tools/front_species.json')); have = set(json.load(open(L.DATA + '/mazemons.json')))
    shutil.rmtree(L.OUT + '/mons', ignore_errors=True); os.makedirs(L.OUT + '/mons'); jobs = [(k, f'{v:04d}', GEST) for k, v in want.items() if k not in have]
    with cf.ThreadPoolExecutor(24) as p: list(p.map(L.fetch, jobs))
    res = dict(map(L.mon, jobs))
    info = {k: v for k, v in sorted(res.items()) if v}; ids = sorted({w for v in info.values() for w in v.pop('who')} - {'CHUNSOFT'}); names = {}
    for l in open(L.get('credit_names.txt'), encoding='utf8').read().splitlines()[1:]:
        c = l.split('\t')
        if len(c) > 1: names[c[1]] = c[0]
    pack = lambda i: [i['w'], i['h'], i['x'], i['y'], i['r'], i['t'], i.get('hit', -1), *i['d']]
    json.dump({k: [v['s'], {a: pack(i) for a, i in v['a'].items()}] for k, v in info.items()}, open(L.DATA + '/frontmons.json', 'w'), separators=(',', ':'))
    json.dump(sorted({names.get(w) or w for w in ids if not (names.get(w) or w).startswith('<@')}, key=str.lower), open(L.DATA + '/frontcredits.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(info), 'sets; without:', [j[0] for j in jobs if j[0] not in info], 'MB', round(sum(os.path.getsize(f'{L.OUT}/mons/{x}') for x in os.listdir(L.OUT + '/mons')) / 1e6, 1))
    for k, v in info.items():
        miss = [a for a in ('attack', 'idle') if a not in v['a']]
        if miss: print(k, 'has no', miss)

if __name__ == '__main__': main()
