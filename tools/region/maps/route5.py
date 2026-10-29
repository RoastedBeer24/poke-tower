"""5번 도로: the misty forest between 해송시티 and 천둥봉 (Emerald's Route 120, upper half): tall grass, a lake under the
old bridge, ponds, and the 그을린 바위굴 (Scorched Slab) by the water. West: 해송시티. East: 천둥봉."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, border_of

R = 'Route120'
m = Map('asdal/route5', 40, 46, R, base=(14, 4), name='5번 도로')
m.sec = 'ROUTE_120'
m.stamp(R, 0, 0, 40, 46, 0, 0)
m.border = border_of(R)
# The wood closes the south end (Route 120's own trees, so its cliffs don't just stop at the map edge).
for x in range(0, 40, 2):
    m.stamp(R, 0, 0, 2, 2, x, 44)
for y in range(36, 44, 2):
    for x in range(0, 22, 2):
        m.stamp(R, 0, 0, 2, 2, x, y)
for x in (20, 21): m.cells[35 * m.w + x] = m.cells[35 * m.w + 23]   # a pond the wood would cut in half
m.mend([(x, y) for y in range(34, 39) for x in range(10, 25)] + [(x, y) for y in range(42, 46) for x in range(20, 40)])
m.spawn = (3, 7)
for i, y in enumerate((5, 6, 7, 8)): m.warp(0, y, 'asdal/haesong', 14 + min(i, 2), dir='right')   # 0..3: 해송시티
for i, y in enumerate((8, 9)): m.warp(39, y, 'asdal/musan', 2 + i * 2, dir='left')            # 4, 5: 천둥봉
m.warp(19, 23, 'asdal/slab', 0)                                                           # 6: 그을린 바위굴
for i, y in enumerate((26, 27, 28)): m.warp(0, y, 'asdal/sf_gate', 2 + min(i, 1), dir='right')   # 7..9: 사파리존 입구
# 4장: a forest path through the north treeline up to 니네베 (its east gate).
for x in (17, 18):
    m.cells[0 * m.w + x] = m.cells[1 * m.w + x]
m.mend([(x, 0) for x in (15, 16, 19, 20)])
for x in (15, 16, 19, 20): m.solid(x, 0)
for x in range(16, 20): m.cells[2 * m.w + x] = m.cells[2 * m.w + 15]   # the path past the gate keeps the west nook in reach
m.mend([(x, 3) for x in range(15, 21)])
for i, x in enumerate((17, 18)): m.warp(x, 0, 'asdal/nineveh', 4 + i, dir='down')            # 10, 11: 니네베
for i, x in enumerate((17, 18)):
    m.npc(f'r5_road{i}', x, 1, 'man_4', '숲길 관리인', '이 숲길은 니네베로 가는 길이오. 하늘이 갈라지던 날부터 쓰러진 나무에 막혀 있소.\n\n…하늘기둥 쪽 일이 끝나기 전엔 치울 엄두가 안 나는구먼.', unless='sky', face='down')
m.sign(27, 3, '5번 도로\n서쪽: 해송시티 · 동쪽: 천둥봉')
m.wild = [('oddish', 26, 29, 12), ('seedot', 26, 29, 10), ('linoone', 27, 30, 12), ('kecleon', 27, 30, 6), ('tropius', 28, 31, 5),
          ('absol', 29, 31, 3), ('marill', 26, 29, 8), ('bramblin', 27, 30, 8), ('smoliv', 26, 29, 10), ('deerling', 27, 30, 8, 'day'),
          ('skiddo', 27, 30, 8, 'day'), ('cottonee', 26, 29, 8, 'day'), ('petilil', 26, 29, 8, 'day'), ('hoothoot', 26, 29, 10, 'night'),
          ('noctowl', 29, 31, 4, 'night'), ('gastly', 27, 30, 8, 'night'), ('zorua', 28, 30, 3, 'night'), ('shroodle', 27, 30, 8, 'night'),
          ('sliggoo', 30, 31, 1)]
m.surfwild = [('marill', 27, 30, 25), ('azumarill', 29, 31, 6), ('surskit', 26, 29, 18), ('goldeen', 26, 29, 18), ('lotad', 26, 29, 15), ('ducklett', 26, 29, 12)]
m.fish = [('goldeen', 26, 29, 35), ('magikarp', 23, 28, 35), ('basculin', 27, 30, 15), ('seaking', 29, 31, 10, 'good'), ('barboach', 27, 30, 15, 'good'),
          ('whiscash', 29, 31, 6, 'good')]
m.trainer('r5_ninja', 31, 12, 'ninja_boy', '닌자보이', '닌자보이', [('ninjask', 27), ('frogadier', 28), ('koffing', 28)], 'ninja_boy',
          '풀숲에 숨어 있었지! 들켰으니 승부다!', '…으앗, 수행이 부족했다!', '천둥봉 엔키두 사범님 웃음소리는 산 아래까지 들려. 격투 포켓몬엔 비행이나 에스퍼 기술이 잘 통해.', face='left', sight=3)
m.trainer('r5_bird', 28, 30, 'expert_m', '새사냥꾼', '새사냥꾼', [('unfezant', 28), ('pelipper', 28), ('noctowl', 29)], 'bird_keeper',
          '하늘을 나는 포켓몬의 아름다움을 보여 주지!', '날개가 꺾였군…', '에타나 관장을 이겼다고? 그 콧대 높은 사람이? …한번 보고 싶었는데.', face='up', sight=4)
m.trainer('r5_parasol', 6, 29, 'beauty', '파라솔누나', '파라솔누나', [('lombre', 28), ('castform', 29)], 'parasol_lady',
          '이 숲은 안개가 잦지. 날씨가 승부를 가른단다.', '어머, 맑게 개었네.', '안개 낀 날엔 숲에 유령 포켓몬이 늘어. 비 오는 날 승부에선 물 기술이 세지고.', face='right', sight=4)
m.trainer('r5_camper', 30, 41, 'camper', '캠프보이', '캠프보이', [('nuzleaf', 27), ('bramblin', 27), ('grovyle', 29)], 'camper',
          '이 숲에서 사흘째 야영 중이야. 심심하던 참이었어!', '졌다, 졌어.', '밤이 되면 숲에서 울음소리가 들려. 처음엔 무서웠는데, 부엉이 포켓몬들이더라.', face='up', sight=3)
m.item('it_r5a', 9, 1, 'superpotion', 2, '안개 속에 반쯤 묻혀 있었다.')
m.item('it_r5b', 31, 11, 'greatball', 3)
m.item('it_r5c', 24, 40, 'won', 3000, '누군가 떨어뜨린 지갑이다…')
m.berry('br_r5a', 4, 20, 'sitrus'); m.berry('br_r5b', 2, 27, 'chesto')
m.ore('ore_r5a', 26, 11, ['iron', 'copper', 'coal'])
# Field weather (a daily roll) and who comes out only then.
m.weather = [('rain', 40), ('fog', 15)]
m.wild += [('sliggoo', 28, 31, 6, 'rain'), ('goomy', 26, 29, 12, 'rain'), ('palpitoad', 27, 30, 12, 'rain'), ('drifblim', 28, 31, 6, 'fog'), ('duskull', 26, 29, 12, 'fog'), ('mimikyu', 28, 31, 3, 'fog')]
m.save()

# 그을린 바위굴 (Emerald's Scorched Slab): a short cave under the lake, hot and dim.
slab = Map.copy('asdal/slab', 'ScorchedSlab', name='그을린 바위굴')
slab.warp(*slab.src_warps[0], 'asdal/route5', 6)
for x, y in slab.src_warps[1:]: slab.close(x, y)
slab.item('it_slab', 9, 6, 'won', 5000, '뜨거운 바위 틈에 끼어 있었다.')
slab.ore('ore_slab', 5, 4, ['coal', 'iron', 'gold'])
slab.arena = 'cave'
slab.save()
