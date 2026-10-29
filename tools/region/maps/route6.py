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
    m.npc(f'r6_guard{i}', x, 64, 'hiker', '등산가', '여기서부턴 모래바람이 눈을 가려. 등대시티 가는 길인데, 어제도 둘이나 길을 잃고 되돌아왔지.\n\n잿빛마을의 사르곤 관장이 모래 속 길을 훤히 알아. 그 양반 배지를 보여 주면 내가 길을 터 주지.', unless='badge:fire', face='up')
m.npc('r6_scholar', 20, 56, 'scientist_2', '비문 학자', '저 바위 무덤의 벽 말일세. 안농을 닮은 글자 하나에 소리 하나, 그게 모여 한 음절이 되지.\n\n삼십 년을 들여다봤는데 아직 반도 못 읽었네. …자네가 나보다 빠를지도 모르겠군.\n\n내 해독표 조각을 하나 주지. 다 모으지 못해도, 아는 소리만 이어 가면 뜻이 보일 걸세.', glyph=5, face='left',
        later=[('glyph:5', '무덤의 글은 무언가를 하라고 일러 주는 글 같네. 어느 돌을, 어떻게…\n\n조각을 더 모으면 나머지 소리도 들릴 걸세. 나는 여기서 기다리지. 늘 그랬듯이.'),
               ('regi:regirock', '바위의 왕이 정말로 깨어났다고? …삼십 년 동안 읽기만 했지, 바위를 밀어 볼 생각은 못 했군. 허허.'),
               ('regi:regigigas', '세 왕을 빚은 거인까지…! 비문의 마지막 줄이 참말이었군. 이제 죽어도 여한이 없네.')])
m.trainer('r6_hiker', 16, 12, 'hiker', '만수', '등산가', [('sandshrew', 33), ('graveler', 34)], 'hiker',
          '모래 언덕도 산은 산이지! 한번 올라 보겠나!', '…발이 푹푹 빠져서 그래.', '바위 그늘로만 걸어. 모래바람이 한결 덜하거든.', face='down', sight=4)
m.trainer('r6_camper', 22, 30, 'camper', '도윤', '캠핑보이', [('trapinch', 33), ('cacnea', 34)], 'camper_m',
          '사막에서 텐트 치는 게 꿈이었어! …바람만 아니면.', '텐트가 또 날아갔어…', '사막은 밤에 엄청 추워. 그때부터 선인장 포켓몬들이 돌아다니기 시작해.', face='left', sight=4)
m.trainer('r6_picnic', 14, 40, 'picnicker', '소라', '피크닉걸', [('maractus', 34), ('helioptile', 34)], 'picnicker',
          '여기까지 소풍 온 사람, 나 말고 처음 봐!', '도시락에 모래가 다 들어갔잖아…', '남쪽 잿빛마을은 온천이 유명해. 지친 포켓몬한테 딱이야.', face='right', sight=4)
m.trainer('r6_grunt', 18, 50, 'rocket_m', '단원', '기원단 단원', [('krokorok', 35), ('skuntank', 35)], 'rocket_grunt_m',
          '「거울은 하나로, 하늘은 처음으로.」 …어, 바위 무덤엔 왜 왔어? 우리도 아직 못 열었는데!', '…쳇. 교리에 이런 건 없었는데.', '두목님은 왕들한텐 관심 없으셔. 하늘 거울만 있으면 된대.\n\n…그럼 난 여기서 뭘 지키고 있는 거지?', face='down', sight=4)
m.trainer('hanui4', 23, 60, 'lyra', '리라', '라이벌', [('RIVAL', 38), ('talonflame', 36), ('gardevoir', 37), ('pawmot', 37), ('flygon', 36)], 'rival_f',
          '왔다! 사르곤 관장님 이겼지? 나도 어제 이겼어. 수수께끼 세 개, 하나도 안 틀렸다고!\n\n…기원단 배가 등대시티로 들어온대. 두목이 직접 온다고. 난 그 사람을 만나 볼 거야.\n\n그 전에 한 판만! 지금 내가 얼마나 센지 알고 싶어.', '아— 또 졌어! …그래도 이번엔 진짜 아슬아슬했지?',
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
