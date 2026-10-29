"""하피 강: the great river west of the 6번 도로 desert (Emerald's Route 119, its southern half: the waterfall, the
bridge, the lake and the wide grass plain). Like the Nile it floods: on alternate weeks (game/flood.ts) the game
loads `asdal/river_flood`, where the plain is under water (surf to the far island); in the dry week the plain
holds what the water hides. Both versions carry the same people and warps; only the ground and the wild tables differ.
The house by the path is the 강지기's: a nilometer keeper who tells the season."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, neighbours

Y0 = 76
WATER = (18, 105 - Y0)    # open lake water


def base(key):
    m = Map.copy(key, 'Route119', name='하피 강').crop(0, Y0, 40, 140 - Y0)
    m.outdoor = True
    W, H = m.w, m.h
    # The crop leaves three ways out at the top (the grass by the tree line and two gaps by the river) and the
    # south path: close them with solid pieces (trees, cliff) that fit what is around, cell by cell (`solve`).
    here = {c & 0x3FF for c in m.cells}
    solid = {c & 0x3FF for c in m.cells if c & 0xC00}
    gaps = [(x, y) for y in range(0, 3) for x in range(4, 12)] + [(x, y) for y in range(0, 2) for x in (18, 19, 20, 25)] + \
           [(x, y) for y in range(H - 6, H) for x in range(15, 22)]
    ring = {(x + dx, y + dy) for x, y in gaps for dx in (-1, 0, 1) for dy in (-1, 0, 1)} - set(gaps)
    left = m.solve(gaps + sorted(ring), {**{c: solid for c in gaps}, **{c: here for c in ring}})
    assert not left, f'{key}: could not close the edges {left[:6]}'
    return m


def smooth(cells, keep_out):
    """A pond shape Emerald's shore pieces can draw: no water cell with fewer than two water neighbours side by
    side, no land cell (outside keep_out) walled in on three sides."""
    cells = set(cells)
    n4 = lambda x, y: [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    for _ in range(8):
        thin = {c for c in cells if sum(n in cells for n in n4(*c)) < 2}
        bays = {n for c in cells for n in n4(*c) if n not in cells and n not in keep_out and sum(k in cells for k in n4(*n)) >= 3}
        if not thin and not bays:
            break
        cells = (cells - thin) | bays
    return cells


def paint(m, cells, src, keep_out=frozenset()):
    """Flood `cells` with the water metatile at src, and draw a real shore round it: the edge of the water and two
    rings of land are solved together (`Map.solve`) so every pair of neighbouring metatiles is one Emerald uses.
    Where it cannot be drawn, the water takes in the trouble spot (or gives it up) and tries again."""
    H, V, coll = neighbours(m.tilesets, wide=True)
    W0 = m.cells[src[1] * m.w + src[0]] & 0x3FF
    touches = lambda t, u: (t, u) in H or (u, t) in H or (t, u) in V or (u, t) in V
    shore = {t for t in coll if (t == W0 or touches(t, W0)) and t not in (8, 69, 334)}   # 8, 69: a roof, a dock rail; 334: a lone wave corner
    here = {c & 0x3FF for c in m.cells} - {8, 69}
    before = list(m.cells)
    inside = lambda x, y: 0 <= x < m.w and 0 <= y < m.h
    near = lambda c, r: [(c[0] + dx, c[1] + dy) for dx in range(-r, r + 1) for dy in range(-r, r + 1) if inside(c[0] + dx, c[1] + dy)]
    water = smooth(cells, keep_out)
    for attempt in range(12):
        m.cells = list(before)
        for x, y in water:
            m.cells[y * m.w + x] = W0 | coll[W0]
        rim = {c for c in water if any(n not in water for n in near(c, 1))}
        land = {n for c in water for n in near(c, 2)} - water
        left = m.solve(sorted(rim | land), {**{c: shore for c in rim}, **{c: shore | here for c in land}}, wide=True)
        if not left:
            print(f'  {m.key}: shore drawn ({len(water)} water cells, try {attempt + 1})')
            return water
        # Trouble: take land trouble spots into the water, drop water trouble spots, smooth, try again.
        bad = set(left[:12])
        water = smooth((water | {c for c in bad if c not in water and c not in keep_out}) - {c for c in bad if c in water}, keep_out)
    raise SystemExit(f'{m.key}: could not draw the shore')


def people(m):
    m.spawn = (37, 48)
    for i, y in enumerate(range(45, 52)): m.warp(39, y, 'asdal/route6', 11 + min(i * 6 // 7, 5), dir='left')   # 0..6: 6번 도로
    m.warp(33, 33, 'asdal/rv_house', 0)                                                                     # 7: 강지기의 집
    m.npc('rv_farmer', 27, 44, 'man_3', '농부', '강물이 넘치는 주에는 저 들판이 다 바다가 돼. 물이 빠지면 검은 흙이 남지. 그 흙이 우리를 먹여 살려.\n\n넘치는 주와 마른 주가 한 주씩 번갈아 와. 날짜는 강지기 할아버지한테 물어봐. 한 번도 틀린 적이 없어.', face='left')
    m.npc('rv_girl', 31, 26, 'girl_2', '소녀', '물이 불어나면 물가 포켓몬들이 들판까지 올라와. 마른 주에는 들판 흙 속에서 옛날 물건이 나온대!\n\n우리 오빠는 동전 단지를 찾았다고 자랑했는데, 아무도 안 믿어.', wander=1)
    m.trainer('rv_fish1', 13, 31, 'fisherman', '세누', '낚시꾼', [('whiscash', 44), ('basculin', 44), ('barraskewda', 45)], 'fisherman',
              '강 낚시는 처음인가? 물살 읽는 법부터 가르쳐 주지!', '…물살이 나보다 빨랐군.', '강물이 넘칠 때는 평소에 못 보던 녀석들이 걸려. 비늘이 아주 고운 녀석도.', face='right', sight=3)
    m.trainer('rv_camper', 22, 47, 'camper', '세트', '캠핑보이', [('krokorok', 44), ('hippopotas', 44), ('rabsca', 45)], 'camper_m',
              '들판에서 쇠똥구리 포켓몬을 찾고 있어!', '굴러가 버렸다…', '해를 굴리는 쇠똥구리 이야기 알아? 옛사람들은 그게 해를 밀고 간다고 믿었대.', face='left', sight=4)
    m.trainer('rv_lady', 8, 45, 'picnicker', '네페르', '피크닉걸', [('purrloin', 43), ('liepard', 44), ('sigilyph', 45)], 'picnicker',
              '고양이 포켓몬은 옛날부터 신의 사자였대!', '고양이는 지는 것도 우아하게…', '강 서쪽 끝은 물살이 세. 넘친 물이 빠질 때는 조심해.', face='right', sight=4)
    m.arena = 'lake'
    m.weather = [('rain', 25)]
    m.fish = [('magikarp', 30, 40, 25), ('barboach', 42, 45, 25), ('basculin', 42, 45, 15), ('whiscash', 44, 46, 10, 'good'), ('feebas', 40, 44, 2, 'good')]


# --- 마른 주 (dry week): the plain is grass, and what the water hides lies open.
m = base('asdal/river')
people(m)
m.item('it_rv_bar', 14, 50, 'won', 15000, '마른 들판의 흙 속에 묻혀 있던 옛 동전 단지다. 물이 빠질 때만 드러난다.')
m.wild = [('rellor', 42, 45, 15), ('purrloin', 42, 45, 12), ('sandile', 42, 45, 12), ('hippopotas', 43, 45, 10), ('skiddo', 42, 45, 10),
          ('blitzle', 42, 45, 10), ('rabsca', 45, 47, 3), ('yamask', 42, 45, 8, 'night'), ('liepard', 44, 46, 6, 'night')]
m.surfwild = [('barboach', 42, 45, 30), ('lotad', 42, 44, 20), ('wooper', 42, 44, 20), ('whiscash', 44, 46, 10)]
m.save()

# --- 범람의 주 (flood week): the plain west of the path is under water; the far island holds a find.
f = base('asdal/river_flood')
people(f)
GRASS = {1, 21}   # plain and tall grass metatiles of the plain
keep = {(x, y) for x in range(24, 40) for y in range(36, 53)} | {(x, y) for x in range(20, 25) for y in range(45, 50)} | {(x, y) for x in range(6, 11) for y in range(43, 48)}
island = {(x, y) for x in range(5, 9) for y in range(53, 57)}
flood = [(x, y) for y in range(37, 59) for x in range(2, 38) if (f.cells[y * f.w + x] & 0x3FF) in GRASS and (x, y) not in keep | island]
paint(f, flood, WATER, keep_out=keep | island)
f.item('it_rv_isle', 6, 54, 'ppup', 2, '물에 잠긴 들판 한가운데 섬에 놓여 있던 꾸러미다.')
f.wild = [('rellor', 42, 45, 15), ('blitzle', 42, 45, 10), ('psyduck', 42, 45, 12), ('marshtomp', 44, 46, 6), ('rabsca', 45, 47, 3)]
f.surfwild = [('barboach', 42, 45, 20), ('tympole', 42, 44, 15), ('palpitoad', 44, 46, 10), ('lombre', 42, 45, 15), ('quagsire', 44, 46, 10),
              ('basculin', 43, 45, 10), ('seismitoad', 46, 47, 3), ('feebas', 40, 44, 3)]
f.fish = f.fish + [('feebas', 40, 44, 6), ('arrokuda', 42, 45, 10)]
f.save()

# --- 강지기의 집 (Route119's house): the nilometer keeper.
h = Map.copy('asdal/rv_house', 'Route119_House', name='강지기의 집')
for x, y in h.src_warps: h.warp(x, y, 'asdal/river', 7)
h.npc('rv_keeper', 6, 4, 'old_man', '강지기', '…', story=True, face='down')   # tells the season (asdal.ts)
h.save()
