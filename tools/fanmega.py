"""Fan-made Mega Evolutions (owner's call) → PokeRogue-style atlases in client/public/pokemon.

Sources: the fan packs in tools/town/packs/ (git-ignored; credits in Settings 「출처 · 크레딧」):
  Mega Flygon (Articuno, Pokémon Essentials pack: front / back / shiny, static) → 330-mega
  Mega Jumpluff (Pokémon Azabache: Gen 5-style animated sheets, front / back / shiny) → 189-mega
Essentials sprites are drawn at 2x (backs at 3x); they are shrunk back to 1x like PokeRogue's own.
The stone icon of Mega Flygon (Flygonite) → client/public/items/flygonite.png.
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


def main():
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
