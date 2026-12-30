"""메가 레이드: Megas the sprite collection has no pictures of in eight directions, drawn by the owner with Gemini.

  python3 -I tools/raidmegas.py kit <out dir> [id ...]     the kit for Gemini: per Mega two templates (the ordinary Pokemon walking and striking, five directions a sheet), its battle picture and the prompt
  python3 -I tools/raidmegas.py read <folder of answers>   <id>_walk.png, <id>_attack.png -> read back to their own pixels, stood on the template's feet, kept in tools/raidmegas/ (then: tools/legend.py --raid)

The templates' cells are the answer's cells: the grid, the zoom and where the feet are is known, so nothing has to be guessed but a shift of a pixel or two."""
import io, json, os, sys, xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
import numpy as np
import legend as L, mega_sheets as M

HERE = os.path.dirname(os.path.abspath(__file__)); KEPT = HERE + '/raidmegas'
PR = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta/images/pokemon/'
MAGENTA, GREEN = (255, 0, 255), (0, 255, 0)
# id: (its number, the picture's name, the ground behind it, Korean name, English name, what its look is known by; read off its own battle picture)
KIT = {
    'venusaurmega': (3, '3-mega', MAGENTA, '메가이상해꽃', 'Mega Venusaur', 'bulkier than the ordinary one; a second smaller pink flower on its forehead and one more on its rump; the big flower on its back stands on a thick trunk wrapped in leaves and vines'),
    'charizardmegay': (6, '6-mega-y', MAGENTA, '메가리자몽Y', 'Mega Charizard Y', 'three horns on its head, the middle one the longest; larger, ragged-edged wings, small wings on its forearms; a longer pointed tail with a big flame; orange body, cream belly'),
    'blastoisemega': (9, '9-mega', MAGENTA, '메가거북왕', 'Mega Blastoise', 'one huge cannon on top of its shell reaching over its head and one smaller cannon on each forearm (NOT two cannons on the shoulders); bigger body'),
    'gyaradosmega': (130, '130-mega', MAGENTA, '메가갸라도스', 'Mega Gyarados', 'thicker, hunched body; two pairs of huge cream-coloured fins like wings on its back; red scales along its belly and sides; longer whiskers and a taller crest'),
    'dragonitemega': (149, '149-mega', MAGENTA, '메가망나뇽', 'Mega Dragonite', 'two large cream-coloured feathered wings growing from its head, two small teal wings on its back; a longer tail with a teal orb at its end'),
    'scizormega': (212, '212-mega', GREEN, '메가핫삼', 'Mega Scizor', 'longer, jagged pincers with saw teeth; a taller crest; white insect wings on its back; long pointed legs; red body'),
    'blazikenmega': (257, '257-mega', MAGENTA, '메가번치코', 'Mega Blaziken', 'a longer swept-back crest; black legs with red below; long flames streaming from its wrists'),
    'swampertmega': (260, '260-mega', MAGENTA, '메가대짱이', 'Mega Swampert', 'enormous upper body and arms with orange vents, small legs; larger black head fins'),
    'salamencemega': (373, '373-mega', GREEN, '메가보만다', 'Mega Salamence', 'its two wings joined into one big red crescent over its back; front legs folded under its armoured chest: it FLIES a little above the ground instead of walking'),
    'metagrossmega': (376, '376-mega', MAGENTA, '메가메타그로스', 'Mega Metagross', 'four huge arms with grey three-fingered claws in front and four more folded behind; a gold X on its face; it FLOATS a little above the ground'),
}
WALK, STRIKE = 4, 4


def base_of(i): return f'{KIT[i][0]:04d}'


def frames(folder, name):
    """(frames [row][k], where the body stands in each, its length in ticks, the hit) of one gesture of the collection, all eight rows. A lunge moves the body about the frame (its shadow goes along)."""
    root = ET.parse(L.get(f'sprite/{folder}/AnimData.xml')).getroot(); by = {a.findtext('Name'): a for a in root.iter('Anim')}; a, src = by.get(name), name
    while a is not None and a.findtext('CopyOf'): src = a.findtext('CopyOf'); a = by.get(src)
    fw, fh = int(a.findtext('FrameWidth')), int(a.findtext('FrameHeight')); dur = [int(d.text) for d in a.find('Durations')]
    im, sh = (Image.open(L.get(f'sprite/{folder}/{src}-{k}.png')).convert('RGBA') for k in ('Anim', 'Shadow'))
    cut = lambda i, r, c: i.crop((c * fw, r * fh, c * fw + fw, r * fh + fh))
    def foot(r, c): b = cut(sh, r, c).getbbox() or (fw // 2 - 1, fh // 2 - 1, fw // 2 + 1, fh // 2 + 1); return ((b[0] + b[2]) // 2, (b[1] + b[3]) // 2)
    n = range(len(dur)); return [[cut(im, r, c) for c in n] for r in range(8)], [[foot(r, c) for c in n] for r in range(8)], dur, int(a.findtext('HitFrame') or len(dur) // 2)


def picks(folder):
    """What the two templates show: (gesture, [frames], [times]) twice. Walking: four of its steps; striking: ready, on the way, the hit, coming back."""
    w, s = frames(folder, 'Walk'), frames(folder, 'Attack'); n, m = len(w[2]), len(s[2]); hit = min(s[3], m - 1)
    kw = [round(k * n / WALK) for k in range(WALK)]; ks = [0, hit // 2 if hit > 1 else 0, hit, (hit + m) // 2]
    take = lambda d, ks, end: [sum(d[a:b]) or 4 for a, b in zip(ks, ks[1:] + [end])]
    return ('walk', w, kw, take(w[2], kw, n)), ('attack', s, ks, [max(2, sum(s[2][:max(1, ks[1])])), max(2, sum(s[2][max(1, ks[1]):hit])), max(4, sum(s[2][hit:max(hit + 1, ks[3])])), max(4, sum(s[2][max(hit + 1, ks[3]):]))])


def cell_of(i):
    """(cell, zoom, where the feet are): room for a Mega's wings and horns round the ordinary one's biggest frame."""
    far = [0, 0, 0]
    for _, (fr, at, _, _), ks, _ in picks(base_of(i)):
        for r in range(5):
            for k in ks:
                b, (ax, ay) = fr[r][k].getbbox(), at[r][k]; far = [max(far[0], ax - b[0], b[2] - ax), max(far[1], ay - b[1]), max(far[2], b[3] - ay)]
    c = max(int(far[0] * 2.2 + 8), int((far[1] * 1.35 + far[2] + 4))); c = next(q for q in (48, 56, 64, 72, 80, 96, 112, 128) if q >= c); return c, max(2, 1280 // (4 * c)), (c // 2, c - far[2] - 4)


PROMPT = """{ko} ({en}): 여덟 방향 도트 그림 2장

이 폴더의 그림 세 장을 함께 첨부하고, 아래 영어 문장을 한 번에 하나씩 보내 주세요.
  - {id}_look.png              : 메가진화한 모습(게임의 배틀 그림). 생김새는 이것을 따릅니다.
  - {id}_walk_template.png     : 걷는 동작 틀
  - {id}_attack_template.png   : 공격 동작 틀
받은 그림은 {id}_walk.png, {id}_attack.png 로 저장해 주세요. 크기나 비율이 조금 달라도 괜찮습니다.

---- 1. 걷기 ({id}_look.png + {id}_walk_template.png 첨부) ----
Edit the second image (the template). It is a pixel art sprite sheet: 4 columns x 5 rows = 20 cells. Every cell shows the same creature. The rows are five viewing directions, from top to bottom: facing the viewer, facing the viewer and to the right (3/4 front), facing right (side), facing away and to the right (3/4 back), facing away (back). The columns are four steps of one walk.
Redraw EVERY one of the 20 cells as {en}, whose look is given by the first image: {look}.
Rules:
- Keep the grid exactly: the same 4 x 5 cells, the same picture size, each creature in the middle of its own cell with its feet at the same height as in the template. Nothing may touch or cross into a neighbouring cell. Draw no grid lines.
- Keep each cell's viewing direction, pose and step of the template. Only the creature changes. It may be up to a quarter bigger than in the template.
- Real pixel art at the template's own resolution: one art pixel = {zoom} x {zoom} image pixels, sharp square pixels, no blur, no anti-aliasing, no gradients, at most 16 colours, a one-pixel dark outline, the light from the upper left. The same colours in all cells.
- Leave out the coloured crystals and glowing auras. No shadow on the ground, no text, no numbers, no frame.
- The background is one flat colour, exactly {bg}, in every cell. That colour appears nowhere on the creature.

---- 2. 공격 ({id}_look.png + {id}_attack_template.png 첨부, 같은 대화에서 이어서) ----
Now do the same with this second template: again 4 columns x 5 rows, the same five viewing directions from top to bottom, but the columns are the four moments of an attack: getting ready, lunging, the hit, coming back. Redraw every cell as the same {en} you have just drawn: the same size, proportions, colours, pixel size and flat {bg} background, and keep each cell's pose and direction. The same rules apply.
"""


def kit(out, ids):
    os.makedirs(out, exist_ok=True); info = {}
    for i in ids:
        num, pic, bg, ko, en, look = KIT[i]; cell, z, foot = cell_of(i); d = f'{out}/{i}'; os.makedirs(d, exist_ok=True)
        for name, (fr, at, _, _), ks, _ in picks(base_of(i)):
            cv = Image.new('RGB', (4 * cell, 5 * cell), bg)
            for r in range(5):
                for c, k in enumerate(ks): cv.paste(fr[r][k], (c * cell + foot[0] - at[r][k][0], r * cell + foot[1] - at[r][k][1]), fr[r][k])
            cv.resize((cv.width * z, cv.height * z), 0).save(f'{d}/{i}_{name}_template.png')
        shots = []
        for side in ('', 'back/'):
            import urllib.request
            raw = urllib.request.urlopen(PR + side + pic + '.png', timeout=30).read(); at = json.loads(urllib.request.urlopen(PR + side + pic + '.json', timeout=30).read()); t = (at.get('textures') or [at])[0]['frames']; t = t if isinstance(t, list) else list(t.values()); q = t[0]['frame']
            shots.append(Image.open(io.BytesIO(raw)).convert('RGBA').crop((q['x'], q['y'], q['x'] + q['w'], q['y'] + q['h'])))
        cv = Image.new('RGB', (sum(s.width for s in shots) + 30, max(s.height for s in shots) + 20), bg); x = 10
        for s in shots: cv.paste(s, (x, cv.height - 10 - s.height), s); x += s.width + 10
        cv.resize((cv.width * 5, cv.height * 5), 0).save(f'{d}/{i}_look.png')
        open(f'{d}/{i}_prompt.txt', 'w', encoding='utf8').write(PROMPT.format(id=i, ko=ko, en=en, look=look, zoom=z, bg='#%02X%02X%02X' % bg)); info[i] = (cell, z, foot); print(i, cell, z, foot)


def bare(im, bg):
    """The picture without its flat ground (what is nearer to it than to anything drawn, and the blend at the edges)."""
    a = np.asarray(im.convert('RGBA')).astype(int).copy(); edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]); clear = (edge[:, 3] < 128).mean() > 0.5
    if not clear:
        g = np.median(edge[:, :3], 0); d = np.abs(a[..., :3] - g).sum(2); hue = (np.minimum(a[..., 0], a[..., 2]) - a[..., 1] if bg == MAGENTA else a[..., 1] - np.maximum(a[..., 0], a[..., 2]))
        a[(d < 90) | (hue > 95)] = 0
    a[a[..., 3] < 128] = 0; return a


def read(src, i):
    """Both answers read back to the template's own pixels -> tools/raidmegas/<id>_walk|attack.png"""
    cell, _, foot = cell_of(i); bg = KIT[i][2]; os.makedirs(KEPT, exist_ok=True); got = []; note = []
    for name, (fr, at, _, _), ks, _ in picks(base_of(i)):
        a = bare(Image.open(f'{src}/{i}_{name}.png'), bg); H, W = a.shape[:2]; want = (W / (4 * cell), H / (5 * cell)); lines = []
        for axis, p0 in ((1, want[0]), (0, want[1])):
            p, off, sure = M.fit(M.edges(a, axis), p0 * 0.8, p0 * 1.25, 0.005); lines.append((p, off) if sure > 0.3 else (p0, 0.0)); note.append(f'{name} {"xy"[1 - axis]} {p0:.2f}->{lines[-1][0]:.2f} ({sure:.2f})')
        if abs(want[0] / want[1] - 1) > 0.05: note.append('!! the picture has another shape than the template')
        big = M.sample(a, *lines); sx, sy = W / 4 / lines[0][0], H / 5 / lines[1][0]; ox, oy = (lines[0][0] - lines[0][1]) / lines[0][0], (lines[1][0] - lines[1][1]) / lines[1][0]
        out = np.zeros((5 * cell, 4 * cell, 4), np.uint8)
        for r in range(5):
            for c in range(4):
                x0, y0 = round(c * sx + ox), round(r * sy + oy); q = big[max(0, y0):round((r + 1) * sy + oy), max(0, x0):round((c + 1) * sx + ox)]; ys, xs = np.where(q[..., 3] > 0)
                if not len(ys): note.append(f'!! {name}: nothing in row {r + 1}, column {c + 1}'); continue
                t = np.asarray(fr[r][ks[c]])[..., 3]; ty, tx = np.where(t > 0); low = foot[1] + ty.max() - at[r][ks[c]][1]; b = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
                # as low as the template's; across, where it stands in its cell
                x = int(round((xs.min() + xs.max() + 1) / 2 - q.shape[1] / 2 + cell / 2 - b.shape[1] / 2)); y = int(low + 1 - b.shape[0])
                if x < 0 or y < 0 or x + b.shape[1] > cell or y + b.shape[0] > cell: note.append(f'!! {name}: row {r + 1}, column {c + 1} is bigger than its cell ({b.shape[1]}x{b.shape[0]} of {cell})')
                x, y = max(0, min(cell - 1, x)), max(0, y); b = b[:cell - y, :cell - x]; o = out[r * cell + y:r * cell + y + b.shape[0], c * cell + x:c * cell + x + b.shape[1]]; o[b[..., 3] > 0] = b[b[..., 3] > 0]
        got.append((name, out))
    pal = Image.fromarray(np.concatenate([o[o[..., 3] > 0][:, :3] for _, o in got])[None]).quantize(28, kmeans=3)  # one set of colours for both
    for name, o in got:
        im = Image.fromarray(o); rgb = im.convert('RGB').quantize(palette=pal, dither=0).convert('RGB'); rgb.putalpha(im.getchannel('A').point(lambda v: 255 if v else 0)); k = np.asarray(rgb).copy(); k[k[..., 3] == 0] = 0; Image.fromarray(k).save(f'{KEPT}/{i}_{name}.png', optimize=True)
    print(i, '; '.join(note))


def kept(i): return i in KIT and all(os.path.exists(f'{KEPT}/{i}_{n}.png') for n in ('walk', 'attack'))


def made(i, out):
    """The sheet and the numbers of a kept one, as legend.py `mon` gives them. The three directions to the left are the ones to the right, turned."""
    cell, _, foot = cell_of(i); info, sheets = {}, []
    for name, (fr, at, _, _), ks, ds in picks(base_of(i)):
        src = Image.open(f'{KEPT}/{i}_{name}.png').convert('RGBA'); rows = []
        for r in range(8):
            q, turn = (r, False) if r < 5 else (8 - r, True); row = []
            for c, k in enumerate(ks):
                f = src.crop((c * cell, q * cell, c * cell + cell, q * cell + cell)); dx, dy = at[r][k][0] - at[r][ks[0]][0], at[r][k][1] - at[r][ks[0]][1]
                if turn: f = f.transpose(Image.FLIP_LEFT_RIGHT)
                row.append((f, dx + (2 * foot[0] - cell if turn else 0), dy))
            rows.append(row)
        boxes = [(b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy) for row in rows for f, dx, dy in row for b in [f.getbbox()] if b]; x0, y0, x1, y1 = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)); w, h = x1 - x0, y1 - y0
        sheet = Image.new('RGBA', (w * len(ks), h * 8))
        for r, row in enumerate(rows):
            for c, (f, dx, dy) in enumerate(row): b = f.getbbox(); sheet.paste(f.crop(b), (c * w + b[0] + dx - x0, r * h + b[1] + dy - y0)) if b else None
        info[name] = dict(w=w, h=h, x=foot[0] - x0, y=foot[1] - y0, d=ds, r=8, **({'hit': 2} if name == 'attack' else {})); sheets.append((info[name], sheet))
    img = Image.new('RGBA', (max(s.width for _, s in sheets), sum(s.height for _, s in sheets))); y = 0
    for n, s in sheets: img.paste(s, (0, y)); n['t'] = y; y += s.height
    info['idle'] = dict(info['walk'], d=[60]); img.save(out, optimize=True)
    return dict(s=int(ET.parse(L.get(f'sprite/{base_of(i)}/AnimData.xml')).getroot().findtext('ShadowSize') or 1), a=info)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'kit': kit(sys.argv[2], sys.argv[3:] or list(KIT))
    elif len(sys.argv) > 2 and sys.argv[1] == 'read':
        for i in KIT:
            if all(os.path.exists(f'{sys.argv[2]}/{i}_{n}.png') for n in ('walk', 'attack')): read(sys.argv[2], i)
    else: print(__doc__)
