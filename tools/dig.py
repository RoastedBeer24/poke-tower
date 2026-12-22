"""Underground mining (Pokémon Platinum) graphics -> client/public/dig/ for the fossil-digging minigame.

Source: pret/pokeplatinum res/graphics/mining (a sparse clone; pass its path, or it is cloned into tools/town/cache).
Writes:
  bg.png            the bottom screen (256x192) as the game starts: dirt frame, crack meter strip, tool buttons
  crack.png         the crack meter's four rows fully cracked (208x32); the game shows its right end as the wall weakens
  hammer_<0|1>.png  pick_<0|1>.png  the tool buttons, up / pressed (48x64)
  dirt.png          the dirt layers: seven 16x16 cells, layer 6 (hardest) first, layer 0 (cleared) last
  fx.png            tool swing / impact / shine frames (see FX)
  objects/<id>.png  buried treasures and rocks, one PNG per object (rotated variants made here)
  dig.json          {fx: {frame: [x, y, w, h]}, objects: {id: {w, h, shape}}}: sizes in 16px cells, shape rows of
                    '1' (part of the object) / '0'
  ../town/chars/dig_sparkle.png  the glint on a diggable wall in 지하대동굴
Run: python3 tools/dig.py [path/to/pokeplatinum]
"""
import json
import os
import struct
import subprocess
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'client', 'public', 'dig')


def repo():
    if len(sys.argv) > 1:
        return sys.argv[1]
    path = os.path.join(HERE, 'town', 'cache', 'pokeplatinum')
    if not os.path.exists(path):
        subprocess.run(['git', 'clone', '--depth', '1', '--filter=blob:none', '--sparse', 'https://github.com/pret/pokeplatinum.git', path], check=True)
        subprocess.run(['git', '-C', path, 'sparse-checkout', 'set', 'res/graphics/mining'], check=True)
    return path


def read_pal(path):
    lines = open(path).read().split('\n')
    return [tuple(int(x) for x in lines[3 + i].split()) for i in range(int(lines[2]))]


def to_rgba(im, pal=None, transparent=lambda v: v % 16 == 0):
    """An indexed image in RGBA; pal: a JASC palette to use instead of the PNG's own."""
    p = im.getpalette()
    colors = pal or [tuple(p[i * 3:i * 3 + 3]) for i in range(len(p) // 3)]
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    src, dst = im.load(), out.load()
    for y in range(im.height):
        for x in range(im.width):
            v = src[x, y]
            if not transparent(v):
                dst[x, y] = colors[v % len(colors)] + (255,)
    return out


def screen(base):
    """bg.png, crack.png and the button images from interface.NSCR + interface_tiles.png."""
    d = open(os.path.join(base, 'interface', 'interface.NSCR'), 'rb').read()
    _, w, h, _, _, size = struct.unpack_from('<IHHHHI', d, 20)
    cells = list(struct.unpack_from(f'<{size // 2}H', d, 36))
    tiles = Image.open(os.path.join(base, 'interface', 'interface_tiles.png'))
    tp, pal = tiles.load(), tiles.getpalette()
    tw, cols = tiles.width // 8, w // 8

    def draw(img, entry, tile, cx, cy):
        hf, vf, p = (entry >> 10) & 1, (entry >> 11) & 1, entry >> 12
        px = img.load()
        for y in range(8):
            for x in range(8):
                v = tp[(tile % tw) * 8 + (7 - x if hf else x), (tile // tw) * 8 + (7 - y if vf else y)] & 15
                c = v + p * 16
                px[cx + x, cy + y] = tuple(pal[c * 3:c * 3 + 3]) + (255,)

    bg = Image.new('RGBA', (w, h))
    for i, e in enumerate(cells):
        draw(bg, e, e & 0x3FF, (i % cols) * 8, (i // cols) * 8)
    # mining.c Mining_InitButtons: the pickaxe starts pressed; draw both up here, the game swaps them.
    for name, (x0, y0, x1, y1), up, down in (('hammer', (26, 6, 32, 14), 18, 30), ('pick', (26, 15, 32, 23), 36, 48)):
        for state, base_tile in ((0, up), (1, down)):
            img = Image.new('RGBA', ((x1 - x0) * 8, (y1 - y0) * 8))
            for row, y in enumerate(range(y0, y1)):
                for col, x in enumerate(range(x0, x1)):
                    draw(img, cells[y * cols + x], 54 * row + base_tile + col, col * 8, row * 8)
            img.save(os.path.join(OUT, f'{name}_{state}.png'))
            if state == 0:
                bg.paste(img, (x0 * 8, y0 * 8))
    bg.save(os.path.join(OUT, 'bg.png'))
    # Mining_DrawWallCrack: crack tiles run left from tilemap column 25 on rows 0-3, tile = base - (i % 3).
    crack = Image.new('RGBA', (26 * 8, 32))
    for r, base_tile in enumerate((11, 65, 119, 173)):
        for i in range(26):
            x = 25 - i
            draw(crack, cells[r * cols + x], base_tile - (i % 3), x * 8, r * 8)
    crack.save(os.path.join(OUT, 'crack.png'))


def dirt(base):
    """Layer L's 16x16 cell sits at tiles (6-L)*2 in the sheet (mining.c Mining_DrawDirt)."""
    im = to_rgba(Image.open(os.path.join(base, 'objects', 'dirt_tiles.png')))
    out = Image.new('RGBA', (7 * 16, 16))
    for k in range(7):   # k = 6 - layer
        out.paste(im.crop((k * 16, 0, k * 16 + 16, 16)), (k * 16, 0))
    out.save(os.path.join(OUT, 'dirt.png'))


# fx.png frames (x, y, w, h) cut from animations.png: tool swings, impacts and the item shine.
FX = {
    'hammer_a': (0, 0, 32, 32), 'hammer_b': (0, 32, 32, 32), 'pick_a': (0, 64, 32, 32), 'pick_b': (0, 96, 32, 32),
    'hit_pick': (0, 128, 32, 32), 'shine_0': (0, 295, 16, 16), 'shine_1': (0, 312, 16, 16), 'shine_2': (0, 329, 16, 16),
}


def fx(base):
    src = Image.open(os.path.join(base, 'animations', 'animations.png'))
    pal = src.getpalette()
    black = {i for i in range(16) if pal[i * 3:i * 3 + 3] == [0, 0, 0]}   # unused sheet space is filled black
    im = to_rgba(src, transparent=lambda v: v % 16 == 0 or v % 16 in black)
    out, meta, x = [], {}, 0
    for name, (sx, sy, w, h) in FX.items():
        out.append((im.crop((sx, sy, sx + w, sy + h)), x))
        meta[name] = [x, 0, w, h]
        x += w
    # The hammer's impact: one 32x32 quarter shown four times, mirrored (cell 10 of animations_cell.json).
    q = im.crop((32, 192, 64, 224))
    big = Image.new('RGBA', (64, 64))
    big.paste(q, (0, 0))
    big.paste(q.transpose(Image.FLIP_LEFT_RIGHT), (32, 0))
    big.paste(q.transpose(Image.FLIP_TOP_BOTTOM), (0, 32))
    big.paste(q.transpose(Image.ROTATE_180), (32, 32))
    out.append((big, x))
    meta['hit_hammer'] = [x, 0, 64, 64]
    x += 64
    sheet = Image.new('RGBA', (x, 64))
    for img, ox in out:
        sheet.paste(img, (ox, 0))
    sheet.save(os.path.join(OUT, 'fx.png'))
    return meta


# Buried objects: id -> (png, palette file or None, rotations in degrees clockwise).
OBJECTS = {
    'small_red_sphere': ('small_red_sphere', 'red_sphere', [0]), 'large_red_sphere': ('large_red_sphere', 'red_sphere', [0]),
    'small_blue_sphere': ('small_blue_sphere', 'blue_sphere', [0]), 'large_blue_sphere': ('large_blue_sphere', 'blue_sphere', [0]),
    'small_green_sphere': ('small_green_sphere', 'green_sphere', [0]), 'large_green_sphere': ('large_green_sphere', 'green_sphere', [0]),
    'small_prism_sphere': ('small_prism_sphere', 'prism_sphere', [0]), 'large_prism_sphere': ('large_prism_sphere', 'prism_sphere', [0]),
    'small_pale_sphere': ('small_pale_sphere', 'pale_sphere', [0]), 'large_pale_sphere': ('large_pale_sphere', 'pale_sphere', [0]),
    'hard_stone': ('hard_stone', None, [0]), 'iron_ball': ('iron_ball', None, [0]), 'heat_rock': ('heat_rock', None, [0]),
    'icy_rock': ('icy_rock', None, [0]), 'smooth_rock': ('smooth_rock', None, [0]), 'damp_rock': ('damp_rock', None, [0]),
    'light_clay': ('light_clay', None, [0]), 'everstone': ('everstone', None, [0]), 'oval_stone': ('oval_stone', None, [0]),
    'star_piece': ('star_piece', None, [0]), 'heart_scale': ('heart_scale', None, [0]), 'revive': ('revive', None, [0]),
    'max_revive': ('max_revive', 'revive', [0]), 'rare_bone': ('rare_bone', None, [0, 90]), 'odd_keystone': ('odd_keystone', None, [0]),
    'fire_stone': ('fire_stone', None, [0]), 'water_stone': ('water_stone', None, [0]), 'thunderstone': ('thunderstone', None, [0]),
    'leaf_stone': ('leaf_stone', None, [0, 90]), 'sun_stone': ('sun_stone', None, [0]), 'moon_stone': ('moon_stone', None, [0]),
    'red_shard': ('red_shard', 'flame_plate', [0]), 'blue_shard': ('blue_shard', 'splash_plate', [0]),
    'yellow_shard': ('yellow_shard', 'zap_plate', [0]), 'green_shard': ('green_shard', 'meadow_plate', [0]),
    'helix_fossil': ('helix_fossil', 'fossil', [0, 90, 180, 270]), 'dome_fossil': ('dome_fossil', 'fossil', [0]),
    'claw_fossil': ('claw_fossil', 'fossil', [0, 90, 180, 270]), 'root_fossil': ('root_fossil', 'fossil', [0, 90, 180, 270]),
    'skull_fossil': ('skull_fossil', 'fossil', [0]), 'armor_fossil': ('armor_fossil', 'fossil', [0]),
    'old_amber': ('old_amber', None, [0, 90]),
    'flame_plate': ('plate', 'flame_plate', [0]), 'splash_plate': ('plate', 'splash_plate', [0]), 'zap_plate': ('plate', 'zap_plate', [0]),
    'meadow_plate': ('plate', 'meadow_plate', [0]), 'icicle_plate': ('plate', 'icicle_plate', [0]), 'iron_plate': ('plate', 'iron_plate', [0]),
    'draco_plate': ('plate', 'draco_plate', [0]), 'dread_plate': ('plate', 'dread_plate', [0]), 'earth_plate': ('plate', 'earth_plate', [0]), 'fist_plate': ('plate', 'fist_plate', [0]), 'insect_plate': ('plate', 'insect_plate', [0]),
    'mind_plate': ('plate', 'mind_plate', [0]), 'sky_plate': ('plate', 'sky_plate', [0]), 'spooky_plate': ('plate', 'spooky_plate', [0]), 'stone_plate': ('plate', 'stone_plate', [0]), 'toxic_plate': ('plate', 'toxic_plate', [0]),
    'rock_line': ('rock_horizontal_line', 'rock', [0, 90]), 'rock_square': ('rock_square', 'rock', [0]),
    'rock_t': ('rock_T_shape', 'rock', [0, 90, 180, 270]), 'rock_z': ('rock_z_shape', 'rock', [0, 90]),
    'rock_s': ('rock_s_shape', 'rock', [0, 90]), 'rock_big': ('rock_large_square', 'rock', [0]),
    'rock_rect': ('rock_horizontal_rectangle', 'rock', [0, 90]),
}


def objects(base):
    os.makedirs(os.path.join(OUT, 'objects'), exist_ok=True)
    meta = {}
    for oid, (png, pal, rots) in OBJECTS.items():
        im = Image.open(os.path.join(base, 'objects', png + '.png'))
        colors = None
        if pal:   # a .pal, or another object's PNG whose palette this one shares (max revive)
            pp = os.path.join(base, 'objects', pal + '.pal')
            if os.path.exists(pp):
                colors = read_pal(pp)
            else:
                q = Image.open(os.path.join(base, 'objects', pal + '.png')).getpalette()
                colors = [tuple(q[i * 3:i * 3 + 3]) for i in range(len(q) // 3)]
        rgba = to_rgba(im, colors, transparent=lambda v: v == 0)
        for r in rots:
            # moon_stone_90deg is drawn separately in the game (not a plain rotation)
            if oid == 'moon_stone' and r == 90:
                continue
            img = rgba.rotate(-r, expand=True) if r else rgba
            key = oid if r == 0 else f'{oid}_{r}'
            img.save(os.path.join(OUT, 'objects', key + '.png'))
            meta[key] = shape(img)
    mv = to_rgba(Image.open(os.path.join(base, 'objects', 'moon_stone_90deg.png')), transparent=lambda v: v == 0)
    mv.save(os.path.join(OUT, 'objects', 'moon_stone_90.png'))
    meta['moon_stone_90'] = shape(mv)
    return meta


def shape(img):
    """Which 16x16 cells hold the object: a cell counts when a fair share of it is drawn."""
    w, h = img.width // 16, img.height // 16
    a = img.getchannel('A').load()
    rows = []
    for cy in range(h):
        rows.append(''.join('1' if sum(1 for y in range(16) for x in range(16) if a[cx * 16 + x, cy * 16 + y]) >= 40 else '0' for cx in range(w)))
    return {'w': w, 'h': h, 'shape': rows}


def sparkle(base):
    """The overworld glint on a diggable wall (client/public/town/chars/dig_sparkle.png, drawn by the town engine as
    a looping 6-frame field object): the Platinum mining shine, twinkling then resting."""
    src = Image.open(os.path.join(base, 'animations', 'animations.png'))
    pal = src.getpalette()
    black = {i for i in range(16) if pal[i * 3:i * 3 + 3] == [0, 0, 0]}
    im = to_rgba(src, transparent=lambda v: v % 16 == 0 or v % 16 in black)
    frames = [FX[f'shine_{k}'] for k in (0, 1, 2, 1)]
    strip = Image.new('RGBA', (6 * 16, 16))
    for i, (sx, sy, w, h) in enumerate(frames):
        strip.paste(im.crop((sx, sy, sx + w, sy + h)), (i * 16, 0))
    strip.save(os.path.join(HERE, '..', 'client', 'public', 'town', 'chars', 'dig_sparkle.png'))


def main():
    base = os.path.join(repo(), 'res', 'graphics', 'mining')
    sparkle(base)
    os.makedirs(OUT, exist_ok=True)
    screen(base)
    dirt(base)
    meta = {'fx': fx(base), 'objects': objects(base)}
    json.dump(meta, open(os.path.join(OUT, 'dig.json'), 'w'), separators=(',', ':'))
    print('objects', len(meta['objects']))


if __name__ == '__main__':
    main()
