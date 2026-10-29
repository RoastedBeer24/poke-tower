"""3번 도로: the reed banks of the great river, from 별빛숲 (west) to 물보라시티 (east). Stepping-stone piers."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

# The north end of Emerald's Route 104, cut where the woods begin: the pond with its plank piers, the flower shop,
# the grass by the woods. The gatehouse door at the bottom leads into 별빛숲; the north road goes on to 물보라시티.
m = Map.copy('asdal/route3', 'Route104', name='3번 도로').crop(0, 0, 40, 32)
m.outdoor = True
for y in (15, 16):   # the gap east (to Petalburg in the game) is wooded over with the trees above it
    for x in (38, 39): m.cells[y * m.w + x] = m.cells[(y - 2) * m.w + x]
m.spawn = (20, 24)
m.warp(10, 30, 'asdal/forest', 4, dir='up'); m.warp(11, 30, 'asdal/forest', 5, dir='up')       # 0, 1 the woods' gatehouse
for i, x in enumerate((20, 21, 22, 23)): m.warp(x, 0, 'asdal/gomnaru', i, dir='down')          # 2..5 north road
for x in list(range(10, 20)) + list(range(24, 34)): m.warp(x, 0, 'asdal/gomnaru', x % 4, dir='down')
m.close(5, 18, '꽃집\n「숲에 꽃을 따러 갑니다. 곧 돌아옵니다」')
m.sign(17, 23, '3번 도로\n↑ 물보라시티   ↓ 별빛숲')
m.sign(23, 5, '↑ 물보라시티\n「나루터까지 조금만 더」')
m.thing('r3_rock', 5, 24, 'rock', '강가의 바위. 물에 떠내려간 이들을 기리며 쌓아 둔 것이라 한다.')
m.trainer('r3_fisher', 24, 12, 'fisherman', '수철', '낚시꾼', [('magikarp', 12), ('arrokuda', 13), ('marill', 13)], 'fisherman',
          '쉿, 고기 놀란다… 에잇, 이왕 이렇게 된 거 한판 붙자!', '오늘은 영 꽝이군.', '우트나 관장은 강물 읽는 데는 따라올 사람이 없지.', face='down', sight=4)
m.trainer('r3_lass', 30, 24, 'lass', '수아', '짧은치마', [('azurill', 12), ('smoliv', 13)], 'lass',
          '강바람 맞으면서 산책하던 참이야. 승부하자!', '아앗, 졌다!', '물보라시티는 이 길로 쭉 올라가면 나와. 벌써 나루터 냄새 나지?', face='left', sight=4)
m.trainer('hanui2', 25, 9, 'lyra', '리라', '라이벌', [('fletchling', 14), ('RIVAL', 16)], 'rival_f',
          '앗, 또 만났네! 숲 얘기 들었어. 기원단 간부를 이겼다며?\n\n…그 아누라는 사람, 나한테도 말을 걸었었어. 「거울은 네 할아버지가 평생 찾던 답」이래.\n\n누구 말이 맞는지 모르겠어. 그러니까 일단 너부터 이겨 볼래!',
          '으, 또 졌어! 너 진짜 강해졌구나.',
          '할아버지는 왜 나한테만 아무 말도 안 해 주실까.\n\n…물보라시티 체육관에 가 봐. 난 조금만 더 생각해 볼게.', face='down', sight=5, reward=20, skill=3, when='anu', unless='rival2', story=True)
m.wild = [('marill', 12, 14, 15), ('lotad', 11, 13, 15), ('psyduck', 12, 14, 12), ('wooper', 11, 14, 15), ('surskit', 11, 13, 10),
          ('ducklett', 11, 13, 10, 'day'), ('chewtle', 12, 14, 10), ('wattrel', 12, 14, 8, 'day'), ('tympole', 11, 13, 12, 'night'),
          ('wooper', 12, 14, 15, 'night'), ('mudbray', 13, 14, 6), ('azurill', 11, 13, 6), ('goomy', 13, 14, 2)]
# Item balls off the beaten path.
m.item('it_r3a', 37, 6, 'greatball', 2)
m.item('it_r3b', 4, 7, 'won', 3000, '물에 젖은 지갑이다. 주인을 찾을 길은 없어 보인다.')
# Berry trees by the flower shop.
m.berry('br_r3a', 9, 19, 'sitrus')
m.berry('br_r3b', 10, 19, 'oran')
# What bites (낡은낚싯대).
m.fish = [('magikarp', 8, 14, 45), ('goldeen', 10, 14, 20), ('poliwag', 10, 14, 15), ('barboach', 11, 14, 10), ('basculin', 12, 14, 8),
          ('marill', 14, 17, 15, 'good'), ('corphish', 14, 17, 15, 'good'), ('chewtle', 14, 17, 10, 'good')]   # good: 좋은낚싯대 only
# Mining spots (곡괭이 from 투발 장인, 청동 대장간).
m.ore('ore_r3a', 36, 7, ['iron', 'copper', 'gold'])
# Night: the river at night.
m.trainer('r3_night', 31, 16, 'fisherman', '만석', '밤낚시꾼', [('barboach', 14), ('wooper', 14), ('chewtle', 15)], 'fisherman',
          '쉿! 물고기 다 도망간다… 뭐, 승부? 좋지. 어차피 입질도 없는데!', '허허, 오늘 밤엔 내가 낚였구먼.', '밤에는 우파랑 동챙이가 강가로 올라온다네. 낚싯대도 한번 드리워 봐.', time='night', face='left', sight=2)
m.item('it_r3_night', 21, 25, 'greatball', 2, '강물에 떠내려 온 볼이다.', time='night')
# Field weather (a daily roll) and who comes out only then.
m.weather = [('rain', 25)]
m.wild += [('palpitoad', 13, 14, 12, 'rain'), ('goomy', 12, 14, 12, 'rain'), ('shellos', 11, 13, 20, 'rain')]
m.save()
