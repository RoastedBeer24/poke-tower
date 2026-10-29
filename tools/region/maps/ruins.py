"""옛 도읍 유적: the ruined old capital east of 천둥봉, built from the fan-made Autumn Ruins tileset (TAAR).
Four stone statues must be touched in the order the carved plaques tell (asdal.ts `rp_*`) before the shrine's door
opens; inside is the 고분 (Emerald's Ancient Tomb), where 기원단 tries to wake the 쇠의 왕 (Registeel)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

DIRT = 571
WALK = [DIRT, 570, 572, 581, 582, 589, 590, 605, 606, 559, 565, 566, 567, 573, 574, 575, 583]
m = Map.taar('asdal/ruins', 32, 26, 'autumn_ruins', DIRT, name='옛 도읍 유적', walkable=WALK)
m.sec = 'ANCIENT_TOMB'


def tree(x, y):
    m.block(620, 2, 3, x, y)


for x in range(0, 32, 2):
    tree(x, 0)
    if x != 14:
        tree(x, 23)   # a gap in the south treeline: the road down to 6번 도로
for y in range(3, 23, 3):
    if y not in (12,):
        tree(0, y)
    tree(30, y)
m.block(576, 5, 5, 13, 4, walk=['00000', '00010', '00010', '00010', '00010'])   # the shrine: steps up, door at the back
m.block(528, 3, 3, 14, 10)                   # the great stone tablet before it
for x, y in ((6, 8), (24, 8), (6, 17), (24, 17)):   # the four statues (east, south, west, north)
    m.block(512, 2, 2, x, y)
m.block(516, 4, 2, 3, 3); m.block(516, 4, 2, 25, 3); m.block(516, 4, 2, 13, 19)   # carved plaques
for x in range(4, 12):
    m.tile(573 + (x % 3), x, 13); m.tile(573 + ((x + 1) % 3), x, 14)                # autumn tall grass
for x in range(20, 28):
    m.tile(573 + (x % 3), x, 13); m.tile(573 + ((x + 1) % 3), x, 14)
m.block(533, 3, 3, 26, 20); m.block(531, 2, 2, 3, 20); m.block(555, 2, 1, 9, 21)    # rocks, rubble
m.spawn = (3, 13)
for i, y in enumerate((12, 13)): m.warp(0, y, 'asdal/musan', 6 + i, dir='right')   # 0, 1: back to 천둥봉
m.warp(16, 5, 'asdal/tomb', 0)                                                     # 2: the shrine door
m.fixture('rp_door', 16, 6, unless='ruins_open')                                   # sealed until the puzzle is solved
for i, x in enumerate((14, 15)): m.warp(x, 25, 'asdal/route6', i, dir='up')       # 3, 4: south road to 6번 도로
# Rubble blocks the south road until the 쇠의 왕 is quieted (end of chapter 2).
for i, x in enumerate((14, 15)):
    m.npc(f'rn_seal{i}', x, 23, 'pushable_boulder', '', '무너진 돌무더기가 남쪽 길을 막고 있다.\n\n고분 쪽에서 울리는 쇳소리 때문인지, 돌들이 조금씩 흔들린다.', unless='ch2')
STATUES = {'ne': (24, 8), 'se': (24, 17), 'sw': (6, 17), 'nw': (6, 8)}
for k, (x, y) in STATUES.items():
    m.fixture(f'rp_{k}', x, y + 1); m.fixture(f'rp_{k}2', x + 1, y + 1)
m.sign(4, 4, '닳은 석판이다. 겨우 읽을 수 있다.\n「하나. 새벽은 동쪽 하늘 끝에서 시작되었다.」')
m.sign(26, 4, '닳은 석판이다.\n「둘. 해는 동쪽 땅으로 내려와 쇠를 달구었고,\n셋. 서쪽 땅에 이르러 그 쇠를 식혔다.」')
m.sign(15, 20, '닳은 석판이다.\n「넷. 마지막으로 서쪽 하늘의 별이 잠들었다.\n네 개의 돌을 그 차례대로 깨우는 자 앞에, 쇠의 왕이 잠든 문이 열리리라.」')
m.sign(15, 11, '거대한 석비다. 갈라진 틈 사이로 희미한 빛이 새어 나온다.\n\n「거울의 두 쪽이 모이는 날, 하늘의 문이 열린다」')
m.wild = [('pawniard', 29, 32, 15), ('bronzor', 29, 32, 15), ('baltoy', 29, 32, 12), ('sandshrew', 29, 31, 10), ('sigilyph', 30, 33, 6),
          ('golett', 30, 33, 8), ('nacli', 29, 32, 10), ('dwebble', 29, 31, 10), ('elgyem', 29, 32, 8), ('tinkatink', 30, 32, 6), ('varoom', 30, 33, 4),
          ('honedge', 30, 33, 10, 'night'), ('misdreavus', 30, 33, 12, 'night'), ('sinistea', 30, 33, 8, 'night'), ('greavard', 30, 33, 8, 'night'),
          ('litwick', 30, 33, 8, 'night'), ('carbink', 32, 33, 2)]
m.trainer('rn_grunt1', 22, 15, 'rocket_m', '단원', '기원단 단원', [('mightyena', 31), ('skrelp', 31)], 'rocket_grunt_m',
          '간부님의 의식을 방해하지 마라!', '크윽… 이럴 수가.', '석상 깨우는 순서…? 우리도 아직 못 풀었다. 그래서 간부님이 직접 오신 거고.', face='left', sight=4)
m.trainer('rn_grunt2', 9, 11, 'rocket_f', '단원', '기원단 단원', [('golbat', 31), ('skuntank', 32)], 'rocket_grunt_f',
          '여기서부턴 출입 금지야. 교리에 그렇게… 아니, 간부님이 그렇게 말씀하셨어!', '…으으.', '석판에 적힌 대로 하면 문이 열린대. 간부님이 그러셨어. 근데 석판이 너무 닳았어.', face='right', sight=4)
m.arena = 'ruins'
# Field weather (a daily roll) and who comes out only then.
m.weather = [('fog', 25), ('sand', 15), ('snow', 10)]
m.wild += [('duskull', 29, 32, 12, 'fog'), ('sinistea', 30, 33, 8, 'fog'), ('hippopotas', 29, 32, 15, 'sand'), ('sandile', 29, 32, 15, 'sand'), ('gible', 30, 32, 3, 'sand'), ('snorunt', 29, 32, 15, 'snow'), ('cubchoo', 29, 32, 12, 'snow'), ('snover', 30, 33, 10, 'snow')]
m.wild += [('fluttermane', 52, 55, 2, 'ch4'), ('screamtail', 52, 55, 2, 'ch4'), ('brutebonnet', 52, 55, 2, 'ch4')]   # 패러독스 포켓몬: after the gate opened (4장)
m.save()

# --- 고분: the tomb of the 쇠의 왕 (Emerald's Ancient Tomb, where Registeel sleeps).
tomb = Map.copy('asdal/tomb', 'AncientTomb', name='쇠의 왕의 고분')
tomb.warp(8, 29, 'asdal/ruins', 2)                       # 0
tomb.warp(8, 20, 'asdal/tomb', 2, dir='down')             # 1: the cave mouth into the inner chamber
tomb.warp(8, 11, 'asdal/tomb', 1, dir='up')               # 2
tomb.fixture('tomb_seal', 8, 21, unless='t:mago2')        # 이슈타르 (id mago2) stands guard; beaten, the way in is open
tomb.trainer('mago2', 8, 23, 'ariana', '이슈타르', '기원단 간부', [('crobat', 33), ('sharpedo', 33), ('toxapex', 34), ('golisopod', 35)], 'ariana',
             '또 너야? …마침 잘 왔어. 거울 반쪽이 이 안쪽의 왕을 부르고 있거든. 증인이 되게 해 줄게.', '…말도 안 돼. 내가, 또…!',
             '…', face='down', sight=5, reward=30, skill=3, boss=True, story=True)
tomb.npc('registeel', 8, 7, 'registeel', '', '…', unless='regi:registeel', story=True)
# All three kings caught: the giant who made them wakes where the 쇠의 왕 slept.
tomb.npc('regigigas', 8, 5, 'mon:regigigas', '', '…', when='regi3', unless='regi:regigigas', story=True)
tomb.sign(8, 2, '벽에 옛 글자가 새겨져 있다.\n⟪쇠의 왕은 거울을 지키노라⟫\n\n그 아래 글이 이어진다.\n⟪세 왕이 모두 모이면 그들을 빚은 거인이 깨어난다⟫')
tomb.arena = 'ruins'
tomb.save()
