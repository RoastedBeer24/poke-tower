"""The protagonists' own look (심향 / 금선) on the original game sprites, made with PixelLab (owner's call).

Nothing here is drawn: PixelLab's outfit transfer (`/transfer-outfit-v2`) keeps the original frames' proportions,
poses and pixel style (HGSS's HERO / HEROINE field frames, Showdown's ethan / lyra fronts, the HGSS throw) and only
puts on the clothes and hair of the illustrated portraits (`hero_src/<g>_portrait.webp`), as given by a small
reference sprite PixelLab made from each portrait (`/portrait-character-pro`, kept as `pl/<g>_ref.png`).

Bases (hero_src/): <g>_hgss_field.png (the HGSS sheet hero.py used to build: 4 rows down/left/up/right x stand,
walk 1, walk 2, run 1, run stand, run 2 in 32 px cells), <g>_front.png, <g>_back.png (5 cells of 160x160).
Results (hero_src/pl/): <g>_field.png, <g>_front.png, <g>_back.png in the same layouts; hero.py builds from them.
A result that is already there is kept (delete it to make it again). Needs network access to api.pixellab.ai with
the key injected by the session proxy (or PIXELLAB_TOKEN). Costs about 80 generations a protagonist.
Run: python3 tools/town/hero_pl.py [m|f]
"""
import os
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pixellab import call, b64, unb64, wait, job_of  # noqa: E402

SRC = os.path.join(HERE, 'hero_src')
PL = os.path.join(SRC, 'pl')
OUTFIT = {
    'm': 'navy blue baseball cap with a small gold bird emblem, short black hair (black, not teal), navy blue track '
         'jacket with white stripes down the sleeves, white shirt, red tie, black messenger bag strap, black pants, '
         'red and white sneakers',
    'f': 'light grey wide-brim bucket hat with a small gold bird emblem, short dark brown bob hair with a gold hair '
         'clip, face visible under the brim, white long-sleeve shirt, beige knit sweater vest, red ribbon tie, black '
         'fingerless gloves, black backpack, navy blue pleated skirt, dark knee socks, sneakers',
}
FACING = ['facing down toward the viewer', 'facing left', 'seen from behind, facing up', 'facing right']
SEED = 3


def ins(g, extra=''):
    return ('Keep the exact proportions, pose, outline and pixel style of the frames (official Pokemon game sprite). '
            'Change only the outfit and hair: ' + OUTFIT[g] + '.' + extra)


def transfer(ref, frames, text):
    s = frames[0].width
    r = call('POST', '/transfer-outfit-v2', {
        'reference_image': {'image': b64(ref), 'size': {'width': ref.width, 'height': ref.height}},
        'frames': [{'image': b64(f), 'size': {'width': s, 'height': s}} for f in frames],
        'image_size': {'width': s, 'height': s}, 'no_background': True, 'seed': SEED,
        'additional_instructions': text})
    res = wait(job_of(r))
    print('  ', len(frames), 'frames', (res.get('usage') or {}).get('generations'), 'generations')
    return [hard(unb64(x)) for x in res['last_response']['images']]


def hard(im):
    """Pixel art keeps hard edges: alpha is either 0 or 255."""
    a = np.asarray(im.convert('RGBA')).copy()
    a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    return Image.fromarray(a)


def field(g, ref):
    out = os.path.join(PL, f'{g}_field.png')
    if os.path.exists(out):
        return
    base = Image.open(os.path.join(SRC, f'{g}_hgss_field.png')).convert('RGBA')
    sheet = Image.new('RGBA', base.size)
    for row in range(4):
        print(g, 'field', FACING[row])
        cells = [base.crop((c * 32, row * 32, c * 32 + 32, row * 32 + 32)) for c in range(6)]
        for c, im in enumerate(transfer(ref, cells, ins(g, ' The frames show the character ' + FACING[row] +
                                                         ': standing, walking, running.'))):
            sheet.alpha_composite(im, (c * 32, row * 32))
    sheet.save(out, optimize=True)


def front(g, ref):
    out = os.path.join(PL, f'{g}_front.png')
    if os.path.exists(out):
        return
    print(g, 'front')
    im = Image.open(os.path.join(SRC, f'{g}_front.png')).convert('RGBA')
    transfer(ref, [im, im], ins(g))[0].save(out, optimize=True)


def back(g, ref):
    """The throw: at 160 px a call takes 3 frames, so frames 3-5 are dressed again from the dressed frame 3."""
    out = os.path.join(PL, f'{g}_back.png')
    if os.path.exists(out):
        return
    src = Image.open(os.path.join(SRC, f'{g}_back.png')).convert('RGBA')
    cells = [src.crop((i * 160, 0, i * 160 + 160, 160)) for i in range(src.width // 160)]
    text = ins(g, ' The frames show the character from behind, throwing a Poke Ball.')
    print(g, 'back 1-3')
    a = transfer(ref, cells[:3], text)
    print(g, 'back 3-5')
    b = transfer(a[2], cells[2:], text + ' Keep the bag, hair and clothes exactly as in the reference image.')
    strip = Image.new('RGBA', src.size)
    for i, im in enumerate(a + b[1:]):
        strip.alpha_composite(im, (i * 160, 0))
    strip.save(out, optimize=True)


def bike(g, ref):
    """HGSS's own bike frames (CYCLEHERO / CYCLEHEROINE, 4 a direction), dressed the same way (2026-12, the bike shop)."""
    out = os.path.join(PL, f'{g}_bike.png')
    if os.path.exists(out):
        return
    base_path = os.path.join(SRC, f'{g}_hgss_bike.png')
    if not os.path.exists(base_path):
        import hgss
        fr = hgss.frames(hgss.model_ids()['CYCLEHERO' if g == 'm' else 'CYCLEHEROINE'])
        start = {'down': 5, 'left': 9, 'up': 1, 'right': 13}
        sheet = Image.new('RGBA', (32 * 4, 32 * 4))
        for row, d in enumerate(['down', 'left', 'up', 'right']):
            for c in range(4):
                sheet.alpha_composite(fr[start[d] - 1 + c].convert('RGBA'), (c * 32, row * 32))
        sheet.save(base_path, optimize=True)
    base = Image.open(base_path).convert('RGBA')
    sheet = Image.new('RGBA', base.size)
    for row in range(4):
        print(g, 'bike', FACING[row])
        cells = [base.crop((c * 32, row * 32, c * 32 + 32, row * 32 + 32)) for c in range(4)]
        for c, im in enumerate(transfer(ref, cells, ins(g, ' The frames show the character riding a bicycle, ' + FACING[row] +
                                                         '. Keep the bicycle exactly as it is.'))):
            sheet.alpha_composite(im, (c * 32, row * 32))
    sheet.save(out, optimize=True)


if __name__ == '__main__':
    os.makedirs(PL, exist_ok=True)
    for g in (sys.argv[1:] or ['m', 'f']):
        ref = Image.open(os.path.join(PL, f'{g}_ref.png')).convert('RGBA')
        field(g, ref)
        front(g, ref)
        back(g, ref)
        bike(g, ref)
