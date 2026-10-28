"""HGSS field sprites for the town engine, from pokeheartgold's overworld models (files/data/mmodel, NSBTX textures;
read by nsbtx.py). The maps stay Emerald; the people and the follower Pokemon become HGSS's.

People: client/public/town/chars/hg/<emerald gfx>.png, in the protagonists' layout (32x32 frames; rows down, left,
up, right; columns stand, walk 1, walk 2, then the run frames, which are the walk frames again for NPCs), and
`"hg": true` on that gfx in chars/chars.json. Ordinary classes keep their Emerald gfx names; the story cast get their
own (CAST), each an HGSS character whose bust and battle sprite exist too.

Followers (gen 1-4, the ones HGSS has): client/public/town/follow/<showdown id>.png in followers.py's strip format
(6 frames: walk down, up, left; row 0 normal, row 1 shiny) and their size in follow/index.json. Run after
followers.py, which writes the expansion's sprites for every other species.

Run: python3 tools/town/hgss.py
"""
import json
import os
import re
import subprocess
from PIL import Image
from nsbtx import textures

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.join(HERE, 'cache', 'pokeheartgold')
TOWN = os.path.join(HERE, '..', '..', 'client', 'public', 'town')
MODELS = os.path.join(REPO, 'files', 'data', 'mmodel', 'mmodel')

# Emerald gfx -> HGSS model (include/constants/mmodel.h).
PEOPLE = {
    'boy_1': 'BOY1', 'boy_2': 'BOY2', 'boy_3': 'BOY3', 'little_boy': 'BABYBOY1', 'twin': 'BABYGIRL1',
    'girl_1': 'GIRL1', 'girl_2': 'GIRL2', 'girl_3': 'GIRL3', 'lass': 'GSGIRL2', 'youngster': 'GSBOY2',
    'man_1': 'MAN1', 'man_2': 'MAN2', 'man_3': 'MAN3', 'man_4': 'GSMAN1', 'man_5': 'MAN5',
    'woman_1': 'WOMAN1', 'woman_2': 'WOMAN2', 'woman_3': 'WOMAN3', 'woman_4': 'GSWOMAN1', 'woman_5': 'WOMAN5',
    'old_man': 'OLDMAN1', 'old_woman': 'OLDWOMAN1', 'fat_man': 'BIGMAN', 'bug_catcher': 'BOY3',
    'camper': 'CAMPBOY', 'picnicker': 'PICNICGIRL', 'hiker': 'MOUNT', 'black_belt': 'FIGHTER', 'expert_m': 'GSFIGHTER',
    'fisherman': 'FISHING', 'sailor': 'SEAMAN', 'swimmer_m': 'GSSWIMMERM', 'swimmer_f': 'GSSWIMMERW',
    'gentleman': 'GENTLEMAN', 'rich_boy': 'GORGGEOUSM', 'beauty': 'GORGGEOUSW',
    'scientist_1': 'ASSISTANTM', 'scientist_2': 'GSASSISTANTM', 'nurse': 'PCWOMAN1', 'mart_employee': 'SHOPM1',
    'reporter_f': 'REPORTER', 'psychic_m': 'MYSTERY', 'hex_maniac': 'ITAKO', 'maniac': 'MANIA', 'artist': 'ARTIST',
    'steven': 'DAIGO',
}
# The 아스달 story cast, as the HGSS people they are (dialogue bust and battle sprite match: portraits.py, maps/*.py).
CAST = {
    'jasmine': 'GSLEADER6', 'morty': 'GSLEADER4', 'clair': 'GSLEADER8', 'chuck': 'GSLEADER5', 'lyra': 'HEROINE',
    'archer': 'RKANBUM', 'ariana': 'RKANBUW', 'rocket_m': 'ROCKETM', 'rocket_f': 'ROCKETW', 'oak': 'OOKIDO',
    'blaine': 'GSLEADER15', 'pryce': 'GSLEADER7', 'giovanni': 'SAKAKI',
    # 4장 and the league
    'sabrina': 'GSLEADER10', 'erika': 'GSLEADER12', 'proton': 'RKANBUM3', 'petrel': 'RKANBUM2',
    'will': 'GSBIGFOUR1', 'koga': 'GSBIGFOUR2', 'bruno': 'GSBIGFOUR3', 'karen': 'GSBIGFOUR4', 'lance': 'WATARU',
    'brock': 'GSLEADER14', 'misty': 'GSLEADER11', 'surge': 'GSLEADER9', 'blue': 'GSLEADER16', 'red': 'RED',
}
# HGSS frame numbers (1-based) per direction: stand, walk, stand, walk.
DIR_FRAMES = {'up': (1, 2, 3, 4), 'down': (5, 6, 7, 8), 'left': (9, 10, 11, 12), 'right': (13, 14, 15, 16)}
HERO_ROWS = ('down', 'left', 'up', 'right')


def checkout():
    if not os.path.isdir(MODELS):
        subprocess.run(['git', 'clone', '--depth', '1', '--filter=blob:none', '--sparse',
                        'https://github.com/pret/pokeheartgold', REPO], check=True)
        subprocess.run(['git', '-C', REPO, 'sparse-checkout', 'set', 'files/data/mmodel', 'include/constants'], check=True)


def model_ids():
    ids = {}
    for line in open(os.path.join(REPO, 'include', 'constants', 'mmodel.h')):
        m = re.match(r'#define MMODEL_(\w+)\s+(\d+)\s*$', line)
        if m:
            ids.setdefault(m.group(1), int(m.group(2)))
    return ids


def frames(index, palette=None):
    t = textures(os.path.join(MODELS, f'mmodel_{index:08d}.NSBTX'), palette)
    return [t[k] for k in sorted(t, key=lambda k: int(k.rsplit('.', 1)[-1]))]


def people(ids):
    out = os.path.join(TOWN, 'chars', 'hg')
    os.makedirs(out, exist_ok=True)
    meta_path = os.path.join(TOWN, 'chars', 'chars.json')
    meta = json.load(open(meta_path))
    for gfx, model in {**PEOPLE, **CAST}.items():
        fr = frames(ids[model])
        sheet = Image.new('RGBA', (32 * 6, 32 * 4))
        for row, d in enumerate(HERO_ROWS):
            stand, walk1, _, walk2 = (fr[i - 1] for i in DIR_FRAMES[d])
            for col, im in enumerate((stand, walk1, walk2, walk1, stand, walk2)):
                sheet.paste(im, (col * 32, row * 32))
        sheet.save(os.path.join(out, gfx + '.png'), optimize=True)
        meta.setdefault(gfx, {'w': 16, 'h': 32, 'frames': 9})['hg'] = True
    json.dump(meta, open(meta_path, 'w'))
    print('people', len(PEOPLE) + len(CAST))


def followers():
    names = {}
    for line in open(os.path.join(REPO, 'include', 'constants', 'follow_mon_idx.h')):
        m = re.match(r'#define FOLLOWER_MON_(\w+)\s+(\d+)\s*$', line)
        if m and m.group(1) != 'NONE':
            names.setdefault(int(m.group(2)), m.group(1))
    out = os.path.join(TOWN, 'follow')
    index_path = os.path.join(out, 'index.json')
    index = json.load(open(index_path))
    done = 0
    for i, name in sorted(names.items()):
        if name.endswith('_F') and name not in ('NIDORAN_F',):
            continue   # female variants: the follower is drawn from the species' usual look
        sid = name.lower().replace('_', '')
        path = os.path.join(MODELS, f'mmodel_{297 + i:08d}.NSBTX')
        if not os.path.exists(path):
            continue
        normal, shiny = frames(297 + i, 0), frames(297 + i, 1)
        if len(normal) < 8:
            continue
        w, h = normal[0].size
        strip = Image.new('RGBA', (w * 6, h * 2))
        for row, fr in enumerate((normal, shiny)):
            for col, n in enumerate((3, 4, 1, 2, 5, 6)):   # walk down, up, left (right is left mirrored)
                strip.paste(fr[n - 1], (col * w, row * h))
        strip.save(os.path.join(out, sid + '.png'), optimize=True)
        index[sid] = [w, h]
        done += 1
    json.dump(dict(sorted(index.items())), open(index_path, 'w'), separators=(',', ':'))
    print('followers', done)


if __name__ == '__main__':
    checkout()
    ids = model_ids()
    people(ids)
    followers()
