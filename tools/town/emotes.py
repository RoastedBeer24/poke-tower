"""Field emotes from pokeemerald (graphics/field_effects/pics/emotion_*.png) with OBJ palette 0:
the "!" a trainer shows when they spot you. -> client/public/town/emote_<name>.png"""
import os
from PIL import Image
from render import fetch, read_pal

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'public', 'town')
pal = read_pal(fetch('graphics/object_events/palettes/brendan.pal'))   # OBJ palette 0 (the player's), as in trainer_see.c
for name in ('exclamation', 'question'):
    src = Image.open(fetch(f'graphics/field_effects/pics/emotion_{name}.png'))
    px, out = src.load(), Image.new('RGBA', src.size)
    for y in range(src.height):
        for x in range(src.width):
            c = px[x, y] & 15
            if c:
                out.putpixel((x, y), tuple(pal[c]) + (255,))
    out.save(os.path.join(OUT, f'emote_{name}.png'), optimize=True)
    print(name, src.size)
