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
# Item balls off the beaten path.
m.item('it_sm1', 21, 17, 'potion', 1, '고인돌 뒤에 누군가 숨겨 둔 것 같다.')
m.save()

# 우리 집: an old 기와집. Kitchen (부뚜막) on the left, the 대청 with a low table, stairs to the attic room.
home = Map.room('asdal/home', 11, 9, name='우리 집', door=5, windows=(4,),
                decor=[('rug_big', 3, 4), ('cushion', 3, 5), ('cushion_red', 6, 5), ('clock', 3, 0), ('scroll', 8, 0)])
home.warp(5, 8, 'asdal/solmoe', 0)                                   # 0
home.warp(*home.furn('stairs_up', 9, 2), 'asdal/home2f', 0, dir='down')  # 1: stairs
home.furn('buttumak', 1, 2, '부뚜막 위 가마솥에서 구수한 냄새가 난다. 엄마가 아침을 짓고 계셨다.')
home.furn('hangari', 3, 2, '장독이다. 엄마가 담근 된장이 익어 가고 있다.')
home.furn('jagaejang', 6, 2, '외할머니께 물려받은 자개장이다. 학과 구름이 은은하게 빛난다.')
home.furn('table', 4, 5, '밥상이다. 숟가락이 두 벌 놓여 있다.')
home.furn('deungjan', 8, 4)
home.furn('hwabun', 1, 7, '작은 소나무 분재다. 아버지가 떠나기 전에 심어 두셨다고 한다.')
home.npc('mom', 2, 4, 'woman_2', '엄마', '잘 잤니? 또 탑 꿈을 꿨구나.\n\n단목 박사님이 너를 찾으시던데, 연구소에 가 보렴.')
home.save()

# 내 방: the attic room you wake up in.
room = Map.room('asdal/home2f', 9, 8, name='내 방', door=False, windows=(1,), decor=[('yo', 4, 4), ('scroll_tower', 3, 0)])
room.warp(*room.furn('stairs_down', 1, 3), 'asdal/home', 1, dir='right')   # 0
room.furn('ijuljang', 4, 2, '개어 둔 이불이 차곡차곡 쌓여 있다.')
room.furn('bookcase', 6, 2, '아스달의 옛이야기에 관한 책이 빽빽이 꽂혀 있다. 「하늘에서 내려온 이가 신단수 아래 도읍을 세우니…」')
room.furn('pcdesk', 1, 6, 'PC다. 외부 박스의 포켓몬은 X 메뉴의 "포켓몬"에서 볼 수 있다.')
room.furn('seoan', 6, 6, '공책이 펼쳐져 있다. 꿈에서 본 탑을 몇 번이고 그려 놓았다. 계단은 언제나 하늘로 이어진다.')
room.save()

# 이웃집: a thatched house; a folding screen, a chest and a tea table.
house2 = Map.room('asdal/house2', 11, 8, name='이웃집', door=5, windows=(1, 8), decor=[('cushion', 4, 4), ('cushion_red', 6, 4), ('scroll_text', 7, 0)])
house2.warp(5, 7, 'asdal/solmoe', 1)
house2.furn('byeongpung', 3, 2, '소나무와 산이 그려진 병풍이다. 산 너머로 붉은 해가 떠 있다.')
house2.furn('bandaji', 7, 2, '반닫이다. 놋쇠 장식이 반들반들하다.')
house2.furn('soban', 5, 4, '소반 위에 식은 보리차가 놓여 있다.')
house2.furn('jangdok', 1, 6)
house2.furn('deungjan', 9, 6)
house2.npc('neighbor', 7, 4, 'man_3', '아저씨', '연구소 뒤 고인돌 말이야. 누가, 왜 세웠는지는 아무도 몰라.\n\n다만 옛 기록에는 「하늘의 문을 지키는 돌」이라고만 적혀 있다더군.')
house2.save()

# 단목 연구소: an old hall turned study. Bookcases of records, a 혼천의, and a modern analyzer.
lab = Map.room('asdal/lab', 13, 13, name='단목 연구소', floor='maru', door=6,
               decor=[('map', 5, 0), ('scroll_tower', 7, 0), ('rug_blue', 5, 8)])
lab.warp(6, 12, 'asdal/solmoe', 2)
for x in (1, 3):
    lab.furn('bookcase', x, 2, '고조선과 아스달에 관한 기록이 빽빽하다. 「하늘 거울」이라는 말이 몇 번이나 눈에 띈다.')
for x in (9, 11):
    lab.furn('bookcase', x, 2, '탑의 기원을 다룬 논문 묶음이다. 여백마다 박사의 글씨가 빼곡하다.')
lab.furn('seoan', 8, 4, '책상 위에 몬스터볼 세 개가 나란히 놓여 있다.')
lab.furn('deungjan', 4, 4)
lab.furn('machine', 1, 7, '포켓몬을 조사하는 기계다. 렌즈가 청동거울 모양이다.')
lab.furn('honcheonui', 10, 7, '혼천의다. 하늘의 움직임을 재던 옛 기구인데, 고리 하나가 탑 쪽을 가리킨 채 멈춰 있다.')
lab.furn('pcdesk', 1, 11, 'PC다. 외부 박스의 포켓몬은 X 메뉴의 "포켓몬"에서 볼 수 있다.')
lab.furn('hwabun', 11, 11, '분재다. 박사가 매일 아침 물을 준다.')
lab.npc('prof', 6, 3, 'prof_birch', '단목 박사', '오, 왔구나! 나는 이 아스달의 옛이야기를 연구하는 단목이란다.\n\n(아직 준비 중인 지방이에요. 곧 첫 포켓몬을 받을 수 있어요!)')
lab.npc('aide', 9, 9, 'scientist_1', '조수', '박사님은 평생 포켓몬 타워의 기원을 쫓고 계세요.')
lab.trainer('hanui1', 6, 10, 'lass', '하늬', '박사의 손녀', [('RIVAL', 5)], 'rival_f',
            '…너구나, 할아버지가 기다리던 아이가.\n\n나는 하늬. 할아버지는 나한테는 탑 이야기를 해 주신 적이 없어. 그런데 너한테는 포켓몬까지 주시네.\n…네가 정말 그럴 만한지, 확인해 볼게.',
            '…이게 할아버지가 본 거구나.',
            '나는 먼저 갈게. 탑의 비밀은… 내가 먼저 찾을 거야.', face='up', sight=6, reward=10, when='starter', unless='rival1', story=True)
lab.save()
