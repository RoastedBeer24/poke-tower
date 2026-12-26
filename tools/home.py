"""마이 하우스 graphics (game/home.ts): real item icons for the crops and the house Pokemon's goods, and the ripe-crop
field sprites. Icons: pokeemerald-expansion's Gen 3 style bag icons (24x24, with their own palettes) ->
client/public/home/items/<id>.png. Field sprites: a crop grows through pokeemerald's berry tree stages (berry_dirt ->
berry_sprout -> berry_<tree>_bare -> berry_<tree>_bloom, already in public/town/chars, tools/town/berries.py) and a ripe
one is its bloom with the crop's icon over it -> public/town/chars/crop_<id>.png (+ chars.json).
Processed goods (the house's 가공기, game/home.ts RECIPES): real bag icons from PokeAPI's item sprites (Scarlet/Violet's
Jam and Pickle shrunk to 48 px, FireRed's Tea, Sword/Shield's Mixed Mushrooms, Berry Juice) -> public/home/items/<id>.png
and public/cafe/<id>.png (the café takes them as premium ingredients, game/games/cafe.ts FARM_CROPS).
The way into a farm area not yet opened (game/home.ts LANDS gate): pokeemerald's Cut tree and Rock Smash rock, first
frames of tools/athlon.py's sheets -> public/town/chars/smash_rock.png; the fallen log (home_icons) -> fallen_log.png.
Icons the games don't have (owner's call, 2026-12: made with PixelLab in the bag icons' style, sources in tools/home_icons/):
the pumpkin, fertilizers, the farm buildings' menu icons (hut, greenhouse, hive, store = the 창고), the hoes
(-> public/forge/goods/t_hoe*.png) and the farm's greenhouse / shed / private smithy buildings (bld_* -> public/town/chars/home_<x>.png).
Run: python3 tools/home.py"""
import io, json, os, urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, '..', 'client', 'public')
CHARS = os.path.join(PUB, 'town', 'chars')
RAW = 'https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/master/graphics/items/'
CACHE = os.path.join(HERE, 'town', 'cache', 'home')

# crop / good id -> (expansion icon name, berry tree whose stages it grows through (None: not a crop))
ITEMS = {
    'mushroom': ('tiny_mushroom', 'pecha'), 'leek': ('leek', 'wepear'), 'bamboo': ('tiny_bamboo_shoot', 'lum'),
    'root': ('energy_root', 'chesto'), 'bigmushroom': ('big_mushroom', 'razz'), 'tartapple': ('tart_apple', 'cheri'),
    'sweetapple': ('sweet_apple', 'persim'), 'herb': ('revival_herb', 'oran'), 'balm': ('balm_mushroom', 'mago'),
    'syrupyapple': ('syrupy_apple', 'sitrus'),
    'honey': ('honey', None), 'milk': ('moomoo_milk', None), 'nugget': ('nugget', None),
    'pearl': ('pearl', None), 'bigpearl': ('big_pearl', None), 'bigroot': ('big_root', None),
}
# 마이 하우스 berry trees (game/home.ts BERRY_KINDS): their own bag icons; a ripe tree is berries.py's berry_<kind>.png
for _k in ['cheri', 'chesto', 'pecha', 'rawst', 'aspear', 'leppa', 'oran', 'persim', 'razz', 'wepear', 'figy', 'mago',
           'aguav', 'iapapa', 'lum', 'sitrus', 'cornn', 'watmel', 'pomeg', 'kelpsy', 'qualot', 'hondew', 'grepa', 'tamato', 'nanab', 'pinap']:
    ITEMS[_k + 'berry'] = (_k + '_berry', None)


def fetch(path):
    os.makedirs(CACHE, exist_ok=True)
    f = os.path.join(CACHE, path.replace('/', '_'))
    if not os.path.exists(f):
        with urllib.request.urlopen(RAW + path, timeout=60) as r:
            open(f, 'wb').write(r.read())
    return f


PALS = None


def pal_of(name):
    """The palette file items.h pairs with this icon (shared palettes have other names)."""
    global PALS
    if PALS is None:
        import re
        with urllib.request.urlopen(RAW.replace('graphics/items/', 'src/data/graphics/items.h'), timeout=60) as r:
            h = r.read().decode()
        PALS, last, pending = {}, None, []
        # An icon uses the palette declared right after it, or (none of its own) the one before it.
        for line in h.splitlines():
            m = re.search(r'INCGFX_U32\("graphics/items/icons/([\w/]+)\.png', line)
            if m:
                for q in pending: PALS[q] = last
                pending = [m.group(1)]
                continue
            m = re.search(r'INCGFX_U16\("graphics/items/icon_palettes/([\w/]+)\.pal', line)
            if m:
                last = m.group(1)
                for q in pending: PALS[q] = last
                pending = []
    return PALS[name]


def icon(name):
    im = Image.open(fetch(f'icons/{name}.png'))
    lines = open(fetch(f'icon_palettes/{pal_of(name)}.pal')).read().split()
    n = int(lines[2])
    pal = [tuple(int(v) for v in lines[3 + i * 3:6 + i * 3]) for i in range(n)]
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    src, px = im.load(), out.load()
    for y in range(im.height):
        for x in range(im.width):
            c = src[x, y]
            if c:
                px[x, y] = pal[c] + (255,)
    return out


API = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/{}.png'
PROCESSED = {'jam': 'jam', 'pickle': 'pickle', 'tea': 'tea', 'driedmush': 'mixed-mushrooms', 'juice': 'berry-juice',
             # 목장 생산물 (2026-12): house Pokemon's eggs / wool and the dairy made from them, Scarlet/Violet's icons
             'egg': 'egg', 'wool': 'mareep-wool', 'farmcheese': 'cheese', 'mayo': 'mayonnaise', 'butter': 'butter',
             # 요리 확장 (2026-12): fishing's fillet and the stall's rice / curry powder, Scarlet/Violet's icons
             # 버섯 재배장 (2026-12): the spores Shroomish and Foongus leave, Scarlet/Violet's icons
             'shroomspore': 'shroomish-spores', 'foongspore': 'foongus-spores',
             'fillet': 'smoked-fillet', 'rice': 'rice', 'currypowder': 'curry-powder',
             # 풍차 · 빵 (2026-12): Scarlet/Violet's baguette
             'bread': 'baguette'}


# New ordinary crops (2026-12): Scarlet/Violet's sandwich-ingredient bag icons (PokeAPI), shrunk into a 24 px box like
# the Gen 3 ones. crop id -> (PokeAPI item name, berry tree it grows through).
API_CROPS = {
    'lettuce': ('lettuce', 'aguav'), 'potato': ('pack-of-potatoes', 'rawst'), 'onion': ('onion', 'aspear'),
    'cucumber': ('cucumber', 'lum'), 'tomato': ('tomato', 'figy'), 'basil': ('basil', 'wepear'),
    'pepper': ('red-bell-pepper', 'razz'), 'strawberry': ('strawberry', 'pecha'),
}


def api_png(name):
    f = os.path.join(CACHE, 'api_' + name + '.png')
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True)
        with urllib.request.urlopen(API.format(name), timeout=60) as r:
            open(f, 'wb').write(r.read())
    im = Image.open(f)
    if im.mode == 'P' and 'transparency' not in im.info:
        im.info['transparency'] = 0
    im = im.convert('RGBA')
    box = im.getbbox()
    return im.crop(box) if box else im


def api_icon(name, side=24):
    im = api_png(name)
    k = side / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    out.alpha_composite(im, ((side - im.width) // 2, (side - im.height) // 2))
    return out


def processed():
    for gid, name in PROCESSED.items():
        f = os.path.join(CACHE, 'api_' + name + '.png')
        if not os.path.exists(f):
            os.makedirs(CACHE, exist_ok=True)
            with urllib.request.urlopen(API.format(name), timeout=60) as r:
                open(f, 'wb').write(r.read())
        im = Image.open(f)
        if im.mode == 'P' and 'transparency' not in im.info:
            im.info['transparency'] = 0
        im = im.convert('RGBA')
        box = im.getbbox()
        if box: im = im.crop(box)
        if max(im.size) > 64:   # Scarlet/Violet's big icons
            k = 48 / max(im.size)
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        im.save(os.path.join(PUB, 'home', 'items', gid + '.png'))
        if gid not in ('egg', 'wool', 'fillet', 'rice', 'currypowder', 'bread', 'shroomspore', 'foongspore'):   # the café has its own 'egg' (boiled) and 'bread'; no wool or kitchen goods
            im.save(os.path.join(PUB, 'cafe', gid + '.png'))


OWN = os.path.join(HERE, 'home_icons')
OWN_CROPS = {'pumpkin': 'watmel', 'wheat': 'cornn'}   # crop id -> berry tree it grows through


def own_icon(name, side=24):
    im = Image.open(os.path.join(OWN, name + '.png')).convert('RGBA')
    im = im.crop(im.getbbox())
    assert max(im.size) <= side, (name, im.size)
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    out.alpha_composite(im, ((side - im.width) // 2, (side - im.height) // 2))
    return out


def own(meta):
    for name in ['pumpkin', 'fert_basic', 'fert_deluxe', 'hut', 'greenhouse', 'hive', 'store', 'cask', 'flour', 'mill']:
        if not os.path.exists(os.path.join(OWN, name + '.png')): continue   # pictures still pending (home.ts ART_PENDING)
        own_icon(name).save(os.path.join(PUB, 'home', 'items', name + '.png'))
    own_icon('pumpkin').save(os.path.join(PUB, 'cafe', 'pumpkin.png'))
    for name in ['t_hoe', 't_hoe2', 't_hoe3', 't_pickaxe', 't_pickaxe2', 't_pickaxe3', 't_pickaxe4']:
        own_icon(name, 30).save(os.path.join(PUB, 'forge', 'goods', name + '.png'))
    # The farm buildings (game/homeLots.ts BUILDINGS: w tiles wide). The town draws a picture centred on its spot, so a
    # building an even number of tiles wide gets one empty tile on its right: its spot is then x0 + w // 2.
    for name, tiles in [('greenhouse', 5), ('shed', 3), ('smithy', 4), ('mill', 3)]:
        if not os.path.exists(os.path.join(OWN, f'bld_{name}.png')): continue
        im = Image.open(os.path.join(OWN, f'bld_{name}.png')).convert('RGBA')
        if name in ('smithy', 'mill'):   # trimmed to its picture, centred in its four tiles
            im = im.crop(im.getbbox())
        out = Image.new('RGBA', ((tiles + 1 - tiles % 2) * 16, im.height), (0, 0, 0, 0))
        out.alpha_composite(im, ((tiles * 16 - im.width) // 2, 0))
        out.save(os.path.join(CHARS, f'home_{name}.png'))
        meta[f'home_{name}'] = {'w': out.width, 'h': out.height, 'frames': 1}
    for name in ['hive', 'cask']:   # 양봉통 / 숙성통 (cask_pl.py): the menu icon, one tile on the farm
        im = Image.open(os.path.join(OWN, f'{name}.png')).convert('RGBA')
        im = im.crop(im.getbbox())
        im.save(os.path.join(CHARS, f'home_{name}.png'))
        meta[f'home_{name}'] = {'w': im.width, 'h': im.height, 'frames': 1}


# 자동 설비 (game/autoFarm.ts): real item icons -> the smithy's list and the farm menu
UNITS = {'harvester': 'machine-part', 'feeder': 'up-grade', 'casker': 'power-belt', 'mister': 'sprayduck', 'chest': 'parcel'}


def units():
    for uid, name in UNITS.items():
        ic = api_icon(name)
        ic.save(os.path.join(PUB, 'home', 'items', f'unit_{uid}.png'))
        ic.save(os.path.join(PUB, 'forge', 'goods', f'u_{uid}.png'))


def main():
    os.makedirs(os.path.join(PUB, 'home', 'items'), exist_ok=True)
    meta = json.load(open(os.path.join(CHARS, 'chars.json')))
    crops = [(cid, icon(name), tree) for cid, (name, tree) in ITEMS.items()]
    crops += [(cid, api_icon(name), tree) for cid, (name, tree) in API_CROPS.items()]
    crops += [(cid, own_icon(cid), tree) for cid, tree in OWN_CROPS.items() if os.path.exists(os.path.join(OWN, cid + '.png'))]
    for cid, ic, tree in crops:
        ic.save(os.path.join(PUB, 'home', 'items', cid + '.png'))
        if cid in API_CROPS:   # the café takes them too (game/games/cafe.ts FARM_CROPS)
            ic.save(os.path.join(PUB, 'cafe', cid + '.png'))
        if not tree:
            continue
        # Crops drawn with PixelLab (tools/crops_pl.py) have their own young / grown / ripe plants: built there.
        if os.path.exists(os.path.join(HERE, 'crops', f'{cid}_ripe.png')):
            continue
        # The ripe crop: the plant in bloom with its crop held up over it (24x40, drawn centred on its tile).
        bloom = Image.open(os.path.join(CHARS, f'berry_{tree}_bloom.png')).convert('RGBA')
        out = Image.new('RGBA', (24, 40), (0, 0, 0, 0))
        out.alpha_composite(bloom, (4, 8))
        out.alpha_composite(ic, (0, 0))
        out.save(os.path.join(CHARS, f'crop_{cid}.png'))
        meta[f'crop_{cid}'] = {'w': 24, 'h': 40, 'frames': 1}
    # Paths into the farm's closed areas are blocked by a boulder or a fallen log (PixelLab, tools/home_icons/fallen_log.png).
    # Never Emerald's Cut tree: on the map it reads as half a tree (owner's call).
    Image.open(os.path.join(PUB, 'athlon', 'rock.png')).convert('RGBA').crop((0, 0, 16, 16)).save(os.path.join(CHARS, 'smash_rock.png'))
    Image.open(os.path.join(HERE, 'home_icons', 'fallen_log.png')).convert('RGBA').save(os.path.join(CHARS, 'fallen_log.png'))
    meta.pop('cut_tree', None)
    for dst in ('smash_rock', 'fallen_log'):
        meta[dst] = {'w': 16, 'h': 16, 'frames': 1}
    own(meta)
    json.dump(meta, open(os.path.join(CHARS, 'chars.json'), 'w'))
    processed()
    units()
    print('ok', len(crops), len(PROCESSED))


if __name__ == '__main__':
    main()
