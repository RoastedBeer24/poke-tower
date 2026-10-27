"""솔뫼마을: the start village. Pines on the hill, a few houses and 단목 박사's lab. Route 1 leaves north."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from mapkit import Map

m = Map('asdal/solmoe', 24, 20, 'LittlerootTown', base=(9, 3), name='솔뫼마을')
# Wooded edges, with a gap north for 1번 도로.
m.fill('tree', 0, 0, 10, 2); m.fill('tree', 14, 0, 10, 2)
m.fill('tree', 0, 2, 2, 18); m.fill('tree', 22, 2, 2, 18); m.fill('tree', 2, 18, 20, 2)
m.fill('path', 10, 0, 4, 18); m.fill('path', 4, 9, 16, 2)
# Home (left), the neighbours (right) and 단목 연구소 (bottom): Littleroot's houses and lab.
home_door = m.place('lr_house_a', 3, 3)
next_door = m.place('lr_house_b', 15, 3)
lab_door = m.place('lr_lab', 8, 11)
m.fill('flowers', 4, 15, 2, 2); m.fill('flowers', 18, 14, 2, 2); m.fill('flowers', 2, 9, 1, 2)
m.put('sign', 9, 9); m.put('sign', 7, 15); m.put('sign', 9, 2)
m.spawn = (12, 10)
m.warp(*home_door, 'asdal/home')      # 0
m.warp(*next_door, 'asdal/house2')    # 1
m.warp(*lab_door, 'asdal/lab')        # 2
for x in (10, 11, 12, 13):        # 3..6: north road -> 1번 도로
    m.warp(x, 0, 'asdal/route1', 3 + min(x - 10, 3), dir='down')
m.sign(7, 15, '단목 연구소\n아스달 고대사와 포켓몬을 연구합니다')
m.sign(9, 9, '솔뫼마을\n소나무 언덕 아래, 하늘과 가장 가까운 마을')
m.sign(9, 2, '북쪽: 1번 도로 → 송학시티\n「풀숲에는 야생 포켓몬이 있습니다. 포켓몬 없이 들어가지 마세요.」')
m.npc('kid', 16, 12, 'boy_1', '꼬마', '할아버지가 그러셨어. 북쪽 탑이 다시 빛나기 시작하면, 오래 잠든 것이 깨어난다고.\n\n…요즘 밤마다 탑 꼭대기가 빛나.', wander=2)
m.npc('granny', 6, 12, 'woman_2', '할머니', '단목 박사님은 요 며칠 연구소에서 나오질 않으시는구나.\n\n손녀 하늬도 낯선 사람들과 어울려 다닌다던데… 흰 옷을 입은 사람들이었다지.', wander=1)
# Item balls off the beaten path.
m.item('it_sm1', 21, 17, 'superpotion', 2, '바위 틈에 누군가 숨겨 둔 것 같다.')
m.obstacle('ob_sm1', 21, 16, 'rock'); m.obstacle('ob_sm2', 20, 17, 'rock')
# Berry trees.
m.berry('br_sm1', 20, 11, 'oran')
m.berry('br_sm2', 21, 11, 'pecha')
# Night: mom's friend looking at the tower light.
m.npc('sm_night', 14, 8, 'woman_3', '이웃 누나', '저기 봐, 북쪽 탑 꼭대기. 또 빛나고 있어.\n\n어릴 땐 별인 줄 알았는데… 별은 저렇게 숨 쉬듯 깜빡이지 않잖아.', time='night', face='up')
m.save()

home = Map.copy('asdal/home', 'LittlerootTown_BrendansHouse_1F', name='우리 집')
for x, y in home.src_warps[:2]: home.warp(x, y, 'asdal/solmoe', 0)
home.warp(*home.src_warps[2], 'asdal/home2f', 0, dir='down')   # stairs
home.npc('mom', 4, 5, 'woman_2', '엄마', '잘 잤니? 또 탑 꿈을 꿨구나.\n\n단목 박사님이 너를 찾으시던데, 연구소에 가 보렴.')
home.save()

room = Map.copy('asdal/home2f', 'LittlerootTown_BrendansHouse_2F', name='내 방')
room.warp(*room.src_warps[0], 'asdal/home', 2, dir='down')
room.save()

house2 = Map.copy('asdal/house2', 'LittlerootTown_MaysHouse_1F', name='이웃집')
for x, y in house2.src_warps[:2]: house2.warp(x, y, 'asdal/solmoe', 1)
house2.npc('neighbor', 6, 5, 'man_3', '아저씨', '솔뫼 언덕 너머에 오래된 고인돌이 있단다. 누가, 왜 세웠는지는 아무도 몰라.\n\n다만 옛 기록에는 「하늘의 문을 지키는 돌」이라고만 적혀 있다더군.')
house2.warp(2, 2, 'asdal/house2_2f', 0, dir='down')   # stairs
house2.save()

h2f = Map.copy('asdal/house2_2f', 'LittlerootTown_MaysHouse_2F', name='이웃집 2층')
h2f.warp(1, 1, 'asdal/house2', 2, dir='down')
h2f.npc('neighbor_kid', 5, 5, 'girl_3', '이웃집 아이', '언니(오빠)도 탑 꿈 꿔? 나는 가끔 꿔. 계단을 계속 오르는데 끝이 안 나와.\n\n…꼭대기에서 누가 부르는 것 같았어.', wander=1)
h2f.save()

lab = Map.copy('asdal/lab', 'LittlerootTown_ProfessorBirchsLab', name='단목 연구소')
for x, y in lab.src_warps[:2]: lab.warp(x, y, 'asdal/solmoe', 2)
lab.npc('prof', 6, 3, 'prof_birch', '단목 박사', '오, 왔구나! 나는 이 아스달의 옛이야기를 연구하는 단목이란다.\n\n(아직 준비 중인 지방이에요. 곧 첫 포켓몬을 받을 수 있어요!)')
lab.npc('aide', 9, 9, 'scientist_1', '조수', '박사님은 평생 포켓몬 타워의 기원을 쫓고 계세요.')
lab.trainer('hanui1', 6, 10, 'lass', '하늬', '박사의 손녀', [('RIVAL', 5)], 'rival_f',
            '…너구나, 할아버지가 기다리던 아이가.\n\n나는 하늬. 할아버지는 나한테는 탑 이야기를 해 주신 적이 없어. 그런데 너한테는 포켓몬까지 주시네.\n…네가 정말 그럴 만한지, 확인해 볼게.',
            '…이게 할아버지가 본 거구나.',
            '나는 먼저 갈게. 탑의 비밀은… 내가 먼저 찾을 거야.', face='up', sight=6, reward=10, when='starter', unless='rival1', story=True)
lab.save()
