"""숙성통 (aging cask, 2026-12): a 마이 하우스 building no game has, drawn with PixelLab in the style of the beehive icon
(tools/home_icons/hive.png; owner's call: farm icons / buildings no game has may be PixelLab). 4 drafts -> argv[1]; the chosen
one is copied to tools/home_icons/cask.png and `python3 tools/home.py` turns it into chars/home_cask.png + its menu icon."""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'town'))
import pixellab as pl

HERE = os.path.dirname(os.path.abspath(__file__))
DESC = ('Pokemon Gen 4 bag item icon style farm object: a single wooden aging cask barrel lying on its side on a small wooden '
        'stand, dark oak staves with iron hoops, a little wooden tap at the front, warm brown, single object centred, clean dark '
        'outline, limited palette, simple shading, transparent background.')


def main(out):
    st = Image.open(os.path.join(HERE, 'home_icons', 'hive.png')).convert('RGBA')
    body = {'description': DESC, 'image_size': {'width': 32, 'height': 32}, 'seed': 7, 'no_background': True,
            'style_image': {'image': pl.b64(st), 'size': {'width': st.width, 'height': st.height}},
            'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True}}
    r = pl.call('POST', '/generate-image-v2', body)
    j = pl.job_of(r)
    if j:
        r = pl.wait(j)
    imgs = (r.get('last_response') or r).get('images') or (r.get('data') or {}).get('images') or r.get('images')
    for k, im in enumerate((imgs or [])[:4]):
        pl.unb64(im).save(os.path.join(out, f'cask_{k}.png'))
    print('drafts', len(imgs or []))


if __name__ == '__main__':
    main(sys.argv[1])
