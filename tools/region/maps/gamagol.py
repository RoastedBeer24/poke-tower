"""잿빛마을: the hot-spring village at the foot of the fire mountain (Emerald's Lavaridge Town, whole). 사르곤's 불꽃 체육관
(Lavaridge's gym), the 온천,
a herb shop. East road: 6번 도로."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import json
from mapkit import Map
from render import fetch

m = Map.copy('asdal/gamagol', 'LavaridgeTown', name='잿빛마을')
m.outdoor = True
m.spawn = (9, 8)
# Lavaridge's doors in its order: herb shop, gym, mart, center; the house; the center's back door (closed).
m.warp(12, 15, 'asdal/gm_herb', 0)       # 0
m.warp(5, 15, 'asdal/gym_fire', 0)       # 1
m.warp(15, 5, 'asdal/gm_mart', 0)        # 2
m.warp(9, 6, 'asdal/gm_center', 0)       # 3
m.warp(16, 15, 'asdal/gm_house', 0)      # 4
m.close(9, 2, '온천 관리소로 들어가는 쪽문이다. 잠겨 있다.')
for i, y in enumerate(range(7, 14)): m.warp(19, y, 'asdal/route6', 3 + i % 2, dir='left')   # 5..11: 6번 도로
m.sign(13, 8, '잿빛마을\n「불의 산 아래, 땅이 데운 물이 솟는 마을」')
m.sign(7, 15, '잿빛마을 포켓몬 체육관\n관장 사르곤 — 「쇠를 녹이는 불, 사람을 단련하는 불」')
m.sign(14, 16, '잿빛 약방\n「온천물을 먹고 자란 약초」')
m.npc('gm_spring', 3, 9, 'old_woman', '온천 할머니', '…', story=True, face='right')
m.npc('gm_man', 14, 10, 'man_2', '아저씨', '사르곤 관장은 원래 대장장이였어. 청동시티의 투발 장인과는 오랜 친구라더군.\n\n불을 다루는 솜씨는 그쪽이 한 수 위라나.', wander=2)
m.npc('gm_girl', 7, 11, 'girl_2', '소녀', '모래바람 너머 바위 속에 무덤이 있대. 옛날 왕이 잠들어 있다나.\n\n그 앞에 비문을 연구하는 할아버지가 늘 계셔.', wander=1, later=[('regi:regirock', '바위의 왕이 깨어났다는 게 정말이야? 우와… 나도 보고 싶었는데!')])
m.npc('gm_old', 16, 9, 'old_man', '할아버지', '요즘 바다 쪽 등대시티에 검은 배가 드나든다더군. 기원단 두목이 직접 왔다는 소문도 있고.', face='left', later=[('ch3', '등대시티에 왔던 검은 배는 떠났다더군. 북쪽으로. …탑 쪽이야.'), ('ch4', '불의 산이 요즘 조용해. 땅속에서 뒤척이던 게 잠든 모양이야.')])
m.item('it_gm1', 2, 11, 'fullheal', 3)
m.berry('br_gm1', 2, 16, 'rawst')
m.berry('br_gm2', 3, 16, 'cheri')
m.save()


def room(key, src, back, name):
    r = Map.copy('asdal/' + key, src, name=name)
    for x, y in r.src_warps[:2]:
        r.warp(x, y, 'asdal/gamagol', back)
    for x, y in r.src_warps[2:]:
        r.close(x, y, '위층은 쓰지 않는 방이다.')
    return r


cen = room('gm_center', 'LavaridgeTown_PokemonCenter_1F', 3, '잿빛마을 포켓몬센터')
cen.npc('nurse', 7, 2, 'nurse', '간호순', '…', story=True)
cen.npc('gm_c1', 10, 6, 'hiker', '등산가', '불의 산은 지금 기원단이 막아 두었어. 무언가를 캐 가는 모양이야.', wander=1)
cen.save()
mart = room('gm_mart', 'LavaridgeTown_Mart', 2, '잿빛 상점')
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '…', story=True, face='right')
mart.save()
herb = room('gm_herb', 'LavaridgeTown_HerbShop', 0, '잿빛 약방')
herb.npc('gm_herbalist', 5, 4, 'old_man', '약방 할아버지', '이 골짜기의 약초는 온천물을 먹고 자라 약효가 세지. 쓰긴 해도 몸에는 좋다네.\n\n자네 포켓몬이 쓴 약을 먹으면 싫어하겠지만… 그래도 낫는 건 확실하지.', face='down')
herb.save()
house = room('gm_house', 'LavaridgeTown_House', 4, '온천지기의 집')
house.npc('gm_keeper', 3, 4, 'woman_3', '온천지기', '온천의 물은 불의 산 아래에서 데워져 올라와. 하늘 거울이 깨어난 뒤로 물이 더 뜨거워졌어.\n\n…무언가가 땅 밑에서 뒤척이는 것 같아.', wander=1)
house.save()

# --- 잿빛마을 체육관: Lavaridge's gym. Holes in the sand drop you to the floor below; ladders climb back. Its warps are
# Emerald's own (each floor's warp k leads to the other floor's warp listed in map.json); you come out beside the
# hole or ladder you arrive at (its `dir`: a free tile next to it).
FLOORS = {'asdal/gym_fire': 'LavaridgeTown_Gym_1F', 'asdal/gym_fire2': 'LavaridgeTown_Gym_B1F'}


def gym_floor(key, name):
    g = Map.copy(key, FLOORS[key], name=name)
    other = next(k for k in FLOORS if k != key)
    events = json.load(open(fetch(f'data/maps/{FLOORS[key]}/map.json')))['warp_events']
    holes = {(w['x'], w['y']) for w in events}
    free = lambda x, y: 0 <= x < g.w and 0 <= y < g.h and (x, y) not in holes and not (g.cells[y * g.w + x] >> 10) & 3
    for w in events:
        x, y = w['x'], w['y']
        if w['dest_map'] == 'MAP_LAVARIDGE_TOWN':
            g.warp(x, y, 'asdal/gamagol', 1)
            continue
        d = next(d for d, (dx, dy) in (('down', (0, 1)), ('right', (1, 0)), ('left', (-1, 0)), ('up', (0, -1))) if free(x + dx, y + dy))
        g.warp(x, y, other, int(w['dest_warp_id']), dir=d)
    g.arena = 'volcano'
    return g


gym = gym_floor('asdal/gym_fire', '잿빛마을 체육관')
gym.trainer('gf_1', 3, 13, 'black_belt', '용수', '불지기', [('slugma', 36), ('torkoal', 37)], 'firebreather',
            '이 열기를 견딜 수 있겠나!', '…불씨가 꺼졌다.', '모래 구멍에 빠지면 아래층이야. 사다리로 올라오면 돼.', face='right', sight=3)
gym.trainer('gf_2', 5, 3, 'girl_3', '지은', '불지기', [('litleo', 36), ('salandit', 37)], 'firebreather',
            '관장님까지는 한참 남았어!', '뜨거워라…', '관장님은 대장장이셨대. 불로 쇠를 단련하듯 사람을 단련하신다나.', face='down', sight=3)
gym.trainer('bulmi', 13, 9, 'blaine', '사르곤', '잿빛마을 체육관 관장', [('ninetales', 38), ('torkoal', 38), ('magmortar', 39), ('arcanine', 40)], 'blaine',
            '쇠는 불에 달궈지고, 망치에 맞고, 물에 식으며 단단해진다. 사람도 다르지 않지.\n\n…네가 지나온 길이 너를 얼마나 달궜는지 보자.',
            '…흠. 잘 벼린 칼날이군. 쉽게 부러지지 않겠어.',
            '가마 배지를 받아라. 이제 네 포켓몬들은 더 높은 곳까지 너를 따른다.\n\n…남동쪽 모래길은 바위 그늘을 따라가면 안전하다. 길목의 산사람에게 내 배지를 보여 주게.\n\n그리고 등대시티에 가거든 조심해라. 검은 배가 들어왔다더군.', face='down', sight=0, reward=50, skill=3, boss=True, story=True, last='불꽃은 꺼지기 직전에 가장 밝게 타오르지!')
gym.save()
gym2 = gym_floor('asdal/gym_fire2', '잿빛마을 체육관 지하')
gym2.trainer('gf_3', 6, 17, 'hiker', '대호', '등산가', [('rolycoly', 36), ('coalossal', 37)], 'hiker',
             '아래층까지 떨어졌군! 운이 없었어!', '…내가 운이 없었나.', '사다리를 잘 골라야 관장님께 닿아.', face='left', sight=3)
gym2.save()
