"""청동시: a market town of smiths and stonemasons. The bronze museum (a stepped hall) keeps the 청동거울;
돌담's rock gym. East road -> 2번 도로, north gate -> 쑥마늘 숲."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

R = 'RustboroCity'
m = Map('asdal/cheongdong', 36, 30, R, base=(11, 21), name='청동시')
S = lambda sx, sy, w, h, x, y: m.stamp(R, sx, sy, w, h, x, y)
# Woods all round, the north gate road and the east road.
for x in range(0, 36, 2):
    S(24, 0, 2, 2, x, 0); S(24, 0, 2, 2, x, 28)
for y in range(2, 28, 2):
    S(24, 0, 2, 2, 0, y); S(24, 0, 2, 2, 34, y)
for y in range(0, 30): S(20, 10, 1, 1, 34, y) if 12 <= y <= 15 else None
for x in range(16, 20):
    S(20, 10, 1, 1, x, 0); S(20, 10, 1, 1, x, 1)
for y in range(2, 26): S(20, 10, 2, 1, 16, y); S(20, 10, 2, 1, 18, y)
for x in range(2, 36): S(20, 10, 1, 1, x, 12); S(20, 10, 1, 1, x, 13)
for y in (12, 13, 14, 15): S(20, 10, 1, 1, 35, y); S(20, 10, 1, 1, 34, y)
# Buildings: museum (top left), gym (top right), center and mart (bottom), houses.
mus = m.place('rb_devon', 2, 2)           # 청동 박물관 (the big stone hall), doors (6,10) (7,10)
gym_door = m.place('rb_gym', 24, 5)       # 체육관
S(15, 35, 4, 4, 5, 18)      # 포켓몬센터, door (6,21)
S(15, 42, 4, 4, 11, 18)     # 마트, door (12,21)
house_door = m.place('rb_house', 23, 17)  # 석공의 집
house2_door = m.place('rb_house2', 28, 17)   # 대장간 (청동 대장간)
S(27, 38, 3, 3, 7, 24)                    # the fountain
for x, y in ((14, 3), (21, 3), (14, 15), (21, 15)): S(19, 15, 1, 2, x, y)   # street lamps
S(17, 20, 1, 1, 9, 15); m.sign(9, 15, '청동 박물관\n「아스달의 옛 글」 특별전 — 하늘 거울을 공개합니다.')
S(17, 20, 1, 1, 22, 9)
m.spawn = (17, 14)
m.warp(mus[0], mus[1], 'asdal/museum', 0); m.warp(mus[0] + 1, mus[1], 'asdal/museum', 1)    # 0, 1 (two doors)
m.warp(*gym_door, 'asdal/gym_rock', 0)                                          # 2
m.warp(6, 21, 'asdal/cd_center', 0)                                            # 3
m.warp(12, 21, 'asdal/cd_mart', 0)                                             # 4
m.warp(*house_door, 'asdal/cd_house', 0)                                       # 5
for i, y in enumerate((12, 13, 14, 15)): m.warp(35, y, 'asdal/route2', 4 + i, dir='left')   # 6..9
for i, x in enumerate((16, 17, 18, 19)): m.warp(x, 0, 'asdal/forest', i, dir='down')        # 10..13
m.warp(*house2_door, 'asdal/smithy', 0)                                     # 14
m.sign(22, 9, '청동시 포켓몬 체육관\n관장 돌담 — 「꺾이지 않는 돌」')
m.npc('cd_woman', 10, 13, 'woman_4', '아주머니', '박물관에 청동거울이 들어온 뒤로, 흰 옷 입은 사람들이 자꾸 기웃거려.', wander=2)
# North gate: closed until you hold the first badge.
# The north road is four tiles wide: the gate watch stands across all of it.
m.npc('cd_gate', 17, 1, 'man_4', '성문지기', '이 너머는 쑥마늘 숲이오. 배지 하나 없는 트레이너는 들일 수 없소.\n\n먼저 돌담 관장에게 인정을 받으시오.', unless='badge:rock', face='down')
m.npc('cd_gate2', 18, 1, 'man_4', '성문지기', '배지 없이는 지나갈 수 없소.', unless='badge:rock', face='down')
m.npc('cd_gate3', 16, 1, 'black_belt', '파수꾼', '숲에는 사나운 포켓몬이 많소. 배지를 얻고 오시오.', unless='badge:rock', face='down')
m.npc('cd_gate4', 19, 1, 'black_belt', '파수꾼', '성문은 돌담 관장의 허락이 있어야 열리오.', unless='badge:rock', face='down')
m.npc('cd_grunt', 18, 4, 'aqua_member_m', '흰 옷의 사내', '…거울은 우리 것이다. 원래 있어야 할 곳으로 돌려보낼 뿐.', when='theft', unless='anu', face='left')
# Item balls off the beaten path.
m.item('it_cd1', 33, 22, 'won', 1500, '돌 틈에 끼어 있던 엽전 꾸러미다. 지금도 쓸 수 있을까?')
m.item('it_cd2', 2, 27, 'potion', 1)
# Berry trees.
m.berry('br_cd1', 30, 8, 'cheri')
m.berry('br_cd2', 31, 8, 'rawst')
# Mining spots (곡괭이 from 쇠돌 장인, 청동 대장간).
m.ore('ore_cd1', 32, 3, ['iron', 'coal'])
# Night: the museum guard is outside, and an ingot lies by the smithy.
m.npc('cd_night', 12, 16, 'man_4', '야경꾼', '거울을 도둑맞은 뒤로 밤마다 이 거리를 돌고 있소.\n\n쇠돌 장인은 밤에도 풀무질을 하더군. 밤에 달군 쇠가 더 단단하다나.', time='night', wander=2)
m.item('it_cd_night', 3, 20, 'won', 3000, '누군가 흘린 돈주머니다. 밤길이라 못 보고 지나쳤나 보다.', time='night')
m.save()

# Rooms.
mus = Map.copy('asdal/museum', 'RustboroCity_DevonCorp_1F', name='청동 박물관')
for x, y in mus.src_warps[:2]: mus.warp(x, y, 'asdal/cheongdong', 0)
mus.npc('curator', 8, 4, 'scientist_1', '관장', '청동 박물관에 오신 걸 환영합니다. 가장 안쪽에 있는 것이 「하늘 거울」, 신단수 아래에서 나왔다는 청동거울입니다.', story=True)
mus.sign(8, 2, '하늘 거울 (청동거울)\n뒷면에 탑과 계단, 그리고 원 안의 별이 새겨져 있다. 절반만 남아 있다.')
mus.sign(3, 2, '비파형 동검\n청동시 북쪽 고분에서 나왔다. 칼날이 비파를 닮았다.')
mus.npc('fossil_sci', 3, 6, 'scientist_1', '화석 연구원', '…', story=True, face='right')   # restores 지하대동굴 fossils
mus.warp(14, 1, 'asdal/museum2', 0, dir='down')   # stairs up
mus.save()

mus2 = Map.copy('asdal/museum2', 'RustboroCity_DevonCorp_2F', name='청동 박물관 2층 기록실')
mus2.warp(14, 1, 'asdal/museum', 2, dir='down')
mus2.close(2, 1, '수장고\n관계자 외 출입 금지')
mus2.npc('cd_archivist', 9, 6, 'scientist_1', '기록 연구원', '이 방의 기록은 모두 하늘 거울 이야기예요. 거울은 원래 두 쪽이 아니라 한 덩어리였대요.\n\n누군가 일부러 쪼개 두었다는 설도 있어요. 둘이 모이면 안 되는 이유가 있었던 거죠.', wander=1)
mus2.save()
gym = Map.copy('asdal/gym_rock', 'RustboroCity_Gym', name='청동시 체육관')
for x, y in gym.src_warps[:2]: gym.warp(x, y, 'asdal/cheongdong', 2)
gym.trainer('gr_1', 5, 13, 'hiker', '석구', '석공', [('roggenrola', 9), ('rolycoly', 10)], 'hiker',
            '돌담 관장님께 가려면 나를 넘어서라!', '내 돌이 깨지다니…', '관장님은 돌 하나를 다듬는 데 몇 달을 쓰시지.', face='down', sight=4)
gym.trainer('gr_2', 3, 8, 'black_belt', '강돌', '석공', [('nacli', 10), ('dwebble', 11)], 'black_belt_m',
            '여기까지 왔군. 하지만 바위는 쉽게 길을 내주지 않아.', '훌륭하다. 들어가라.', '관장님 앞에서는 서두르지 마라.', face='right', sight=3)
gym.trainer('dodam', 5, 2, 'roxanne', '돌담', '청동시 체육관 관장', [('geodude', 12), ('rockruff', 12), ('nosepass', 14)], 'roxanne',
            '…석공은 말이 적다. 돌이 대신 말하니까.\n\n네 포켓몬이 얼마나 단단한지, 직접 보여 줘라.', '…좋다. 네 안에 꺾이지 않는 것이 있군.',
            '고인돌 배지는 네 것이다. 그 배지가 있으면 북쪽 성문을 지날 수 있다.\n\n…박물관의 거울을 지켜봐 다오. 요즘 숲 쪽이 소란스럽다.', face='down', sight=0, reward=30, skill=3, boss=True, story=True)
gym.arena = "mountain"
gym.save()
cen = Map.copy('asdal/cd_center', 'RustboroCity_PokemonCenter_1F', name='청동시 포켓몬센터')
for x, y in cen.src_warps[:2]: cen.warp(x, y, 'asdal/cheongdong', 3)
cen.npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터입니다. 포켓몬을 쉬게 해 드릴까요?', story=True)
cen.save()
mart = Map.copy('asdal/cd_mart', 'RustboroCity_Mart', name='청동시 마트')
for x, y in mart.src_warps[:2]: mart.warp(x, y, 'asdal/cheongdong', 4)
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '어서 오세요.', story=True, face='right')
mart.save()
house = Map.copy('asdal/cd_house', 'RustboroCity_House1', name='석공의 집')
for x, y in house.src_warps[:2]: house.warp(x, y, 'asdal/cheongdong', 5)
house.npc('cd_old', 7, 4, 'old_man', '늙은 석공', '젊을 적 숲 속 제단을 고친 적이 있지. 곰 모양 돌이 있는 곳 말이야.\n\n그 제단 아래에도 거울을 끼워 넣는 홈이 있었어. 이상하지?')
house.npc('ug_man', 10, 4, 'hiker', '지하 탐험가', '…', story=True, face='left')   # 탐사 키트, buys treasures
house.save()

# 청동 대장간: built from the fan-made smithy tile sheet. 쇠돌 장인 runs the forge (대장장이 일, ui/forge).
smithy = Map.sheet_room('asdal/smithy', 14, 11, name='청동 대장간', door=7)
smithy.warp(7, 10, 'asdal/cheongdong', 14)
smithy.obj('smelter', 1, 5, '용광로다. 광석을 녹여 쇳물을 받아 낸다.')
smithy.obj('weapon_rack', 5, 1)
smithy.obj('hearth', 5, 3, '작은 화덕이다. 집게와 정을 달구는 데 쓴다.')
smithy.obj('furnace', 9, 5, '커다란 풀무 화로다. 불이 꺼진 적이 없다고 한다.')
smithy.obj('anvil', 7, 5, '모루다. 수없이 두드린 자국이 반질반질하다.')
smithy.obj('workbench', 1, 8, '작업대 위에 주문서가 쌓여 있다. 쇠돌 장인에게 말을 걸면 볼 수 있다.')
smithy.obj('grind_bench', 8, 8, '숫돌이 달린 작업대다. 날을 세우는 곳이다.')
smithy.obj('coal', 1, 9); smithy.obj('copper_ore', 3, 9); smithy.obj('barrel', 11, 9)
smithy.npc('smith', 6, 6, 'man_5', '쇠돌 장인', '…', story=True, face='down')
smithy.npc('cd_smithwife', 4, 6, 'woman_4', '대장장이 아내', '우리 집 양반은 하루 종일 망치질이야. 요즘은 흰 옷 입은 손님들 주문이 많다나.\n\n…청동 열쇠 같은 걸 자꾸 만들어 달라고 한대. 무슨 문을 열려는 건지.', wander=1)
smithy.save()
