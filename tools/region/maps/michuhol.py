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
# 8, 9: 7번 수로, off the water north of the harbour (you surf out from the quay there); the sea further south is
# shut in by the reef and cliffs (tests/storyPlaythrough.test.ts).
for i, y in enumerate((10, 11)): m.warp(39, y, 'asdal/route7', i, dir='left')
for i, x in enumerate((17, 18)): m.warp(x, 0, 'asdal/route6', 7 + i, dir='down')      # 10, 11: 6번 도로
for x in (15, 16, 19): m.warp(x, 0, 'asdal/route6', 7 if x < 17 else 8, dir='down')   # 12..14
m.sign(16, 22, '등대시티\n「바다가 처음 열린 곳 — 아스달의 옛 항구」')
m.sign(7, 13, '등대시티 포켓몬 체육관\n관장 아다파 — 「얼음 밑에서도 물은 흐른다」')
m.sign(26, 26, '등대시티 바다 박물관')
m.sign(24, 12, '등대항\n「여객선 · 화물선」')
m.sign(14, 51, '등대시티 모래사장\n「동쪽 바다는 7번 수로입니다. 파도타기로 건너세요」')
m.sign(10, 36, '등대시티 장터\n「바다 건너 온 물건, 무엇이든」')
m.npc('mc_sailor', 23, 33, 'sailor', '뱃사람', '저 검은 배 말이야, 깃발도 없이 들어와서 항구 맨 끝에 붙어 있어.\n\n밤마다 뭘 싣고 내리는데, 상자에서 쇳소리가 나. 뱃일 오래 했지만 저런 짐은 본 적이 없어.', wander=2,
         later=[('ch3', '검은 배가 떠났어. 뱃머리를 북쪽으로 돌리더군.\n\n바다에서 북쪽이면… 첨탑시티 쪽인데. 거기엔 탑밖에 없잖아.')])
m.npc('mc_vendor', 6, 33, 'woman_5', '장사꾼', '등대시티 장터에는 없는 게 없지! …없는 건 손님뿐이야. 다들 검은 배 때문에 집 밖에 안 나와.', face='right',
         later=[('ch3', '검은 배가 떠나니까 손님이 돌아왔어! 자, 구경하고 가. 오늘은 덤도 줄게!')])
m.npc('mc_boy', 21, 22, 'boy_2', '소년', '아다파 관장님은 하루 종일 얼음 위에 앉아 계셔. 낚싯대도 없이 얼음 구멍만 보고 계신다니까.\n\n엄마는 관장님이 뭘 기다리시는 거래. 뭘 기다리시는 걸까?', wander=2)
m.npc('mc_old', 34, 14, 'old_man', '할아버지', '등대시티는 아스달에서 처음으로 바다를 향해 열린 항구라네. 곶 끝 옛 등대의 불빛을 보고 먼 바다의 배들이 찾아왔다지.\n\n…바다를 건너 떠난 사람들은 다시 돌아오지 않았어. 바다는 주는 만큼 가져가는 법이야.', face='down',
       later=[('nabu', '그 해일 이야기를 묻는 건가? …저 곶 너머에 작은 어촌이 있었지. 오래전 어느 밤, 마을이 통째로 바다에 잠겼어.\n\n살아남은 건 사내아이 하나였다던데. 그 뒤로 그 아이를 본 사람은 없다네.')])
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
cen.npc('mc_c1', 2, 5, 'gentleman', '신사', '얼음 체육관이라 미끄러울 줄 알았지? 눈이 쌓여서 그렇지도 않다네. 문제는 추위야.\n\n따뜻한 옷은 챙겼나? 포켓몬도 추위를 타는 녀석이 있다네.', wander=1)
cen.save()
mart = room('mc_mart', 'SlateportCity_Mart', 'mart', '등대시티 상점')
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '…', story=True, face='right')
mart.save()
mus = room('mc_museum', 'SlateportCity_OceanicMuseum_1F', 'museum', '등대시티 바다 박물관')
mus.npc('mc_curator', 10, 4, 'scientist_1', '학예사', '저 푸른 풍뎅이 부적, 보이세요? 앞바다에 가라앉은 옛 배에서 건진 거예요. 바다 건너 모래강 사람들의 물건이죠.\n\n그 먼 곳의 배가 왜 여기까지 왔을까요? 같은 배에서 나온 점토 조각에는 옛 글자와 그 소리가 짝지어 적혀 있었어요. 동쪽 섬 동굴 벽의 글자와 같은 거래요.\n\n연구는 다 끝났으니, 이건 읽어 줄 분이 가져가세요.', glyph=6, face='down',
        later=[('glyph:6', '풍뎅이는 모래강에서 다시 떠오르는 해를 뜻했대요.\n\n그 배에 탄 사람들은 무엇을 다시 떠오르게 하고 싶었을까요.'),
               ('ujet', '우제트… 그 배를 타고 온 사람들의 후손이었군요.\n\n부적의 풍뎅이 옆에 새겨진 눈 문양이 이제야 이해가 돼요. 지켜보는 눈이었어요.')])
mus.npc('mc_m1', 4, 6, 'woman_1', '관람객', '옛사람들은 얼음의 왕이 바다 위 작은 섬의 동굴에서 잠든다고 믿었대요.\n\n시끄러운 사람한테는 절대 문을 안 열어 준다나요.', wander=1,
        later=[('regi:regice', '얼음의 왕을 정말 만났어요? …조용히 기다리는 사람한테만 열린다는 게 사실이었구나.')])
mus.save()
house = room('mc_house', 'SlateportCity_NameRatersHouse', 'house', '바닷가 집')
house.npc('mc_h1', 3, 3, 'old_woman', '할머니', '우리 영감은 평생 배를 탔지. 한번은 동쪽 바다 작은 섬의 동굴에 들어갔는데, 벽에 글자가 있더래.\n\n그걸 읽고 꼼짝 않고 서 있었더니, 글쎄 벽이 열리더라는 거야. …무서워서 그 길로 도망쳐 나왔다더구먼. 겁쟁이 영감 같으니.', face='down',
         later=[('regi:regice', '영감 말이 참말이었구먼. …살아 있었으면 동네방네 자랑했을 텐데.')])
house.save()
house2 = room('mc_house2', 'SlateportCity_House', 'house2', '어부의 집')
house2.npc('mc_h2', 4, 4, 'fisherman', '어부', '요즘 바다가 이상해. 비만 오면 처음 보는 포켓몬이 물 위로 올라와.\n\n사십 년 그물을 던졌는데 이런 건 처음이야.', wander=1,
           later=[('ch4', '탑에서 빛이 쏟아진 그 밤부터 바다 냄새가 달라졌어. 더 짜고, 더 오래된 냄새야.\n\n…늙은이 기분 탓이겠지.')])
house2.save()

# --- 등대시티 체육관: in the old battle tent; inside, Sootopolis gym's snowy lower floor (three rooms joined by ice).
gym = Map.copy('asdal/gym_ice', 'SootopolisCity_Gym_B1F', name='등대시티 체육관')
gym.warp(11, 22, 'asdal/michuhol', door['gym'], dir='left')   # the tile above the stairs is a dead end: come in beside them
gym.trainer('gi_1', 7, 17, 'beauty', '서윤', '스키어', [('snorunt', 40), ('cetoddle', 41)], 'beauty',
            '눈 위에서는 내가 더 빨라!', '…넘어졌어.', '관장님은 맨 위 방에 계셔. 얼음 다리를 건너야 해.', face='right', sight=3)
gym.trainer('gi_2', 12, 13, 'black_belt', '진혁', '태권왕', [('crabominable', 41), ('beartic', 41)], 'black_belt_m',
            '추위 속에서 단련한 주먹을 받아라!', '손이 얼었다…', '아다파 관장님은 이 도시에서 제일 오래 사신 분이야. 등대가 처음 불을 켜던 날도 기억하신대.', face='left', sight=3)
gym.trainer('gi_3', 5, 8, 'lass', '하윤', '짧은 치마', [('vanillish', 41), ('frosmoth', 42)], 'school_kid_f',
            '여기까지 왔으면 꽤 하는구나!', '녹아 버렸어…', '관장님은 말수가 적으셔. 대신 전부 보고 계시지.', face='right', sight=3)
gym.trainer('seori', 8, 6, 'pryce', '아다파', '등대시티 체육관 관장', [('dewgong', 42), ('piloswine', 42), ('froslass', 43), ('mamoswine', 44)], 'pryce',
            '…왔구먼. 얼음은 차갑다고들 하지요. 허나 그 밑에서도 물은 흐릅니다. 멈춘 것처럼 보여도.\n\n…늙은이도 그렇다네. 이 나이가 되면 다들 내가 멈췄다고 여기지.\n\n자, 보여 주시게. 자네 안에서는 무엇이 흐르는지.',
            '…허허. 녹았구먼. 이렇게 따뜻한 건 참 오랜만이야.',
            '서리 배지일세. 받아 두시게.\n\n…항구에 검은 배가 들어와 있어요. 그 배의 주인은 바다를 오래 바라보는 사람이더군. 나처럼. …무언가를 잃은 사람의 눈이었네.\n\n시더 박사의 손녀도 그 곁에 있었어요. 물은 한번 흐르기 시작하면 쉽게 멈추지 않지요. 어서 가 보시게.', face='down', sight=0, reward=55, skill=3, boss=True, story=True, last='…자, 마지막이다. 얼음 밑의 물은 끝까지 흐른다네.')
gym.arena = 'ice_cave'
gym.save()

# --- 항구: the black ship. After 아다파's badge, 아누 guards it; beaten, 마르두크 (the 기원단's head, id chiu) shows himself.
har = Map.copy('asdal/mc_harbor', 'SlateportCity_Harbor', name='등대항')
for x, y in har.src_warps[:2]: har.warp(x, y, 'asdal/michuhol', door['harbor'])
# (its other two warps lead off the map to the ships: left out)
har.trainer('anu2', 12, 11, 'archer', '아누', '기원단 간부', [('honchkrow', 41), ('houndoom', 42), ('weezing', 42), ('drapion', 43)], 'archer',
            '멈춰라. …별빛숲 이후로 꽤 멀리 왔군.\n\n두목님께서 너를 만나시겠다고 하셨다. 그 전에 확인하라는 명령이다. 그분 앞에 설 자격이 있는지.', '…두목님. 이 아이입니다.',
            '…', face='down', sight=3, reward=40, skill=3, boss=True, when='badge:ice', unless='t:anu2', story=True)
har.npc('chiu', 14, 11, 'giovanni', '마르두크', '…', when='badge:ice', unless='ch3', story=True, face='down')
har.npc('hanui_har', 15, 11, 'lyra', '리라', '…', when='badge:ice', unless='ch3', story=True, face='down')
har.npc('anu_sea', 12, 11, 'archer', '아누', '…기원단은 흩어졌다고 들었다. 나는 그보다 먼저 떠났지. 명령을 내릴 분이 안 계시니까.\n\n두목님이 무엇을 잃었는지 나는 알고 있었다. 저 곶 너머에 그분의 마을이 있었다. 해일이 하룻밤에 삼켰지.\n\n알면서 말리지 않았다. 그게 충성이라 믿었다. …지금은 가끔 여기 와서 바다를 본다. 그분이 보던 바다를.', when='giwon', story=True, face='down',
        later=[('ch5', '…두목님이 돌아오셨다. 아무 말 없이 내 옆에 서서 한참 바다를 보시더군. 그러고는 한마디 하셨다.\n\n「배를 고쳐야겠다. 고기잡이배로.」\n\n…명령이 생겼다.')])
har.npc('marduk_sea', 13, 11, 'giovanni', '마르두크', '…이 바다는 내 마을을 삼켰다. 그래도 나는 이 바다를 보며 자랐다.\n\n기억하는 사람으로 살겠다. 그 마을도, 그 저녁도.\n\n…꿈꾸는 아이야. 아니, 이제는 꿈에서 깬 아이로군. 고맙다.', when='ch5', story=True, face='down')
har.npc('mc_dock', 8, 11, 'sailor', '항구 관리인', '저 검은 배가 들어온 뒤로 다른 배들은 다 먼바다에 닻을 내려. 저 배 근처엔 갈매기도 안 앉아.', face='right',
        later=[('ch3', '검은 배가 떠나고 항구가 다시 시끄러워졌어. 그래, 이게 항구지.')])
har.save()
