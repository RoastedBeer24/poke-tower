"""솔뫼마을: the start village. Pines on the hill, a few houses and 단목 박사's lab. Route 1 leaves north."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from mapkit import Map

m = Map('asdal/solmoe', 24, 20, 'LittlerootTown', base=(9, 3), name='솔뫼마을')
# Wooded edges, with a gap north for 1번 도로.
m.fill('tree', 0, 0, 10, 2); m.fill('tree', 14, 0, 10, 2)
m.fill('tree', 0, 2, 2, 18); m.fill('tree', 22, 2, 2, 18); m.fill('tree', 2, 18, 20, 2)
m.fill('path', 10, 0, 4, 18); m.fill('path', 4, 9, 16, 2)
# Home (left), neighbour (right), 단목 연구소 (bottom).
m.put('house', 3, 3); m.put('house', 15, 3); m.put('lab', 8, 11)
m.fill('flowers', 3, 8, 3, 1); m.fill('flowers', 17, 8, 3, 1); m.fill('flowers', 4, 15, 2, 2); m.fill('flowers', 18, 15, 2, 2)
m.put('sign', 9, 9)
m.spawn = (12, 10)
m.warp(6, 7, 'asdal/home')      # 0
m.warp(18, 7, 'asdal/house2')   # 1
m.warp(12, 16, 'asdal/lab')     # 2
for x in (10, 11, 12, 13):        # 3..6: north road -> 1번 도로
    m.warp(x, 0, 'asdal/route1', 3 + min(x - 10, 3), dir='down')
m.sign(11, 16, '단목 연구소\n아스달 고대사와 포켓몬을 연구합니다')
m.sign(9, 9, '솔뫼마을\n소나무 언덕 아래, 하늘과 가까운 마을')
m.npc('kid', 16, 12, 'boy_1', '꼬마', '할아버지가 그러는데, 탑 꼭대기에는 하늘에서 내려온 신이 산대!', wander=2)
m.npc('granny', 6, 13, 'woman_2', '할머니', '단목 박사님 연구소는 저 아래 큰 건물이란다.\n\n박사님 손녀 하늬도 요즘 바빠 보이더구나.', wander=1)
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
house2.npc('neighbor', 6, 5, 'man_3', '아저씨', '우리 집 고인돌 정원 봤니? 할아버지의 할아버지 때부터 있던 거란다.')
house2.save()

lab = Map.copy('asdal/lab', 'LittlerootTown_ProfessorBirchsLab', name='단목 연구소')
for x, y in lab.src_warps[:2]: lab.warp(x, y, 'asdal/solmoe', 2)
lab.npc('prof', 6, 3, 'prof_birch', '단목 박사', '오, 왔구나! 나는 이 아스달의 옛이야기를 연구하는 단목이란다.\n\n(아직 준비 중인 지방이에요. 곧 첫 포켓몬을 받을 수 있어요!)')
lab.npc('aide', 9, 9, 'scientist_1', '조수', '박사님은 평생 포켓몬 타워의 기원을 쫓고 계세요.')
lab.save()
