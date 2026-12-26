"""The three places of the 전설 보스전: the ground (Emerald's cave floors, laid at random from the plain and the rough piece) and what stands round its edge (Emerald's
boulders and spires, the owner's crystals of 대공동). The lava / sea / dark water round it is live (ui/components/legend/scene.ts), so are the edge and its shadow.
Run by tools/legend.py --places."""
import colorsys, json, math, os, random
from PIL import Image
import golf

W, H = 640, 480
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'region/assets/crystals')
hsv = lambda f: (lambda r, g, b: tuple(round(min(1, max(0, c)) * 255) for c in colorsys.hsv_to_rgb(*f(*colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)))))
def paint(im, f):
    im = im.copy(); px = im.load(); got = {}
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3]: px[x, y] = (*got.setdefault(p[:3], f(*p[:3])), p[3])
    return im
def stack(T, rows): # a picture of several metatiles, only what stands on the ground
    im = Image.new('RGBA', (16 * len(rows[0]), 16 * len(rows)))
    for y, r in enumerate(rows):
        for x, i in enumerate(r):
            if i: im.alpha_composite(T(i, True), (x * 16, y * 16))
    return im.crop(im.getbbox())

def build(out):
    os.makedirs(out + '/places', exist_ok=True); info = {}
    cave, meteor = golf.tiles('TerraCave_End'), golf.tiles('MeteorFalls_1F_1R')
    deep = hsv(lambda h, s, v: (0.69, 0.30 + s * 0.4, v * 0.62))
    hot = hsv(lambda h, s, v: (h * 0.75, min(1, s * 1.15 + 0.04), v * 0.80))
    sea = hsv(lambda h, s, v: (0.55 + (0.12 - h) * 0.3, 0.20 + s * 0.35, v * 0.80))
    big = {n: Image.open(f'{ART}/{n}.png').convert('RGBA') for n in ('large', 'medium', 'small')}
    violet = hsv(lambda h, s, v: (h + 0.27, s * 0.80, min(1, v * 1.02)))
    spire = lambda n: stack(meteor, [[0x28d, 0x28e], *[[0x295, 0x296]] * (n - 2), [0x29d, 0x29e]])
    P = {
        'groudon': dict(floor=[paint(cave(i), hot) for i in (0x2d9, 0x2dd, 0x2de)], rough=0.09, rx=250, ry=168, seed=3,
                        props={'a': (paint(stack(cave, [[0x2d5]]), hot), 9), 'b': (paint(stack(cave, [[0x2d6]]), hot), 9), 'c': (paint(stack(cave, [[0x2d7]]), hot), 6)}),
        'kyogre': dict(floor=[paint(cave(i), sea) for i in (0x2f1, 0x2f5, 0x2f6)], rough=0.07, rx=256, ry=170, seed=5,
                       props={'a': (paint(stack(cave, [[0x2ed]]), sea), 9), 'b': (paint(stack(cave, [[0x2ee]]), sea), 9), 'c': (paint(stack(cave, [[0x2ef]]), sea), 6)}),
        'mewtwo': dict(floor=[paint(meteor(i), deep) for i in (0x201,)], rough=0, rx=246, ry=166, seed=8,
                       props={'l': (paint(big['large'], violet), 5), 'm': (paint(big['medium'], violet), 8), 's': (paint(big['small'], violet), 12), 'p': (paint(spire(3), deep), 3), 'q': (paint(spire(2), deep), 3)}),
    }
    for k, d in P.items():
        r = random.Random(d['seed']); im = Image.new('RGB', (W, H))
        # rough ground in patches, not sprinkled
        n = [[r.random() for _ in range(W // 16 + 2)] for _ in range(H // 16 + 2)]
        val = lambda x, y: (n[y][x] * 2 + n[y][x + 1] + n[y + 1][x] + n[y + 1][x + 1]) / 5
        lim = sorted(val(x, y) for y in range(H // 16) for x in range(W // 16))[int(W // 16 * (H // 16) * (1 - d['rough'])) - 1]
        for y in range(H // 16):
            for x in range(W // 16): im.paste(d['floor'][0] if len(d['floor']) == 1 or val(x, y) <= lim else r.choice(d['floor'][1:]), (x * 16, y * 16))
        im.quantize(64).save(f'{out}/places/{k}.png', optimize=True)
        w = sum(s.width for s, _ in d['props'].values()); h = max(s.height for s, _ in d['props'].values()); at = Image.new('RGBA', (w, h)); x = 0; cut = {}
        for name, (s, _) in d['props'].items(): at.paste(s, (x, 0)); cut[name] = [x, 0, s.width, s.height]; x += s.width
        at.save(f'{out}/places/{k}_props.png', optimize=True)
        spots = []
        for name, (s, many) in d['props'].items():
            for _ in range(many):
                for _ in range(200):
                    a = r.random() * math.tau; e = r.uniform(9, 24) + s.width * 0.3; px, py = math.cos(a) * (d['rx'] + e), math.sin(a) * (d['ry'] + e)
                    if k == 'mewtwo' and name in 'pql' and math.sin(a) > 0.55: continue        # nothing tall in front of the ground
                    if all(math.hypot(px - q[1], (py - q[2]) * 1.4) > (s.width + cut[q[0]][2]) * 0.46 for q in spots): spots.append([name, round(px), round(py)]); break
        info[k] = dict(cut=cut, props=sorted(spots, key=lambda q: q[2]))
    json.dump(info, open(out.replace('/public/legend', '/src/data') + '/legendplaces.json', 'w'), separators=(',', ':'))
