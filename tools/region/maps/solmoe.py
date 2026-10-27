"""솔뫼마을: the start village. Pines on the hill, a few houses and 단목 박사's lab. Route 1 leaves north."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from mapkit import Map

m = Map('asdal/solmoe', 24, 20, 'LittlerootTown', base=(9, 3), name='솔뫼마을')
# Wooded edges, with a gap north for 1번 도로.
m.fill('tree', 0, 0, 10, 2); m.fill('tree', 14, 0, 10, 2)
m.fill('tree', 0, 2, 2, 18); m.fill('tree', 22, 2, 2, 18); m.fill('tree', 2, 18, 20, 2)
m.fill('path', 10, 0, 4, 18); m.fill('path', 4, 9, 16, 2)
# Home (left), neighbour (right): tiled-roof hanok behind low stone walls. 단목 연구소: an old hall (bottom).
home_door = m.building('giwa', 3, 4, 5, 4)
next_door = m.building('choga', 16, 4, 4, 4)
lab_door = m.building('hall', 8, 11, 7, 5)
m.wall('dol', 2, 8, 3); m.wall('dol', 6, 8, 3)
m.wall('dol', 15, 8, 3); m.wall('dol', 19, 8, 2)
m.fill('flowers', 4, 15, 2, 2)
m.put('sign', 9, 9)
m.spawn = (12, 10)
m.warp(*home_door, 'asdal/home')      # 0
m.warp(*next_door, 'asdal/house2')    # 1
m.warp(*lab_door, 'asdal/lab')        # 2
for x in (10, 11, 12, 13):        # 3..6: north road -> 1번 도로
    m.warp(x, 0, 'asdal/route1', 3 + min(x - 10, 3), dir='down')
m.sign(9, 16, '단목 연구소\n아스달 고대사와 포켓몬을 연구합니다')
m.sign(9, 9, '솔뫼마을\n소나무 언덕 아래, 하늘과 가장 가까운 마을')
# The village gate: a pair of 장승 by the north road, a 솟대 by the square, the old dolmen behind the lab.
m.prop('jangseung', 9, 2); m.prop('jangseung', 14, 2)
m.sign(9, 2, '천하대장군\n마을 어귀를 지켜 온 장승이다. 갈라진 나뭇결 사이로 낯선 문양이 비친다.')
m.sign(14, 2, '지하여장군\n누군가 장승 발치에 새 막걸리를 놓고 갔다.')
m.prop('sotdae', 15, 9)
m.sign(15, 9, '솟대 끝의 나무 새가 북쪽 하늘을 향하고 있다.\n옛사람들은 새가 하늘과 땅을 잇는다고 믿었다.')
m.prop('dolmen', 18, 15)
m.sign(18, 15, '고인돌이다. 아스달이 세워지기 전부터 이 자리에 있었다고 한다.')
m.sign(19, 15, '덮개돌 아래쪽에 탑과 닮은 그림이 희미하게 새겨져 있다…')
m.prop('cairn', 4, 13)
m.sign(4, 13, '지나가는 이들이 하나씩 얹은 돌탑이다. 무사히 돌아오기를 비는 마음이 쌓여 있다.')
m.npc('kid', 16, 12, 'boy_1', '꼬마', '할아버지가 그러셨어. 북쪽 탑이 다시 빛나기 시작하면, 오래 잠든 것이 깨어난다고.\n\n…요즘 밤마다 탑 꼭대기가 빛나.', wander=2)
m.npc('granny', 6, 12, 'woman_2', '할머니', '단목 박사님은 요 며칠 연구소에서 나오질 않으시는구나.\n\n손녀 하늬도 낯선 사람들과 어울려 다닌다던데… 흰 옷을 입은 사람들이었다지.', wander=1)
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
house2.npc('neighbor', 6, 5, 'man_3', '아저씨', '연구소 뒤 고인돌 말이야. 누가, 왜 세웠는지는 아무도 몰라.\n\n다만 옛 기록에는 「하늘의 문을 지키는 돌」이라고만 적혀 있다더군.')
house2.save()

lab = Map.copy('asdal/lab', 'LittlerootTown_ProfessorBirchsLab', name='단목 연구소')
for x, y in lab.src_warps[:2]: lab.warp(x, y, 'asdal/solmoe', 2)
lab.npc('prof', 6, 3, 'prof_birch', '단목 박사', '오, 왔구나! 나는 이 아스달의 옛이야기를 연구하는 단목이란다.\n\n(아직 준비 중인 지방이에요. 곧 첫 포켓몬을 받을 수 있어요!)')
lab.npc('aide', 9, 9, 'scientist_1', '조수', '박사님은 평생 포켓몬 타워의 기원을 쫓고 계세요.')
lab.trainer('hanui1', 6, 10, 'lass', '하늬', '박사의 손녀', [('RIVAL', 5)], 'rival_f',
            '…너구나, 할아버지가 기다리던 아이가.\n\n나는 하늬. 할아버지는 나한테는 탑 이야기를 해 주신 적이 없어. 그런데 너한테는 포켓몬까지 주시네.\n…네가 정말 그럴 만한지, 확인해 볼게.',
            '…이게 할아버지가 본 거구나.',
            '나는 먼저 갈게. 탑의 비밀은… 내가 먼저 찾을 거야.', face='up', sight=6, reward=10, when='starter', unless='rival1', story=True)
lab.save()
