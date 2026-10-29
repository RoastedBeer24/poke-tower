"""청동시티: a market town of smiths and stonemasons. The bronze museum (a stepped hall) keeps the 청동거울;
세미라's rock gym. East road -> 2번 도로, north gate -> 별빛숲."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

# Emerald's Rustboro City, whole: the stone hall (Devon Corporation) is the museum, the school and flats stand closed.
m = Map.copy('asdal/cheongdong', 'RustboroCity', name='청동시티')
m.outdoor = True
# The south road (to Route 104 in the game) is a fenced wood here: the fence and trees of the south-east yard, moved over.
for dx in range(10):
    for dy in range(6):
        m.cells[(54 + dy) * m.w + 11 + dx] = m.cells[(54 + dy) * m.w + 22 + dx]
m.cells[54 * m.w + 20] = m.cells[54 * m.w + 19]   # the fence runs on unbroken
for y in range(49, 54):   # the path that led out of town now stops at the square
    for x in (15, 16): m.cells[y * m.w + x] = m.cells[y * m.w + 14]
m.spawn = (16, 40)
m.warp(11, 15, 'asdal/museum', 0); m.warp(12, 15, 'asdal/museum', 1)    # 0, 1 (two doors)
m.warp(27, 19, 'asdal/gym_rock', 0)                                     # 2
m.warp(16, 38, 'asdal/cd_center', 0)                                    # 3
m.warp(16, 45, 'asdal/cd_mart', 0)                                      # 4
m.warp(33, 19, 'asdal/cd_house', 0)                                     # 5
for i, y in enumerate((8, 9, 10, 11)): m.warp(39, y, 'asdal/route2', 4 + i, dir='left')     # 6..9 east road
for i, x in enumerate((19, 20, 21, 22)): m.warp(x, 0, 'asdal/forest', i, dir='down')        # 10..13 north gate
m.warp(30, 28, 'asdal/smithy', 0)                                       # 14
m.warp(39, 12, 'asdal/route2', 7, dir='left')                           # 15
m.warp(23, 0, 'asdal/forest', 3, dir='down')                            # 16
m.close(13, 30, '「청동 공방 숙소」\n장인들이 묵는 숙소다. 문이 잠겨 있다.')
m.close(27, 34, '청동 서당\n「방학 중입니다」')
m.close(9, 38, '문이 잠겨 있다. 주인은 숲에 나무를 하러 갔다고 한다.')
m.close(5, 51, '「돌다리 연립」\n입주자 외 출입 금지')
m.close(26, 46, '문이 잠겨 있다.')
m.sign(23, 19, '청동시티 포켓몬 체육관\n관장 세미라 — 「꺾이지 않는 돌」')
m.sign(17, 20, '청동 박물관\n「아스달의 옛 글」 특별전 — 하늘 거울을 공개합니다.')
m.sign(19, 49, '청동시티\n「쇠와 돌의 고을」')
m.sign(30, 8, '↑ 별빛숲   → 2번 도로 · 첨탑시티')
m.sign(25, 35, '청동 서당\n「돌을 다루기 전에 마음을 다듬어라」')
m.sign(12, 38, '나무꾼의 집')
m.npc('cd_woman', 20, 24, 'woman_4', '아주머니', '박물관에 청동거울이 들어온 뒤로 청동 목걸이를 건 사람들이 자꾸 기웃거려. 아무리 봐도 구경꾼은 아니야.', wander=2, later=[('anu', '거울 반쪽이 돌아왔다며? 다들 네 덕분이라더라!'), ('ch2', '거울이 하나가 됐대. 박물관 관장님이 밤새 우셨다지 뭐니.'), ('ch4', '청동 목걸이를 건 사람들이 요즘 통 안 보여. 두목이 사라졌다는 소문이 있던데… 정말이니?')])
# North gate: closed until you hold the first badge. The north road is five tiles wide: the watch stands across all of it.
m.npc('cd_gate', 21, 1, 'man_4', '성문지기', '이 너머는 별빛숲이오. 배지 하나 없는 트레이너는 들일 수 없소.\n\n먼저 세미라 관장에게 인정받고 오시오.', unless='badge:rock', face='down')
m.npc('cd_gate2', 22, 1, 'man_4', '성문지기', '배지가 없으면 못 지나가오. 규칙이오.', unless='badge:rock', face='down')
m.npc('cd_gate3', 19, 1, 'black_belt', '파수꾼', '숲에는 사나운 포켓몬이 많소. 배지 하나쯤은 있어야 버틸 거요.', unless='badge:rock', face='down')
m.npc('cd_gate4', 20, 1, 'black_belt', '파수꾼', '세미라 관장의 체육관은 이 길을 따라 내려가면 보이오.', unless='badge:rock', face='down')
m.npc('cd_gate5', 23, 1, 'man_4', '성문지기', '…배지를 보여 주시오. 없다고? 그럼 돌아가시오.', unless='badge:rock', face='down')
m.npc('cd_grunt', 14, 17, 'giwon_m', '청동 목걸이의 사내', '…거울은 처음부터 우리 것이었다. 원래 자리로 돌려보내는 것뿐이다.\n\n…어, 이건 말하면 안 되는 거였나?', when='theft', unless='anu', face='left')
# Item balls off the beaten path.
m.item('it_cd1', 37, 7, 'won', 1500, '돌 틈에 끼어 있던 엽전 꾸러미다. 지금도 쓸 수 있을까?')
m.item('it_cd2', 3, 52, 'potion', 1)
# Berry trees in the garden by the smithy.
m.berry('br_cd1', 34, 27, 'cheri')
m.berry('br_cd2', 35, 27, 'rawst')
# Mining spots (곡괭이 from 투발 장인, 청동 대장간).
m.ore('ore_cd1', 10, 5, ['iron', 'coal'])
# Night: the museum guard is outside, and an ingot lies by the smithy.
m.npc('cd_night', 20, 30, 'man_4', '야경꾼', '거울을 도둑맞은 뒤로 밤마다 이 거리를 돌고 있소.\n\n투발 장인은 밤에도 풀무질을 하더군. 밤에 달군 쇠가 더 단단하다나.', time='night', wander=2)
m.item('it_cd_night', 31, 33, 'won', 3000, '누군가 흘린 돈주머니다. 밤길이라 못 보고 지나쳤나 보다.', time='night')
m.save()

# Rooms.
mus = Map.copy('asdal/museum', 'RustboroCity_DevonCorp_1F', name='청동 박물관')
for x, y in mus.src_warps[:2]: mus.warp(x, y, 'asdal/cheongdong', 0)
mus.npc('curator', 8, 4, 'scientist_1', '관장', '청동 박물관에 오신 것을 환영합니다.', story=True)
mus.sign(8, 2, '하늘 거울 (청동거울)\n뒷면에 계단 모양의 탑과 여덟 갈래 별이 새겨져 있다. 같은 문양이 먼 서쪽의 점토판에도 있다고 한다. 절반만 남아 있다.')
mus.sign(3, 2, '쐐기문자 점토판\n하늘 거울과 같은 지층에서 나왔다. 바다 건너 서쪽, 두 강 사이에 있던 옛 「두물 왕국」의 글자와 같은 꼴이다. 「신들의 문」이라는 낱말만 읽혔다.')
mus.npc('fossil_sci', 3, 6, 'scientist_1', '화석 연구원', '…', story=True, face='right')   # restores 지하대동굴 fossils
mus.warp(14, 1, 'asdal/museum2', 0, dir='down')   # stairs up
mus.save()

mus2 = Map.copy('asdal/museum2', 'RustboroCity_DevonCorp_2F', name='청동 박물관 2층 기록실')
mus2.warp(14, 1, 'asdal/museum', 2, dir='down')
mus2.close(2, 1, '수장고\n관계자 외 출입 금지')
mus2.npc('cd_archivist', 9, 6, 'scientist_1', '기록 연구원', '이 방의 기록은 전부 하늘 거울 이야기예요. 거울은 원래 한 덩어리였대요.\n\n누군가 일부러 쪼개 놓았다는 설도 있어요. 둘이 모이면 안 될 이유가 있었던 거죠.\n\n아, 이것 좀 보세요. 거울 상자 바닥에 붙어 있던 글자표 사본이에요. 옛 글자는 한 글자가 한 소리래요. 하나 드릴게요.', glyph=2, wander=1)
mus2.save()
gym = Map.copy('asdal/gym_rock', 'RustboroCity_Gym', name='청동시티 체육관')
for x, y in gym.src_warps[:2]: gym.warp(x, y, 'asdal/cheongdong', 2)
gym.trainer('gr_1', 5, 13, 'hiker', '동수', '석공', [('roggenrola', 9), ('rolycoly', 10)], 'hiker',
            '세미라 관장님께 가려면 나부터 넘어라!', '내 돌이 깨지다니…!', '관장님은 돌 하나 다듬는 데 몇 달을 쓰시지. 승부도 그만큼 끈질기셔.', face='down', sight=4)
gym.trainer('gr_2', 3, 8, 'black_belt', '재혁', '석공', [('nacli', 10), ('dwebble', 11)], 'black_belt_m',
            '여기까지 왔군. 하지만 바위는 쉽게 길을 내주지 않는다.', '…훌륭하다. 들어가라.', '관장님 앞에서 서두르지 마라. 돌은 조급한 자를 싫어한다.', face='right', sight=3)
gym.trainer('dodam', 5, 2, 'jasmine', '세미라', '청동시티 체육관 관장', [('geodude', 12), ('rockruff', 12), ('nosepass', 14)], 'jasmine',
            '…청동시티 체육관 관장, 세미라입니다.\n\n석공은 말이 적습니다. 돌이 대신 말하니까요. 당신의 포켓몬이 얼마나 단단한지 보여 주십시오.', '…좋습니다. 당신 안에는 꺾이지 않는 것이 있군요.',
            '고인돌 배지는 당신 것입니다. 이제 북쪽 성문도 지날 수 있습니다.\n\n…거울을 가져간 자들은 별빛숲으로 갔습니다. 저는 도시를 지켜야 합니다. 부탁드립니다.', face='down', sight=0, reward=30, skill=3, boss=True, story=True, last='…돌은 마지막까지 버팁니다. 저 역시.')
gym.arena = "mountain"
gym.save()
cen = Map.copy('asdal/cd_center', 'RustboroCity_PokemonCenter_1F', name='청동시티 포켓몬센터')
for x, y in cen.src_warps[:2]: cen.warp(x, y, 'asdal/cheongdong', 3)
cen.npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터입니다. 포켓몬을 쉬게 해 드릴까요?', story=True)
cen.save()
mart = Map.copy('asdal/cd_mart', 'RustboroCity_Mart', name='청동시티 마트')
for x, y in mart.src_warps[:2]: mart.warp(x, y, 'asdal/cheongdong', 4)
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '어서 오세요.', story=True, face='right')
mart.save()
house = Map.copy('asdal/cd_house', 'RustboroCity_House1', name='석공의 집')
for x, y in house.src_warps[:2]: house.warp(x, y, 'asdal/cheongdong', 5)
house.npc('cd_old', 7, 4, 'old_man', '늙은 석공', '젊을 적에 숲 속 제단을 고친 적이 있지. 다들 곰 제단이라 부르는 곳 말이야. 돌 다듬은 솜씨가 이 땅의 것이 아니었어.\n\n제단 한가운데엔 거울을 끼우는 둥근 홈이 있더군. 곰을 모시는 제단에 거울이라니, 이상하지 않나?')
house.npc('ug_man', 10, 4, 'hiker', '지하 탐험가', '…', story=True, face='left')   # 탐사 키트, buys treasures
house.save()

# 청동 대장간: built from the fan-made smithy tile sheet. 투발 장인 runs the forge (대장장이 일, ui/forge).
smithy = Map.sheet_room('asdal/smithy', 14, 11, name='청동 대장간', door=7)
smithy.warp(7, 10, 'asdal/cheongdong', 14)
smithy.obj('smelter', 1, 5, '용광로다. 광석을 녹여 쇳물을 받아 낸다.')
smithy.obj('weapon_rack', 5, 1)
smithy.obj('hearth', 5, 3, '작은 화덕이다. 집게와 정을 달구는 데 쓴다.')
smithy.obj('furnace', 9, 5, '커다란 풀무 화로다. 불이 꺼진 적이 없다고 한다.')
smithy.obj('anvil', 7, 5, '모루다. 수없이 두드린 자국이 반질반질하다.')
smithy.obj('workbench', 1, 8, '작업대 위에 주문서가 쌓여 있다. 투발 장인에게 말을 걸면 볼 수 있다.')
smithy.obj('grind_bench', 8, 8, '숫돌이 달린 작업대다. 날을 세우는 곳이다.')
smithy.obj('coal', 1, 9); smithy.obj('copper_ore', 3, 9); smithy.obj('barrel', 11, 9)
smithy.npc('smith', 6, 6, 'man_5', '투발 장인', '…', story=True, face='down')
smithy.npc('cd_smithwife', 4, 6, 'woman_4', '대장장이 아내', '우리 집 양반은 하루 종일 망치질이야. 요즘은 청동 목걸이 손님들 주문이 많다나.\n\n…청동 열쇠 같은 걸 자꾸 만들어 달래. 대체 무슨 문을 열려는 건지.', wander=1)
smithy.save()
