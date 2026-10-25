"""Follower Pokemon overworld sprites for the lobby town, from pokeemerald-expansion.

Reads src/data/graphics/pokemon.h to find every `graphics/pokemon/<...>/overworld.png` with its
normal and shiny palettes, converts them to RGBA and writes
  client/public/town/follow/<showdown id>.png
  client/public/town/follow/index.json   { id: [frameW, frameH] }

Strip layout (both rows have 6 frames of frameW x frameH):
  row 0 = normal colours, row 1 = shiny colours
  frames: 0-1 walk down, 2-3 walk up, 4-5 walk left (right = left mirrored)
Run: python3 tools/town/followers.py   (needs Node + client/node_modules for the species list)
"""
import json
import os
import re
import subprocess
import urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'cache', 'expansion')
ROOT = os.path.join(HERE, '..', '..')
OUT = os.path.join(ROOT, 'client', 'public', 'town', 'follow')
RAW = 'https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/master/'


def fetch(path):
    local = os.path.join(CACHE, path)
    if not os.path.exists(local):
        os.makedirs(os.path.dirname(local), exist_ok=True)
        urllib.request.urlretrieve(RAW + path, local)
    return local


def read_pal(path):
    lines = open(path).read().split('\n')
    return [tuple(int(x) for x in lines[3 + i].split()) for i in range(int(lines[2]))]


def species_ids():
    js = "const {Dex}=require('@pkmn/dex');console.log(JSON.stringify(Dex.species.all().filter(s=>s.num>0).map(s=>s.id)))"
    env = dict(os.environ, NODE_PATH=os.environ.get('NODE_PATH') or os.path.join(ROOT, 'client', 'node_modules'))
    return set(json.loads(subprocess.check_output(['node', '-e', js], env=env)))


def main():
    src = open(fetch('src/data/graphics/pokemon.h')).read()
    pics = dict(re.findall(r'gObjectEventPic_(\w+)\[\] = INC\w+\("(graphics/pokemon/[^"]+/overworld\.png)"', src))
    pals = dict(re.findall(r'gOverworldPalette_(\w+)\[\] = INC\w+\("([^"]+)"', src))
    shiny = dict(re.findall(r'gShinyOverworldPalette_(\w+)\[\] = INC\w+\("([^"]+)"', src))
    ids = species_ids()
    os.makedirs(OUT, exist_ok=True)
    index = {}

    def pal_for(table, name):
        # Forms without their own palette (Unown letters...) use the longest matching name.
        for k in sorted(table, key=len, reverse=True):
            if name.startswith(k):
                return table[k]
        # ...or the first colour variant of this form (Alcremie creams).
        return next((table[k] for k in sorted(table) if k.startswith(name)), None)

    # One sheet recoloured per form (Arceus / Silvally types): one entry per palette.
    jobs = []
    for name, path in pics.items():
        variants = [k for k in pals if k.startswith(name) and k != name] if name not in pals else []
        if variants and name in ('Arceus', 'Silvally'):
            for k in variants:
                suffix = k[len(name):]
                jobs.append((name if suffix == 'Normal' else k, path, k))
        else:
            jobs.append((name, path, None))
    alias = {'AlcremieStrawberry': 'alcremie'}

    for name, path, pal_key in jobs:
        sid = alias.get(name, name.lower())
        if sid not in ids:
            sid = path.split('/')[2:-1]
            sid = ''.join(sid).replace('_', '')
        if sid not in ids or sid in index:
            continue
        key = pal_key or name
        pn = pals.get(key) or pal_for(pals, key)
        ps = shiny.get(key) or pal_for(shiny, key) or pn
        if not pn:
            continue
        try:
            sheet = Image.open(fetch(path))
            normal, shiny_pal = read_pal(fetch(pn)), read_pal(fetch(ps))
        except Exception as e:  # missing file upstream
            print('skip', name, e)
            continue
        w, h = sheet.size
        # Frames are square (32x32 or 64x64); a few cosplay sheets carry 2 extra frames we skip.
        fh = h
        fw = h if w % h == 0 and w // h >= 6 else w // 6
        w = fw * 6
        out = Image.new('RGBA', (w, h * 2), (0, 0, 0, 0))
        px, op = sheet.load(), out.load()
        for y in range(h):
            for x in range(w):
                c = px[x, y]
                c = (c if isinstance(c, int) else c[0]) & 15
                if c:
                    op[x, y] = normal[c] + (255,)
                    op[x, y + h] = shiny_pal[c] + (255,)
        out.save(os.path.join(OUT, sid + '.png'), optimize=True)
        index[sid] = [fw, fh]
    # Species whose sprites only exist per form (Arceus types, Vivillon patterns...): the first form stands in.
    for name, path in pics.items():
        base = path.split('/')[2].replace('_', '')
        done = next((k for k in index if path.startswith(f'graphics/pokemon/{path.split("/")[2]}/') and k.startswith(base)), None)
        if base in ids and base not in index and done:
            Image.open(os.path.join(OUT, done + '.png')).save(os.path.join(OUT, base + '.png'), optimize=True)
            index[base] = index[done]
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    print('sprites', len(index), 'of', len(ids), 'species/forms')


if __name__ == '__main__':
    main()
