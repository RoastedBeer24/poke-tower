"""6번 도로: the desert south of 옛 도읍 유적 (Emerald's Route 111, its desert stretch), sandstorms most days.
North: 옛 도읍 유적. South-west: 잿빛마을. South-east: 등대시티 (the road is shut by the sand until 사르곤's badge).
In the rocks to the south-east, 바위의 왕의 무덤 (Emerald's Desert Ruins, Regirock): an inscription carved in the old
script (Unown letters, game/oldScript.ts) tells which boulder to push."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/route6', 'Route111', name='6번 도로').crop(8, 34, 32, 70)
m.outdoor = True
m.roam = 'sand'
m.spawn = (9, 4)
for i, x in enumerate((8, 9, 10)): m.warp(x, 0, 'asdal/ruins', 3 + min(i, 1), dir='down')       # 0..2: 옛 도읍 유적
for i, x in enumerate((11, 12, 13, 14)): m.warp(x, 69, 'asdal/gamagol', 6 + i, dir='up')    # 3..6: 잿빛마을
for i, x in enumerate((24, 25)): m.warp(x, 69, 'asdal/michuhol', 10 + i, dir='up')          # 7, 8: 등대시티
m.warp(*m.src_warps[0], 'asdal/rockruins', 0)                                                  # 9: 바위의 왕의 무덤
m.warp(*m.src_warps[1], 'asdal/st_1f', 0)                                                     # 10: 별의 신전 (startemple.py)
for i, y in enumerate(range(31, 37)): m.warp(0, y, 'asdal/river', i + (i >= 3), dir='right')       # 11..16: 하피 강
# The road to 등대시티 is shut by the sand until 사르곤 shows you the way.
for i, x in enumerate((22, 23, 24)):
    m.npc(f'r6_guard{i}', x, 64, 'hiker', '등산가', '이 앞은 모래폭풍이 거세서 길을 잃기 쉬워. 등대시티로 가는 길이지만…\n\n잿빛마을의 관장 사르곤 씨라면 모래 속 길을 안다더군. 그 사람의 배지를 받으면 길을 알려 줄 거야.', unless='badge:fire', face='up')
m.npc('r6_scholar', 20, 56, 'scientist_2', '비문 학자', '저 바위 속 무덤의 벽에 옛 글자가 새겨져 있네. 안농을 닮은 글자 하나가 소리 하나, 그걸 모아 한 음절을 이루지.\n\n해독표 조각을 모으면 읽을 수 있는 글자가 늘어난다네. 다 모으지 못했더라도 아는 소리만으로 뜻을 짐작해 보게.\n\n내가 가진 조각도 하나 주지.', glyph=5, face='left')
m.trainer('r6_hiker', 16, 12, 'hiker', '만수', '등산가', [('sandshrew', 33), ('graveler', 34)], 'hiker',
          '모래 산을 오르는 게 진짜 등산이지!', '발이 푹푹 빠지는군…', '바위 그늘을 따라가면 모래바람을 덜 맞아.', face='down', sight=4)
m.trainer('r6_camper', 22, 30, 'camper', '도윤', '캠핑보이', [('trapinch', 33), ('cacnea', 34)], 'camper_m',
          '사막에서 캠핑하는 게 꿈이었어!', '텐트가 날아갔어…', '밤의 사막은 엄청 춥대. 선인장 포켓몬은 밤에 움직이고.', face='left', sight=4)
m.trainer('r6_picnic', 14, 40, 'picnicker', '소라', '피크닉걸', [('maractus', 34), ('helioptile', 34)], 'picnicker',
          '여기까지 소풍 온 사람은 처음 봐!', '모래가 도시락에 다 들어갔어.', '남쪽 마을은 온천으로 유명해. 지친 포켓몬에게 딱이야.', face='right', sight=4)
m.trainer('r6_grunt', 18, 50, 'rocket_m', '단원', '기원단 단원', [('krokorok', 35), ('skuntank', 35)], 'rocket_grunt_m',
          '바위 속 무덤에 무슨 볼일이지? 우리도 아직 못 열었는데.', '…쳇.', '두목님은 왕들을 깨우는 데는 관심 없으셔. 하늘 거울만 있으면 된다고 하셨지.', face='down', sight=4)
m.trainer('hanui4', 23, 60, 'lyra', '리라', '라이벌', [('RIVAL', 38), ('talonflame', 36), ('gardevoir', 37), ('pawmot', 37), ('flygon', 36)], 'rival_f',
          '…잿빛마을의 관장을 이겼구나. 나도 거기 다녀왔어.\n\n난 등대시티로 갈 거야. 기원단의 배가 거기 들어온대. 두목이 직접 온다고.\n…그 전에, 한 번만 더.', '…역시. 그래도 이번엔 아깝지 않았어.',
          '…', face='down', sight=3, reward=25, skill=3, when='badge:fire', unless='t:hanui4', story=True)
m.item('it_r6a', 4, 10, 'hyperpotion', 2)
m.item('it_r6b', 28, 30, 'won', 4000, '모래 속에서 반짝이는 동전 주머니를 찾았다.')
m.item('it_r6c', 22, 64, 'revive', 1)
m.ore('ore_r6a', 26, 40, ['gold', 'copper', 'gem'])
m.wild = [('sandile', 33, 36, 15), ('trapinch', 33, 36, 15), ('sandshrew', 33, 35, 12), ('cacnea', 33, 36, 12), ('hippopotas', 33, 36, 10),
          ('silicobra', 33, 36, 10), ('maractus', 34, 36, 6), ('helioptile', 33, 35, 10, 'day'), ('baltoy', 33, 36, 8), ('gligar', 34, 36, 6),
          ('cacturne', 35, 37, 8, 'night'), ('krokorok', 35, 37, 6, 'night'), ('vibrava', 36, 37, 3)]
m.arena = 'desert'
m.weather = [('sand', 70)]
m.wild += [('gible', 34, 36, 4, 'sand'), ('larvitar', 34, 36, 2, 'sand'), ('dugtrio', 35, 37, 10, 'sand')]
m.wild += [('slitherwing', 52, 55, 2, 'ch4'), ('greattusk', 52, 55, 2, 'ch4')]   # 패러독스 포켓몬: after the gate opened (4장)
m.save()

# --- 바위의 왕의 무덤 (Emerald's Desert Ruins): Regirock behind a sealed cave mouth.
INSCRIPTION = '바위의 왕을 깨우려거든 남쪽 줄 동쪽 끝의 돌을 밀어라'
rr = Map.copy('asdal/rockruins', 'DesertRuins', name='바위의 왕의 무덤')
rr.warp(8, 29, 'asdal/route6', 9)                         # 0
rr.warp(8, 20, 'asdal/rockruins', 2, dir='down')           # 1: the cave mouth into the inner chamber
rr.warp(8, 11, 'asdal/rockruins', 1, dir='up')             # 2
rr.fixture('dr_seal', 8, 21, unless='dr_open')             # sealed until the right boulder is pushed
for i, (x, y) in enumerate(((4, 23), (12, 23), (4, 26), (12, 26))):
    rr.npc(f'dr_b{i}', x, y, 'pushable_boulder', '', '…', story=True)
rr.sign(7, 20, f'벽에 옛 글자가 새겨져 있다.\n\n⟪{INSCRIPTION}⟫')
rr.npc('regirock', 8, 7, 'regirock', '', '…', unless='regi:regirock', story=True)
rr.sign(8, 2, '벽에 옛 글자가 새겨져 있다.\n\n⟪세 왕이 모두 모이면 거인이 깨어난다⟫')
rr.arena = 'ruins'
rr.save()
