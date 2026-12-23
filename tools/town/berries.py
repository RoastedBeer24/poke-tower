"""Berry trees for the 아스달 fields: pokeemerald's berry tree sprites with their real palettes.
Writes client/public/town/chars/berry_<kind>.png (grown, berries on), berry_<kind>_bare.png (picked / growing),
berry_<kind>_bloom.png (flowering), and the shared berry_dirt.png / berry_sprout.png (just planted, sprouting)."""
import os
import re
import sys
from PIL import Image

sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sprites import fetch, read_pal, OUT  # noqa: E402

KINDS = ['oran', 'sitrus', 'cheri', 'pecha', 'rawst', 'chesto', 'lum',
         'aspear', 'razz', 'wepear', 'persim', 'figy', 'mago', 'aguav',   # the second row: 공중정원 텃밭 (game/garden.ts)
         # 마이 하우스 berry trees (game/home.ts BERRIES): more to buy, and the ones only a mutation makes
         'leppa', 'iapapa', 'cornn', 'watmel', 'pomeg', 'kelpsy', 'qualot', 'hondew', 'grepa', 'tamato',
         'nanab', 'pinap']   # 야생 포획's throwing berries (game/catch.ts) with razz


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
        table = re.search(r'\[ITEM_%s_BERRY - FIRST_BERRY_INDEX\] = gBerryTreePaletteSlotTable_(\w+)' % k.upper(), tables).group(1)
        slots = [int(v) for v in re.search(r'gBerryTreePaletteSlotTable_%s\[\] = \{([^}]*)\}' % table, tables).group(1).split(',')]
        # some trees share another berry's pictures (Watmel = Rabuta's, Qualot = Wepear's...)
        pic = re.search(r'\[ITEM_%s_BERRY - FIRST_BERRY_INDEX\]\s*= sPicTable_(\w+)BerryTree' % k.upper(), tables).group(1).lower()
        sheet = Image.open(fetch(f'graphics/object_events/pics/berry_trees/{pic}.png'))
        # pic frames: 0-1 grown, 2-3 flowering, 4-5 with berries (stages 3, 4, 5 = slots[2], [3], [4])
        frame(sheet, 4, palette(slots[4])).save(os.path.join(OUT, f'berry_{k}.png'))
        frame(sheet, 0, palette(slots[2])).save(os.path.join(OUT, f'berry_{k}_bare.png'))
        frame(sheet, 2, palette(slots[3])).save(os.path.join(OUT, f'berry_{k}_bloom.png'))
        if k == 'cheri':   # dirt pile and sprout are the same for every berry (16x16, drawn at the bottom of a 16x32 frame)
            for name, pic, slot in (('dirt', 'dirt_pile', slots[0]), ('sprout', 'sprout', slots[1])):
                im, pal = Image.open(fetch(f'graphics/object_events/pics/berry_trees/{pic}.png')), palette(slot)
                out = Image.new('RGBA', (16, 32), (0, 0, 0, 0))
                for y in range(16):
                    for x in range(16):
                        c = im.getpixel((x, y)) & 15
                        if c: out.putpixel((x, y + 16), tuple(pal[c]) + (255,))
                out.save(os.path.join(OUT, f'berry_{name}.png'))
        print(k, slots)


if __name__ == '__main__':
    main()
