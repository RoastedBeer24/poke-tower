"""Emerald's map name pop-up (the sign that drops in at the top left when you enter a new area), from pokeemerald's
graphics/map_popup and src/map_name_popup.c: client/public/town/popup/<theme>.png, the 12x5-tile frame (96x40: the
outline round the 10x3-tile background) for each theme, and popup.json {MAPSEC: theme} (which areas use which).
Run: python3 tools/town/popup.py"""
import json
import os
import re
from PIL import Image
from render import fetch

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'popup')
THEMES = ['wood', 'marble', 'stone', 'brick', 'underwater', 'stone2']


def pal(path):
    im = Image.open(fetch(path))
    p = im.getpalette()
    return [tuple(p[i * 3:i * 3 + 3]) for i in range(16)]


def tiles(path, colours, clear0):
    im = Image.open(fetch(path))
    src = im.load()
    out = []
    for ty in range(im.height // 8):
        for tx in range(im.width // 8):
            t = Image.new('RGBA', (8, 8))
            d = t.load()
            for y in range(8):
                for x in range(8):
                    i = src[tx * 8 + x, ty * 8 + y]
                    if i or not clear0:
                        d[x, y] = colours[i] + (255,)
            out.append(t)
    return out


def frame(theme):
    # The game loads the wood theme's palette from its background, the others' from their outline (map_name_popup.c).
    colours = pal(f'graphics/map_popup/{theme}.png' if theme == 'wood' else f'graphics/map_popup/{theme}_outline.png')
    bg = tiles(f'graphics/map_popup/{theme}.png', colours, False)
    edge = tiles(f'graphics/map_popup/{theme}_outline.png', colours, True)
    img = Image.new('RGBA', (96, 40))
    for i in range(10 * 3):   # the window: 10x3 tiles at (1, 1)
        img.paste(bg[i], (8 + (i % 10) * 8, 8 + (i // 10) * 8))
    # DrawMapNamePopUpFrame: 12 top tiles, left/right for the three rows, 12 bottom tiles.
    for i in range(12):
        img.alpha_composite(edge[i], (i * 8, 0))
        img.alpha_composite(edge[18 + i], (i * 8, 32))
    for r in range(3):
        img.alpha_composite(edge[12 + r * 2], (0, 8 + r * 8))
        img.alpha_composite(edge[13 + r * 2], (88, 8 + r * 8))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    for t in THEMES:
        frame(t).save(os.path.join(OUT, t + '.png'))
    src = open(fetch('src/map_name_popup.c')).read()
    table = {m.group(1): m.group(2).lower() for m in re.finditer(r'\[MAPSEC_(\w+)\]\s*=\s*MAPPOPUP_THEME_(\w+)', src)}
    json.dump(table, open(os.path.join(OUT, 'popup.json'), 'w'), separators=(',', ':'))
    print('popup themes', len(THEMES), 'sections', len(table))


if __name__ == '__main__':
    main()
