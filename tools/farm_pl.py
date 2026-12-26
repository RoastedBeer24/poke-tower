"""마이 하우스 2026-12 (owner's picks 1 / 5 / 7): the outdoor furniture no game has (분수, 장작불, 새 모이통, 허수아비), the
windmill building (풍차) and the 밀 / 밀가루 / 빵 icons, drawn with PixelLab (owner's call: farm icons / buildings no game has).
Each in the style of a picture already in the game. Drafts -> argv[1]; the chosen ones are copied to tools/home_icons/<id>.png,
then `python3 tools/farm_pl.py build` (furniture -> town/chars/decor_g_<id>.png) and `python3 tools/home.py` (icons, building)."""
import json, os, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'town'))
import pixellab as pl

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, '..', 'client', 'public')
DEC = ('Pokemon Ruby/Sapphire/Emerald overworld object sprite, top-down 3/4 view, GBA 16-pixel tile scale: {what}. '
       'one object standing on the ground at the bottom of the image, clean dark outline, limited bright palette, simple shading, transparent background.')
ITEM = 'Pokemon Gen 4 bag item icon of {what}, single object centred, clean dark outline, limited palette, simple shading, transparent background.'
BLD = ('Pokemon Ruby/Sapphire/Emerald overworld building, top-down 3/4 view like the towns\' houses: {what}. '
       'the whole building fills the frame, clean dark outline, limited palette, transparent background.')
KINDS = {
    'g_fountain': (DEC.format(what='a small round stone garden fountain: a grey stone basin of clear blue water with a little spout of water in the middle'), 'plant', (16, 32)),
    'g_campfire': (DEC.format(what='a small campfire: a ring of grey stones around crossed logs with bright orange and yellow flames'), 'plant', (16, 16)),
    'g_feeder': (DEC.format(what='a wooden bird feeder: a little wooden house-shaped seed tray with a pitched roof on top of a thin wooden post, seeds in the tray'), 'plant', (16, 32)),
    'g_scarecrow': (DEC.format(what='a farm scarecrow: a straw-stuffed figure in a patched blue shirt and a wide straw hat on a wooden cross pole, arms spread'), 'plant', (16, 32)),
    'wheat': (ITEM.format(what='a small bundle of golden ripe wheat ears tied with a string'), 'item', (32, 32)),
    'flour': (ITEM.format(what='a small cloth sack of white flour with the top tied, a little flour spilling'), 'item', (32, 32)),
    'bread': (ITEM.format(what='a freshly baked round loaf of bread with a golden-brown crust and scored top'), 'item', (32, 32)),
    'gramophone': (DEC.format(what='an antique gramophone with a big brass horn on a narrow wooden cabinet'), 'plant', (16, 32)),   # the owner's Gemini picture
    'bld_mill': (BLD.format(what='a small farm windmill: a round stone tower with a red pointed roof, four big wooden lattice sails on the front, a small wooden door at the bottom centre'), 'shed', (48, 64)),
}


def style(k):
    if k == 'plant':
        return Image.open(os.path.join(PUB, 'town', 'chars', 'decor_red_plant.png')).convert('RGBA')
    if k == 'shed':
        return Image.open(os.path.join(HERE, 'home_icons', 'bld_shed.png')).convert('RGBA')
    return Image.open(os.path.join(HERE, 'home_icons', 'hive.png')).convert('RGBA')


def gen(id_, seed, out):
    desc, st_k, (w, h) = KINDS[id_]
    st = style(st_k)
    body = {'description': desc, 'image_size': {'width': w, 'height': h}, 'seed': seed, 'no_background': True,
            'style_image': {'image': pl.b64(st), 'size': {'width': st.width, 'height': st.height}},
            'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True}}
    r = pl.call('POST', '/generate-image-v2', body)
    j = pl.job_of(r)
    if j:
        r = pl.wait(j)
    imgs = (r.get('last_response') or r).get('images') or (r.get('data') or {}).get('images') or r.get('images')
    if not imgs:
        print('no images', id_, str(r)[:400]); return
    for k, im in enumerate(imgs[:4]):
        pl.unb64(im).save(os.path.join(out, f'{id_}_{k}.png'))
    print(id_, len(imgs))


def build():
    chars = os.path.join(PUB, 'town', 'chars')
    meta = json.load(open(os.path.join(chars, 'chars.json')))
    for id_, (_, st, (w, h)) in KINDS.items():
        src = os.path.join(HERE, 'home_icons', id_ + '.png')
        if st != 'plant' or not os.path.exists(src):
            continue
        im = Image.open(src).convert('RGBA')
        out = Image.new('RGBA', (w, h))
        bb = im.getbbox()
        if bb:   # stand it on its tile
            out.alpha_composite(im, (0, h - bb[3]))
        out.save(os.path.join(chars, f'decor_{id_}.png'))
        meta.pop(f'decor_{id_}', None)
    json.dump(meta, open(os.path.join(chars, 'chars.json'), 'w'))
    print('built')


if __name__ == '__main__':
    if sys.argv[1:] == ['build']:
        build()
    else:
        out = sys.argv[1]; os.makedirs(out, exist_ok=True)
        from concurrent.futures import ThreadPoolExecutor
        ids = sys.argv[2:] or list(KINDS)
        with ThreadPoolExecutor(4) as ex:
            for f in [ex.submit(gen, i, 11, out) for i in ids]:
                try: f.result()
                except Exception as e: print('ERR', e)
