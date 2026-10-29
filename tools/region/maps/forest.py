"""별빛숲: the deep wood. The bear legend is a later tale; the altar is older: a star altar of the sky builders.
Emerald's Petalburg Woods, whole. South gate -> 청동시티, north gate -> 3번 도로. The bear altar is in the north-east clearing."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/forest', 'PetalburgWoods', name='별빛숲')
m.outdoor = True
m.spawn = (16, 36)
# South gate (west door) -> 청동시티; the east door is overgrown. North gate -> 3번 도로.
for i, x in enumerate((16, 17, 16, 17)): m.warp(x, 38, 'asdal/cheongdong', 10 + i, dir='up')       # 0..3
for i, x in enumerate((14, 15, 15, 15)): m.warp(x, 5, 'asdal/route3', min(i, 1), dir='down')               # 4..7
m.close(36, 38, '덩굴이 빽빽하게 얽혀 있어 지나갈 수 없다.'); m.close(37, 38, '덩굴이 빽빽하게 얽혀 있어 지나갈 수 없다.')
# The bear altar in the north-east clearing.
m.thing('fo_altar', 34, 4, 'boulder', '커다란 제단석이다. 사람들은 곰을 닮았다고 하지만, 가까이서 보니 계단 모양의 탑과 여덟 갈래 별이 새겨져 있다.\n\n가운데 둥근 홈이 파여 있다. 거울 하나가 꼭 들어갈 크기다…')
m.thing('fo_altar2', 35, 4, 'boulder', '제단석 옆에 받침돌이 놓여 있다. 오래된 제물 자국이 남아 있다.')
m.sign(11, 8, '↑ 3번 도로   → 별 제단\n「길을 잃으면 물소리를 따라가시오」')
m.sign(14, 32, '별빛숲\n숲 깊은 곳에 아스달보다 오래된 별 제단이 있다.')
m.trainer('fo_bug', 6, 9, 'bug_catcher', '영재', '곤충채집 소년', [('sewaddle', 10), ('nymble', 11)], 'bug_catcher',
          '숲 깊은 데까지 들어오다니, 겁이 없구나!', '으… 내 숲에서 지다니!', '요즘 숲에 검은 옷 입은 어른들이 드나들어. 다들 동쪽 제단 쪽으로 가더라.', face='right', sight=4)
m.trainer('fo_grunt1', 25, 9, 'rocket_m', '단원', '기원단 단원', [('poochyena', 11), ('carvanha', 11)], 'rocket_grunt_m',
          '멈춰라! 여기서부터는 기원단의 성역이다.\n\n…성역 맞지? 아무튼 돌아가라!', '크윽… 하지만 의식은 이미 시작됐다!', '문이 열리면 너도 알게 될 거다. 이 세상이 처음부터 얼마나 뒤틀려 있었는지… 라고 간부님이 그러셨다.', face='left', sight=4, when='theft', unless='anu')
m.trainer('fo_grunt2', 36, 9, 'rocket_f', '단원', '기원단 단원', [('zubat', 12), ('mareanie', 12)], 'rocket_grunt_f',
          '아누 님의 의식은 방해 못 해! 「처음으로 돌아가라, 하나였던 때로」… 어, 그다음이 뭐였더라. 아무튼 승부야!', '아누 님… 죄송합니다!', '아누 님은 우리를 「처음」으로 데려가실 분이야. 그게 무슨 뜻인지는… 나도 아직 공부 중이야.', face='down', sight=4, when='theft', unless='anu')
m.trainer('anu', 34, 5, 'archer', '아누', '기원단 간부', [('sableye', 15), ('mareanie', 15), ('mightyena', 16)], 'archer',
          '…멈춰라. 기원단 간부, 아누다.\n\n이 제단은 문의 첫 번째 열쇠고, 탑은 문 그 자체다. 오늘 내 임무는 거울을 이 제단에 맞춰 보는 것.\n\n물러서라, 꼬마. 물러서지 않는다면 처리한다. 그것도 임무다.',
          '…전열이 무너졌군. 내 판단 착오다.',
          '반쪽은 두고 가지. 나머지 반쪽은 이미 바다를 건넜다.\n\n기억해 둬라. 우리는 세상을 부수려는 게 아니다. 처음으로 되돌리려는 것이다.', face='down', sight=3, reward=40, skill=3, boss=True, when='theft', unless='anu', story=True)
m.npc('fo_ranger', 17, 25, 'man_5', '숲지기', '마을 사람들은 저 위 제단을 곰 제단이라 부르지만, 원래는 별을 보던 자리였다더군. 새겨진 별 무늬가 첨탑시티 탑 꼭대기 문양이랑 똑같대.\n\n제단 밑돌에 이상한 글자표가 있길래 탁본을 떠 뒀지. 옛 글자 몇 개랑 그 소리를 짝지어 놓은 것 같아. 자, 가져가게.', glyph=1, wander=1)
m.wild = [('kricketot', 8, 11, 12), ('venonat', 9, 12, 10), ('shroomish', 8, 11, 12), ('foongus', 9, 11, 10), ('sewaddle', 8, 11, 12),
          ('pineco', 9, 11, 10), ('teddiursa', 10, 12, 8), ('skwovet', 9, 11, 8), ('cutiefly', 9, 12, 8), ('fomantis', 9, 11, 6, 'day'),
          ('toedscool', 10, 12, 5), ('morelull', 9, 12, 10, 'night'), ('hoothoot', 9, 12, 15, 'night'), ('gastly', 10, 12, 10, 'night'),
          ('phantump', 10, 12, 8, 'night'), ('impidimp', 10, 12, 4, 'night'), ('ralts', 9, 11, 3)]
# Item balls off the beaten path.
m.item('it_fo1', 5, 26, 'superpotion', 1)
m.item('it_fo2', 44, 25, 'greatball', 2)
m.obstacle('ob_fo1', 43, 6, 'rock', group='fo_pocket'); m.obstacle('ob_fo2', 43, 7, 'rock', group='fo_pocket')
m.item('it_fo3', 45, 6, 'won', 1000, '흰 천 조각에 싸여 있었다. 기원단원이 떨어뜨린 걸까.')
# Berry trees.
m.berry('br_fo1', 42, 10, 'lum')
m.berry('br_fo2', 43, 10, 'sitrus')
# Mining spots (곡괭이 from 투발 장인, 청동 대장간).
m.ore('ore_fo1', 5, 13, ['iron', 'copper', 'gold'])
m.ore('ore_fo2', 33, 31, ['coal', 'copper'])
m.arena = "forest"
# Night: the forest is darker, and the old story is louder.
m.trainer('fo_night', 20, 24, 'hex_maniac', '혜령', '오컬트 마니아', [('misdreavus', 13), ('sinistea', 13), ('greavard', 14)], 'hex_maniac',
          '제단의 별이 뜨는 밤이야. 너도 시험을 받아 봐.', '…별이 너를 보고 있었어.', '곰 이야기는 나중에 붙은 거래. 처음 제단을 쌓은 사람들은 곰이 아니라 하늘의 문을 지켜보고 있었대.', time='night', face='up', sight=4)
m.item('it_fo_night', 34, 23, 'lumberry', 1, '반딧불이 맴돌던 자리에 열매 하나가 떨어져 있었다.', time='night')
# Field weather (a daily roll) and who comes out only then.
m.weather = [('fog', 30), ('rain', 10)]
m.wild += [('phantump', 10, 12, 15, 'fog'), ('drifloon', 9, 11, 12, 'fog'), ('pumpkaboo', 10, 12, 8, 'fog'), ('tympole', 9, 11, 15, 'rain'), ('dewpider', 9, 11, 12, 'rain')]
m.wild += [('brutebonnet', 50, 53, 1, 'ch4')]   # 패러독스 포켓몬: after the gate opened (4장)
m.save()
