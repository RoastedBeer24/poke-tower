"""New ores, smithy furniture and tackle drawn with PixelLab (owner's call, 2026-12: icons no game has; 3-4 drafts each,
one call per thing). Each is drawn in the style of a picture already in the game:
  ore_magma / ore_moon       화산석 / 월장석 lumps   (style: the smithy sheet's coal lump)      -> client/public/forge/ores/<id>.png
  decor_copper_lantern / decor_weathervane  구리 등불 / 구리 풍향계 (style: Emerald's red plant, 16x32) -> public/town/chars/<id>.png
  baitbox                    구리 미끼통 (style: the fishing tackle's item icons)         -> client/public/fish/baitbox.png
Drafts -> argv[1]; the chosen ones are copied to tools/minecraft/<id>.png, then `python3 tools/minecraft_pl.py build`."""
import os, shutil, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'town'))
import pixellab as pl

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, '..', 'client', 'public')
ORE = 'Pokemon game smithy material icon: a single small lump of {what}, chunky rock shape, dark outline, limited palette, simple shading, transparent background.'
DEC = ('Pokemon Ruby/Sapphire/Emerald secret base decoration sprite, seen from the front at the GBA overhead angle: {what}. '
       'one object filling the frame, dark outline, limited palette, transparent background.')
ITEM = 'Pokemon Gen 4 bag item icon of {what}, single object centred, clean dark outline, limited palette, simple shading, transparent background.'
KINDS = {
    'ore_magma': (ORE.format(what='volcanic magma rock: black basalt with glowing orange-red cracks'), 'coal', (32, 32), 'forge/ores'),
    'ore_moon': (ORE.format(what='moonstone ore: pale grey rock with pale blue-violet glowing crystal facets'), 'coal', (32, 32), 'forge/ores'),
    'decor_copper_lantern': (DEC.format(what='a standing copper lantern on a short post, warm yellow light inside the glass, copper-orange metal'), 'plant', (16, 32), 'town/chars'),
    'decor_weathervane': (DEC.format(what='a small copper weathervane: a rooster on an arrow on top of a thin post with a little base, copper-orange metal with green patina'), 'plant', (16, 32), 'town/chars'),
    'bar_iron': (ITEM.format(what='a single iron ingot bar, trapezoid metal block seen at an angle, grey steel colour with a light top face'), 'item', (32, 32), 'forge/ores'),
    'bar_copper': (ITEM.format(what='a single copper ingot bar, trapezoid metal block seen at an angle, warm copper-orange colour with a light top face'), 'item', (32, 32), 'forge/ores'),
    'bar_silver': (ITEM.format(what='a single silver ingot bar, trapezoid metal block seen at an angle, shiny pale silver-white colour with a light top face'), 'item', (32, 32), 'forge/ores'),
    'bar_gold': (ITEM.format(what='a single gold ingot bar, trapezoid metal block seen at an angle, bright gold-yellow colour with a light top face'), 'item', (32, 32), 'forge/ores'),
    'baitbox': (ITEM.format(what='a small copper tackle box for fishing bait, hinged lid, a rivet and a latch'), 'item', (32, 32), 'fish'),
}


def style(k):
    if k == 'coal':
        return Image.open(os.path.join(PUB, 'region', 'forge_tiles.png')).convert('RGBA').crop((3, 72, 29, 97))
    if k == 'plant':
        return Image.open(os.path.join(PUB, 'town', 'chars', 'decor_red_plant.png')).convert('RGBA')
    return Image.open(os.path.join(PUB, 'fish', 'quickclaw.png')).convert('RGBA')


def gen(id_, seed, out):
    desc, st_k, (w, h), _ = KINDS[id_]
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
    for id_, (_, _, _, dest) in KINDS.items():
        src = os.path.join(HERE, 'minecraft', id_ + '.png')
        if os.path.exists(src):
            os.makedirs(os.path.join(PUB, dest), exist_ok=True)
            shutil.copy(src, os.path.join(PUB, dest, id_.replace('ore_', '') + '.png' if dest == 'forge/ores' else id_ + '.png'))
            print('built', id_)


if __name__ == '__main__':
    if sys.argv[1] == 'build':
        build(); sys.exit()
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for id_ in (sys.argv[2:] or KINDS):
        gen(id_, int(os.environ.get('SEED', '11')), out)
