"""pokeemerald field effects the town engine draws: the Surf blob under the player (client/public/town/chars/surf_blob.png,
three 32x32 frames: facing down, up, left; right = left mirrored). Its palette is the player's (TAG_NONE in the game),
so Brendan's is used. Run: python3 tools/town/fieldfx.py"""
import os
from PIL import Image
from sprites import fetch, read_pal, OUT


def main():
    pic = Image.open(fetch('graphics/field_effects/pics/surf_blob.png'))
    pal = read_pal(fetch('graphics/object_events/palettes/brendan.pal'))
    out = Image.new('RGBA', pic.size, (0, 0, 0, 0))
    src, dst = pic.load(), out.load()
    for y in range(pic.height):
        for x in range(pic.width):
            c = src[x, y] & 15
            if c:
                dst[x, y] = pal[c] + (255,)
    out.save(os.path.join(OUT, 'surf_blob.png'))


if __name__ == '__main__':
    main()
