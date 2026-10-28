"""Battle field-effect icons -> client/public/fieldfx/<key>[_L|_R].png (48x48).

Sources (no art of our own):
- Pokemon Masters EX battle icons (pomatools/pomatools.github.io, the repo tools/town/portraits.py reads): weather
  (WTHR_*), side effects in the ally blue / foe tan pair (STAT_*L / STAT_*R), type medallions (TYPE_*).
- Pokemon Showdown client fx (smogon/pokemon-showdown-client): terrain / room / gravity textures and the hazard sprites.
Both are sparse-cloned into tools/town/cache (poma, psclient).
"""
import os, subprocess
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, 'town', 'cache')
OUT = os.path.join(ROOT, '..', 'client', 'public', 'fieldfx')
POMA = os.path.join(CACHE, 'poma', 'assets', 'img', 'battle')
PS = os.path.join(CACHE, 'psclient', 'play.pokemonshowdown.com', 'fx')
N = 48


def fetch():
    for name, url, path in [('poma', 'https://github.com/pomatools/pomatools.github.io', 'assets/img/battle/'),
                            ('psclient', 'https://github.com/smogon/pokemon-showdown-client', 'play.pokemonshowdown.com/fx/')]:
        d = os.path.join(CACHE, name)
        if not os.path.isdir(d):
            subprocess.run(['git', 'clone', '-q', '--filter=blob:none', '--no-checkout', '--depth', '1', url, d], check=True)
        subprocess.run(['git', 'sparse-checkout', 'set', '--no-cone', path], cwd=d, check=True)
        subprocess.run(['git', 'checkout', '-q', 'HEAD'], cwd=d, check=True)


def fit(im, size):
    """Scale an icon to fit size x size, centred on a transparent square."""
    im = im.convert('RGBA')
    im = im.crop(im.getbbox())
    s = size / max(im.size)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    out = Image.new('RGBA', (size, size))
    out.alpha_composite(im, ((size - im.width) // 2, (size - im.height) // 2))
    return out


def disc(fill, ring):
    """A round badge like the Masters EX ones: fill colour, darker ring (drawn 4x and scaled down for smooth edges)."""
    k = 4
    im = Image.new('RGBA', (N * k, N * k))
    d = ImageDraw.Draw(im)
    d.ellipse((2 * k, 2 * k, (N - 2) * k - 1, (N - 2) * k - 1), fill=ring)
    d.ellipse((5 * k, 5 * k, (N - 5) * k - 1, (N - 5) * k - 1), fill=fill)
    return im.resize((N, N), Image.LANCZOS)


def mask_round(im, inset):
    k = 4
    m = Image.new('L', (N * k, N * k))
    ImageDraw.Draw(m).ellipse((inset * k, inset * k, (N - inset) * k - 1, (N - inset) * k - 1), fill=255)
    out = im.copy()
    out.putalpha(m.resize((N, N), Image.LANCZOS))
    return out


def texture(name, box=None):
    """A round medallion cut from a Showdown field texture, with a white ring."""
    t = Image.open(os.path.join(PS, name)).convert('RGBA')
    w, h = t.size
    box = box or ((w - h * 0.7) / 2, h * 0.15, (w + h * 0.7) / 2, h * 0.85)
    t = t.crop(tuple(int(v) for v in box)).resize((N, N), Image.LANCZOS)
    base = disc((255, 255, 255, 255), (255, 255, 255, 255))
    base.alpha_composite(mask_round(t, 4))
    return base


# Ally / foe palettes sampled from the Masters EX side icons (STAT_001L / STAT_001R).
SIDE = {'L': ((174, 207, 244, 255), (70, 98, 150, 255)), 'R': ((255, 229, 167, 255), (150, 92, 52, 255))}


def hazard(sprite, side, scale=0.62):
    fill, ring = SIDE[side]
    im = disc(fill, ring)
    s = fit(Image.open(os.path.join(PS, sprite)), round(N * scale))
    im.alpha_composite(s, ((N - s.width) // 2, (N - s.height) // 2))
    return im


def poma(name, size=N - 4):
    im = Image.new('RGBA', (N, N))
    im.alpha_composite(fit(Image.open(os.path.join(POMA, name)), size), (2, 2))
    return im


def terrain(tex, type_no):
    im = texture(tex)
    t = fit(Image.open(os.path.join(POMA, f'TYPE_{type_no:03d}.png')), 30)
    im.alpha_composite(t, ((N - 30) // 2, (N - 30) // 2))
    return im


def marked(tex, mark, size=28, ps=False):
    """A texture medallion with a symbol on it (Masters EX icon, or a Showdown sprite with ps=True)."""
    im = texture(tex)
    src = os.path.join(PS if ps else POMA, mark)
    m = fit(Image.open(src), size)
    im.alpha_composite(m, ((N - size) // 2, (N - size) // 2))
    return im


def main():
    fetch()
    os.makedirs(OUT, exist_ok=True)
    icons = {
        # weather
        'rain': poma('WTHR_001.png'), 'sun': poma('WTHR_002.png'), 'sand': poma('WTHR_004.png'), 'hail': poma('WTHR_008.png'),
        'wind': marked('weather-strongwind.png', 'feather.png', 32, ps=True),
        # terrains: the Showdown terrain texture with the Masters EX type medallion
        'electricterrain': terrain('weather-electricterrain.png', 4), 'grassyterrain': terrain('weather-grassyterrain.png', 5),
        'mistyterrain': terrain('weather-mistyterrain.png', 18), 'psychicterrain': terrain('weather-psychicterrain.png', 11),
        # rooms and gravity: their Showdown grids with what they do (slow first / weight down / items off / defences swapped)
        'trickroom': marked('weather-trickroom.png', 'STAT_032L.png'), 'gravity': marked('weather-gravity.png', 'FILD_016.png'),
        'magicroom': marked('weather-magicroom.png', 'item.png', 30, ps=True), 'wonderroom': marked('weather-wonderroom.png', 'SCTP_008.png'),
    }
    # Side effects: Masters EX ally (L) / foe (R) icons; hazards: Showdown sprites on the same two colours.
    stat = {'reflect': '001', 'lightscreen': '016', 'auroraveil': '004', 'tailwind': '128', 'safeguard': '256', 'mist': '008',
            'luckychant': '002'}
    for k, n in stat.items():
        for s in 'LR':
            icons[f'{k}_{s}'] = poma(f'STAT_{n}{s}.png')
    for k, spr, sc in [('stealthrock', 'rock1.png', .6), ('spikes', 'caltrop.png', .62), ('toxicspikes', 'poisoncaltrop.png', .62),
                       ('stickyweb', 'web.png', .7), ('gmaxsteelsurge', 'greenmetal1.png', .6)]:
        for s in 'LR':
            icons[f'{k}_{s}'] = hazard(spr, s, sc)
    for s in 'LR':
        icons[f'other_{s}'] = poma('SCTP_001.png', 30)
        b = disc(*SIDE[s]); b.alpha_composite(icons[f'other_{s}']); icons[f'other_{s}'] = b
    for k, im in icons.items():
        im.save(os.path.join(OUT, f'{k}.png'), optimize=True)
    # Arena overlays, as Showdown lays them over its battle: weather / terrain / room textures and the hazard sprites.
    os.makedirs(os.path.join(OUT, 'bg'), exist_ok=True)
    for f in os.listdir(PS):
        if f.startswith('weather-') and f.endswith(('.png', '.jpg')):
            Image.open(os.path.join(PS, f)).convert('RGB').save(os.path.join(OUT, 'bg', f.rsplit('.', 1)[0][8:] + '.jpg'), quality=82)
    # 별의 제단 (Stars.tsx): the night sky is Showdown's space backdrop; the clay tablet is the 고분's stone floor
    # (Emerald's Desert Ruins render in public/region/asdal/tomb_below.png).
    Image.open(os.path.join(PS, 'bg-space.jpg')).convert('RGB').save(os.path.join(OUT, 'bg', 'space.jpg'), quality=80)
    tomb = Image.open(os.path.join(ROOT, '..', 'client', 'public', 'region', 'asdal', 'tomb_below.png')).convert('RGB')
    tomb.crop((80, 360, 128, 408)).save(os.path.join(OUT, 'bg', 'tablet.png'))
    for f in ['rock1.png', 'rock2.png', 'rock3.png', 'caltrop.png', 'poisoncaltrop.png', 'web.png', 'greenmetal1.png', 'greenmetal2.png']:
        Image.open(os.path.join(PS, f)).save(os.path.join(OUT, 'bg', f), optimize=True)
    # contact sheet for checking
    keys = sorted(icons)
    sheet = Image.new('RGBA', (8 * 56, ((len(keys) + 7) // 8) * 56), (40, 44, 56, 255))
    for i, k in enumerate(keys):
        sheet.alpha_composite(icons[k], ((i % 8) * 56 + 4, (i // 8) * 56 + 4))
    sheet.save(os.path.join(CACHE, 'fieldfx_sheet.png'))
    print(len(icons), 'icons')


if __name__ == '__main__':
    main()
