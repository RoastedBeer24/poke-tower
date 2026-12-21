"""The forge minigame's finished goods (client/public/forge/goods/<recipe>.png): what each non-held recipe turns into on
the anvil. Real item icons where the games have one (PokeAPI's bag sprites; the Gen 5 relics tinted gold for the gold
pieces); the two with none (a bundle of nails, a silver hairpin) were made with PixelLab generate-image-v2 in the same
item-icon style (Clear Bell as the style image, Soothe Bell as the reference) and are kept in tools/forgegoods/.
Held-item recipes use their own item icon at run time (ui/assets.ts itemSrcs)."""
import io, os, shutil, urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'client', 'public', 'forge', 'goods')
URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/{}.png'
# recipe id -> (PokeAPI item, gold tint)
REAL = {
    'bell': ('clear-bell', False),      # 청동 방울
    'silverbell': ('soothe-bell', False),  # 은방울
    'sickle': ('razor-claw', False),    # 쇠 낫
    'mirror': ('reveal-glass', False),  # 청동 거울
    'jewel': ('relic-band', True),      # 금 장신구
    'crown': ('relic-crown', True),     # 금관
    # the 2026-12 goods (Gen 5+ bag icons at 30 px)
    'bottlecap': ('bottle-cap', False),       # 은 병뚜껑
    'goldcap': ('gold-bottle-cap', False),    # 금 병뚜껑
    'coppercoin': ('relic-copper', False),    # 구리 동전
    'silvercoin': ('relic-silver', False),    # 은화
    'goldcoin': ('relic-gold', False),        # 금화
    'statue': ('relic-statue', False),        # 청동 석상
    'vase': ('relic-vase', False),            # 청동 항아리
    'lock': ('lock-capsule', False),          # 쇠 자물쇠
    'target': ('ring-target', False),         # 구리 과녁
}
OWN = ['nails', 'hairpin', 'sword', 'shield', 'kettle']   # sword / shield / kettle: PixelLab, the same way (2026-12)


def gold(im: Image.Image) -> Image.Image:
    """Recolour by lightness onto a gold ramp; the dark outline stays dark."""
    ramp = [(58, 34, 10), (122, 74, 16), (196, 134, 30), (238, 190, 60), (255, 236, 150)]
    out = im.copy(); px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a: continue
            l = (r * 299 + g * 587 + b * 114) / 255000
            if l < 0.16: continue
            t = min(0.999, (l - 0.16) / 0.84) * (len(ramp) - 1)
            i, f = int(t), t - int(t)
            c = [round(ramp[i][k] + (ramp[i + 1][k] - ramp[i][k]) * f) for k in range(3)]
            px[x, y] = (*c, a)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    for rid, (item, tint) in REAL.items():
        with urllib.request.urlopen(URL.format(item), timeout=60) as r:
            im = Image.open(io.BytesIO(r.read())).convert('RGBA')
        (gold(im) if tint else im).save(os.path.join(OUT, rid + '.png'))
    for rid in OWN:
        im = Image.open(os.path.join(HERE, 'forgegoods', rid + '.png')).convert('RGBA')
        im.crop(im.getbbox()).save(os.path.join(OUT, rid + '.png'))
    print(sorted(os.listdir(OUT)))


if __name__ == '__main__':
    main()
