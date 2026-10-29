"""4장 「탑의 문」 (5): 첨탑시티 포켓몬 타워의 꼭대기 (FireRed's Trainer Tower roof). Reached from the tower lobby's
elevator once 라 has given you his trust (`ujet`). 마르두크 and his officers wait at the gate; the chapter ends here."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/towertop', 'fr:TrainerTower_Roof', name='포켓몬 타워 꼭대기')
m.sec = 'MAUVILLE_CITY'
for x, y in m.src_warps: m.warp(x, y, 'MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY', 0)
m.spawn = (13, 6)
m.trainer('marduk2', 8, 7, 'giovanni', '마르두크', '기원단 두목', [('honchkrow', 55), ('nidoking', 56), ('krookodile', 56), ('tyranitar', 57), ('rhyperior', 57), ('garchomp', 58)], 'giovanni',
          '…왔구나. 거울을 들고.\n\n들리느냐. 문 너머에서 물이 차오르는 소리가. 하늘이 이름을 얻기 전의 바다, 티아마트의 물이다.\n\n옛 마르두크는 그 바다를 갈라 하늘과 땅을 만들었다. 그때부터 모든 것이 갈라졌지. 바다와 뭍, 산 자와 죽은 자.\n\n나는 그것을 다시 하나로 되돌린다. 처음으로 돌아가면, 더는 아무도 아무것도 잃지 않는다.\n\n…거울을 넘겨라. 아니면 끝까지 막아 보아라, 꿈꾸는 아이야.',
          '…그런가. 끝까지 막는구나.',
          '…', face='right', sight=0, reward=120, skill=3, boss=True, when='ujet', unless='ch4', story=True, last='…처음으로 돌아가는 것을 두려워하지 마라. 이것이 마지막이다!')
m.npc('anu_top', 6, 7, 'archer', '아누', '…', when='ujet', unless='ch4', story=True, face='right')
m.npc('ishtar_top', 7, 8, 'ariana', '이슈타르', '…', when='ujet', unless='ch4', story=True, face='right')
m.npc('ra_top', 14, 7, 'lance', '라', '…', when='t:marduk2', unless='ch4', story=True, face='left')
m.npc('hanui_top', 12, 8, 'lyra', '리라', '…', when='ujet', unless='ch4', story=True, face='left')
m.sign(14, 5, '탑 꼭대기에 커다란 문이 서 있다. 문틀에는 계단 모양의 탑과 여덟 갈래 별, 그리고 하나의 눈이 새겨져 있다.\n\n⟪하늘의 문은 거울로 열리고 눈으로 닫힌다⟫')

# --- 5장 「문 너머」: after the league and the remnants (ch5ready = fame + giwon), someone knocks on the gate from inside.
# 에레시키갈 tests the hand that will open it; then 라 holds the gate with the eye while you go through (ch5_gate).
m.trainer('eresh5', 8, 7, 'mystic_f', '에레시키갈', '기원단', [('spiritomb', 62), ('mismagius', 62), ('froslass', 63), ('dusknoir', 63), ('chandelure', 64), ('gengar', 65)], 'hex_maniac',
          '…들리느냐. 사흘째다. 문 안쪽에서 누군가 두드린다. 세 번, 쉬고, 다시 세 번.\n\n그분의 버릇이다. 무언가를 정하기 전에 탁자를 세 번 두드리시지.\n\n라는 문을 열 수 없다고 한다. 거울을 가진 너만이 연다고. …그러니 확인하겠다. 문 너머로 그분을 데리러 갈 손이, 네 손이어도 되는지.',
          '…그래. 네 손이다.',
          '…', face='right', sight=0, reward=100, skill=3, boss=True, when='ch5ready', unless='ch5_gate', story=True, last='…이 아이들도 나와 같다. 기다리는 일에는 익숙하지.')
m.npc('nergal5', 6, 7, 'proton', '네르갈', '…누님은 사흘 동안 저 문 앞을 안 떠났어. 나도 마찬가지고. 뭐, 딱히 할 일도 없으니까.', when='ch5ready', unless='ch5_gate', story=True, face='right')
m.npc('ra5', 14, 7, 'lance', '라', '…문이 두드려지고 있다. 안에서.\n\n우제트의 눈은 문을 닫을 수는 있어도 열 수는 없다. 거울을 가진 자만이 연다.', when='ch5ready', unless='ch5_gate', story=True, face='left')
m.npc('lyra5', 12, 8, 'lyra', '리라', '왔구나! 할아버지가 그러는데, 밤마다 탑 꼭대기에서 소리가 난대.\n\n…나도 갈 거야. 이번엔 처음부터 끝까지 내 눈으로 볼 거야.', when='ch5ready', unless='ch5_gate', story=True, face='left')
m.npc('ra_door', 14, 7, 'lance', '라', '…', when='ch5_gate', unless='ch5', story=True, face='left')
# After 5장: the gate shut by both, the mirror and the eye; those who waited stay on.
m.npc('eresh_after', 8, 7, 'mystic_f', '에레시키갈', '…그분은 등대항으로 가셨다. 아누가 기다리는 곳으로. 나는 뒤따라가지 않겠다. 이번엔 그분이 스스로 걸어가셨으니까.\n\n…고맙다. 네 손이라서 다행이었다.', when='ch5', story=True, face='right')
m.npc('nergal_after', 6, 7, 'proton', '네르갈', '누님이 웃었어. 몇 년 만인지 몰라.\n\n…다음에 배틀이나 한 판 하자. 이번엔 진심으로.', when='ch5', story=True, face='right')
m.npc('ra_after', 14, 7, 'lance', '라', '문은 닫혔다. 이번엔 부수지도, 억지로 열지도 않았다.\n\n우제트는 여기 남아 문을 지킨다. 기원단의 남은 자들과 함께. …천 년 만에 처음으로, 문 앞에 두 무리가 나란히 섰구나.', when='ch5', story=True, face='left')
m.arena = 'end'
m.save()
