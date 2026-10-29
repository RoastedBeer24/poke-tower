"""2번 도로: 첨탑시티 (east) to 청동시티 (west). Emerald's Route 117 (the real road west of Mauville), whole: a fenced
flower garden, two ponds, the rocky knoll, a grove ringed by a sand path. The old day-care house stands closed."""
import json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, OUT

m = Map.copy('asdal/route2', 'Route117', name='2번 도로')
m.outdoor = True
m.close(51, 5, '문이 잠겨 있다. 「키우미집은 해송시티로 이사했습니다」라는 쪽지가 붙어 있다.')
m.sign(16, 6, '2번 도로\n← 청동시티   → 첨탑시티')
m.sign(49, 5, '빈집\n「키우미집은 바다 건너 해송시티로 옮겼습니다」')
m.sign(49, 12, '← 청동시티\n「여기서부터 쇠와 돌의 고을」')
m.spawn = (55, 8)
mv = json.load(open(os.path.join(OUT, '..', 'town', 'mauville.json')))
west = [i for i, w in enumerate(mv['warps']) if w['to'] == 'asdal/route2']
for i, y in enumerate((7, 8, 9, 10)):
    m.warp(59, y, 'MAP_MAUVILLE_CITY', west[i], dir='left')     # 0..3 east edge
for i, y in enumerate((8, 9, 10, 11)):
    m.warp(0, y, 'asdal/cheongdong', 6 + i, dir='right')         # 4..7 west edge
m.thing('r2_rock', 24, 6, 'rock', '길가의 바위. 누군가 흰 천을 감아 두었다.')
m.trainer('r2_bug', 18, 13, 'bug_catcher', '민호', '곤충채집 소년', [('wurmple', 6), ('scatterbug', 6), ('cascoon', 7)], 'bug_catcher',
          '풀숲에서 계속 지켜보고 있었지! 승부다!', '…졌다. 벌레들도 지쳤나 봐.', '이 도로 풀숲은 밤이 되면 나오는 녀석들이 싹 바뀌어. 밤에 다시 와 봐!', face='down', sight=3)
m.trainer('r2_hiker', 38, 4, 'hiker', '덕배', '등산가', [('geodude', 8), ('rolycoly', 8)], 'hiker',
          '청동시티 가는 길이냐? 바위 체육관에 가기 전에 몸 좀 풀어 보자!', '허허, 단단하구먼!', '세미라 관장은 바위처럼 말이 없지만 실력은 진짜다. 풀이나 물 기술을 챙겨 가라.', face='right', sight=4)
m.npc('r2_old', 33, 9, 'old_man', '노인', '청동 목걸이를 건 패거리가 고인돌마다 흰 천을 묶고 다니더구먼.\n\n「문을 찾는 표식」이라나. 남의 동네 돌에다 뭘 묶는 건지, 원.', wander=1)
m.wild = [('wurmple', 4, 6, 15), ('scatterbug', 4, 6, 10), ('nincada', 5, 7, 12), ('pidove', 4, 6, 15, 'day'), ('rookidee', 5, 7, 10, 'day'),
          ('bunnelby', 4, 6, 15), ('shinx', 5, 6, 8), ('pawmi', 5, 7, 8), ('tandemaus', 5, 7, 6), ('oddish', 4, 6, 20, 'night'),
          ('spinarak', 4, 6, 15, 'night'), ('purrloin', 4, 6, 15, 'night'), ('abra', 6, 6, 3), ('rockruff', 6, 7, 3)]
m.fish = [('magikarp', 4, 7, 50), ('goldeen', 5, 7, 25), ('poliwag', 5, 7, 20), ('marill', 6, 8, 15, 'good'), ('surskit', 6, 8, 10, 'good')]
# Item balls off the beaten path.
m.item('it_r2a', 33, 15, 'potion', 2)
m.item('it_r2b', 8, 4, 'fullheal', 1)
# Berry trees in the flower garden.
m.berry('br_r2a', 9, 5, 'chesto')
m.berry('br_r2b', 10, 5, 'rawst')
# Mining spots by the rocky knoll (곡괭이 from 투발 장인, 청동 대장간).
m.ore('ore_r2a', 36, 4, ['iron', 'coal'])
m.ore('ore_r2b', 37, 4, ['copper', 'coal'])
# Night: the stargazer by the dolmens, and a psychic out after dark.
m.npc('r2_star', 30, 9, 'scientist_2', '별지기', '고인돌 덮개돌에 파인 구멍들, 아무렇게나 낸 게 아니야. 북두칠성이지.\n\n옛사람들은 별을 보고 문을 찾았대. 청동 목걸이 패거리가 밤마다 여길 서성이는 것도 그래서겠지.', time='night', face='up')
m.trainer('r2_night', 20, 5, 'psychic_m', '한결', '초능력자', [('ralts', 8), ('espurr', 8)], 'psychic_m',
          '밤에는 생각이 잘 들려. 네가 싸우고 싶어 하는 것도.', '…다음 수까지는 읽지 못했어.', '밤하늘이 맑으면 생각도 맑아져. 그래서 난 밤에만 나와.', time='night', face='down', sight=3)
# Field weather (a daily roll) and who comes out only then.
m.weather = [('rain', 20), ('fog', 10)]
m.wild += [('shellos', 5, 7, 25, 'rain'), ('lotad', 5, 7, 15, 'rain'), ('misdreavus', 6, 7, 10, 'fog'), ('drifloon', 5, 7, 15, 'fog')]
m.npc('r2_ranch', 46, 6, 'man_3', '목장지기', '…', face='down', story=True)   # 포켓몬 목장 in the old day-care pen (game/ranch.ts)
m.save()
