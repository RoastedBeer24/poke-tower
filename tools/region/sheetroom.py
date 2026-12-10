"""Rooms built from a fan-made tile sheet (not pokeemerald metatiles): tools/region/assets/forge_tiles.png, a smithy set.
Floor and walls are tiled from the sheet, furniture is cut out of it whole; collision is kept per tile.

    room = Map.sheet_room('asdal/smithy', 14, 11, name='...', door=7)
    room.obj('furnace', 10, 5)     # bottom-left tile (10, 5)
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHEET = os.path.join(HERE, 'assets', 'forge_tiles.png')
# name: (left, top, right, bottom) in the sheet, solid rows counted from the bottom (the rest is drawn over people)
OBJECTS = {
    'weapon_rack': ((66, 0, 126, 29), 0),      # on the wall
    'hearth': ((0, 26, 32, 64), 1),            # small brick hearth with a grill
    'anvil': ((32, 34, 64, 62), 1),
    'workbench': ((64, 32, 128, 64), 1),
    'furnace': ((128, 0, 192, 89), 3),         # the big furnace and chimney
    'smelter': ((200, 2, 248, 93), 2),         # crane, bucket and brick base
    'coal': ((3, 72, 29, 97), 1),
    'gold_ore': ((35, 72, 61, 97), 1),
    'copper_ore': ((67, 72, 93, 97), 1),
    'iron_block': ((102, 68, 120, 97), 1),
    'trough': ((192, 96, 256, 125), 1),
    'bucket': ((166, 100, 186, 127), 1),
    'grind_bench': ((68, 116, 144, 155), 1),
    'grindstone': ((32, 118, 64, 155), 1),
    'tongs': ((7, 128, 25, 157), 1),
    'counter': ((160, 136, 256, 183), 2),
    'barrel': ((2, 178, 28, 217), 1),
}
FLOOR = (80, 304)          # dark flagstone (a 16x16 tile)
WALL = (176, 304)          # red brick
SKIRT = (160, 368)         # wooden skirting strip under the wall
_sheet = None


def sheet():
    global _sheet
    _sheet = _sheet or Image.open(SHEET).convert('RGBA')
    return _sheet


def tile(at):
    x, y = at
    return sheet().crop((x, y, x + 16, y + 16))


def build(w, h, door):
    """The empty room: brick back wall (rows 0-1), flagstone floor, dark frame round the sides and front."""
    below = Image.new('RGBA', (w * 16, h * 16), (20, 16, 16, 255))
    for y in range(2, h - 1):
        for x in range(1, w - 1):
            below.alpha_composite(tile(FLOOR), (x * 16, y * 16))
    for y in range(0, 2):
        for x in range(1, w - 1):
            below.alpha_composite(tile(WALL), (x * 16, y * 16))
    for x in range(1, w - 1):
        below.alpha_composite(tile(SKIRT), (x * 16, 28))
    # The doorway: a floor tile in the front frame.
    below.alpha_composite(tile(FLOOR), (door * 16, (h - 1) * 16))
    blocks = {(x, y) for y in range(h) for x in range(w) if y < 2 or x in (0, w - 1) or y == h - 1}
    blocks.discard((door, h - 1))
    return below, Image.new('RGBA', below.size, (0, 0, 0, 0)), blocks


# The sheet is drawn about twice as big as Emerald's people (an anvil two tiles wide): furniture is shrunk to half.
SCALE = 0.5


def shrink(im, f):
    """Pixel art at a smaller size: colours box-filtered with premultiplied alpha, alpha snapped back to on / off."""
    import numpy as np
    w, h = max(1, round(im.width * f)), max(1, round(im.height * f))
    a = np.asarray(im, dtype=np.float64)
    al = a[..., 3:4] / 255
    pre = Image.fromarray(np.uint8(np.concatenate([a[..., :3] * al, al * 255], axis=2).round()), 'RGBA').resize((w, h), Image.BOX)
    p = np.asarray(pre, dtype=np.float64)
    out = np.zeros((h, w, 4))
    keep = p[..., 3] > 0
    out[keep, :3] = p[keep, :3] * 255 / p[keep, 3:4]
    out[..., 3] = np.where(p[..., 3] >= 110, 255, 0)
    return Image.fromarray(np.uint8(out.clip(0, 255).round()), 'RGBA')


# Pieces redrawn for the forge minigame (PixelLab, from these same sheet pieces at the sheet's scale): the room uses the
# same pictures, so the town smithy and the minigame match.
PROPS = os.path.join(HERE, '..', '..', 'client', 'public', 'forge', 'props')
REDRAWN = ('furnace', 'anvil', 'grindstone', 'trough', 'tongs')


def piece(name):
    if name in REDRAWN and os.path.exists(os.path.join(PROPS, name + '.png')):
        return Image.open(os.path.join(PROPS, name + '.png')).convert('RGBA')
    l, t, r, b = OBJECTS[name][0]
    return sheet().crop((l, t, r, b))


def place(below, above, blocks, name, x, y):
    """Paste an object with its bottom on tile row y and its left edge on tile x; block its solid rows (counted on the
    shrunk object: the original rows halved, at least one)."""
    solid = OBJECTS[name][1]
    im = shrink(piece(name), SCALE)
    solid = max(1, round(solid * SCALE + 0.01)) if solid else 0
    tw = -(-im.width // 16)
    left, bottom = x * 16 + (tw * 16 - im.width) // 2, (y + 1) * 16
    top = bottom - im.height
    cut = max(0, im.height - solid * 16)
    below.alpha_composite(im.crop((0, cut, im.width, im.height)), (left, top + cut))
    if cut:
        above.alpha_composite(im.crop((0, 0, im.width, cut)), (left, top))
    for dy in range(solid):
        for dx in range(tw):
            blocks.add((x + dx, y - dy))
