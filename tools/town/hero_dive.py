"""The protagonists in diving gear (해저 maps): the owner's Gemini strips (hero_src/dive/<g>_<down|up|left>.png: gliding, kick,
other kick, enlarged pixel art) -> client/public/town/chars/hero_<g>_dive.png, laid out like the field sheet (4 directions x
stand, step, other step, run step, run stand, other run step; 32 px cells), so Town.tsx plays them like walking.

Each strip is read back to its own pixels (the block grid is measured), and where a figure is larger than the field sprites
whole rows / columns that repeat their neighbour are left out (`CUT`): no blending, the pixels stay the artist's.
Right = left mirrored. Run: python3 tools/town/hero_dive.py"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'hero_src', 'dive')
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'chars')
ROWS = ('down', 'left', 'up', 'right')   # hero.py DIRS
TOP = 1          # the hat's top line in the cell, the same whichever way they face
# rows left out in the glide / in the two kicks (from the hat's top; the raised fin keeps its outline) and columns left out on
# both sides, counted from the middle of the hat
CUT = {
    'm_down': ((23, 25, 29), (23, 25, 30, 32), 0),
    'm_up': ((26,), (), 0),
    'f_down': ((3, 6, 20, 25, 28, 30, 32, 33, 36, 38), (3, 6, 20, 25, 28, 30, 31, 32, 34, 36, 39), 8),
    'f_up': ((3, 6, 18, 25, 28, 30, 32, 33, 36, 38), (3, 6, 18, 25, 28, 30, 31, 32, 34, 36, 39), 8),
}


def grid(g):
    """(pitch, first line) of the blocks, from how strongly the edges repeat."""
    n, best = np.arange(1, len(g) + 1), (-1, 0, 0)
    for p in np.arange(12.5, 20, 0.01):
        z = (g * np.exp(-2j * np.pi * n / p)).sum()
        if abs(z) > best[0]:
            best = (abs(z), p, (-np.angle(z) / (2 * np.pi) * p) % p)
    return best[1], best[2]


def native(path):
    """The strip at one pixel a block, hard alpha."""
    a = np.asarray(Image.open(path).convert('RGBA')).astype(int)
    rgb = np.where(a[..., 3:] > 0, a[..., :3], -60)
    lines = []
    for axis in (0, 1):
        p, o = grid(np.abs(np.diff(rgb, axis=axis)).sum(2).sum(1 - axis).astype(float))
        lines.append((p, np.arange(o - p, a.shape[axis], p)))
    (py, ys), (px, xs) = lines
    out = np.zeros((len(ys), len(xs), 4), np.uint8)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            b = a[max(0, int(y + py * .25)):max(0, int(y + py * .75) + 1), max(0, int(x + px * .25)):max(0, int(x + px * .75) + 1)].reshape(-1, 4)
            on = b[b[:, 3] > 0]
            if len(b) and len(on) > len(b) / 2:
                out[j, i] = (*np.median(on[:, :3], 0), 255)
    return out


def figures(a):
    """The three figures of a strip, split at the empty columns; the top is common to all three (their heads stay level)."""
    top = int(np.where(a[..., 3].any(1))[0][0])
    cols, runs, start = list(a[..., 3].any(0)) + [False], [], None
    for x, c in enumerate(cols):
        if c and start is None:
            start = x
        elif not c and start is not None:
            runs.append((start, x))
            start = None
    assert len(runs) == 3, runs
    return [a[top:, x0:x1] for x0, x1 in runs]


def cell(fig, cut, kick):
    glide, kicks, side = cut
    hat = np.where(fig[:8, :, 3].any(0))[0]
    if side:
        mid = (hat[0] + hat[-1]) // 2
        fig = np.delete(fig, [mid - side, mid + side], 1)
    fig = np.delete(fig, kicks if kick else glide, 0)
    h = int(np.where(fig[..., 3].any(1))[0][-1]) + 1
    assert h + TOP <= 32 and fig.shape[1] <= 32, (h, fig.shape)
    # centred on the hat (the arms and fins swing about it), kept inside the cell
    hat = np.where(fig[:8, :, 3].any(0))[0]
    x = max(0, min(32 - fig.shape[1], round(16 - (hat[0] + hat[-1] + 1) / 2)))
    out = np.zeros((32, 32, 4), np.uint8)
    out[TOP:TOP + h, x:x + fig.shape[1]] = fig[:h]
    return Image.fromarray(out)


def build(g):
    sheet = Image.new('RGBA', (32 * 6, 32 * 4))
    for d in ('down', 'left', 'up'):
        c = [cell(f, CUT.get(f'{g}_{d}', ((), (), 0)), i > 0) for i, f in enumerate(figures(native(os.path.join(SRC, f'{g}_{d}.png'))))]
        for col, i in enumerate((0, 1, 2, 1, 0, 2)):
            sheet.paste(c[i], (col * 32, ROWS.index(d) * 32))
            if d == 'left':
                sheet.paste(c[i].transpose(Image.FLIP_LEFT_RIGHT), (col * 32, ROWS.index('right') * 32))
    sheet.save(os.path.join(OUT, f'hero_{g}_dive.png'), optimize=True)
    print('dive', g)


if __name__ == '__main__':
    for g in 'mf':
        build(g)
