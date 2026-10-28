"""등대시티: the old sea port (Emerald's Slateport City, whole): the market, the 바다 박물관, the harbour where the
기원단's black ship comes in, and 아다파's 얼음 체육관 in the old battle tent (inside: Sootopolis gym's snowy lower floor).
North road: 6번 도로. East sea: 7번 수로 (파도타기)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/michuhol', 'SlateportCity', name='등대시티')
m.outdoor = True
m.spawn = (19, 21)
door = {}


def warp(name, x, y, to, at=0, **kw):
    door[name] = len(m.warps)
    m.warp(x, y, to, at, **kw)


warp('center', 19, 19, 'asdal/mc_center')             # 0
warp('mart', 13, 26, 'asdal/mc_mart')                  # 1
m.close(26, 38, '조선소다. 「관계자 외 출입 금지」')
warp('gym', 10, 12, 'asdal/gym_ice')                   # 2
m.close(4, 26, '문이 잠겨 있다. 「포켓몬 애호가 클럽 — 오늘은 쉽니다」')
warp('museum', 30, 26, 'asdal/mc_museum')              # 3
warp('house', 5, 19, 'asdal/mc_house')                 # 4
warp('museum2', 31, 26, 'asdal/mc_museum', 1)          # 5: the museum's second door
warp('harbor', 28, 12, 'asdal/mc_harbor')              # 6
warp('house2', 21, 44, 'asdal/mc_house2')              # 7
for i, y in enumerate((20, 21)): m.warp(39, y, 'asdal/route7', i, dir='left')       # 8, 9: 7번 수로
for i, x in enumerate((17, 18)): m.warp(x, 0, 'asdal/route6', 7 + i, dir='down')      # 10, 11: 6번 도로
for x in (15, 16, 19): m.warp(x, 0, 'asdal/route6', 7 if x < 17 else 8, dir='down')   # 12..14
m.sign(16, 22, '등대시티\n「바다가 처음 열린 곳 — 아스달의 옛 항구」')
m.sign(7, 13, '등대시티 포켓몬 체육관\n관장 아다파 — 「얼음 밑에서도 물은 흐른다」')
m.sign(26, 26, '등대시티 바다 박물관')
m.sign(24, 12, '등대항\n「여객선 · 화물선」')
m.sign(14, 51, '등대시티 모래사장\n「동쪽 바다는 7번 수로입니다. 파도타기로 건너세요」')
m.sign(10, 36, '등대시티 장터\n「바다 건너 온 물건, 무엇이든」')
m.npc('mc_sailor', 23, 33, 'sailor', '뱃사람', '저 검은 배 말이야, 깃발도 없이 들어와서 항구 맨 끝에 대 있어.\n\n밤마다 무언가를 싣고 내려. 상자에서 쇳소리가 나더군.', wander=2)
m.npc('mc_vendor', 6, 33, 'woman_5', '장사꾼', '등대시티 장터에는 없는 게 없지! …아, 오늘은 손님이 없네. 다들 검은 배 때문에 무서워해.', face='right')
m.npc('mc_boy', 21, 22, 'boy_2', '소년', '아다파 관장님은 하루 종일 얼음 위에 앉아 계셔. 할아버지인데도 하나도 안 추우신대.', wander=2)
m.npc('mc_old', 34, 14, 'old_man', '할아버지', '등대시티는 아스달에서 처음으로 바다를 향해 열린 항구라네. 곶 끝의 옛 등대 불빛을 보고 먼 바다의 배들이 찾아왔다지.\n\n…바다를 건너 떠난 사람들은 다시 돌아오지 않았어.', face='down')
m.item('it_mc1', 2, 55, 'ultraball', 3)
m.item('it_mc2', 35, 57, 'won', 5000, '모래사장에 묻혀 있던 지갑이다. 주인을 찾을 길이 없다.')
m.berry('br_mc1', 6, 30, 'oran')
m.berry('br_mc2', 7, 30, 'lum')
m.surfwild = [('tentacool', 36, 39, 30), ('wingull', 36, 39, 20), ('pelipper', 38, 40, 12), ('mantyke', 36, 39, 10), ('lanturn', 38, 40, 8)]
m.fish = [('magikarp', 25, 35, 35), ('tentacool', 34, 38, 25), ('wailmer', 35, 38, 20), ('qwilfish', 36, 39, 15, 'good'), ('sharpedo', 37, 40, 10, 'good'),
          ('dhelmise', 38, 40, 2, 'good')]
m.arena = 'beach'
m.npc('mc_market', 18, 32, 'woman_3', '장터 상인', '…', face='down', story=True)   # 등대시티 장터: bread and fillings (game/sandwich.ts)
m.save()


def room(key, src, back, name, n=2):
    r = Map.copy('asdal/' + key, src, name=name)
    for x, y in r.src_warps[:n]:
        r.warp(x, y, 'asdal/michuhol', door[back])
    for x, y in r.src_warps[n:]:
        r.close(x, y, '위층은 지금 닫혀 있다.')
    return r


cen = room('mc_center', 'SlateportCity_PokemonCenter_1F', 'center', '등대시티 포켓몬센터')
cen.npc('nurse', 7, 2, 'nurse', '간호순', '…', story=True)
cen.npc('mc_c1', 2, 5, 'gentleman', '신사', '얼음 체육관은 바닥이 미끄럽지 않아. 눈이 쌓여 있거든. 오히려 추위가 문제지.', wander=1)
cen.save()
mart = room('mc_mart', 'SlateportCity_Mart', 'mart', '등대시티 상점')
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '…', story=True, face='right')
mart.save()
mus = room('mc_museum', 'SlateportCity_OceanicMuseum_1F', 'museum', '등대시티 바다 박물관')
mus.npc('mc_curator', 10, 4, 'scientist_1', '학예사', '이 박물관에는 바다에서 건진 유물이 있어요.\n\n저 푸른 풍뎅이 부적은 등대시티 앞바다에 가라앉은 옛 배에서 나왔죠. 바다 건너 모래강 사람들이 만든 거예요. 그 먼 곳의 배가 왜 아스달 바다에 있었을까요?\n\n섬 동굴 벽에도 옛 글자가 있다던데… 읽을 수 있는 사람이 없대요.\n\n그 배에서 나온 점토 조각에도 같은 글자가 짝지어 적혀 있었어요. 연구는 끝났으니 가져가세요.', glyph=6, face='down')
mus.npc('mc_m1', 4, 6, 'woman_1', '관람객', '옛날 사람들은 얼음의 왕이 바다 밑 동굴에서 잠든다고 믿었대요. 소리를 내면 깨지 않는다나요.', wander=1)
mus.save()
house = room('mc_house', 'SlateportCity_NameRatersHouse', 'house', '바닷가 집')
house.npc('mc_h1', 3, 3, 'old_woman', '할머니', '우리 영감은 평생 배를 탔지. 바다 동쪽 섬에 들어갔다가 이상한 걸 봤대. 벽에 새겨진 글자를 읽고, 꼼짝 않고 기다렸더니 벽이 열렸다나.\n\n…겁이 나서 도망쳐 나왔다더구먼.', face='down')
house.save()
house2 = room('mc_house2', 'SlateportCity_House', 'house2', '어부의 집')
house2.npc('mc_h2', 4, 4, 'fisherman', '어부', '요즘 바다가 이상해. 비가 오면 처음 보는 포켓몬이 물 위로 올라온다니까.', wander=1)
house2.save()

# --- 등대시티 체육관: in the old battle tent; inside, Sootopolis gym's snowy lower floor (three rooms joined by ice).
gym = Map.copy('asdal/gym_ice', 'SootopolisCity_Gym_B1F', name='등대시티 체육관')
gym.warp(11, 22, 'asdal/michuhol', door['gym'])
gym.trainer('gi_1', 7, 17, 'beauty', '서윤', '스키어', [('snorunt', 40), ('cetoddle', 41)], 'beauty',
            '눈 위에서는 내가 더 빨라!', '…넘어졌어.', '관장님은 맨 위 방에 계셔. 얼음 다리를 건너야 해.', face='right', sight=3)
gym.trainer('gi_2', 12, 13, 'black_belt', '진혁', '태권왕', [('crabominable', 41), ('beartic', 41)], 'black_belt_m',
            '추위 속에서 단련한 주먹을 받아라!', '손이 얼었다…', '아다파 관장님은 이 도시에서 제일 오래 사신 분이야.', face='left', sight=3)
gym.trainer('gi_3', 5, 8, 'lass', '하윤', '짧은 치마', [('vanillish', 41), ('frosmoth', 42)], 'school_kid_f',
            '여기까지 왔으면 꽤 하는구나!', '녹아 버렸어…', '관장님은 말수가 적으셔. 대신 전부 보고 계시지.', face='right', sight=3)
gym.trainer('seori', 8, 6, 'pryce', '아다파', '등대시티 체육관 관장', [('dewgong', 42), ('piloswine', 42), ('froslass', 43), ('mamoswine', 44)], 'pryce',
            '…얼음은 차갑다고들 하지. 하지만 얼음 밑에서도 물은 흐른다네. 겉으로 멈춘 것처럼 보여도.\n\n늙은이도 마찬가지야. 자, 보여 주게. 네 안에서 무엇이 흐르고 있는지.',
            '…녹았군. 오랜만이야, 이렇게 따뜻한 건.',
            '서리 배지다. 받아 두게.\n\n…항구에 검은 배가 들어와 있네. 저들의 두목이 직접 왔어. 자네를 기다리는 것 같더군.\n\n리라라는 아이도 함께 있었네. 시더 박사의 손녀 말이야.', face='down', sight=0, reward=55, skill=3, boss=True, story=True, last='…얼음 밑의 물이 마지막으로 흐른다.')
gym.arena = 'ice_cave'
gym.save()

# --- 항구: the black ship. After 아다파's badge, 아누 guards it; beaten, 마르두크 (the 기원단's head, id chiu) shows himself.
har = Map.copy('asdal/mc_harbor', 'SlateportCity_Harbor', name='등대항')
for x, y in har.src_warps[:2]: har.warp(x, y, 'asdal/michuhol', door['harbor'])
# (its other two warps lead off the map to the ships: left out)
har.trainer('anu2', 12, 11, 'archer', '아누', '기원단 간부', [('honchkrow', 41), ('houndoom', 42), ('weezing', 42), ('drapion', 43)], 'archer',
            '…또 너인가. 별빛숲 이후로 꽤 멀리 왔군.\n\n두목님께서 너를 보고 싶어 하신다. 하지만 그 전에, 내 체면은 지키게 해 다오.', '…두목님. 이 아이입니다.',
            '…', face='down', sight=3, reward=40, skill=3, boss=True, when='badge:ice', unless='t:anu2', story=True)
har.npc('chiu', 14, 11, 'giovanni', '마르두크', '…', when='badge:ice', unless='ch3', story=True, face='down')
har.npc('hanui_har', 15, 11, 'lyra', '리라', '…', when='badge:ice', unless='ch3', story=True, face='down')
har.npc('anu_sea', 12, 11, 'archer', '아누', '…에레시키갈이 모두 흩어지라 했다더군. 나는 그 전에 떠났다.\n\n두목님이 무엇을 잃었는지 나는 알고 있었다. 이 앞바다에 그분의 마을이 있었지. 해일이 하룻밤에 삼켰다.\n\n알면서도 말리지 못했다. …가끔 여기 와서 바다를 본다. 그분이 보던 바다를.', when='giwon', story=True, face='down')
har.npc('mc_dock', 8, 11, 'sailor', '항구 관리인', '저 검은 배가 들어온 뒤로 다른 배들이 다 피해 가. 기분 나쁜 배야.', face='right')
har.save()
