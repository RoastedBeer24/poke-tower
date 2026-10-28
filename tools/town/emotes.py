"""Field emotes and effects from pokeemerald. Emotes (graphics/field_effects/pics/emotion_*.png) with OBJ palette 0:
the "!" a trainer shows when they spot you, the "?" and heart over what you can check / your partner. -> client/public/town/emote_<name>.png.
The warp arrow (graphics/field_effects/pics/arrow.png, 8 frames of 16x16: N W E S, then their second frames; drawn with OBJ
palette 0 like the emotes, field_effect_helpers.c ShowWarpArrowSprite) -> client/public/town/fx_arrow.png.
The tall grass a walker parts (graphics/field_effects/pics/tall_grass.png, 5 frames of 16x16, field effect palette
general 1) -> client/public/town/fx_tall_grass.png (frames side by side)."""
import os
from PIL import Image
from render import fetch, read_pal

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'public', 'town')
pal = read_pal(fetch('graphics/object_events/palettes/brendan.pal'))   # OBJ palette 0 (the player's), as in trainer_see.c
for name in ('exclamation', 'question', 'heart'):
    src = Image.open(fetch(f'graphics/field_effects/pics/emotion_{name}.png'))
    # The heart goes on OBJ palette slot 2 (FldEff_HeartIcon), whatever NPC palette sits there: use the png's own colours.
    p = [tuple(src.getpalette()[i * 3:i * 3 + 3]) for i in range(16)] if name == 'heart' else pal
    px, out = src.load(), Image.new('RGBA', src.size)
    for y in range(src.height):
        for x in range(src.width):
            c = px[x, y] & 15
            if c:
                out.putpixel((x, y), tuple(p[c]) + (255,))
    out.save(os.path.join(OUT, f'emote_{name}.png'), optimize=True)
    print(name, src.size)

src = Image.open(fetch('graphics/field_effects/pics/arrow.png'))
px, out = src.load(), Image.new('RGBA', src.size)
for y in range(src.height):
    for x in range(src.width):
        c = px[x, y] & 15
        if c:
            out.putpixel((x, y), tuple(pal[c]) + (255,))
out.save(os.path.join(OUT, 'fx_arrow.png'), optimize=True)
print('arrow', src.size)

gpal = read_pal(fetch('graphics/field_effects/palettes/general_1.pal'))
src = Image.open(fetch('graphics/field_effects/pics/tall_grass.png'))
px = src.load()
n = max(src.width, src.height) // 16
wide = src.width > src.height
out = Image.new('RGBA', (16 * n, 16))
for f in range(n):
    for y in range(16):
        for x in range(16):
            c = (px[f * 16 + x, y] if wide else px[x, f * 16 + y]) & 15
            if c:
                out.putpixel((f * 16 + x, y), tuple(gpal[c]) + (255,))
out.save(os.path.join(OUT, 'fx_tall_grass.png'), optimize=True)
print('tall_grass', src.size)

# Footprints (발자국 추적): sand_footprints.png, 16x16 frames (up/down, then left/right), palette general 0.
fpal = read_pal(fetch('graphics/field_effects/palettes/general_0.pal'))
src = Image.open(fetch('graphics/field_effects/pics/sand_footprints.png'))
px = src.load()
out = Image.new('RGBA', src.size)
for y in range(src.height):
    for x in range(src.width):
        c = px[x, y] & 15
        if c:
            out.putpixel((x, y), tuple(fpal[c]) + (255,))
out.save(os.path.join(OUT, 'fx_footprints.png'), optimize=True)
print('footprints', src.size)
