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
mus_door = m.building('temple', 3, 4, 9, 7)      # 청동 박물관: an ancient stepped temple
gym_door = m.building('hall', 23, 4, 7, 6)       # 체육관: a government-hall hanok
m.wall('giwa', 22, 10, 2); m.wall('giwa', 27, 10, 3)
S(15, 35, 4, 4, 5, 18)      # 포켓몬센터, door (6,21)
S(15, 42, 4, 4, 11, 18)     # 마트, door (12,21)
house_door = m.building('giwa', 23, 18, 5, 4)
m.building('choga', 3, 23, 4, 3); m.building('choga', 9, 23, 4, 3); m.building('giwa', 28, 20, 5, 4)   # neighbours
m.wall('dol', 2, 26, 12)
m.prop('well', 28, 16); m.sign(28, 16, '마을 우물. 물맛이 쇠처럼 차고 단단하다고들 한다.')
for x, y in ((14, 4), (21, 4), (14, 16), (21, 16)): m.prop('lantern', x, y)   # 석등
m.prop('obelisk', 9, 15); m.sign(9, 15, '박물관 앞의 돌기둥. 「아스달의 옛 글」 특별전 안내가 붙어 있다.')
m.prop('dolmen', 29, 25); m.sign(29, 25, '청동시 석공들이 대대로 손질해 온 고인돌이다.'); m.sign(30, 25, '덮개돌 모서리가 매끈하게 다듬어져 있다. 돌담 관장의 솜씨라고 한다.')
m.spawn = (17, 14)
m.warp(*mus_door, 'asdal/museum', 0); m.warp(*mus_door, 'asdal/museum', 0)                # 0, 1 (one door)
m.warp(*gym_door, 'asdal/gym_rock', 0)                                          # 2
m.warp(6, 21, 'asdal/cd_center', 0)                                            # 3
m.warp(12, 21, 'asdal/cd_mart', 0)                                             # 4
m.warp(*house_door, 'asdal/cd_house', 0)                                       # 5
for i, y in enumerate((12, 13, 14, 15)): m.warp(35, y, 'asdal/route2', 4 + i, dir='left')   # 6..9
for i, x in enumerate((16, 17, 18, 19)): m.warp(x, 0, 'asdal/forest', i, dir='down')        # 10..13
m.sign(22, 9, '청동시 포켓몬 체육관\n관장 돌담 — 「꺾이지 않는 돌」')
m.npc('cd_smith', 21, 20, 'man_5', '대장장이', '쇠는 두드릴수록 단단해지지. 사람도, 포켓몬도 마찬가지야.', wander=1)
m.npc('cd_woman', 10, 13, 'woman_4', '아주머니', '박물관에 청동거울이 들어온 뒤로, 흰 옷 입은 사람들이 자꾸 기웃거려.', wander=2)
# North gate: closed until you hold the first badge.
m.npc('cd_gate', 17, 2, 'man_4', '성문지기', '이 너머는 쑥마늘 숲이오. 배지 하나 없는 트레이너는 들일 수 없소.\n\n먼저 돌담 관장에게 인정을 받으시오.', unless='badge:rock', face='down')
m.npc('cd_gate2', 18, 2, 'man_4', '성문지기', '배지 없이는 지나갈 수 없소.', unless='badge:rock', face='down')
m.npc('cd_grunt', 18, 4, 'man_2', '흰 옷의 사내', '…거울은 우리 것이다. 원래 있어야 할 곳으로 돌려보낼 뿐.', when='theft', unless='anu', face='left')
# Item balls off the beaten path.
m.item('it_cd1', 33, 22, 'won', 1500, '돌 틈에 끼어 있던 엽전 꾸러미다. 지금도 쓸 수 있을까?')
m.item('it_cd2', 2, 27, 'potion', 1)
m.save()

# Rooms.
# 청동 박물관: a long wooden hall of glass cases, a red carpet leading to the sky mirror.
mus = Map.room('asdal/museum', 15, 12, name='청동 박물관', floor='maru', door=7,
               decor=[('rug_big', 5, 6), ('scroll_text', 6, 0), ('map', 8, 0)])
mus.warp(7, 11, 'asdal/cheongdong', 0)
mus.furn('case_sword', 1, 3, '비파형 동검\n청동시 북쪽 고분에서 나왔다. 칼날이 비파를 닮았다.')
mus.furn('case_pot', 3, 3, '빗살무늬 토기\n아스달보다 오래된 사람들이 남긴 그릇이다.')
mus.furn('case_bell', 1, 8, '청동 방울\n제사장이 하늘에 고할 때 흔들었다고 전한다.')
mus.furn('case_tablet', 3, 8, '점토판\n먼 서쪽 사막의 문자다. 왜 아스달 땅에 묻혀 있었는지는 아직 아무도 모른다.')
mus.furn('case_mirror', 12, 3, '하늘 거울 (청동거울)\n뒷면에 탑과 계단, 그리고 원 안의 별이 새겨져 있다. 절반만 남아 있다.')
mus.prop('obelisk', 12, 8)
mus.sign(12, 8, '돌기둥\n사막의 신전에서 옮겨 온 것이다. 아스달의 별자리와 같은 그림이 새겨져 있다.')
mus.furn('deungjan', 5, 3); mus.furn('deungjan', 9, 3)
mus.furn('counter', 11, 10, '안내 데스크다. 「관람은 무료입니다」')
mus.npc('curator', 8, 4, 'scientist_1', '관장', '청동 박물관에 오신 걸 환영합니다. 가장 안쪽에 있는 것이 「하늘 거울」, 신단수 아래에서 나왔다는 청동거울입니다.', story=True)
mus.save()
# 청동시 체육관: a quarry hall of flagstones. Rows of boulders make a winding path up to 돌담's dais.
gym = Map.room('asdal/gym_rock', 13, 18, name='청동시 체육관', door=6, wall='stone')
gym.paint('stone', 1, 2, 11, 15)
gym.paint('dais', 3, 2, 7, 3)
gym.warp(6, 17, 'asdal/cheongdong', 2)
for x in range(1, 10): gym.furn('boulder', x, 7)       # gap on the right (x 10-11)
for x in range(3, 12): gym.furn('boulder', x, 12)      # gap on the left (x 1-2)
gym.furn('rock_big', 9, 16); gym.furn('rock_big', 2, 16)
gym.furn('rock_big', 6, 10); gym.furn('boulder', 2, 9); gym.furn('boulder', 11, 14)
gym.prop('obelisk', 3, 4); gym.prop('obelisk', 9, 4)
gym.furn('brazier', 4, 3); gym.furn('brazier', 8, 3)
gym.sign(3, 4, '고인돌 배지를 받은 트레이너\n…새겨진 이름 가운데 하늬라는 이름은 아직 없다.')
gym.sign(9, 4, '「돌은 서두르지 않는다. 그래서 무너지지 않는다.」')
gym.trainer('gr_1', 4, 13, 'hiker', '석구', '석공', [('geodude', 9), ('roggenrola', 10)], 'hiker',
            '돌담 관장님께 가려면 나를 넘어서라!', '내 돌이 깨지다니…', '관장님은 돌 하나를 다듬는 데 몇 달을 쓰시지.', face='left', sight=3)
gym.trainer('gr_2', 9, 8, 'black_belt', '강돌', '석공', [('nosepass', 10), ('onix', 11)], 'black_belt_m',
            '여기까지 왔군. 하지만 바위는 쉽게 길을 내주지 않아.', '훌륭하다. 들어가라.', '관장님 앞에서는 서두르지 마라.', face='right', sight=2)
gym.trainer('dodam', 6, 3, 'expert_m', '돌담', '청동시 체육관 관장', [('roggenrola', 12), ('geodude', 12), ('onix', 14)], 'roark',
            '…석공은 말이 적다. 돌이 대신 말하니까.\n\n네 포켓몬이 얼마나 단단한지, 직접 보여 줘라.', '…좋다. 네 안에 꺾이지 않는 것이 있군.',
            '고인돌 배지는 네 것이다. 그 배지가 있으면 북쪽 성문을 지날 수 있다.\n\n…박물관의 거울을 지켜봐 다오. 요즘 숲 쪽이 소란스럽다.', face='down', sight=0, reward=30, skill=3, boss=True, story=True)
gym.save()
cen = Map.copy('asdal/cd_center', 'RustboroCity_PokemonCenter_1F', name='청동시 포켓몬센터')
for x, y in cen.src_warps[:2]: cen.warp(x, y, 'asdal/cheongdong', 3)
cen.npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터입니다. 포켓몬을 쉬게 해 드릴까요?', story=True)
cen.save()
mart = Map.copy('asdal/cd_mart', 'RustboroCity_Mart', name='청동시 마트')
for x, y in mart.src_warps[:2]: mart.warp(x, y, 'asdal/cheongdong', 4)
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '어서 오세요.', story=True, face='right')
mart.save()
house = Map.room('asdal/cd_house', 9, 8, name='석공의 집', door=4, windows=(4,), decor=[('cushion', 2, 5), ('cushion_red', 5, 5)])
house.warp(4, 7, 'asdal/cheongdong', 5)
house.furn('tools', 1, 2, '정과 망치가 가지런히 걸려 있다. 손잡이가 손때로 반질반질하다.')
house.furn('hangari', 3, 2)
house.furn('bandaji', 6, 2, '반닫이 위에 깎다 만 작은 곰 조각이 놓여 있다.')
house.furn('table', 3, 5)
house.npc('cd_old', 7, 4, 'old_man', '늙은 석공', '젊을 적 숲 속 제단을 고친 적이 있지. 곰 모양 돌이 있는 곳 말이야.\n\n그 제단 아래에도 거울을 끼워 넣는 홈이 있었어. 이상하지?')
house.save()
