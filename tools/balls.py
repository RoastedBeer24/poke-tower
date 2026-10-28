"""Battle Poke Ball sprites (16x48: closed, opening, open) from pokeemerald-expansion into client/public/balls, plus the
ball-open particle sheet (particles.png: 8x8 frames, bars / star / glow / heart / sparkles, battle_anim_throw.c) and the
unknown-item icon (items/question_mark.png -> public/items_unknown.png) and the Tera symbol over a Terastallized
Pokemon (battle_anims/sprites/tera_symbol.png -> public/tera_symbol.png).
The Pokemon Center heal machine (CenterHeal) is cut from the rendered Emerald Pokemon Center (public/region/asdal/
cd_center_*.png) -> public/heal_machine.png, with pokeemerald's healing-ball sprite (and the museum's glass case -> public/museum_case.png) (field_effects/pics/pokeball_glow.png
in its own palette) -> public/heal_ball.png; field_effect.c places the balls 6 px apart across, 4 px down.
Palette index 0 is the GBA transparent colour. Run: python3 tools/balls.py"""
import io, os, urllib.request
from PIL import Image

RAW = 'https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/master/graphics/balls/'
NAMES = 'poke great ultra master safari level lure moon friend love heavy fast sport premier repeat timer nest net dive luxury heal quick dusk cherish dream beast strange park'.split()
OUT = os.path.join(os.path.dirname(__file__), '../client/public/balls')
os.makedirs(OUT, exist_ok=True)
GFX = 'https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/master/graphics/'


def clear0(url):
    im = Image.open(io.BytesIO(urllib.request.urlopen(url).read()))
    idx = im.load()
    rgba = im.convert('RGBA')
    px = rgba.load()
    for y in range(im.height):
        for x in range(im.width):
            if idx[x, y] == 0:
                px[x, y] = (0, 0, 0, 0)
    return rgba


for n in NAMES:
    clear0(RAW + n + '.png').save(os.path.join(OUT, n + 'ball.png'))
clear0(GFX + 'battle_anims/sprites/particles.png').save(os.path.join(OUT, 'particles.png'))
clear0(GFX + 'items/icons/question_mark.png').save(os.path.join(OUT, '..', 'items_unknown.png'))
clear0(GFX + 'battle_anims/sprites/tera_symbol.png').save(os.path.join(OUT, '..', 'tera_symbol.png'))

PUB = os.path.join(OUT, '..')
center = Image.open(os.path.join(PUB, 'region/asdal/cd_center_below.png')).convert('RGBA')
center.alpha_composite(Image.open(os.path.join(PUB, 'region/asdal/cd_center_above.png')).convert('RGBA'))
center.crop((80, 14, 112, 46)).save(os.path.join(PUB, 'heal_machine.png'))
# The 청동 박물관 exhibit case (Museum.tsx): Emerald's glass display case from the Slateport museum render.
museum = Image.open(os.path.join(PUB, 'region/asdal/mc_museum_below.png')).convert('RGBA')
museum.alpha_composite(Image.open(os.path.join(PUB, 'region/asdal/mc_museum_above.png')).convert('RGBA'))
museum.crop((240, 53, 256, 80)).save(os.path.join(PUB, 'museum_case.png'))
glow = Image.open(io.BytesIO(urllib.request.urlopen(GFX + 'field_effects/pics/pokeball_glow.png').read()))
pal = urllib.request.urlopen(GFX + 'field_effects/palettes/pokeball_glow.pal').read().decode().split('\n')[3:19]
glow.putpalette([int(v) for line in pal for v in line.split()])
glow = glow.convert('RGBA')
gp, ip = glow.load(), Image.open(io.BytesIO(urllib.request.urlopen(GFX + 'field_effects/pics/pokeball_glow.png').read())).load()
for y in range(8):
    for x in range(8):
        if ip[x, y] == 0:
            gp[x, y] = (0, 0, 0, 0)
glow.save(os.path.join(PUB, 'heal_ball.png'))
print(len(NAMES), 'balls + particles + unknown item icon + heal machine')
