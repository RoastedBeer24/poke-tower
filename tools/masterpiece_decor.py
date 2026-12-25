"""걸작 (game/masterpiece.ts) furniture pictures: no new art, the smithy goods icons the pieces are made as
(public/forge/goods/<icon>.png: sword / shield / statue / crown) cropped to their pixels and stood bottom-centred, unscaled,
in a 32x32 cell -> public/town/chars/decor_m_<id>.png (DECOR w 32 h 32, one frame)."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'client' / 'public'
PIECES = {'blade': 'sword', 'shield': 'shield', 'statue': 'statue', 'crown': 'crown'}

for mid, icon in PIECES.items():
    im = Image.open(ROOT / 'forge' / 'goods' / f'{icon}.png').convert('RGBA')
    im = im.crop(im.getbbox())
    cell = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    cell.paste(im, ((32 - im.width) // 2, 32 - im.height - 1), im)
    out = ROOT / 'town' / 'chars' / f'decor_m_{mid}.png'
    cell.save(out)
    print(out.relative_to(ROOT), im.size)
