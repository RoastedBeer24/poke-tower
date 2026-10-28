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
    # The top rows and the south path become the mountain the plain ends in (cells from the bottom rows).
    for y in range(2):
        for x in range(W):
            m.cells[y * W + x] = m.cells[(136 - Y0 + y) * W + (x - 8 if 15 <= x <= 21 else x)]
    for y in range(H - 6, H):
        for x in range(15, 22):
            m.cells[y * W + x] = m.cells[y * W + x - 8]
    m.mend([(x, y) for y in range(0, 4) for x in range(W)] + [(x, y) for y in range(H - 8, H) for x in range(13, 24)])
    return m


def paint(m, cells, src):
    """Cover cells with the metatile at src and give the new edge real pieces: the cells round it are solved as a
    small constraint problem over which metatiles sit side by side in Emerald's maps (shore pieces from every map
    on the General tileset)."""
    H, V, coll = neighbours(m.tilesets, wide=True)
    v = m.cells[src[1] * m.w + src[0]]
    cells = set(cells)
    for x, y in cells:
        m.cells[y * m.w + x] = v
    inside = lambda x, y: 0 <= x < m.w and 0 <= y < m.h
    near = lambda x, y: [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if inside(x + dx, y + dy)]
    ring = {c for x, y in cells for c in near(x, y)} - cells
    g = lambda c: m.cells[c[1] * m.w + c[0]] & 0x3FF
    # The land just outside the ring becomes short grass, which the shore pieces are drawn to meet.
    for c in {d for r in ring for d in near(*r)} - ring - cells:
        if g(c) == 21:
            m.cells[c[1] * m.w + c[0]] = 1 | coll[1]
    DIRS = ((1, 0, H, False), (-1, 0, H, True), (0, 1, V, False), (0, -1, V, True))
    ok = lambda t, u, P, rev: ((u, t) if rev else (t, u)) in P
    W0 = v & 0x3FF
    touches = lambda t, u: (t, u) in H or (u, t) in H or (t, u) in V or (u, t) in V
    tiles = [t for t in coll if t in (1, W0) or (touches(t, W0) and touches(t, 1) and t not in (8, 69))]   # shore pieces only (8, 69: a roof, a dock rail)
    D = {}
    for c in ring:
        D[c] = {t for t in tiles if all(ok(t, g((c[0] + dx, c[1] + dy)), P, rev) for dx, dy, P, rev in DIRS
                                        if inside(c[0] + dx, c[1] + dy) and (c[0] + dx, c[1] + dy) not in ring)}

    def settle():
        changed = True
        while changed:
            changed = False
            for c in ring:
                for dx, dy, P, rev in DIRS:
                    n = (c[0] + dx, c[1] + dy)
                    if n in ring and D[c] and D[n]:   # a cell nothing fits stays out of it
                        keep = {t for t in D[c] if any(ok(t, u, P, rev) for u in D[n])}
                        if keep != D[c]:
                            D[c], changed = keep, True
    print(f'  {m.key}: {sum(1 for c in ring if not D[c])} edge cells fit nothing before solving')
    settle()
    for c in sorted(ring, key=lambda c: (len(D[c]), c)):
        if len(D[c]) > 1:
            D[c] = {min(D[c], key=lambda t: (t == 1, t))}   # an edge piece rather than plain grass where both fit
            settle()
    bad = 0
    for c in ring:
        if D[c]:
            t = next(iter(D[c]))
            m.cells[c[1] * m.w + c[0]] = t | coll[t]
        else:
            bad += 1
    print(f'  {m.key}: shore {len(ring) - bad}/{len(ring)} cells solved')
    if os.environ.get('SHOREDBG'): print(sorted((c, g(c)) for c in ring))


def people(m):
    m.spawn = (37, 48)
    for i, y in enumerate(range(45, 52)): m.warp(39, y, 'asdal/route6', 11 + min(i * 6 // 7, 5), dir='left')   # 0..6: 6번 도로
    m.warp(33, 33, 'asdal/rv_house', 0)                                                                     # 7: 강지기의 집
    m.npc('rv_farmer', 27, 44, 'man_3', '농부', '강물이 넘치는 주에는 저 들판이 다 바다가 돼. 물이 빠지면 검은 흙이 남지. 그 흙이 우리를 먹여 살려.\n\n넘치는 주와 마른 주가 한 주씩 번갈아 와. 강지기 할아버지가 날짜를 정확히 알지.', face='left')
    m.npc('rv_girl', 31, 26, 'girl_2', '소녀', '물이 불어나면 물가 포켓몬들이 들판까지 올라와. 마른 주에는 호수 가운데 모래톱이 드러나고!', wander=1)
    m.trainer('rv_fish1', 13, 31, 'fisherman', '나일', '낚시꾼', [('whiscash', 44), ('basculin', 44), ('barraskewda', 45)], 'fisherman',
              '쉿, 고기가 놀라잖아!', '오늘은 입질이 없겠군…', '강물이 넘칠 때는 평소에 못 보던 녀석들이 걸려. 비늘이 고운 녀석도.', face='right', sight=3)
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
paint(f, flood, WATER)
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
