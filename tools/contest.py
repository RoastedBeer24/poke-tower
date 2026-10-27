"""Pokémon Emerald contest + berry blender + Pokéblock assets for 해송 콘테스트 회장 (client/public/contest) and the
contest move data (client/src/data/gen/contestMoves.json: move -> [category, appeal, jam, effect, combo starter,
combo moves]). Everything comes from pret/pokeemerald (fetched into tools/town/cache).
Run: python3 tools/contest.py"""
import json
import os
import re
import struct
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'town'))
from render import fetch, read_pal  # noqa: E402

OUT = os.path.join(HERE, '..', 'client', 'public', 'contest')
DATA = os.path.join(HERE, '..', 'client', 'src', 'data', 'gen', 'contestMoves.json')
CATS = ['cool', 'beauty', 'cute', 'smart', 'tough']


def moves():
    src = open(fetch('src/data/contest_moves.h')).read()
    consts = open(fetch('include/constants/contest.h')).read()
    effect_ids = {m.group(1): int(m.group(2)) for m in re.finditer(r'#define (CONTEST_EFFECT_\w+)\s+(\d+)', consts)}
    effects = {}
    for m in re.finditer(r'\[(CONTEST_EFFECT_\w+)\]\s*=\s*\{\s*\.effectType = (\w+),\s*\.appeal = (\d+),\s*\.jam = (\d+),', src):
        effects[m.group(1)] = (m.group(2).replace('CONTEST_EFFECT_TYPE_', '').lower(), int(m.group(3)) // 10, int(m.group(4)) // 10)
    out = {}
    for m in re.finditer(r'\[MOVE_(\w+)\]\s*=\s*\{(.*?)\n    \},', src, re.S):
        body = m.group(2)
        eff = re.search(r'\.effect = (CONTEST_EFFECT_\w+)', body)
        cat = re.search(r'\.contestCategory = CONTEST_CATEGORY_(\w+)', body)
        if not eff or not cat:
            continue
        st = re.search(r'\.comboStarterId = (\w+)', body)
        starter = st.group(1) if st else '0'
        cm = re.search(r'\.comboMoves = \{([^}]*)\}', body)
        combos = re.findall(r'COMBO_STARTER_(\w+)', cm.group(1)) if cm else []
        mid = m.group(1).lower().replace('_', '')
        kind, appeal, jam = effects[eff.group(1)]
        out[mid] = [CATS.index(cat.group(1).lower()), appeal, jam, eff.group(1).replace('CONTEST_EFFECT_', '').lower(),
                    starter.replace('COMBO_STARTER_', '').lower() if starter != '0' else '', [c.lower() for c in combos]]
    json.dump(out, open(DATA, 'w'), separators=(',', ':'))
    print('contest moves', len(out), 'effects', len(effect_ids))


def tilemap(png, binfile, w_tiles, h_tiles, pal_png=None, pal_file=None):
    """Draw a GBA tilemap (u16 entries) with the tiles (and 16-colour palettes) of an indexed PNG; the palettes can
    come from another PNG (pal_png) or a JASC file (pal_file)."""
    tiles = Image.open(fetch(png))
    tp = tiles.load()
    if pal_file:
        pal = [c for rgb in read_pal(fetch(pal_file)) for c in rgb]
    else:
        pal = (Image.open(fetch(pal_png)) if pal_png else tiles).getpalette()
    tw = tiles.width // 8
    raw = open(fetch(binfile), 'rb').read()
    cells = struct.unpack(f'<{len(raw) // 2}H', raw)
    out = Image.new('RGBA', (w_tiles * 8, h_tiles * 8), (0, 0, 0, 0))
    op = out.load()
    for i, e in enumerate(cells[:w_tiles * h_tiles]):
        t, hf, vf, p = e & 0x3FF, (e >> 10) & 1, (e >> 11) & 1, e >> 12
        if t >= tw * (tiles.height // 8):
            continue
        cx, cy = (i % w_tiles) * 8, (i // w_tiles) * 8
        for y in range(8):
            for x in range(8):
                v = tp[(t % tw) * 8 + (7 - x if hf else x), (t // tw) * 8 + (7 - y if vf else y)]
                c = (v & 15) + p * 16 if v < 16 else v
                if v & 15 and c * 3 + 2 < len(pal):
                    op[cx + x, cy + y] = tuple(pal[c * 3:c * 3 + 3]) + (255,)
    return out


def affine(png, binfile, pal_file):
    """An affine BG (u8 tile numbers, 8bpp tiles): the berry blender's spinning centre."""
    tiles = Image.open(fetch(png))
    tp, tw = tiles.load(), tiles.width // 8
    pal = read_pal(fetch(pal_file))
    raw = open(fetch(binfile), 'rb').read()
    n = int(len(raw) ** 0.5)
    out = Image.new('RGBA', (n * 8, n * 8), (0, 0, 0, 0))
    op = out.load()
    for i, t in enumerate(raw):
        cx, cy = (i % n) * 8, (i // n) * 8
        for y in range(8):
            for x in range(8):
                v = tp[(t % tw) * 8 + x, (t // tw) * 8 + y]
                if v and v < len(pal):
                    op[cx + x, cy + y] = pal[v] + (255,)
    return out


def rgba(png, pal=None):
    im = Image.open(fetch(png))
    colors = read_pal(fetch(pal)) if pal else None
    p = im.getpalette()
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    s, d = im.load(), out.load()
    for y in range(im.height):
        for x in range(im.width):
            v = s[x, y]
            if v & 15:
                d[x, y] = (colors[v & 15] if colors else tuple(p[v * 3:v * 3 + 3])) + (255,)
    return out


def graphics():
    os.makedirs(OUT, exist_ok=True)
    # The contest stage: the audience behind, the interface (contestant panels, text window) in front.
    tilemap('graphics/contest/audience.png', 'graphics/contest/audience.bin', 32, 20, pal_png='graphics/contest/interface.png').save(os.path.join(OUT, 'audience.png'))
    tilemap('graphics/contest/interface.png', 'graphics/contest/interface.bin', 32, 20).save(os.path.join(OUT, 'interface.png'))
    for f in ('judge', 'applause_meter', 'slider_heart', 'judge_symbols', 'faces', 'nextturn'):
        rgba(f'graphics/contest/{f}.png').save(os.path.join(OUT, f + '.png'))
    for c in CATS:
        rgba(f'graphics/types/contest_{c}.png').save(os.path.join(OUT, f'cat_{c}.png'))
    # Berry blender: the outer ring and the spinning centre, the arrow.
    tilemap('graphics/berry_blender/outer.png', 'graphics/berry_blender/outer_map.bin', 32, 20, pal_file='graphics/berry_blender/misc.pal').save(os.path.join(OUT, 'blender_outer.png'))
    affine('graphics/berry_blender/center.png', 'graphics/berry_blender/center_map.bin', 'graphics/berry_blender/misc.pal').save(os.path.join(OUT, 'blender_center.png'))
    rgba('graphics/berry_blender/arrow.png').save(os.path.join(OUT, 'blender_arrow.png'))
    rgba('graphics/berry_blender/score_symbols.png').save(os.path.join(OUT, 'blender_score.png'))
    # Pokéblocks in their colours.
    for col in ('red', 'blue', 'pink', 'green', 'yellow', 'purple', 'indigo', 'brown', 'liteblue', 'olive', 'gray', 'black', 'white', 'gold'):
        rgba('graphics/pokeblock/pokeblock.png', f'graphics/pokeblock/{col}.pal').save(os.path.join(OUT, f'block_{col}.png'))


if __name__ == '__main__':
    moves()
    graphics()
