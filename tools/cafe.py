"""포켓몬 카페's ingredient icons (client/public/cafe/<id>.png): real bag icons. The Sword/Shield curry ingredients come
from PokeAPI's item sprites; Moomoo Milk, Honey, the berries and the other crops from pokeemerald-expansion's
graphics/items/icons. Each icon is cropped to its pixels (transparent border removed). Ingredient ids = game/games/cafe.ts.
Crops with no game icon (pumpkin, soybean, cacao, coffee, avocado) are left out: the café shows their name instead."""
import io, os, urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'client', 'public', 'cafe')
API = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/{}.png'
EXP = 'https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/master/graphics/items/icons/{}.png'
ICONS = {
    # the counter's bins
    'milk': EXP.format('moomoo_milk'), 'honey': EXP.format('honey'), 'bread': API.format('bread'),
    'cream': API.format('fresh-cream'), 'sausage': API.format('sausages'), 'egg': API.format('boiled-egg'),
    'cheese': API.format('moomoo-cheese'), 'spice': API.format('spice-mix'),
    # berry toppings, one per flavour
    'cheri': EXP.format('cheri_berry'), 'chesto': EXP.format('chesto_berry'), 'pecha': EXP.format('pecha_berry'),
    'rawst': EXP.format('rawst_berry'), 'aspear': EXP.format('aspear_berry'),
    # home-grown crops (the house's field)
    'potato': API.format('pack-of-potatoes'), 'tomato': EXP.format('tamato_berry'), 'corn': EXP.format('cornn_berry'),
    'leek': API.format('large-leek'), 'mushroom': EXP.format('tiny_mushroom'), 'apple': EXP.format('sweet_apple'),
    'herb': EXP.format('power_herb'),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for k, url in ICONS.items():
        with urllib.request.urlopen(url, timeout=60) as r:
            im = Image.open(io.BytesIO(r.read()))
        # pokeemerald's icons are 4-bit indexed with palette colour 0 as the see-through one (not always marked so)
        if im.mode == 'P' and 'transparency' not in im.info:
            im.info['transparency'] = 0
        im = im.convert('RGBA')
        box = im.getbbox()
        if box: im = im.crop(box)
        im.save(os.path.join(OUT, k + '.png'))
        print(k, im.size)


if __name__ == '__main__':
    main()
