"""Berry trees for the 아스달 fields: pokeemerald's berry tree sprites with their real palettes.
Writes client/public/town/chars/berry_<kind>.png (grown, berries on) and berry_<kind>_bare.png (picked)."""
import os
import re
import sys
from PIL import Image

sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sprites import fetch, read_pal, OUT  # noqa: E402

KINDS = ['oran', 'sitrus', 'cheri', 'pecha', 'rawst', 'chesto', 'lum']


def palette(slot):
    """Berry trees use the NPC palettes: slot 2..5 = npc_1..npc_4."""
    return read_pal(fetch(f'graphics/object_events/palettes/npc_{slot - 1}.pal'))


def frame(sheet, i, pal):
    out = Image.new('RGBA', (16, 32), (0, 0, 0, 0))
    src, px = sheet.crop((i * 16, 0, i * 16 + 16, 32)), out.load()
    for y in range(32):
        for x in range(16):
            c = src.getpixel((x, y)) & 15
            if c:
                px[x, y] = tuple(pal[c]) + (255,)
    return out


def main():
    tables = open(fetch('src/data/object_events/berry_tree_graphics_tables.h')).read()
    for k in KINDS:
        slots = [int(v) for v in re.search(r'gBerryTreePaletteSlotTable_%s\[\] = \{([^}]*)\}' % k.capitalize(), tables).group(1).split(',')]
        sheet = Image.open(fetch(f'graphics/object_events/pics/berry_trees/{k}.png'))
        # pic frames: 0-1 grown, 2-3 flowering, 4-5 with berries (stages 3, 4, 5 = slots[2], [3], [4])
        frame(sheet, 4, palette(slots[4])).save(os.path.join(OUT, f'berry_{k}.png'))
        frame(sheet, 0, palette(slots[2])).save(os.path.join(OUT, f'berry_{k}_bare.png'))
        print(k, slots)


if __name__ == '__main__':
    main()
