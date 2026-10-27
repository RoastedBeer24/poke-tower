"""쑥마늘 숲: the deep wood of the bear legend (a bear that lived on mugwort and garlic for a hundred days).
South gate -> 청동시, east path -> 3번 도로. The bear altar is in the clearing to the north-east."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

W = 'PetalburgWoods'
m = Map('asdal/forest', 36, 32, W, base=(13, 9), name='쑥마늘 숲')
T = lambda x, y, w, h: [m.stamp(W, 0, 0, 2, 2, xx, yy) for yy in range(y, y + h, 2) for xx in range(x, x + w, 2)]
G = lambda x, y, w, h: [m.stamp(W, 38, 4, 1, 1, xx, yy) for yy in range(y, y + h) for xx in range(x, x + w)]
T(0, 0, 36, 2); T(0, 30, 16, 2); T(20, 30, 16, 2); T(0, 2, 2, 28); T(34, 2, 2, 4); T(34, 10, 2, 20)
# Thickets that make a winding way north, then east.
T(2, 22, 12, 4); T(22, 22, 12, 4); T(8, 14, 18, 4); T(2, 6, 8, 4); T(16, 6, 10, 4)
G(3, 26, 10, 3); G(22, 26, 10, 3); G(2, 18, 6, 4); G(26, 14, 8, 6); G(10, 10, 6, 4); G(26, 2, 8, 4)
m.spawn = (17, 28)
for i, x in enumerate((16, 17, 18, 19)): m.warp(x, 31, 'asdal/cheongdong', 10 + i, dir='up')   # 0..3
for i, y in enumerate((6, 7, 8, 9)): m.warp(35, y, 'asdal/route3', i, dir='left')              # 4..7
m.thing('fo_altar', 12, 4, 'boulder', '곰을 닮은 커다란 제단석이다. 쑥과 마늘이 시들어 놓여 있다.\n\n가운데 둥근 홈이 파여 있다. 거울 하나가 꼭 들어갈 크기다…')
m.thing('fo_altar2', 13, 4, 'boulder', '제단석 옆에 받침돌이 놓여 있다. 오래된 제물 자국이 남아 있다.')
m.stamp(W, 11, 8, 1, 1, 29, 28); m.sign(29, 28, '↑ 곰 제단   → 3번 도로\n「길을 잃으면 물소리를 따라가시오」')
m.stamp(W, 11, 8, 1, 1, 6, 28); m.sign(6, 28, '쑥마늘 숲\n「곰이 쑥과 마늘을 먹고 사람이 되었다는 숲」')
m.trainer('fo_bug', 4, 20, 'bug_catcher', '영재', '곤충채집 소년', [('kricketot', 10), ('venonat', 11)], 'bug_catcher',
          '숲 깊은 곳까지 들어오다니, 겁이 없구나!', '으… 숲에서 지다니.', '요즘 숲에 흰 옷 입은 어른들이 드나들어. 무서워.', face='right', sight=4)
m.trainer('fo_grunt1', 17, 12, 'man_2', '단원', '기원단 단원', [('poochyena', 11), ('zubat', 11)], 'galactic_grunt_m',
          '여기서부터는 기원단의 성역이다. 돌아가라.', '…강하군. 하지만 의식은 이미 시작됐다.', '문이 열리면 너도 알게 될 거다. 이 세상이 얼마나 뒤틀렸는지.', face='down', sight=4, when='theft', unless='anu')
m.trainer('fo_grunt2', 28, 8, 'woman_1', '단원', '기원단 단원', [('koffing', 12), ('seviper', 12)], 'galactic_grunt_f',
          '아누 님의 의식을 방해하게 둘 순 없어!', '아누 님… 죄송합니다.', '아누 님은 우리를 「처음」으로 데려가실 분이야.', face='left', sight=4, when='theft', unless='anu')
m.trainer('anu', 13, 5, 'scientist_1', '아누', '기원단 간부', [('sableye', 15), ('golbat', 15), ('mightyena', 16)], 'mars',
          '…거울의 반쪽을 가져왔느냐고? 아니. 너는 그저 길을 잃은 아이일 뿐이다.\n\n이 제단은 문의 첫 번째 열쇠. 그리고 탑은 문 그 자체다.\n…방해한다면, 처음의 이름으로 너를 지우겠다.',
          '…그렇군. 거울이 너를 고른 이유를 조금은 알겠다.',
          '반쪽은 돌려주지. 나머지 반쪽은 이미 바다를 건넜다.\n\n기억해 둬라. 우리는 세상을 부수려는 게 아니다. 처음으로 되돌리려는 것이다.', face='down', sight=3, reward=40, skill=3, boss=True, when='theft', unless='anu', story=True)
m.npc('fo_ranger', 30, 20, 'man_5', '숲지기', '이 숲에서 백 일을 견딘 곰이 사람이 되었다는 이야기가 있지.\n\n…요즘 제단 쪽에서 밤마다 이상한 노랫소리가 들려.', wander=1)
m.wild = [('kricketot', 8, 11, 12), ('venonat', 9, 12, 10), ('shroomish', 8, 11, 12), ('foongus', 9, 11, 10), ('sewaddle', 8, 11, 12),
          ('pineco', 9, 11, 10), ('teddiursa', 10, 12, 8), ('skwovet', 9, 11, 8), ('cutiefly', 9, 12, 8), ('fomantis', 9, 11, 6, 'day'),
          ('toedscool', 10, 12, 5), ('morelull', 9, 12, 10, 'night'), ('hoothoot', 9, 12, 15, 'night'), ('gastly', 10, 12, 10, 'night'),
          ('phantump', 10, 12, 8, 'night'), ('impidimp', 10, 12, 4, 'night'), ('ralts', 9, 11, 3)]
# Item balls off the beaten path.
m.item('it_fo1', 2, 29, 'superpotion', 1)
m.item('it_fo2', 33, 26, 'greatball', 2)
m.obstacle('ob_fo1', 2, 3, 'rock'); m.obstacle('ob_fo2', 3, 2, 'rock')
m.obstacle('ob_fo3', 32, 26, 'boulder'); m.obstacle('ob_fo4', 33, 27, 'boulder')
m.item('it_fo3', 2, 2, 'won', 1000, '흰 천 조각에 싸여 있었다. 기원단원이 떨어뜨린 걸까.')
# Berry trees.
m.berry('br_fo1', 32, 10, 'lum')
m.berry('br_fo2', 33, 10, 'sitrus')
# Mining spots (곡괭이 from 쇠돌 장인, 청동 대장간).
m.ore('ore_fo1', 3, 10, ['iron', 'copper', 'gold'])
m.ore('ore_fo2', 32, 29, ['coal', 'copper'])
m.arena = "forest"
# Night: the forest is darker, and the old story is louder.
m.trainer('fo_night', 20, 22, 'hex_maniac', '달래', '무당', [('misdreavus', 13), ('gastly', 13), ('duskull', 14)], 'hex_maniac',
          '곰이 사람이 되던 밤에도 이렇게 달이 밝았대. 너도 시험을 받아 봐.', '…곰신께서 너를 보고 계셨어.', '제단에 쑥과 마늘을 올리는 건, 백 일을 견딘 마음을 잊지 말자는 뜻이야.', time='night', face='up', sight=4)
m.item('it_fo_night', 31, 14, 'lumberry', 1, '반딧불이 맴돌던 자리에 열매 하나가 떨어져 있었다.', time='night')
m.save()
