"""Ball Capsule seals (Platinum) -> client/public/balls/seals.png (24x24 stickers), sealfx.png (particle textures) and
client/src/data/ballseals.json (each seal's particle settings, played by client/src/ui/sealFx.ts, a port of the DS particle library).

    git clone --depth 1 https://github.com/pret/pokeplatinum <dir>
    python3 -I tools/ballseals.py <dir>
"""
import json, os, struct, sys
from PIL import Image

R = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client')
SPA = os.path.join(R, 'res/graphics/battle/particles/pokeballs')


def narc(p):
    b = open(p, 'rb').read(); o = 16; off = []; base = 0
    while o < len(b):
        mg = b[o:o + 4]; sz = struct.unpack_from('<I', b, o + 4)[0]
        if mg == b'BTAF': off = [struct.unpack_from('<II', b, o + 12 + 8 * i) for i in range(struct.unpack_from('<I', b, o + 8)[0])]
        if mg == b'GMIF': base = o + 8
        o += sz
    return [b[base + s:base + e] for s, e in off]


def lz(d):
    if d[0] != 0x10: return d
    n = d[1] | d[2] << 8 | d[3] << 16; o = 4; out = bytearray()
    while len(out) < n:
        f = d[o]; o += 1
        for k in range(8):
            if len(out) >= n: break
            if f & (0x80 >> k):
                a = d[o] << 8 | d[o + 1]; o += 2
                for _ in range((a >> 12) + 3): out.append(out[-((a & 0xfff) + 1)])
            else: out.append(d[o]); o += 1
    return bytes(out)


def rgb(v): return tuple((v >> s & 31) * 255 // 31 for s in (0, 5, 10))


def icons():
    f = [lz(x) for x in narc(os.path.join(R, 'res/prebuilt/application/custom_ball/data/cb_data.narc'))]
    pal = [rgb(struct.unpack_from('<H', f[293], 40 + 2 * i)[0]) for i in range(16)]
    at = [(0, 0), (1, 0), (0, 1), (1, 1), (2, 0), (2, 1), (0, 2), (1, 2), (2, 2)]  # one 16x16, 8x16, 16x8 and 8x8 object
    ims = []
    for i in range(185, 265):
        d = f[i][48:]; im = Image.new('RGBA', (24, 24))
        for t, (tx, ty) in enumerate(at):
            for y in range(8):
                for x in range(8):
                    v = d[t * 32 + y * 4 + x // 2]; v = v >> 4 if x & 1 else v & 15
                    if v: im.putpixel((tx * 8 + x, ty * 8 + y), pal[v] + (255,))
        ims.append(im)
    return ims


def tex(b, o):
    _, par, size, po, ps = struct.unpack_from('<IIIII', b, o)
    fmt, w, h = par & 15, 8 << (par >> 4 & 15), 8 << (par >> 8 & 15)
    d = b[o + 32:o + 32 + size]; p = [rgb(struct.unpack_from('<H', b, o + po + 2 * i)[0]) for i in range(ps // 2)]
    im = Image.new('RGBA', (w, h)); zero = par >> 16 & 1
    for y in range(h):
        for x in range(w):
            i = y * w + x; a = 255
            if fmt == 1: v = d[i]; a = (v >> 5) * 255 // 7; v &= 31
            elif fmt == 6: v = d[i]; a = (v >> 3) * 255 // 31; v &= 7
            elif fmt == 2: v = d[i // 4] >> (i % 4 * 2) & 3; a = 0 if zero and not v else 255
            elif fmt == 3: v = d[i // 2] >> (i % 2 * 4) & 15; a = 0 if zero and not v else 255
            elif fmt == 4: v = d[i]; a = 0 if zero and not v else 255
            else: raise SystemExit(f'texture format {fmt}')
            im.putpixel((x, y), (p[v] if v < len(p) else (255, 255, 255)) + (a,))
    return im, (par >> 12 & 3, par >> 14 & 3)


def fx(v): return round(v / 4096, 4)


def spa(name):
    b = open(os.path.join(SPA, name + '.spa'), 'rb').read()
    _, _, nr, nt = struct.unpack_from('<IIHH', b, 0); o = 32; res = []
    for _ in range(nr):
        fl = struct.unpack_from('<I', b, o)[0]
        bit = lambda n: fl >> n & 1
        bx, by, bz, cnt, rad, ln = struct.unpack_from('<6i', b, o + 4)
        ax, ay, az, col = struct.unpack_from('<3hH', b, o + 28)
        vp, va, sc = struct.unpack_from('<3i', b, o + 36)
        asp, delay, r0, r1, ang, _, life, plife = struct.unpack_from('<hHhhHHHH', b, o + 48)
        at = b[o + 64:o + 68]; m0, m1, m2 = struct.unpack_from('<III', b, o + 68)
        r = dict(emit=fl & 15, draw=fl >> 4 & 3, circle=fl >> 6 & 3, pos=[fx(bx), fx(by), fx(bz)], n=fx(cnt), rad=fx(rad), len=fx(ln), axis=[fx(ax), fx(ay), fx(az)],
                 col=[c / 255 for c in rgb(col)], vp=fx(vp), va=fx(va), sc=fx(sc), asp=fx(asp), delay=delay, life=life, plife=plife,
                 rs=at[0], rl=at[1], rv=at[2], every=m0 & 255, alpha=m0 >> 8 & 255, air=m0 >> 16 & 255, tex=m0 >> 24, loop=m1 & 255, dir=m1 >> 28 & 7, tile=[m1 >> 24 & 3, m1 >> 26 & 3, m2 & 1, m2 >> 1 & 1], long=fx(m1 >> 8 & 0xffff))
        r['col'] = [round(c, 3) for c in r['col']]
        if bit(12): r['rot'] = [r0, r1]
        if bit(13): r['rang'] = 1
        elif ang: r['ang'] = ang
        if bit(20): r['rloop'] = 1
        if bit(22): r['hide'] = 1
        o += 88
        if bit(8):
            s, m, e, i, u, lp = struct.unpack_from('<3hBBH', b, o); r['scale'] = [fx(s), fx(m), fx(e), i, u, lp & 1]; o += 12
        if bit(9):
            s, e, i, p, u, _, g = struct.unpack_from('<HHBBBBH', b, o)
            r['color'] = [[round(c / 255, 3) for c in rgb(s)], [round(c / 255, 3) for c in rgb(e)], i, p, u, g & 7]; o += 12
        if bit(10):
            a, g, i, u = struct.unpack_from('<HHBB', b, o); r['fade'] = [a & 31, a >> 5 & 31, a >> 10 & 31, i, u, g & 255, g >> 8 & 1]; o += 8
        if bit(11):
            g = struct.unpack_from('<I', b, o + 8)[0]; r['frames'] = [list(b[o:o + (g & 255)]), g >> 8 & 255, g >> 16 & 1, g >> 17 & 1]; o += 12
        if bit(16):
            cf, cr, ce, cl, cv, cs, cc = struct.unpack_from('<HhhHBBH', b, o); g = struct.unpack_from('<I', b, o + 12)[0]
            r['child'] = dict(behave=cf & 1, scale=cf >> 1 & 1, fade=cf >> 2 & 1, rot=cf >> 3 & 3, own=cf >> 6 & 1, rand=fx(cr), end=fx(ce), life=cl, v=cv, sc=cs,
                              col=[round(c / 255, 3) for c in rgb(cc)], n=g & 255, delay=g >> 8 & 255, every=g >> 16 & 255, tex=g >> 24); o += 20
        be = []
        if bit(24): be.append(['g', *map(fx, struct.unpack_from('<3h', b, o))]); o += 8
        if bit(25): x, y, z, n = struct.unpack_from('<3hH', b, o); be.append(['r', fx(x), fx(y), fx(z), n]); o += 8
        if bit(26): x, y, z, n = struct.unpack_from('<3ih', b, o); be.append(['m', fx(x), fx(y), fx(z), fx(n)]); o += 16
        if bit(27): a, n = struct.unpack_from('<HH', b, o); be.append(['s', a, n]); o += 4
        if bit(28): y, e, n = struct.unpack_from('<ihH', b, o); be.append(['c', fx(y), fx(e), n & 3]); o += 8
        if bit(29): x, y, z, n = struct.unpack_from('<3ih', b, o); be.append(['v', fx(x), fx(y), fx(z), fx(n)]); o += 16
        if be: r['acts'] = be
        res.append(r)
    ts = []
    for _ in range(nt):
        ts.append(tex(b, o)); o += struct.unpack_from('<I', b, o + 28)[0]
    return res, ts


TYPES = 'normal fighting flying poison ground rock bug ghost steel fire water grass electric psychic ice dragon dark fairy'.split()
TYPE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-ix/scarlet-violet/small/%d.png'
ITEM_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/%s.png'
# This game's own seals: the type ones (Scarlet / Violet's type icons) and the special ones (a bag icon each), effects by tools/movefx/sealfx.mjs.
EXTRA = [('t_' + t, TYPE_URL % (i + 1)) for i, t in enumerate(TYPES)] + [(k, ITEM_URL % v) for k, v in dict(
    x_comet='comet-shard', x_snow='snowball', x_aurora='rainbow-wing', x_petal='rose-incense', x_curse='spell-tag', x_moon='moon-stone', x_firework='fire-gem', x_whirl='mystic-water').items()]


def fetch(u):
    import io, urllib.request
    im = Image.open(io.BytesIO(urllib.request.urlopen(u).read())).convert('RGBA'); im = im.crop(im.getbbox())
    if max(im.size) > 24: im.thumbnail((22, 22), Image.LANCZOS)
    out = Image.new('RGBA', (24, 24)); out.paste(im, ((24 - im.width) // 2, (24 - im.height) // 2)); return out


def main():
    names = [l.strip().lower() for l in open(os.path.join(R, 'generated/seals.txt'))][1:81]
    ic = icons() + [fetch(u) for _, u in EXTRA]; W = Image.new('RGBA', (24 * 16, 24 * ((len(ic) + 15) // 16)))
    for i, im in enumerate(ic): W.paste(im, (i % 16 * 24, i // 16 * 24))
    W.save(os.path.join(OUT, 'public/balls/seals.png'), optimize=True)
    texs = []; keys = {}; data = {}
    for n in names:
        res, ts = spa(n); at = []
        for im, rep in ts:
            ts_, tt, fs, ft = res[0]['tile']   # a texture may be a quarter, mirrored into the whole (smoke, lines, bursts)
            for n_, on, m, axis in ((ts_, rep[0] & 1, rep[1] & 1, 0), (tt, rep[0] >> 1 & 1, rep[1] >> 1 & 1, 1)):
                for _ in range(n_):
                    w, h = im.size; big = Image.new('RGBA', (w * 2, h) if axis == 0 else (w, h * 2)); big.paste(im, (0, 0))
                    if on: big.paste(im.transpose(Image.FLIP_LEFT_RIGHT if axis == 0 else Image.FLIP_TOP_BOTTOM) if m else im, (w, 0) if axis == 0 else (0, h)); im = big
            if fs: im = im.transpose(Image.FLIP_LEFT_RIGHT)
            if ft: im = im.transpose(Image.FLIP_TOP_BOTTOM)
            k = (im.size, im.tobytes())
            if k not in keys: keys[k] = len(texs); texs.append(im)
            at.append(keys[k])
        for r in res:
            r['tex'] = at[r['tex']]; del r['tile']
            if not r['long']: del r['long']
            if 'frames' in r: r['frames'][0] = [at[x] for x in r['frames'][0]]
            if 'child' in r: r['child']['tex'] = at[r['child']['tex']]
        data[n.replace('_seal', '')] = res
    # Shelves, tallest first.
    order = sorted(range(len(texs)), key=lambda i: -texs[i].height); x = y = row = 0; rect = [None] * len(texs); SW = 256
    for i in order:
        w, h = texs[i].size
        if x + w > SW: x = 0; y += row; row = 0
        rect[i] = [x, y, w, h]; x += w; row = max(row, h)
    S = Image.new('RGBA', (SW, y + row))
    for i, im in enumerate(texs): S.paste(im, tuple(rect[i][:2]))
    S.save(os.path.join(OUT, 'public/balls/sealfx.png'), optimize=True)
    json.dump(dict(tex=rect, ids=[n.replace('_seal', '') for n in names] + [k for k, _ in EXTRA], seals=data), open(os.path.join(OUT, 'src/data/ballseals.json'), 'w'), separators=(',', ':'))
    print(len(data), 'seals', len(texs), 'textures', S.size)


main()
