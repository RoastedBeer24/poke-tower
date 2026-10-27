"""4번 수로: the sea east of 곰나루시, crossed with 파도타기 (Emerald's Route 106, west part): reefs, a sandy island
with a rocky hill, swimmers. West: 곰나루시. East: 해송시."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

R = 'Route106'
m = Map('asdal/route4', 46, 22, R, base=(20, 8), name='4번 수로')
m.stamp(R, 0, 0, 46, 20, 0, 0)
m.spawn = (36, 14)
for i, y in enumerate((8, 9)): m.warp(0, y, 'asdal/gomnaru', 9 + i, dir='right')      # 0, 1: 곰나루시
for i, y in enumerate((8, 9, 10)): m.warp(45, y, 'asdal/haesong', 17 + i, dir='left')  # 2..4: 해송시
m.surfwild = [('tentacool', 20, 23, 30), ('wingull', 20, 23, 25), ('finneon', 21, 24, 12), ('mantyke', 21, 24, 6), ('wattrel', 21, 24, 10),
          ('finizen', 21, 24, 8), ('frillish', 21, 24, 8), ('pelipper', 23, 25, 6)]
m.fish = [('tentacool', 20, 23, 30), ('magikarp', 16, 21, 30), ('arrokuda', 20, 23, 15), ('horsea', 21, 24, 15, 'good'), ('carvanha', 22, 24, 15, 'good'),
          ('sharpedo', 24, 26, 5, 'good'), ('skrelp', 21, 24, 10, 'good'), ('clauncher', 21, 24, 10, 'good')]
m.trainer('r4_swim1', 12, 4, 'swimmer_m', '수영팬티소년', '수영팬티소년', [('tentacool', 21), ('finizen', 22)], 'swimmer_m',
          '바다는 넓고 나는 빠르다!', '숨이 차…', '해송시까지는 동쪽으로 쭉 가면 돼. 도중에 섬에서 쉬어 가.', face='down', sight=3)
m.trainer('r4_swim2', 24, 8, 'swimmer_f', '비키니 아가씨', '비키니 아가씨', [('luvdisc', 22), ('staryu', 22)], 'swimmer_f',
          '여기까지 헤엄쳐 오다니, 대단한걸?', '파도가 나를 버렸어.', '저 섬의 바위산에는 단단한 광석이 박혀 있대.', face='left', sight=4)
m.trainer('r4_swim3', 38, 8, 'swimmer_m', '수영팬티소년', '수영팬티소년', [('wattrel', 22), ('wailmer', 23)], 'swimmer_m',
          '기원단의 배가 이쪽으로 지나갔어. 해송시 쪽이었지.', '파도타기 실력도 좋구나.', '해송시 동쪽 바닷가 동굴… 요즘 수상한 사람들이 드나들어.', face='down', sight=3)
m.trainer('r4_fisher', 38, 11, 'fisherman', '낚시꾼', '낚시꾼', [('magikarp', 20), ('magikarp', 20), ('gyarados', 23)], 'fisherman',
          '낚싯대를 드리운 지 세 시간째…! 너라도 상대해 줘!', '오늘은 안 되는 날이군.', '좋은낚싯대가 있으면 사나운 이빨 포켓몬도 걸린다네.', face='left', sight=3)
m.item('it_r4a', 44, 11, 'superpotion', 2)
m.item('it_r4b', 27, 17, 'won', 2500, '모래에 반쯤 묻힌 동전 주머니다.')
m.ore('ore_r4a', 32, 12, ['iron', 'copper', 'silver'])
m.arena = 'beach'
m.save()
