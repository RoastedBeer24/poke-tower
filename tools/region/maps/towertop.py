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
m.arena = 'end'
m.save()
