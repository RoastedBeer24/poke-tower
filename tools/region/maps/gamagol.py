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
m.npc('gm_man', 14, 10, 'man_2', '아저씨', '사르곤 관장 말이야, 원래 대장장이였어. 청동시티 투발 영감이랑은 망치 들던 시절부터 친구고.\n\n둘이 만나면 누가 불을 더 잘 다루나로 밤새 다퉈. 끝은 늘 수수께끼 대결이지만.', wander=2)
m.npc('gm_girl', 7, 11, 'girl_2', '소녀', '모래바람 너머 바위 속에 무덤이 있대. 옛날 왕이 잠들어 있다나 봐.\n\n그 앞에 비문 읽는 할아버지가 맨날 앉아 계셔. 우리 할머니 말로는 삼십 년째래.', wander=1, later=[('regi:regirock', '바위의 왕이 깨어났다는 거 진짜야? 우와… 비문 할아버지가 엄청 기뻐하셨겠다!')])
m.npc('gm_old', 16, 9, 'old_man', '할아버지', '등대시티 항구에 검은 배가 들어왔다더군. 깃발도 없는 배래.\n\n이 늙은이 평생에, 그런 배가 좋은 소식을 싣고 온 적은 없었어.', face='left', later=[('ch3', '검은 배가 떠났다지. 북쪽으로, 탑 쪽으로.\n\n…그 배에 시더 박사 손녀가 탔다는 말이 있던데. 설마 했네.'), ('ch4', '불의 산이 요즘 통 조용해. 땅속에서 뒤척이던 게 다시 잠든 모양이야.\n\n탑 꼭대기에서 무슨 일이 있었는지는 몰라도, 고맙다고 해야겠지.')])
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
cen.npc('gm_c1', 10, 6, 'hiker', '등산가', '불의 산 오르는 길은 기원단이 막아 놨어. 밤마다 뭘 캐서 수레로 실어 가더라고.\n\n쇳소리가 나는 걸 보면 광석은 아니야. 꼭 오래된 쇠붙이 같은 소리였어.', wander=1, later=[('ch3', '불의 산을 막던 기원단이 하룻밤 새 사라졌어. 장비까지 싹 챙겨서. 등대시티 쪽으로 갔다던데.')])
cen.save()
mart = room('gm_mart', 'LavaridgeTown_Mart', 2, '잿빛 상점')
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '…', story=True, face='right')
mart.save()
herb = room('gm_herb', 'LavaridgeTown_HerbShop', 0, '잿빛 약방')
herb.npc('gm_herbalist', 5, 4, 'old_man', '약방 할아버지', '이 골짜기 약초는 온천물을 먹고 자라서 약효가 세지. 대신 무지하게 쓰다네.\n\n포켓몬이 얼굴을 찌푸려도 먹이게. 낫는 건 확실하니까.', face='down')
herb.save()
house = room('gm_house', 'LavaridgeTown_House', 4, '온천지기의 집')
house.npc('gm_keeper', 3, 4, 'woman_3', '온천지기', '온천물은 불의 산 밑에서 데워져 올라와. 그런데 요 몇 달, 손을 못 댈 만큼 뜨거워졌어.\n\n하늘 거울이 맞춰졌다는 소문이 돌 무렵부터야. …땅 밑에서 뭔가가 뒤척이는 것 같아.', wander=1, later=[('ch4', '물이 다시 알맞게 식었어. 땅 밑에서 뒤척이던 게 잠든 걸까.\n\n…아니면, 깨울 사람이 떠난 걸지도.')])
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
            '후우— 이 열기 속에서 버틸 수 있겠나!', '…불씨가 꺼졌다.', '모래 구멍에 빠지면 아래층이야. 사다리로 올라오면 돼.', face='right', sight=3)
gym.trainer('gf_2', 5, 3, 'girl_3', '지은', '불지기', [('litleo', 36), ('salandit', 37)], 'firebreather',
            '관장님식으로 수수께끼 하나! 「먹이면 자라고, 물을 주면 죽는 것은?」 답은 이기면 알려 줄게!', '뜨거워라…', '답은 불이야. 관장님은 도전자가 오면 꼭 이런 걸 내셔.\n\n대장장이 시절부터 그러셨대. 쇠를 달구는 동안 심심하셨다나.', face='down', sight=3)
gym.trainer('bulmi', 13, 9, 'blaine', '사르곤', '잿빛마을 체육관 관장', [('ninetales', 38), ('torkoal', 38), ('magmortar', 39), ('arcanine', 40)], 'blaine',
            '와하하! 기다렸다, 도전자여! 내가 이 불가마의 주인, 사르곤이다!\n\n수수께끼 하나 내지. 「불에 달구고, 망치로 치고, 물에 식히면 단단해지는 것은?」\n…쇠라고? 반만 맞았다! 답은 트레이너다. 자, 네가 얼마나 달궈졌는지 보자!',
            '…크하하! 정답이다! 잘 벼린 칼날이야. 부러질 줄을 모르는군!',
            '가마 배지는 네 것이다! 이제 네 포켓몬은 더 높은 곳까지 너를 따를 거다.\n\n마지막 문제다. 「남동쪽 모래길에서 길을 잃지 않는 법은?」 답은 바위 그늘! 길목의 산사람에게 내 배지를 보여 줘라.\n\n…그리고 등대시티의 검은 배. 그건 수수께끼가 아니다. 조심해라.', face='down', sight=0, reward=50, skill=3, boss=True, story=True, last='와하하! 마지막 불씨다! 꺼지기 직전의 불이 가장 뜨겁다는 걸 보여 주지!')
gym.save()
gym2 = gym_floor('asdal/gym_fire2', '잿빛마을 체육관 지하')
gym2.trainer('gf_3', 6, 17, 'hiker', '대호', '등산가', [('rolycoly', 36), ('coalossal', 37)], 'hiker',
             '아래층까지 떨어졌군! 운이 없었어!', '…운이 없었던 건 나였나.', '사다리를 잘 골라야 관장님께 닿아. 아무거나 오르면 또 여기야.', face='left', sight=3)
gym2.save()
