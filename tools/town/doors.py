"""Door animations and special tiles from pokeemerald, for the map renderers (render.py, region/mapkit.py).

pokeemerald opens a door by redrawing the door metatile and the one above it with 3 frames from
graphics/door_anims/<name>.png (16x32 per frame), each 8x8 tile in one of the map's palettes
(src/field_door.c sDoorAnimGraphicsTable). We render those frames with the map's palettes into
<key>_doors.png (one 48x32 strip per kind of door, 3 frames side by side) and list the door cells.
Other behaviours the town engine needs: ledges (jump one way), PCs, escalators.
"""
import re
from PIL import Image
from render import fetch

MB_ANIMATED_DOOR = 0x69
MB_PC = 0x83
MB_ESCALATORS = (0x6A, 0x6B)
LEDGES = {0x38: 'right', 0x39: 'left', 0x3A: 'up', 0x3B: 'down'}

_table = None


def door_table():
    """metatile id -> (door_anims png path, 8 palette numbers, sliding?) for the 1-tile-wide doors."""
    global _table
    if _table is not None:
        return _table
    src = open(fetch('src/field_door.c')).read()
    labels = {m[0]: int(m[1], 16) for m in re.findall(r'#define (METATILE_\w+)\s+(0x[0-9A-Fa-f]+)', open(fetch('include/constants/metatile_labels.h')).read())}
    gfx = dict(re.findall(r'(sDoorAnimTiles_\w+)\[\] = INCGFX_U8\("([^"]+)\.png"', src))
    pals = {k: [int(x) for x in v.split(',')] for k, v in re.findall(r'(sDoorAnimPalettes_\w+)\[\] = \{([^}]*)\}', src)}
    _table = {}
    for mt, sound, size, tiles, pal in re.findall(r'\{(METATILE_\w+|0x[0-9A-Fa-f]+),\s*DOOR_SOUND_(\w+),\s*(\d),\s*(sDoorAnimTiles_\w+),\s*(sDoorAnimPalettes_\w+)\}', src):
        mid = int(mt, 16) if mt.startswith('0x') else labels.get(mt)
        if mid is None or size != '1' or tiles not in gfx or pal not in pals:
            continue
        _table.setdefault(mid, (gfx[tiles] + '.png', pals[pal], sound == 'SLIDING'))
    return _table


def door_strip(mid, pals):
    """The 3 opening frames of door metatile `mid` (48x32, frames left to right), or None."""
    d = door_table().get(mid)
    if not d:
        return None
    path, pnums, _ = d
    im = Image.open(fetch(path))
    idx = im.load()
    out = Image.new('RGBA', (48, 32))
    px = out.load()
    for f in range(3):
        for t in range(8):          # 8x8 tiles, row-major 2 wide: the top metatile (0-3), then the door itself (4-7)
            pal = pals[pnums[t]]
            tx, ty = (t % 2) * 8, (t // 2) * 8
            for yy in range(8):
                for xx in range(8):
                    c = idx[tx + xx, f * 32 + ty + yy] & 15
                    r, g, b = pal[c] if c else pals[0][0]   # colour 0 shows the backdrop, as on the GBA
                    px[f * 16 + tx + xx, ty + yy] = (r, g, b, 255)
    return out


def specials(behav_at, mid_at, pals, W, H, ox=0, oy=0):
    """Scan a map: door cells (+ their frame strips), ledges, PCs and escalators. behav_at/mid_at(x, y) give the
    behaviour byte / metatile id of a map cell; ox, oy offset the output coordinates (padding)."""
    kinds, doors, ledges, pcs, esc = [], [], [], [], []
    strips = []
    for y in range(H):
        for x in range(W):
            b = behav_at(x, y)
            if b == MB_ANIMATED_DOOR:
                mid = mid_at(x, y)
                if mid not in kinds:
                    s = door_strip(mid, pals)
                    if s is None:
                        continue
                    kinds.append(mid)
                    strips.append(s)
                doors.append({'x': x + ox, 'y': y + oy, 'i': kinds.index(mid), 'slide': door_table()[mid][2]})
            elif b in LEDGES:
                ledges.append([x + ox, y + oy, LEDGES[b]])
            elif b == MB_PC:
                pcs.append([x + ox, y + oy])
            elif b in MB_ESCALATORS:
                esc.append([x + ox, y + oy])
    sheet = None
    if strips:
        sheet = Image.new('RGBA', (48, 32 * len(strips)))
        for i, s in enumerate(strips):
            sheet.paste(s, (0, 32 * i))
    data = {}
    if doors:
        data['doors'] = doors
    if ledges:
        data['ledges'] = ledges
    if pcs:
        data['pcs'] = pcs
    if esc:
        data['escalators'] = esc
    return data, sheet
