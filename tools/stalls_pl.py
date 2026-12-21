"""노점 거리 stalls drawn with PixelLab (owner's call, 2026-12): Emerald-style market stalls, 64x48 (4x3 tiles): a cloth
awning on top, an open middle row where the vendor stands, a wooden counter with the stall's goods in front.
Drafts -> tools/stalls/<id>_<seed>.png; the chosen one is copied to tools/stalls/<id>.png (town/stalls.py builds chars)."""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'town'))
import pixellab as pl

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'stalls')
STYLE = os.path.join(HERE, 'home_icons', 'bld_shed.png')
# after the first stall was chosen, the others take it as their style so the market matches
STYLE2 = os.path.join(OUT, 'tools.png')
BASE = ('Pokemon Emerald GBA overworld style market stall seen from the front-top (3/4 top-down view), exactly 4 tiles wide '
        'and 3 tiles tall. Top third: a {cloth} cloth awning with scalloped front edge. Two thin wooden poles at the left and '
        'right edges. Middle third: open, shaded empty space inside the stall (no person). Bottom third: a long wooden counter '
        'across the whole front, on it {goods}. The whole stall fits inside the image, centred, with a few empty pixels on every side. Clean dark outlines, limited palette, no ground, transparent background.')
STALLS = {
    'tools': ('blue and white striped', 'a pickaxe, a hoe and a small watering can laid out'),
    'garden': ('green and white striped', 'small seed packets, potted seedlings and a sack of fertilizer'),
    'ore': ('brown and beige striped', 'lumps of iron ore, coal and a copper nugget in small wooden crates'),
    'decor': ('pink and white striped', 'a small plush doll, a cushion and a little potted plant'),
}


def gen(id_, seed):
    cloth, goods = STALLS[id_]
    st = Image.open(STYLE2 if id_ != 'tools' and os.path.exists(STYLE2) else STYLE).convert('RGBA')
    body = {'description': BASE.format(cloth=cloth, goods=goods), 'image_size': {'width': 64, 'height': 48}, 'seed': seed,
            'no_background': True, 'style_image': {'image': pl.b64(st), 'size': {'width': st.width, 'height': st.height}},
            'style_options': {'color_palette': False if id_ == 'tools' else False, 'outline': True, 'detail': True, 'shading': True}}
    r = pl.call('POST', '/generate-image-v2', body)
    j = pl.job_of(r)
    if j:
        r = pl.wait(j)
    imgs = (r.get('last_response') or r).get('images') or (r.get('data') or {}).get('images') or r.get('images')
    if not imgs:
        print('no images', str(r)[:400]); return
    for k, im in enumerate(imgs):
        pl.unb64(im).save(os.path.join(OUT, f'{id_}_{seed}_{k}.png'))
    print(id_, seed, len(imgs))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    ids = sys.argv[1:] or list(STALLS)
    for i in ids:
        for seed in [int(x) for x in os.environ.get('SEEDS', '11').split(',')]:
            gen(i, seed)
