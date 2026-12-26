#!/usr/bin/env python3
"""찌리리공 골프 (client/src/game/games/golf.ts): the 27 holes, cut out of the outdoor maps.

  python3 tools/golf.py [--sheet out.png]   ->  client/src/data/golf.json

A hole = a 26x16 view of a real map (its below / above pictures are drawn as they are), a tee, a cup and what stands on it. The ground under
the ball is read off the map: what can't be walked on is a wall, water / lava swallows, and the picture's own colour tells sand from grass,
marsh, snow, ash and ice. Extras use the town's own pictures (farm fences, bushes, rocks) and walking Pokemon."""
import json, os, sys
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client')
MAPS = os.path.join(ROOT, 'public', 'region', 'asdal')
W, H = 26, 16
FENCE, POST, BUSH, ROUND, ROCK, LOG = 'decor_g_fence', 'decor_g_fence_post', 'decor_g_bush', 'decor_g_bush_round', 'smash_rock', 'fallen_log'
def row(k, x0, x1, y): return [[x, y, k] for x in range(x0, x1 + 1)]
def col(k, x, y0, y1): return [[x, y, k] for y in range(y0, y1 + 1)]
def mon(sp, *path, v=2.2, kick=0): return {'sp': sp, 'path': [list(p) for p in path], 'v': v, **({'kick': kick} if kick else {})}
def wind(x, y, w, h, ax, ay): return [x, y, w, h, ax, ay]

COURSES = [
 ('green', '초록 코스', [
  dict(name='숲길 첫걸음', map='forest', at=(1, 7), tee=(4, 15), cup=(22, 15), mons=[mon('sentret', (13, 15), (13, 16), v=1.4)]),
  dict(name='나무 사이로', map='forest', at=(4, 0), tee=(9, 4), cup=(23, 2), walls=col(BUSH, 21, 2, 4)),
  dict(name='산책로 울타리', map='beach', at=(12, 2), tee=(15, 7), cup=(35, 4), walls=col(FENCE, 23, 7, 9), mons=[mon('wingull', (28, 6), (28, 9))]),
  dict(name='선착장 끝', map='beach', at=(14, 9), tee=(16, 13), cup=(32, 22), mons=[mon('krabby', (28, 19), (34, 19), v=2.6)]),
  dict(name='꽃밭 연못', map='flowerhill', at=(7, 7), tee=(10, 15), cup=(30, 15), walls=row(BUSH, 18, 22, 10), mons=[mon('flabebe', (26, 13), (26, 17))]),
  dict(name='언덕 아래로', map='flowerhill', at=(4, 14), tee=(26, 19), cup=(12, 28), walls=row(FENCE, 17, 23, 22)),
  dict(name='산호초 석호', map='island', at=(8, 5), tee=(12, 12), cup=(27, 20), walls=row(ROUND, 26, 28, 18), mons=[mon('corsola', (15, 17), (15, 13), v=1.6)]),
  dict(name='순간이동 해변', map='island', at=(10, 12), tee=(13, 25), cup=(33, 14), walls=col(FENCE, 31, 13, 16) + row(FENCE, 32, 35, 16), warps=[[20, 20, 34, 13]]),
  dict(name='숲 한 바퀴', map='forest', at=(6, 12), tee=(10, 19), cup=(27, 15), walls=col(BUSH, 24, 15, 17), mons=[mon('snorlax', (15, 22)), mon('pachirisu', (22, 20), (28, 20), v=3)]),
 ]),
 ('wild', '모험 코스', [
  dict(name='모래 함정', map='desert', at=(3, 6), tee=(5, 14), cup=(25, 10), mons=[mon('sandile', (18, 9), (18, 13))]),
  dict(name='모래바람 고개', map='desert', at=(14, 9), tee=(17, 24), cup=(36, 13), wind=[wind(22, 9, 7, 16, -7, 0)], walls=col(ROCK, 32, 14, 17)),
  dict(name='용암 옆 언덕', map='volcano', at=(1, 3), tee=(5, 7), cup=(19, 13), mons=[mon('slugma', (12, 8), (16, 8), v=1.6), mon('hitmonlee', (17, 11), kick=1.5)]),
  dict(name='온천 돌아가기', map='volcano', at=(9, 10), tee=(12, 13), cup=(26, 20), mons=[mon('torkoal', (22, 17), (27, 17), v=1.2)]),
  dict(name='눈밭 직선', map='snowfield', at=(5, 2), tee=(8, 8), cup=(28, 9), mons=[mon('snorunt', (17, 9), (17, 11), v=1.8), mon('snover', (22, 8), (22, 10), v=1.4)]),
  dict(name='얼어붙은 호숫가', map='snowfield', at=(3, 10), tee=(6, 13), cup=(17, 19), walls=row(LOG, 14, 14, 16), mons=[mon('spheal', (15, 18), (15, 20), v=2.4)]),
  dict(name='늪지 징검다리', map='swamp', at=(5, 2), tee=(10, 4), cup=(27, 11), mons=[mon('croagunk', (22, 5), (22, 8)), mon('hitmonchan', (26, 13), kick=1.5)]),
  dict(name='진흙탕 우회로', map='swamp', at=(6, 14), tee=(7, 25), cup=(29, 26), walls=col(FENCE, 27, 22, 25), mons=[mon('stunfisk', (14, 22), (14, 26), v=1.4)]),
  dict(name='달빛 오솔길', map='moonwood', at=(5, 3), tee=(12, 3), cup=(18, 13), warps=[[24, 5, 12, 12]], mons=[mon('gastly', (12, 10), (17, 10), v=2)]),
 ]),
 ('extreme', '극한 코스', [
  dict(name='미끄럼 연습', map='icecave', at=(-1, 0), tee=(2, 1), cup=(20, 10), mons=[mon('bergmite', (11, 6), (15, 6), v=1.5)]),
  dict(name='얼음 당구대', map='icecave', at=(-1, 10), tee=(6, 13), cup=(20, 22), mons=[mon('cubchoo', (12, 18), (12, 14), v=2), mon('hitmontop', (15, 23), kick=1.6)]),
  dict(name='구름 위 돌밭', map='skypillar', at=(6, 3), tee=(8, 5), cup=(28, 11), wind=[wind(14, 4, 6, 10, 0, 7)]),
  dict(name='정상의 맞바람', map='skypillar', at=(13, 3), tee=(37, 7), cup=(17, 12), wind=[wind(22, 4, 9, 10, 6, 0)], mons=[mon('swablu', (20, 9), (20, 13), v=2.6)]),
  dict(name='유적의 파수꾼', map='ruins', at=(3, 2), tee=(6, 4), cup=(16, 13), walls=row(ROCK, 14, 19, 11) + col(ROCK, 13, 12, 15) + col(ROCK, 19, 12, 13), mons=[mon('golett', (17, 16), (14, 16), v=1.8), mon('hitmonlee', (22, 15), kick=1.6)]),
  dict(name='제1층 절벽길', map='crater_top', at=(11, 17), tee=(14, 25), cup=(34, 28), mons=[mon('screamtail', (26, 29), (26, 32), v=2.2)]),
  dict(name='폭포 아래 다리', map='crater_mid', at=(3, 21), tee=(6, 29), cup=(27, 28), walls=col(ROCK, 24, 28, 28), mons=[mon('irontreads', (18, 28), (18, 29), v=1.2)]),
  dict(name='수정 사이로', map='crater_low', at=(8, 3), tee=(24, 9), cup=(11, 10), mons=[mon('carbink', (22, 12), (26, 12), v=2), mon('hitmonchan', (17, 11), kick=1.5)]),
  dict(name='테라의 구멍', map='crater_low', at=(10, 20), tee=(14, 26), cup=(23, 31), walls=col(ROCK, 21, 31, 32) + row(ROCK, 21, 25, 30)[1:4], warps=[[34, 27, 24, 34]], mons=[mon('glimmet', (24, 28), (27, 28), v=2)]),
 ]),
]

def kind(px, m):
    r, g, b = px
    if m == 'icecave': return '.'
    if r > 205 and g > 185 and b < 160: return 's'
    if m == 'swamp' and b > 225: return '~'
    if m == 'swamp' and r > 135: return 'm'
    return '.'

def build():
    out, sheets, bad = [], [], []
    for cid, cname, holes in COURSES:
        hs = []
        for h in holes:
            m = h['map']; d = json.load(open(f'{MAPS}/{m}.json')); pic = Image.open(f'{MAPS}/{m}_below.png').convert('RGBA'); ox, oy = h['at']
            on = lambda k, x, y: 0 <= y < d['h'] and 0 <= x < d['w'] and k in d and y < len(d[k]) and x < len(d[k][y]) and str(d[k][y][x]) not in ('0', '.', ' ')
            solid = {(x, y) for x, y, _ in h.get('walls', [])}
            rows = []
            for y in range(oy, oy + H):
                s = ''
                for x in range(ox, ox + W):
                    if not (0 <= x < d['w'] and 0 <= y < d['h']): c = '#'
                    elif (x, y) in solid: c = '#'
                    elif on('surf', x, y): c = '~'
                    elif not on('walk', x, y): c = '#'
                    elif on('ice', x, y): c = 'i'
                    elif on('grass', x, y) and m not in ('icecave', 'skypillar', 'ruins', 'crater_mid', 'crater_low'): c = ','
                    elif on('roam', x, y): c = 'd'
                    else:
                        px = pic.crop((x * 16, y * 16, x * 16 + 16, y * 16 + 16)).resize((1, 1), Image.BOX).getpixel((0, 0))[:3]
                        c = 'n' if m == 'snowfield' else 'a' if m == 'volcano' else kind(px, m)
                    s += c
                rows.append(s)
            at = lambda p: rows[p[1] - oy][p[0] - ox] if 0 <= p[1] - oy < H and 0 <= p[0] - ox < W else '#'
            for what in ('tee', 'cup'): bad += [] if at(h[what]) not in '#~' else [(h['name'], what, h[what], at(h[what]))]
            bad += [(h['name'], 'wall on a wall', w) for w in h.get('walls', []) if not on('walk', w[0], w[1])]
            for x in h.get('mons', []):
                bad += [(h['name'], x['sp'], p) for p in x['path'] if at(p) == '#']
            bad += [(h['name'], 'warp', x) for x in h.get('warps', []) if at(x[:2]) in '#~' or at(x[2:]) in '#~']
            hs.append({'name': h['name'], 'map': m, 'at': [ox, oy], 'tee': list(h['tee']), 'cup': list(h['cup']), 'rows': rows, **{k: h[k] for k in ('walls', 'mons', 'warps', 'wind') if h.get(k)}})
            up = Image.open(f'{MAPS}/{m}_above.png').convert('RGBA'); pic.alpha_composite(up); v = Image.new('RGBA', (W * 16, H * 16), (20, 24, 40, 255)); v.paste(pic.crop((ox * 16, oy * 16, ox * 16 + W * 16, oy * 16 + H * 16)), (0, 0))
            sheets.append((h, v))
        out.append({'id': cid, 'name': cname, 'holes': hs})
    for b in bad: print('BAD', *b)
    path = os.path.join(ROOT, 'src', 'data', 'golf.json')
    old = json.load(open(path)) if os.path.exists(path) else None
    pars = {(c['id'], h['name']): h.get('par') for c in old for h in c['holes']} if old else {}
    for c in out:
        for h in c['holes']:
            p = pars.get((c['id'], h['name']))
            if p: h['par'] = p
    json.dump(out, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(os.path.getsize(path), 'bytes')
    return out, sheets

if __name__ == '__main__':
    out, sheets = build()
    if '--sheet' in sys.argv:
        from PIL import ImageDraw
        cols = 3; S = Image.new('RGB', (W * 16 * cols, H * 16 * ((len(sheets) + cols - 1) // cols)))
        for i, (h, v) in enumerate(sheets):
            g = ImageDraw.Draw(v); ox, oy = h['at']; P = lambda p: ((p[0] - ox) * 16 + 8, (p[1] - oy) * 16 + 8)
            for x, y, k in h.get('walls', []):
                im = Image.open(f'{ROOT}/public/town/chars/{k}.png').convert('RGBA'); v.alpha_composite(im, ((x - ox) * 16, (y - oy) * 16 + 16 - im.height))
            for r in h.get('wind', []): g.rectangle([(r[0] - ox) * 16, (r[1] - oy) * 16, (r[0] - ox + r[2]) * 16, (r[1] - oy + r[3]) * 16], outline=(255, 255, 255))
            for m in h.get('mons', []): g.line([P(p) for p in m['path']] * 2, fill=(255, 0, 255), width=2); a = P(m['path'][0]); g.ellipse([a[0] - 6, a[1] - 6, a[0] + 6, a[1] + 6], outline=(255, 0, 255), width=2)
            for w in h.get('warps', []): g.line([P(w[:2]), P(w[2:])], fill=(255, 255, 0))
            t, c = P(h['tee']), P(h['cup']); g.ellipse([t[0] - 5, t[1] - 5, t[0] + 5, t[1] + 5], fill=(255, 60, 60)); g.ellipse([c[0] - 5, c[1] - 5, c[0] + 5, c[1] + 5], fill=(0, 0, 0), outline=(255, 255, 0))
            S.paste(v.convert('RGB'), (i % cols * W * 16, i // cols * H * 16)); ImageDraw.Draw(S).text((i % cols * W * 16 + 4, i // cols * H * 16 + 2), str(i + 1), fill=(255, 255, 0))
        S.save(sys.argv[sys.argv.index('--sheet') + 1])
