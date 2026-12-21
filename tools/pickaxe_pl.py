"""The pickaxes' bag icons drawn with PixelLab (owner's call, 2026-12: the old one borrowed an unrelated picture), in the
style of the hoes' icons (home_icons/t_hoe.png): 낡은 / 강철 / 금 / 명장의 곡괭이 = t_pickaxe, t_pickaxe2-4.
Drafts -> argv[1] (a scratch folder); the chosen ones are copied to home_icons/t_pickaxe*.png (home.py builds them)."""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'town'))
import pixellab as pl

HERE = os.path.dirname(os.path.abspath(__file__))
STYLE = os.path.join(HERE, 'home_icons', 't_hoe.png')
BASE = ('Pokemon Gen 4 bag item icon of a {what}, shown diagonally (handle from bottom left to the head at top right), '
        'single object centred, clean dark outline, limited palette, simple shading, transparent background.')
KINDS = {
    't_pickaxe': 'worn old mining pickaxe: dull dark grey iron head with a chipped edge, plain weathered wooden handle',
    't_pickaxe2': 'steel mining pickaxe: polished bright silver-blue steel head, sturdy brown wooden handle with a leather grip',
    't_pickaxe3': 'golden mining pickaxe: shiny gold head, dark wooden handle with gold bands',
    't_pickaxe4': "master smith's mining pickaxe: dark steel head with gold trim and a small red gemstone set in the middle, ornate handle",
}


def gen(id_, seed, out):
    st = Image.open(STYLE).convert('RGBA')
    body = {'description': BASE.format(what=KINDS[id_]), 'image_size': {'width': 32, 'height': 32}, 'seed': seed,
            'no_background': True, 'style_image': {'image': pl.b64(st), 'size': {'width': st.width, 'height': st.height}},
            'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True}}
    r = pl.call('POST', '/generate-image-v2', body)
    j = pl.job_of(r)
    if j:
        r = pl.wait(j)
    imgs = (r.get('last_response') or r).get('images') or (r.get('data') or {}).get('images') or r.get('images')
    if not imgs:
        print('no images', str(r)[:400]); return
    for k, im in enumerate(imgs):
        pl.unb64(im).save(os.path.join(out, f'{id_}_{seed}_{k}.png'))
    print(id_, len(imgs))


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for id_ in (sys.argv[2:] or KINDS):
        gen(id_, int(os.environ.get('SEED', '7')), out)
