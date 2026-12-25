"""마이 하우스 field graphics drawn with PixelLab (owner's call, 2026-12: the vegetables grew as berry-tree flowers with their
icon stuck on top, and the tilled soil was the berry patch): tilled soil (dry / wet) and every ordinary crop's growth stages,
in Emerald's overworld style (style image = Emerald's own berry tree / soil sprites).
Drafts -> argv[1]; the chosen ones are copied to tools/crops/<name>.png, which tools/home.py turns into town/chars."""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'town'))
import pixellab as pl

HERE = os.path.dirname(os.path.abspath(__file__))
CHARS = os.path.join(HERE, '..', 'client', 'public', 'town', 'chars')
STYLE = os.path.join(CHARS, 'berry_oran_bloom.png')
LOOK = ('Pokemon Ruby/Sapphire/Emerald overworld field sprite, top-down 3/4 view, GBA 16-pixel tile scale, '
        'clean dark outline, limited bright palette, simple shading, transparent background. ')


def gen(name, what, w, h, seed, out, style=STYLE):
    st = Image.open(style).convert('RGBA')
    body = {'description': LOOK + what, 'image_size': {'width': w, 'height': h}, 'seed': seed, 'no_background': True,
            'style_image': {'image': pl.b64(st), 'size': {'width': st.width, 'height': st.height}},
            'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True}}
    r = pl.call('POST', '/generate-image-v2', body)
    j = pl.job_of(r)
    if j: r = pl.wait(j)
    imgs = (r.get('last_response') or r).get('images') or (r.get('data') or {}).get('images') or r.get('images')
    if not imgs:
        print('no images', name, str(r)[:300]); return []
    paths = []
    for k, im in enumerate(imgs):
        p = os.path.join(out, f'{name}_{seed}_{k}.png'); pl.unb64(im).save(p); paths.append(p)
    print(name, len(imgs), imgs and pl.unb64(imgs[0]).size)
    return paths



# What each ordinary crop looks like at its three visible stages (game/home.ts plotGfx: young, grown, ripe), 16x32.
CROPS = {
    'mushroom': ('small mushroom', 'two tiny pale mushroom caps just poking out of the soil', 'a cluster of small brown-capped mushrooms', 'a cluster of plump small mushrooms with orange-brown caps, ready to pick'),
    'leek': ('leek', 'a few thin green leek shoots', 'a leek plant with tall green leaves and a short white stalk', 'a big leek: thick white stalk and tall bright green leaves fanning up'),
    'bamboo': ('bamboo shoot', 'a tiny pointed green shoot', 'a young bamboo shoot with green-brown sheath leaves', 'a fat bamboo shoot: cone of brown and yellow sheaths with green tips'),
    'root': ('energy root', 'a small tuft of dark green leaves', 'a leafy plant with a thick knobbly root showing at the base', 'a leafy plant with a big gnarled tan root half out of the ground'),
    'bigmushroom': ('big mushroom', 'one small mushroom cap poking out of the soil', 'a medium mushroom with a spotted cap', 'one big mushroom with a wide red-and-white spotted cap'),
    'tartapple': ('apple tree', 'a thin sapling with a few green leaves', 'a small young apple tree with a round green leafy crown', 'a small apple tree with a round green crown full of green-yellow sour apples'),
    'sweetapple': ('apple tree', 'a thin sapling with a few green leaves', 'a small young apple tree with a round green leafy crown and white blossoms', 'a small apple tree with a round green crown full of shiny red sweet apples'),
    'herb': ('revival herb', 'a small rosette of green leaves', 'a herb plant with a stem and a closed yellow bud', 'a herb plant with a big yellow-and-white blossom on top'),
    'balm': ('fragrant mushroom', 'two tiny pink mushroom caps poking out', 'a cluster of small pink mushrooms', 'a cluster of large pink-capped mushrooms with pale spots'),
    'syrupyapple': ('apple tree', 'a thin sapling with a few green leaves', 'a small young apple tree with a round green leafy crown and pink blossoms', 'a small apple tree with a round green crown full of golden-orange honey apples'),
    'lettuce': ('lettuce', 'a tiny rosette of light green leaves', 'a small loose head of light green lettuce', 'a big round crisp head of bright green lettuce'),
    'potato': ('potato', 'a small sprout with a few dark green leaves', 'a bushy green potato plant', 'a bushy potato plant with small white flowers and brown potatoes peeking out of the soil'),
    'onion': ('onion', 'a few thin green onion shoots', 'tall green onion stalks with a small bulb showing', 'a round golden-brown onion bulb half out of the soil with tall green stalks'),
    'cucumber': ('cucumber', 'a small vine seedling with two leaves', 'a green cucumber vine climbing a short wooden stake, yellow flowers', 'a leafy cucumber vine on a wooden stake with long green cucumbers hanging'),
    'tomato': ('tomato', 'a small tomato seedling', 'a green leafy tomato vine tied to a short wooden stake with small green tomatoes', 'a green leafy tomato vine tied to a short wooden stake with three round red tomatoes hanging'),
    'basil': ('basil', 'a tiny pair of basil leaves', 'a small basil bush of glossy green leaves', 'a full bushy basil plant with big glossy green leaves'),
    'pepper': ('bell pepper', 'a small pepper seedling', 'a leafy green pepper plant with small white flowers', 'a leafy pepper plant with red and yellow bell peppers hanging'),
    'strawberry': ('strawberry', 'a small strawberry seedling with three-lobed leaves', 'a strawberry plant with white flowers', 'a low strawberry plant with bright red strawberries among its leaves'),
    'wheat': ('wheat', 'a few thin bright green wheat blades', 'a clump of tall green wheat stalks with young green ears', 'a clump of tall golden ripe wheat stalks with heavy golden ears bending over'),
    'pumpkin': ('pumpkin', 'a small vine seedling with broad leaves', 'a pumpkin vine with broad leaves and a small green pumpkin', 'a big round orange pumpkin on the ground with its green vine and broad leaves'),
}
STAGES = ('young', 'grown', 'ripe')
LIFT = 5   # px between the plant's foot and the tile's bottom edge


def batch(out, only=None, workers=4):
    from concurrent.futures import ThreadPoolExecutor
    jobs = []
    jobs.append(('soil', 'one square floor tile of freshly tilled dark brown farm soil with three horizontal furrow rows, the soil fills the whole tile edge to edge, seen from above', 16, 16, os.path.join(CHARS, 'berry_dirt.png')))
    jobs.append(('sprout', 'a tiny green seedling with two round leaves just sprouting from a little mound of soil, small at the bottom of the image', 16, 32, STYLE))
    # A young plant is drawn on a 16x16 canvas and a grown one on 16x24, so the stages really grow (PixelLab fills its canvas).
    SIZE = {'young': 16, 'grown': 24, 'ripe': 32}
    for c, (name, *st) in CROPS.items():
        for s, what in zip(STAGES, st):
            jobs.append((f'{c}_{s}', f'{name} crop growing in a farm field ({s} stage): {what}, standing on the ground at the bottom of the image, no soil patch', 16, SIZE[s], STYLE))
    if only: jobs = [j for j in jobs if j[0].split('_')[0] in only or j[0] in only or (j[0].split('_')[-1] in only)]
    with ThreadPoolExecutor(workers) as ex:
        for f in [ex.submit(gen, n, w, ww, hh, 7, out, sty) for n, w, ww, hh, sty in jobs]:
            try: f.result()
            except Exception as e: print('ERR', e)


def keep_main(im):
    """Drop stray bits PixelLab sometimes adds apart from the plant (a second sprout below it): only the biggest group of
    touching pixels and whatever lies within 2 px of it stay."""
    w, h = im.size; a = im.load(); seen = {}; groups = []
    for y in range(h):
        for x in range(w):
            if a[x, y][3] < 40 or (x, y) in seen: continue
            st, g = [(x, y)], []
            seen[(x, y)] = len(groups)
            while st:
                cx, cy = st.pop(); g.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and a[nx, ny][3] >= 40:
                        seen[(nx, ny)] = len(groups); st.append((nx, ny))
            groups.append(g)
    if len(groups) < 2: return im
    main = set(max(groups, key=len))
    out = im.copy(); o = out.load()
    for y in range(h):
        for x in range(w):
            if (x, y) in main: continue
            if not any((x + dx, y + dy) in main for dx in range(-2, 3) for dy in range(-2, 3)): o[x, y] = (0, 0, 0, 0)
    return out


def build():
    """tools/crops/ (the chosen drafts) -> town/chars: soil.png / soil_wet.png (3x3 pieces of 16 px, Town.tsx joins them),
    crop_<id>_young.png, crop_<id>_grown.png and crop_<id>.png (ripe), each 16x32 standing on its tile."""
    import json
    from PIL import ImageEnhance
    src = os.path.join(HERE, 'crops')
    im = Image.open(os.path.join(src, 'soil_patch.png')).convert('RGBA'); im = im.crop(im.getbbox()); W, H = im.size
    dry = Image.new('RGBA', (48, 48))
    xs, ys = [0, (W - 16) // 2, W - 16], [0, (H - 16) // 2, H - 16]
    for r in range(3):
        for c in range(3):
            dry.paste(im.crop((xs[c], ys[r], xs[c] + 16, ys[r] + 16)), (c * 16, r * 16))
    dry.save(os.path.join(CHARS, 'soil.png'))
    ImageEnhance.Brightness(dry).enhance(0.62).save(os.path.join(CHARS, 'soil_wet.png'))   # watered = the same soil, darker
    meta = json.load(open(os.path.join(CHARS, 'chars.json')))
    for c in CROPS:
        for s in STAGES:
            f = os.path.join(src, f'{c}_{s}.png')
            if not os.path.exists(f): continue
            p = keep_main(Image.open(f).convert('RGBA'))
            # Planted IN the soil (owner's call): the stem's foot sits LIFT px above the tile's bottom edge, near the
            # middle of the soil patch, not on its lower rim. Town draws a 16-wide object bottom-aligned on its tile,
            # so the picture is LIFT px taller with empty rows below the plant.
            out = Image.new('RGBA', (16, 32 + LIFT))
            bb = p.getbbox()
            if bb:
                p = p.crop((0, 0, 16, bb[3]))
                out.alpha_composite(p, (0, 32 - p.height) if p.height <= 32 else (0, 0))
            name = f'crop_{c}' if s == 'ripe' else f'crop_{c}_{s}'
            out.save(os.path.join(CHARS, name + '.png'))
            meta.pop(name, None)   # 16 wide: an ordinary field object
    json.dump(meta, open(os.path.join(CHARS, 'chars.json'), 'w'))
    print('built')


if __name__ == '__main__':
    if sys.argv[1:] == ['build']:
        build()
    else:
        out = sys.argv[1]; os.makedirs(out, exist_ok=True)
        batch(out, set(sys.argv[2:]) or None)
