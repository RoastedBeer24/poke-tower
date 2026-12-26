"""The owner's Gemini sheets for a Mega (docs/mega-ideas.md) -> the frames tools/fanmega.py builds its atlases from.

Per Mega: <name>_front|back.png (a still, 1024x1024) and <name>_<side>_idle|move.png (4x2 cells: 8 frames), enlarged pixel art on
a clear background. Every cell is read back to its own pixels (the block grid is measured per cell: no blending, the pixels stay
the artist's), then the frames are lined up on the first one -> tools/megas/<name>-mega/front|back/iN.png (idle), mN.png (gesture)."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ni

HERE = os.path.dirname(os.path.abspath(__file__))


def rgba(path):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(int).copy()
    a[a[..., 3] < 128] = 0
    return a


def edges(a, axis):
    rgb = np.where(a[..., 3:] > 0, a[..., :3], -80)
    d = np.abs(np.diff(rgb, axis=axis)).sum(2)
    return np.minimum(d * (d > 45), 250).sum(1 - axis).astype(float)


def fit(e, lo, hi, step=0.01):
    """(pitch, offset, how clear) of the block lines."""
    n = np.arange(1, len(e) + 1)
    w = np.where(e > 0)[0]
    n, e = n[w[0]:w[-1] + 1], e[w[0]:w[-1] + 1]
    e = e - e.mean()
    ps = np.arange(lo, hi, step)
    z = (np.exp(-2j * np.pi * n[None, :] / ps[:, None]) * e[None, :]).sum(1)
    k = int(np.argmax(np.abs(z)))
    p = ps[k]
    return p, (-np.angle(z[k]) / (2 * np.pi) * p) % p, abs(z[k]) / np.abs(e).sum()


def sample(a, xl, yl):
    """One pixel a block: (pitch, offset) per axis. A block's colour is the real pixel nearest its median (hard alpha)."""
    (px, ox), (py, oy) = xl, yl
    xs, ys = np.arange(ox - px, a.shape[1], px), np.arange(oy - py, a.shape[0], py)
    out = np.zeros((len(ys), len(xs), 4), np.uint8)
    for j, y in enumerate(ys):
        y0, y1 = max(0, int(round(y + py * .2))), max(0, int(round(y + py * .8)))
        for i, x in enumerate(xs):
            b = a[y0:y1, max(0, int(round(x + px * .2))):max(0, int(round(x + px * .8)))].reshape(-1, 4)
            on = b[b[:, 3] > 0]
            if len(b) and len(on) * 2 > len(b):
                m = np.median(on[:, :3], 0)
                out[j, i] = (*on[np.argmin(np.abs(on[:, :3] - m).sum(1)), :3], 255)
    return out


def scale2x(a):
    """EPX: enlarges pixel art without making new colours (for the frames drawn on a coarser grid than the rest)."""
    p = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode='edge')
    A, B, C, D, P = p[:-2, 1:-1], p[1:-1, 2:], p[1:-1, :-2], p[2:, 1:-1], a
    eq = lambda u, v: (u == v).all(-1)[..., None]
    out = np.zeros((a.shape[0] * 2, a.shape[1] * 2, 4), a.dtype)
    out[0::2, 0::2] = np.where(eq(C, A) & ~eq(C, D) & ~eq(A, B), A, P)
    out[0::2, 1::2] = np.where(eq(A, B) & ~eq(A, C) & ~eq(B, D), B, P)
    out[1::2, 0::2] = np.where(eq(D, C) & ~eq(D, B) & ~eq(C, A), C, P)
    out[1::2, 1::2] = np.where(eq(B, D) & ~eq(B, A) & ~eq(D, C), D, P)
    return out


def crop(a):
    ys, xs = np.where(a[..., 3] > 0)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def cells(a):
    h, w = a.shape[0] // 2, a.shape[1] // 4
    return [a[r * h:(r + 1) * h, c * w:(c + 1) * w] for r in (0, 1) for c in range(4)]


NAMES = ('parasect', 'tropius', 'whiscash', 'bronzong', 'torkoal', 'palossand')
# frames (sheet, 1-8) enlarged or shrunk to fit their cell: read at the size of that sheet's first and last frame instead
RESIZED = {('parasect', 'front', 'move'): (5,), ('parasect', 'back', 'move'): (2, 3, 4, 5, 6, 7), ('whiscash', 'front', 'move'): (2, 3, 4, 5, 6, 7)}


def sheet(name, side, kind, src):
    cs = cells(rgba(os.path.join(src, f'{name}_{side}_{kind}.png')))
    f = [[fit(edges(c, ax), 5.5, 12.5) for ax in (1, 0)] for c in cs]
    ends = [np.mean([f[k][a][0] for k in (0, 7)]) for a in (0, 1)]
    out = []
    for k, c in enumerate(cs):
        own = [f[k][a][0] if f[k][a][2] > .45 and abs(f[k][a][0] / ends[a] - 1) < .12 else ends[a] for a in (0, 1)]
        if k + 1 in RESIZED.get((name, side, kind), ()):
            own = ends
            if f[k][0][2] > .5 and f[k][0][0] > ends[0] * 1.1:   # coarser blocks than the rest: enlarged as pixel art first
                n = scale2x(scale2x(sample(c, f[k][0][:2], f[k][1][:2])))
                p = [ends[a] / f[k][a][0] * 4 for a in (0, 1)]
                out.append(crop(sample(n, (p[0], p[0] * .5), (p[1], p[1] * .5))))
                continue
        lines = [fit(edges(c, ax), own[a] * .99, own[a] * 1.01)[:2] for a, ax in ((0, 1), (1, 0))]
        out.append(crop(sample(c, *lines)))
    return out


def body(a):
    """The figure without loose sparks, rings and steam."""
    lab, n = ni.label(a[..., 3] > 0, np.ones((3, 3)))
    return lab == 1 + int(np.argmax(ni.sum(lab > 0, lab, range(1, n + 1))))


def line_up(frames, size=160):
    """Every frame on one canvas: feet on the same line, sideways where it matches the first frame best (its lower half)."""
    ref, out, base = None, [], size - 24
    for a in frames:
        ys, xs = np.where(body(a))
        foot = ys.max() + 1
        def canvas(x):
            c = np.zeros((size, size, 4), np.uint8)
            y = base - foot
            y0, x0 = max(0, -y), max(0, -x)
            h, w = min(a.shape[0] - y0, size - y - y0), min(a.shape[1] - x0, size - x - x0)
            c[y + y0:y + y0 + h, x + x0:x + x0 + w] = a[y0:y0 + h, x0:x0 + w]
            return c
        mid = size // 2 - (xs.min() + xs.max() + 1) // 2
        if ref is None:
            ref = canvas(mid)
            out.append(ref)
            continue
        lo = slice(base - 34, base)
        def miss(c):
            both = (c[lo][..., 3] > 0) & (ref[lo][..., 3] > 0)
            d = np.abs(c[lo][..., :3].astype(int) - ref[lo][..., :3]).sum(2)
            return np.where(both, np.minimum(d, 200), 200 * ((c[lo][..., 3] > 0) | (ref[lo][..., 3] > 0))).sum()
        best = min((miss(canvas(mid + dx)) + abs(dx) * 20, dx) for dx in range(-14, 15))[1]
        out.append(canvas(mid + best))
    return out


def cap_steam(frames):
    """Torkoal's back, gesture frame 5: its steam is cut off flat at the cell's edge in the sheet, so it takes the next frame's
    whole cloud (moved up with the chimneys)."""
    size, base = frames[0].shape[0], frames[0].shape[0] - 24
    def steam(f, top):
        c = f[..., :3].astype(int)
        m = (f[..., 3] > 0) & (c.min(2) > 120) & (c.max(2) - c.min(2) < 60)
        m[base - top:] = False
        return m
    cut, whole = frames[12].copy(), frames[13]
    cut[steam(cut, 46)] = 0
    ys, xs = np.where(steam(whole, 41))
    free = cut[ys - 5, xs - 1, 3] == 0
    cut[ys[free] - 5, xs[free] - 1] = whole[ys[free], xs[free]]
    frames[12] = cut


def build(args):
    name, src = args
    for side in ('front', 'back'):
        frames = line_up([f for k in ('idle', 'move') for f in sheet(name, side, k, src)])
        if (name, side) == ('torkoal', 'back'):
            cap_steam(frames)
        on = np.any([f[..., 3] > 0 for f in frames], 0)
        ys, xs = np.where(on)
        half = max(80 - xs.min(), xs.max() + 1 - 80)
        d = os.path.join(HERE, 'megas', name + '-mega', side)
        os.makedirs(d, exist_ok=True)
        for k, f in enumerate(frames):
            Image.fromarray(f[ys.min():ys.max() + 1, 80 - half:80 + half]).save(os.path.join(d, f'{"im"[k // 8]}{k % 8 + 1}.png'), optimize=True)
        print(name, side, (half * 2, ys.max() + 1 - ys.min()))


if __name__ == '__main__':
    from multiprocessing import Pool
    src = sys.argv[1]   # the folder with the sheets
    with Pool(4) as p:
        p.map(build, [(n, src) for n in (sys.argv[2:] or NAMES)])
