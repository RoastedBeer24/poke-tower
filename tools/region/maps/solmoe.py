"""여명마을: the start village (Emerald's Littleroot Town, whole): our house, the neighbours, 시더 박사's lab. Route 1 leaves north."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from mapkit import Map

m = Map.copy('asdal/solmoe', 'LittlerootTown', name='여명마을')
m.outdoor = True
# Littleroot itself: our home (left), the neighbours (right), 시더 연구소 (bottom). 1번 도로 leaves north.
m.warp(5, 8, 'asdal/home')        # 0
m.warp(14, 8, 'asdal/house2')     # 1
m.warp(7, 16, 'asdal/lab')        # 2
for i, x in enumerate((10, 11, 11, 11)):   # 3..6: north road -> 1번 도로 (its south warps 3, 4)
    m.warp(x, 0, 'asdal/route1', 3 + min(i, 1), dir='down')
m.spawn = (10, 10)
m.sign(6, 17, '시더 연구소\n아스달의 옛 유적과 포켓몬의 관계를 연구합니다')
m.sign(15, 13, '여명마을\n「해가 가장 먼저 닿는 언덕 위의 마을」\n\n↑ 1번 도로 · 첨탑시티')
m.sign(7, 8, '우리 집')
m.sign(12, 8, '이웃집')
m.npc('kid', 16, 10, 'boy_1', '꼬마', '우리 할아버지가 그랬어. 북쪽 탑이 다시 빛나면 오래 잠든 게 깨어난대.\n\n…근데 요즘 밤마다 탑 꼭대기가 반짝여. 진짜라니까!', wander=2, later=[('ch2', '하늘 거울이 다시 붙었대! 그날 밤 탑 꼭대기가 밤새 빛났어. 할아버지 말이 맞았어!'), ('ch4', '탑의 문이 열렸다가 닫혔대. 그날 밤엔 여기까지 바다 냄새가 났어.\n\n…너, 거기 있었지? 그치?')])
m.npc('granny', 3, 11, 'woman_2', '할머니', '시더 박사님이 요 며칠 연구소 밖으로 통 안 나오시는구나.\n\n손녀 리라는 리라대로 밖으로만 돌고. 청동 목걸이를 건 낯선 사람들이랑 말을 섞는 걸 봤다는 사람도 있더라. …걱정이야.', wander=1, later=[('ch1', '요즘은 박사님이 연구소 밖으로도 나오신단다. 네 얘기만 나오면 얼굴이 환해지시더구나.'), ('ch4', '네가 탑 꼭대기까지 다녀왔다는 소문이 여기까지 왔단다. 다친 데는 없니?\n\n박사님이 연구소에서 기다리고 계셔.')])
# Item ball in the corner behind the rocks (바위깨기).
m.item('it_sm1', 0, 17, 'superpotion', 2, '바위 틈에 누군가 숨겨 둔 것 같다.')
m.obstacle('ob_sm1', 0, 16, 'rock', group='sm_corner'); m.obstacle('ob_sm2', 1, 17, 'rock', group='sm_corner')
# Berry trees.
m.berry('br_sm1', 18, 11, 'oran')
m.berry('br_sm2', 19, 11, 'pecha')
# Night: mom's friend looking at the tower light.
m.npc('sm_night', 12, 4, 'woman_3', '이웃 누나', '저기, 북쪽 탑 꼭대기 좀 봐. 오늘 밤도 빛나.\n\n어릴 땐 별인 줄 알았어. 그런데 별은 저렇게 숨 쉬듯 깜빡이지 않잖아.', time='night', face='up')
m.save()

home = Map.copy('asdal/home', 'LittlerootTown_BrendansHouse_1F', name='우리 집')
for x, y in home.src_warps[:2]: home.warp(x, y, 'asdal/solmoe', 0)
home.warp(*home.src_warps[2], 'asdal/home2f', 0, dir='down')   # stairs
home.npc('mom', 4, 5, 'woman_2', '엄마', '일어났니? 또 탑 꿈 꿨구나. 잠꼬대로 계단을 세더라.\n\n시더 박사님이 너를 찾으셨어. 연구소에 들러 보렴.')
home.save()

room = Map.copy('asdal/home2f', 'LittlerootTown_BrendansHouse_2F', name='내 방')
room.warp(*room.src_warps[0], 'asdal/home', 2, dir='down')
room.save()

house2 = Map.copy('asdal/house2', 'LittlerootTown_MaysHouse_1F', name='이웃집')
for x, y in house2.src_warps[:2]: house2.warp(x, y, 'asdal/solmoe', 1)
house2.npc('neighbor', 6, 5, 'man_3', '아저씨', '마을 뒷언덕 너머에 오래된 고인돌이 있지. 누가 왜 세웠는지는 아무도 몰라.\n\n옛 기록에도 딱 한 줄뿐이래. 「하늘의 문을 지키는 돌」.')
house2.warp(2, 2, 'asdal/house2_2f', 0, dir='down')   # stairs
house2.save()

h2f = Map.copy('asdal/house2_2f', 'LittlerootTown_MaysHouse_2F', name='이웃집 2층')
h2f.warp(1, 1, 'asdal/house2', 2, dir='down')
h2f.npc('neighbor_kid', 5, 5, 'girl_3', '이웃집 아이', '탑 꿈 꿔 본 적 있어? 나는 가끔 꿔. 계단을 계속 오르는데 끝이 안 나와.\n\n…꼭대기에서 누가 내 이름을 부르는 것 같았어.', wander=1)
h2f.save()

lab = Map.copy('asdal/lab', 'LittlerootTown_ProfessorBirchsLab', name='시더 연구소')
for x, y in lab.src_warps[:2]: lab.warp(x, y, 'asdal/solmoe', 2)
lab.npc('prof', 6, 3, 'oak', '시더 박사', '오, 왔구나. 나는 시더, 이 땅의 옛이야기를 캐는 사람이다.')
lab.npc('aide', 9, 9, 'scientist_1', '조수', '박사님은 평생 포켓몬 타워의 기원을 쫓고 계세요. 저는 그 뒤를 쫓느라 바쁘고요.')
lab.trainer('hanui1', 6, 10, 'lyra', '리라', '박사의 손녀', [('RIVAL', 5)], 'rival_f',
            '아, 네가 할아버지가 기다리던 그 아이구나!\n\n난 리라. 옛날 하프 이름이야. 할아버지가 지어 주셨지!\n\n…근데 할아버지는 나한테 탑 얘기를 한 번도 안 해 주셨거든? 그런데 너한테는 포켓몬까지 주시네. 좋아, 네가 그럴 만한 애인지 직접 확인해 볼래!',
            '우와, 진짜 졌어…!',
            '난 먼저 간다! 탑의 비밀은 내가 먼저 찾을 거야.', face='up', sight=6, reward=10, when='starter', unless='rival1', story=True)
lab.save()
