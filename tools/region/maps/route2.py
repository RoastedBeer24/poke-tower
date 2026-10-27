"""2번 도로: 송학시티 (east) to 청동시 (west). Paddy dikes, a watermill stream later; grass, ledges, travellers."""
import json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, OUT

m = Map('asdal/route2', 44, 18, 'Route101', base=(6, 3), name='2번 도로')
m.fill('tree', 0, 0, 44, 2); m.fill('tree', 0, 16, 44, 2)
m.fill('path', 0, 7, 44, 4)
m.fill('tallgrass', 4, 2, 8, 5); m.fill('tallgrass', 18, 11, 10, 5); m.fill('tallgrass', 31, 2, 7, 4)
m.fill('tree', 14, 2, 2, 4); m.fill('tree', 28, 12, 2, 4); m.fill('tree', 38, 12, 4, 4)
m.put('ledge', 18, 6); m.put('ledge', 21, 6)
m.put('sign', 40, 6)
m.sign(40, 6, '2번 도로\n← 청동시   → 송학시티')
m.thing('r2_rock', 26, 6, 'rock', '길가의 바위. 누군가 흰 천을 감아 두었다.')
m.put('sign', 2, 6); m.sign(2, 6, '← 청동시\n「여기서부터 쇠와 돌의 고을」')
m.spawn = (36, 8)
mv = json.load(open(os.path.join(OUT, '..', 'town', 'mauville.json')))
west = [i for i, w in enumerate(mv['warps']) if w['to'] == 'asdal/route2']
for i, y in enumerate((7, 8, 9, 10)):
    m.warp(43, y, 'MAP_MAUVILLE_CITY', west[i], dir='left')     # 0..3 east edge
for i, y in enumerate((7, 8, 9, 10)):
    m.warp(0, y, 'asdal/cheongdong', 6 + i, dir='right')         # 4..7 west edge
m.trainer('r2_bug', 9, 4, 'bug_catcher', '민호', '곤충채집 소년', [('wurmple', 6), ('weedle', 6), ('cascoon', 7)], 'bug_catcher',
          '풀숲에서 너를 계속 보고 있었어. 승부다!', '…졌다. 벌레들도 지쳤나 봐.', '이 도로 풀숲은 밤이 되면 분위기가 달라져.', face='down', sight=3)
m.trainer('r2_hiker', 24, 12, 'hiker', '덕배', '등산가', [('geodude', 8), ('nosepass', 8)], 'hiker',
          '청동시로 가는 길이냐? 돌을 다룰 줄 아는지 보자!', '허허, 단단하구먼.', '돌담 관장은 바위처럼 무뚝뚝하지만, 실력은 진짜다.', face='up', sight=4)
m.npc('r2_old', 33, 9, 'old_man', '노인', '흰 옷 입은 패거리가 고인돌마다 천을 묶고 다니더구먼.\n\n저들 말로는 「문을 찾는 표식」이라던데… 꺼림칙해.', wander=1)
m.wild = [('wurmple', 4, 6, 15), ('scatterbug', 4, 6, 10), ('nincada', 5, 7, 12), ('pidove', 4, 6, 15, 'day'), ('rookidee', 5, 7, 10, 'day'),
          ('bunnelby', 4, 6, 15), ('shinx', 5, 6, 8), ('pawmi', 5, 7, 8), ('tandemaus', 5, 7, 6), ('oddish', 4, 6, 20, 'night'),
          ('spinarak', 4, 6, 15, 'night'), ('purrloin', 4, 6, 15, 'night'), ('abra', 6, 6, 3), ('rockruff', 6, 7, 3)]
# Item balls off the beaten path.
m.item('it_r2a', 42, 15, 'potion', 2)
m.item('it_r2b', 0, 3, 'fullheal', 1)
# Berry trees.
m.berry('br_r2a', 12, 2, 'chesto')
m.berry('br_r2b', 13, 2, 'rawst')
# Mining spots (곡괭이 from 쇠돌 장인, 청동 대장간).
m.ore('ore_r2a', 31, 15, ['iron', 'coal'])
m.ore('ore_r2b', 35, 13, ['copper', 'coal'])
# Night: the stargazer by the dolmens, and a camper who turns into a trainer at dusk.
m.npc('r2_star', 30, 9, 'scientist_2', '별지기', '고인돌 덮개돌에 새겨진 구멍들, 그냥 낸 게 아니야. 북두칠성이야.\n\n옛사람들은 별을 보고 문을 찾았다지. 흰 옷 패거리가 밤마다 여길 서성이는 것도 그래서겠지.', time='night', face='up')
m.trainer('r2_night', 20, 5, 'psychic_m', '한결', '초능력자', [('ralts', 8), ('natu', 8)], 'psychic_m',
          '밤에는 생각이 잘 들려. 네가 싸우고 싶어 하는 것도.', '…다음 수까지는 읽지 못했어.', '밤하늘이 맑으면 내 포켓몬들의 힘도 맑아져.', time='night', face='down', sight=3)
m.save()
