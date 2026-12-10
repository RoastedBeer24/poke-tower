"""Fan-made Mega Evolutions (owner's call) → PokeRogue-style atlases in client/public/pokemon.

Sources: the fan packs in tools/town/packs/ (git-ignored; credits in Settings 「출처 · 크레딧」):
  Mega Flygon (Articuno, Pokémon Essentials pack: front / back / shiny, static) → 330-mega
  Mega Jumpluff (Pokémon Azabache: Gen 5-style animated sheets, front / back / shiny) → 189-mega
Essentials sprites are drawn at 2x (backs at 3x); they are shrunk back to 1x like PokeRogue's own.
The stone icon of Mega Flygon (Flygonite) → client/public/items/flygonite.png.
This game's own Megas (owner's designs, drawn with PixelLab from the original's sprite as reference, owner's call): their
frames live in tools/megas/<key>/front|back/NN.png (an idle loop, played in order); shiny = a palette swap here.
  Mega Infernape (Sun Wukong, 96 px) → 392-mega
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


OWN = {'serperior-mega': ('497-mega', green_to_teal), 'samurott-mega': ('503-mega', blue_to_black),
       'infernape-mega': ('392-mega', red_to_jade), 'empoleon-mega': ('395-mega', navy_to_sky),
       'torterra-mega': ('389-mega', green_to_lime)}


def own():
    for folder, (key, shiny) in OWN.items():
        for side in ('front', 'back'):
            d = os.path.join(ROOT, 'megas', folder, side)
            frames = [Image.open(os.path.join(d, f)).convert('RGBA') for f in sorted(os.listdir(d)) if f.endswith('.png')]
            put(key, side == 'back', False, frames)
            put(key, side == 'back', True, [recolour(f, shiny) for f in frames])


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
