"""Field emotes and effects from pokeemerald. Emotes (graphics/field_effects/pics/emotion_*.png) with OBJ palette 0:
the "!" a trainer shows when they spot you, the "?" and heart over what you can check / your partner. -> client/public/town/emote_<name>.png.
The warp arrow (graphics/field_effects/pics/arrow.png, 8 frames of 16x16: N W E S, then their second frames; drawn with OBJ
palette 0 like the emotes, field_effect_helpers.c ShowWarpArrowSprite) -> client/public/town/fx_arrow.png.
The tall grass a walker parts (graphics/field_effects/pics/tall_grass.png, 5 frames of 16x16, field effect palette
general 1) -> client/public/town/fx_tall_grass.png (frames side by side).
Follower moods: pokeemerald-expansion's HGSS emote balloons (graphics/misc/emotes.png + emotes.pal, ripped from HGSS; 2 frames
each in FOLLOWER_EMOTION order: happy, neutral, sad, upset, angry, pensive, love, surprise, curious, music, poisoned)
-> client/public/town/emote_follow.png (22 frames of 16x16 side by side; `game/followerTalk.ts` EMOTIONS)."""
import os
from PIL import Image
import urllib.request
from render import fetch, read_pal, CACHE

EXP_RAW = 'https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/master/'


def fetch_exp(path):
    local = os.path.join(CACHE, 'expansion', path)
    if not os.path.exists(local):
        os.makedirs(os.path.dirname(local), exist_ok=True)
        urllib.request.urlretrieve(EXP_RAW + path, local)
    return local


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

# Follower emotes (HGSS balloons from pokeemerald-expansion; trainer_see.c sSpriteImageTable_Emotes, 11 emotions x 2 frames).
epal = read_pal(fetch_exp('graphics/misc/emotes.pal'))
src = Image.open(fetch_exp('graphics/misc/emotes.png'))
px = src.load()
out = Image.new('RGBA', (22 * 16, 16))
for y in range(16):
    for x in range(22 * 16):
        c = px[x, y] & 15
        if c:
            out.putpixel((x, y), tuple(epal[c]) + (255,))
out.save(os.path.join(OUT, 'emote_follow.png'), optimize=True)
print('follower emotes', src.size)
