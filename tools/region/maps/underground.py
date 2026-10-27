"""지하대동굴: the tunnels under 아스달, reached anywhere outdoors with the 탐사 키트 (from the 지하 탐험가 in 청동시).
Pokémon Platinum's Underground, walked on Emerald's Granite Cave B2F. Sparkling walls (m.dig) open the Platinum
digging minigame (ui/components/Dig.tsx); a few of them sparkle each day. The two halves of the cave are joined by
their ladders; the other ladders are buried."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/underground', 'GraniteCave_B2F', name='지하대동굴')
m.spawn = (14, 14)
m.warp(12, 3, 'asdal/underground', 1)    # 0: the upper east gallery <-> the lower hall
m.warp(29, 13, 'asdal/underground', 0)    # 1
m.warp(8, 5, 'asdal/underground', 3)      # 2: the upper west gallery <-> the south-east corner
m.warp(28, 21, 'asdal/underground', 2)    # 3
for x, y in ((29, 2),):
    m.close(x, y, '사다리가 더 깊은 곳으로 이어져 있지만, 무너진 흙더미에 막혀 있다.')
m.npc('ug_guide', 17, 14, 'hiker', '지하 탐험가 조수', '…', story=True, face='down')
m.npc('ug_digger', 24, 18, 'man_5', '광부', '반짝이는 벽은 날마다 자리를 옮겨. 어제 판 곳을 또 찾지 말고, 반짝임을 따라가라고.\n\n망치는 시원하게 파이지만 벽이 금방 무너져. 보물이 보이면 곡괭이로 바꿔.', wander=2)
m.npc('ug_girl', 4, 3, 'picnicker', '탐험가 소녀', '구슬을 대장간에 가져가면 녹여서 광석으로 써 준대. 빨강구슬은 구리, 파랑구슬은 쇠, 펄구슬은 은!', wander=1)
for i, (x, y) in enumerate([(9, 2), (25, 2), (10, 5), (14, 10), (20, 10), (8, 11), (26, 11), (5, 13), (17, 13),
                            (25, 15), (16, 16), (10, 17), (6, 19), (11, 21)]):
    m.dig(f'dig_{i}', x, y)
m.arena = "cave"
m.save()
