"""Fan-made Mega Evolutions (owner's call) → PokeRogue-style atlases in client/public/pokemon.

Sources: the fan packs in tools/town/packs/ (git-ignored; credits in Settings 「출처 · 크레딧」):
  Mega Flygon (Articuno, Pokémon Essentials pack: front / back / shiny, static) → 330-mega
  Mega Jumpluff (Pokémon Azabache: Gen 5-style animated sheets, front / back / shiny) → 189-mega
Essentials sprites are drawn at 2x (backs at 3x); they are shrunk back to 1x like PokeRogue's own.
The stone icon of Mega Flygon (Flygonite) → client/public/items/flygonite.png.
This game's own Megas (owner's designs, drawn with PixelLab from the original's sprite as reference, owner's call): their
frames live in tools/megas/<key>/front|back/NN.png (an idle loop, played in order); shiny = a palette swap here.
  Mega Infernape (Sun Wukong, 96 px) → 392-mega
The Megas in SHEETS were drawn by the owner with Gemini (still, idle and gesture sheets): tools/mega_sheets.py makes their frames.
Run: python3 tools/fanmega.py
"""
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
PACKS = os.path.join(ROOT, 'town', 'packs')
OUT = os.path.join(ROOT, '..', 'client', 'public')
FLY = os.path.join(PACKS, 'Articunos mega flygon', 'mega flygon', 'Graphics')
JUMP = os.path.join(PACKS, 'MegaJumpluff', 'MegaJumpluff', 'Gen5_Sprite')


def frames_of(path, scale, cell=None):
    im = Image.open(path).convert('RGBA')
    if cell is None:
        cells = [im]
    else:
        cells = [im.crop((i * cell, 0, (i + 1) * cell, im.height)) for i in range(im.width // cell)]
    return [c.resize((c.width // scale, c.height // scale), Image.NEAREST) for c in cells]


def atlas(frames, dest):
    """Trim each frame, pack them in a grid and write <dest>.png / .json (TexturePacker's hash-less format)."""
    w, h = frames[0].size
    boxes = [f.getbbox() or (0, 0, 1, 1) for f in frames]
    cw = max(b[2] - b[0] for b in boxes)
    ch = max(b[3] - b[1] for b in boxes)
    cols = max(1, min(len(frames), 2048 // cw))
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * cw, rows * ch))
    out = []
    seen = {}  # identical frames share one cell
    n = 0
    for i, (f, b) in enumerate(zip(frames, boxes)):
        k = f.crop(b).tobytes() + bytes(str(b), 'ascii')
        if k not in seen:
            seen[k] = ((n % cols) * cw, (n // cols) * ch)
            sheet.paste(f.crop(b), seen[k])
            n += 1
        x, y = seen[k]
        out.append({'filename': f'{i:04d}.png', 'rotated': False, 'trimmed': True,
                    'sourceSize': {'w': w, 'h': h},
                    'spriteSourceSize': {'x': b[0], 'y': b[1], 'w': b[2] - b[0], 'h': b[3] - b[1]},
                    'frame': {'x': x, 'y': y, 'w': b[2] - b[0], 'h': b[3] - b[1]}})
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    sheet = sheet.crop((0, 0, sheet.width, ((n + cols - 1) // cols) * ch))
    sheet.save(dest + '.png', optimize=True)
    with open(dest + '.json', 'w') as fh:
        json.dump({'frames': out}, fh, separators=(',', ':'))


def put(key, back, shiny, frames):
    d = os.path.join(OUT, 'pokemon', *(['back'] if back else []), *(['shiny'] if shiny else []))
    atlas(frames, os.path.join(d, key))


def red_to_jade(rgb):
    """메가초염몽's shiny: the crimson armour and staff turn jade; the flames, fur and gold stay."""
    import colorsys
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.3 and l < 0.55 and (deg >= 340 or deg < 12):
        return tuple(round(c * 255) for c in colorsys.hls_to_rgb(165 / 360, l, s * 0.85))
    return rgb


def recolour(im, fn):
    out = im.copy(); px = out.load(); memo = {}
    for y in range(out.height):
        for x in range(out.width):
            p = px[x, y]
            if p[3] == 0: continue
            if p[:3] not in memo: memo[p[:3]] = fn(p[:3])
            px[x, y] = memo[p[:3]] + (p[3],)
    return out


def navy_to_sky(rgb):
    """메가엠페르트's shiny (like Empoleon's own): the navy and blue body turns a lighter sky blue; water, gold and white stay."""
    import colorsys
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.35 and 200 <= deg < 245 and l < 0.6:
        return tuple(round(c * 255) for c in colorsys.hls_to_rgb(192 / 360, min(0.75, l * 1.25 + 0.06), s))
    return rgb


def green_to_lime(rgb):
    """메가토대부기's shiny (like Torterra's own): the leaves and shell turn a yellowish green; bark, rock and water stay."""
    import colorsys
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.25 and 85 <= deg < 160:
        return tuple(round(c * 255) for c in colorsys.hls_to_rgb(68 / 360, min(0.8, l * 1.08), s))
    return rgb


def green_to_teal(rgb):
    """메가샤로다's shiny (like Serperior's own warm tint, turned to the sea): its greens turn teal; cream, gold and eyes stay."""
    import colorsys
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.25 and 85 <= deg < 160:
        return tuple(round(c * 255) for c in colorsys.hls_to_rgb(175 / 360, l, s))
    return rgb


def blue_to_black(rgb):
    """메가대검귀's shiny (Samurott's own is dark): its blues turn a deep slate; steel, gold and water stay."""
    import colorsys
    r, g, b = (c / 255 for c in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s >= 0.35 and 205 <= deg < 245 and l < 0.55:
        return tuple(round(c * 255) for c in colorsys.hls_to_rgb(260 / 360, l * 0.7, s * 0.35))
    return rgb


def ramps(*rules):
    """A shiny that follows the original's own: each rule = (hue from, to, saturation from, to, lightness from, to, [(normal, shiny)...])
    with the original's palette pairs, dark to light; a colour takes the shiny at its own lightness between them."""
    import colorsys
    rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    light = lambda c: (max(c) + min(c)) / 510
    table = [(r[:6], [(light(rgb(a)), rgb(b)) for a, b in r[6]]) for r in rules]
    def fn(c):
        h, l, s = colorsys.rgb_to_hls(*(v / 255 for v in c))
        deg = h * 360
        for (h0, h1, s0, s1, l0, l1), t in table:
            if not (s0 <= s <= s1 and l0 <= l <= l1 and (h0 <= deg <= h1 or h0 <= deg - 360 <= h1)):
                continue
            k = next((k for k in range(len(t)) if t[k][0] >= l), len(t))
            if k == 0:
                q = l / max(1e-6, t[0][0]); return tuple(round(v * q) for v in t[0][1])
            if k == len(t):
                q = (l - t[-1][0]) / max(1e-6, 1 - t[-1][0]); return tuple(round(v + (255 - v) * q) for v in t[-1][1])
            q = (l - t[k - 1][0]) / max(1e-6, t[k][0] - t[k - 1][0])
            return tuple(round(a + (b - a) * q) for a, b in zip(t[k - 1][1], t[k][1]))
        return c
    return fn


# The owner's Gemini sheets (tools/mega_sheets.py): frames iN (idle) and mN (gesture), one pixel a pixel, the originals' own size.
SHEETS = {
    'parasect-mega': ('47-mega', ramps((-22, 10, .4, 1, .08, .95, [('631000', '633a00'), ('bd3142', 'b56331'), ('ef3131', 'ef8c31'), ('ff6b6b', 'ffad63')]),
                                       (10, 30, .35, 1, .1, .9, [('6b2a18', '6b4a18'), ('b5423a', 'ad6b42'), ('de6b31', 'dea531'), ('ff8452', 'ffc552')]))),
    'tropius-mega': ('357-mega', ramps((85, 165, .2, 1, .05, .95, [('216321', '427b00'), ('3a8c4a', '7bad00'), ('52ad52', '9cd610'), ('6bc56b', 'b5f700')]),
                                       (0, 42, .1, .47, .08, .75, [('523a31', '945210'), ('7b5a4a', 'ad8c29'), ('947352', 'e6a519'), ('b5946b', 'f7ce4a')]))),
    'whiscash-mega': ('340-mega', ramps((218, 250, .25, 1, .05, .8, [('29314a', '19213a'), ('3a4a9c', '3a425a'), ('4263b5', '4a637b'), ('637bce', '7b7b8c')]),
                                        (20, 60, .35, 1, .1, .97, [('6b5a42', '7b3a00'), ('c5a542', 'de5a08'), ('f7de5a', 'ff7b29')]))),
    'bronzong-mega': ('437-mega', ramps((160, 215, .1, .85, .05, .66, [('214a5a', '214a29'), ('217384', '316b31'), ('3194b5', '529c4a'), ('42adce', '73bd6b'), ('73d6ef', '7bde7b')]),
                                        (160, 215, .1, .6, .66, .95, [('8cadb5', '94b58c'), ('bdd6de', 'bddebd')]))),
    'torkoal-mega': ('324-mega', ramps((0, 27, .4, .95, .12, .8, [('6b2929', '7a4c1c'), ('ad523a', 'ad6b00'), ('ce634a', 'de9c29'), ('ef8442', 'ffe65a')]),
                                       (0, 360, 0, .14, .12, .58, [('3a3a3a', '7b3a3a'), ('636363', '9c5a5a'), ('8a8a8a', 'c58484')]))),
    'palossand-mega': ('770-mega', ramps((-20, 14, .4, 1, .1, .9, [('803333', '806d13'), ('b34747', 'bfa41d'), ('f26161', 'ffdb26')]),
                                         (14, 50, .15, 1, .05, .97, [('4d3013', '242426'), ('734b22', '3d3d40'), ('a6703a', '5c5c66'), ('f2aa61', '8a8a99')]))),
}
# How long each frame stays (twelfths of a second): the idle loop three times, then the gesture.
IDLE_HOLD = {'whiscash-mega': 2, 'bronzong-mega': 3}
MOVE_HOLD = {'parasect-mega': (2, 3, 3, 2, 5, 3, 2, 2), 'tropius-mega': (2, 4, 2, 2, 5, 3, 3, 2), 'whiscash-mega': (2, 4, 2, 2, 5, 4, 3, 2),
             'bronzong-mega': (2, 2, 3, 3, 4, 3, 3, 2), 'torkoal-mega': (2, 3, 3, 4, 4, 4, 3, 3), 'palossand-mega': (2, 3, 3, 6, 4, 4, 3, 2)}


def play_order(folder):
    idle = [f'i{k}' for k in range(1, 9) for _ in range(IDLE_HOLD.get(folder, 3))]
    return idle * 3 + [f'm{k + 1}' for k, n in enumerate(MOVE_HOLD[folder]) for _ in range(n)]


OWN = {'serperior-mega': ('497-mega', green_to_teal), 'samurott-mega': ('503-mega', blue_to_black),
       'infernape-mega': ('392-mega', red_to_jade), 'empoleon-mega': ('395-mega', navy_to_sky),
       'torterra-mega': ('389-mega', green_to_lime)}


def own():
    for folder, (key, shiny) in {**OWN, **SHEETS}.items():
        for side in ('front', 'back'):
            d = os.path.join(ROOT, 'megas', folder, side)
            names = [f + '.png' for f in play_order(folder)] if folder in SHEETS else sorted(f for f in os.listdir(d) if f.endswith('.png'))
            pics = {f: Image.open(os.path.join(d, f)).convert('RGBA') for f in set(names)}
            put(key, side == 'back', False, [pics[f] for f in names])
            pics = {f: recolour(p, shiny) for f, p in pics.items()}
            put(key, side == 'back', True, [pics[f] for f in names])


def main():
    own()
    if not os.path.isdir(FLY):  # the fan packs are git-ignored: without them only our own Megas are built
        return
    p = lambda *a: os.path.join(FLY, 'Pokemon', *a)
    put('330-mega', False, False, frames_of(p('Front', 'FLYGON_1.png'), 2))
    put('330-mega', False, True, frames_of(p('Front shiny', 'FLYGON_1.png'), 2))
    put('330-mega', True, False, frames_of(p('Back', 'FLYGON_1.png'), 3))
    put('330-mega', True, True, frames_of(p('Back shiny', 'FLYGON_1.png'), 3))
    j = lambda n: os.path.join(JUMP, n)
    put('189-mega', False, False, frames_of(j('189_1_Sheet.png'), 2, 192))
    put('189-mega', False, True, frames_of(j('189s_1_Sheet.png'), 2, 192))
    put('189-mega', True, False, frames_of(j('189b_1_Sheet.png'), 2, 192))
    put('189-mega', True, True, frames_of(j('189sb_1_Sheet.png'), 2, 192))
    stone = Image.open(os.path.join(FLY, 'Items', 'FLYGONITE.png')).convert('RGBA')
    os.makedirs(os.path.join(OUT, 'items'), exist_ok=True)
    stone.resize((32, 32), Image.NEAREST).save(os.path.join(OUT, 'items', 'flygonite.png'))


if __name__ == '__main__':
    main()
