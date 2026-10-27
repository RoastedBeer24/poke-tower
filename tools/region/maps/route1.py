"""1번 도로: 솔뫼마을 (south) to 송학시티 (north). Dolmen fields later; for now grass, trees, a ledge."""
import json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, OUT

m = Map('asdal/route1', 20, 36, 'Route101', base=(6, 3), name='1번 도로')
m.fill('tree', 0, 0, 8, 36); m.fill('tree', 12, 0, 8, 36)       # a corridor x 8..11 to start with
m.fill('grass', 3, 4, 14, 28)                                     # open the middle up
m.fill('tree', 0, 0, 2, 36); m.fill('tree', 18, 0, 2, 36)
m.fill('tallgrass', 3, 6, 5, 6); m.fill('tallgrass', 12, 10, 5, 7); m.fill('tallgrass', 4, 20, 6, 5); m.fill('tallgrass', 11, 25, 5, 4)
m.fill('tree', 8, 14, 2, 4); m.fill('tree', 4, 14, 2, 2)
m.fill('path', 8, 0, 4, 4); m.fill('path', 8, 32, 4, 4)
m.put('ledge', 12, 19); m.put('ledge', 15, 19)
m.put('sign', 7, 31)
# The dolmen field and the waystones on the old road north.
m.thing('r1_stone1', 13, 30, 'boulder', '이끼 낀 큰 바위다. 별자리 같은 홈이 파여 있다.\n\n홈을 따라가 보면 북쪽, 탑이 있는 방향을 가리킨다.')
m.thing('r1_stone2', 3, 18, 'boulder', '큰 바위에 누군가 흰 천 조각을 묶어 두었다.\n\n흰 천에는 낯선 문양이 수놓여 있다. 원 안에 계단 같은 모양…')
m.put('sign', 11, 3)
m.sign(11, 3, '1번 도로\n↑ 송학시티   ↓ 솔뫼마을')
m.spawn = (10, 33)
m.sign(7, 31, '1번 도로\n↑ 송학시티   ↓ 솔뫼마을')
# North edge -> 송학시티 south road (its last three warps); south edge -> 솔뫼마을's north road.
mv = json.load(open(os.path.join(OUT, '..', 'town', 'mauville.json')))
south = [i for i, w in enumerate(mv['warps']) if w['to'] == 'asdal/route1']
for i, x in enumerate((9, 10, 11)):
    m.warp(x, 0, 'MAP_MAUVILLE_CITY', south[i], dir='down')
for i, x in enumerate((8, 9, 10, 11)):
    m.warp(x, 35, 'asdal/solmoe', 3 + i, dir='up')
m.npc('youngster', 9, 28, 'youngster', '반바지 꼬마', '풀숲 속 포켓몬들 보여? 가까이 가면 싸움을 걸어 와.\n\n지친 포켓몬은 집이나 포켓몬센터에서 쉬게 해 줘.', wander=1)
m.trainer('r1_kid', 14, 24, 'youngster', '준기', '반바지 꼬마', [('zigzagoon', 4), ('starly', 5)], 'youngster_m',
          '눈이 마주쳤으면 승부야!', '으윽, 졌다…', '송학시티 탑에는 엄청 강한 트레이너들이 모인대.', face='left', sight=4)
m.trainer('r1_lass', 5, 12, 'lass', '은비', '짧은치마', [('sentret', 5), ('hoothoot', 5)], 'lass',
          '고인돌 들판 산책 중이었는데… 마침 잘 됐다, 붙어 보자!', '생각보다 강하네.', '고인돌에 묶인 흰 천, 너도 봤어? 볼 때마다 소름 돋아.', face='right', sight=4)
m.wild = [('lechonk', 2, 4, 20), ('skwovet', 2, 4, 18), ('starly', 3, 5, 18), ('sentret', 2, 4, 15, 'day'), ('pidgey', 2, 4, 15, 'day'),
          ('yungoos', 2, 4, 12, 'day'), ('fletchling', 3, 5, 10), ('wooloo', 3, 5, 8), ('hoothoot', 3, 5, 25, 'night'), ('rattata', 2, 4, 20, 'night'),
          ('nickit', 3, 5, 15, 'night'), ('ralts', 4, 5, 3), ('pichu', 3, 5, 3)]
# Item balls off the beaten path.
m.item('it_r1a', 3, 14, 'greatball', 3)
m.obstacle('ob_r1a', 3, 13, 'rock'); m.obstacle('ob_r1b', 3, 15, 'rock')
m.item('it_r1b', 16, 31, 'potion', 1)
# Berry trees.
m.berry('br_r1a', 15, 4, 'oran')
m.berry('br_r1b', 16, 4, 'cheri')
# Night: someone who only walks the road after dark.
m.trainer('r1_night', 10, 20, 'hex_maniac', '은비', '오컬트 마니아', [('gastly', 6), ('murkrow', 6)], 'hex_maniac',
          '…이 시간에 길을 걷는 아이라니. 어둠이 너를 시험하고 싶대.', '후후… 어둠이 너를 마음에 들어 하네.', '밤에만 나오는 포켓몬이 있어. 부엉이 울음이 들리면 풀숲을 잘 봐.', time='night', face='left', sight=3)
m.item('it_r1_night', 3, 22, 'superpotion', 1, '이슬에 젖은 약병이다. 낮에는 풀에 가려 보이지 않았다.', time='night')
m.save()
