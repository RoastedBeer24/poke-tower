"""1번 도로: 여명마을 (south) to 첨탑시티 (north). Emerald's Route 101, whole: tall grass on both sides, ledges to hop
down, the dolmen stones of the old road."""
import json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, OUT

m = Map.copy('asdal/route1', 'Route101', name='1번 도로')
m.outdoor = True
m.sign(5, 9, '1번 도로\n↑ 첨탑시티   ↓ 여명마을')
# The dolmen field and the waystones on the old road north.
m.thing('r1_stone1', 18, 8, 'boulder', '이끼 낀 큰 바위다. 별자리 같은 홈이 파여 있다.\n\n홈을 따라가 보면 북쪽, 탑이 있는 쪽을 가리킨다.')
m.thing('r1_stone2', 4, 12, 'boulder', '큰 바위에 흰 천 조각이 묶여 있다. 묶은 지 얼마 안 된 것 같다.\n\n천에는 낯선 문양이 수놓여 있다. 원 안에 계단 같은 모양…')
m.spawn = (10, 17)
# North edge -> 첨탑시티 south road (its three warps); south edge -> 여명마을's north road (its warps 3..6).
mv = json.load(open(os.path.join(OUT, '..', 'town', 'mauville.json')))
south = [i for i, w in enumerate(mv['warps']) if w['to'] == 'asdal/route1']
for i, x in enumerate((9, 10, 11)):
    m.warp(x, 0, 'MAP_MAUVILLE_CITY', south[i], dir='down')     # 0..2
for i, x in enumerate((10, 11, 11, 11)):
    m.warp(x, 19, 'asdal/solmoe', 3 + i, dir='up')              # 3..6 (the road is two tiles wide here)
m.warp(8, 0, 'MAP_MAUVILLE_CITY', south[0], dir='down')          # 7: the north road's fourth tile
m.npc('youngster', 8, 16, 'youngster', '반바지 꼬마', '풀숲에 포켓몬들 보이지? 다가가서 부딪치면 바로 승부야.\n\n턱은 아래로만 뛰어내릴 수 있어. 거꾸로 올라가려다 코 깬 애를 여럿 봤다니까.', wander=1)
m.trainer('r1_kid', 16, 10, 'youngster', '준기', '반바지 꼬마', [('lechonk', 4), ('starly', 5)], 'youngster_m',
          '앗, 눈 마주쳤다! 트레이너끼리 눈이 마주치면 승부라고!', '으아, 졌다! 오늘 첫 패배야…', '첨탑시티 탑에는 엄청 센 트레이너들이 모인대. 나도 언젠가 꼭대기까지 갈 거야!', face='left', sight=4)
m.trainer('r1_lass', 8, 10, 'lass', '은비', '짧은치마', [('skwovet', 5), ('fidough', 5)], 'lass',
          '고인돌 들판 산책 중이었는데… 마침 잘됐다, 한판 하자!', '어머, 생각보다 강하네.', '고인돌에 묶인 흰 천 봤어? 누가 밤마다 새로 묶어 둔대. 볼 때마다 소름 돋아.', face='left', sight=4)
m.wild = [('lechonk', 2, 4, 20), ('skwovet', 2, 4, 18), ('starly', 3, 5, 18), ('sentret', 2, 4, 15, 'day'), ('pidgey', 2, 4, 15, 'day'),
          ('yungoos', 2, 4, 12, 'day'), ('fletchling', 3, 5, 10), ('wooloo', 3, 5, 8), ('hoothoot', 3, 5, 25, 'night'), ('rattata', 2, 4, 20, 'night'),
          ('nickit', 3, 5, 15, 'night'), ('ralts', 4, 5, 3), ('pichu', 3, 5, 3)]
# Item balls off the beaten path.
m.item('it_r1a', 0, 14, 'greatball', 3)
m.item('it_r1b', 17, 15, 'potion', 1)
# Berry trees.
m.berry('br_r1a', 13, 2, 'oran')
m.berry('br_r1b', 14, 2, 'cheri')
# Night: someone who only walks the road after dark.
m.trainer('r1_night', 11, 14, 'hex_maniac', '소영', '오컬트 마니아', [('gastly', 6), ('murkrow', 6)], 'hex_maniac',
          '…이 시간에 길을 걷는 아이라니. 어둠이 너를 시험해 보고 싶대.', '후후… 어둠이 너를 마음에 들어 하네.', '밤에만 나오는 포켓몬이 있어. 부엉이 울음소리가 들리면 풀숲을 잘 봐.', time='night', face='left', sight=3)
m.item('it_r1_night', 3, 16, 'superpotion', 1, '이슬에 젖은 약병이다. 낮에는 풀에 가려 보이지 않았다.', time='night')
# Field weather (a daily roll) and who comes out only then.
m.weather = [('rain', 15)]
m.wild += [('wooper', 3, 5, 25, 'rain'), ('tympole', 3, 5, 15, 'rain')]
m.save()
