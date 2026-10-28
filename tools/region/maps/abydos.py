"""4장 「탑의 문」 (4): 아비도스 계곡 (FireRed's Ruin Valley, Six Island) west of 니네베: 우제트's land, and their sanctuary
in the hole at its heart (FireRed's Tanoby Ruins chamber). 아누비스 (Koga) keeps the way down; 라 (Lance) waits below."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/abydos', 'fr:SixIsland_RuinValley', name='아비도스 계곡')
m.outdoor = True
m.sec = 'ROUTE_119'
m.border = [m.cells[2 * m.w + 2]] * 4
for i, y in enumerate((9, 10, 11, 12)): m.warp(47, y, 'asdal/nineveh', 8 + i, dir='left')   # 0..3: 니네베
for y in range(31, 37): m.cells[y * m.w + 33] = m.cells[y * m.w + 32]   # a one-way ledge into a dead end (its way back is a FireRed-only stair): plain ground
m.warp(*m.src_warps[0], 'asdal/ujet', 0)                                                  # 4: 우제트의 성소
m.trainer('anubis', 21, 27, 'koga', '아누비스', '우제트', [('crobat', 52), ('toxicroak', 52), ('venomoth', 52), ('muk', 53), ('drapion', 54)], 'koga',
          '…그림자 속에서 너를 지켜보았다. 나는 아누비스. 죽은 자의 길을 지키는 자의 이름을 받았지.\n\n성소로 내려가려면, 저울에 네 마음을 달아 보아야 한다. 깃털보다 가볍다면 지나가라.',
          '…깃털보다 가볍군. 아니, 무게가 없는 것은 아니다. 다만 흔들리지 않을 뿐.',
          '라 님께서 아래에서 기다리신다. 가라.', face='right', sight=3, reward=60, skill=3, boss=True, when='t:sekhmet', unless='t:anubis', story=True)
m.trainer('ab_ujet1', 18, 15, 'psychic_m', '하얀 옷의 수호자', '우제트', [('xatu', 50), ('hypno', 50), ('sigilyph', 51)], 'psychic_m',
          '이 계곡의 모래는 모래강에서 실어 온 것이다. 함부로 밟지 마라.', '…모래가 흩어졌군.', '우리 조상은 배를 타고 이곳까지 왔다. 별이 가리키는 대로.', face='down', sight=4)
m.trainer('ab_ujet2', 33, 21, 'psychic_m', '하얀 옷의 수호자', '우제트', [('claydol', 51), ('runerigus', 51)], 'psychic_m',
          '문은 닫혀 있어야 한다. 그것이 우리가 이 땅에 온 이유다.', '…', '거울을 부수지 못한다면, 적어도 지켜라.', face='left', sight=4)
m.item('it_ab1', 6, 33, 'won', 10000, '모래에 반쯤 묻힌 상자다. 이국의 문양이 새겨져 있다.')
m.item('it_ab2', 38, 23, 'maxrevive', 1)
m.wild = [('sandile', 48, 51, 15), ('hippopotas', 48, 51, 15), ('sigilyph', 49, 52, 10), ('yamask', 48, 51, 12), ('cofagrigus', 50, 52, 4),
          ('baltoy', 48, 51, 12), ('trapinch', 48, 51, 12), ('maractus', 49, 51, 8), ('rhydon', 50, 52, 5), ('bronzor', 48, 51, 7, 'night')]
m.weather = [('sand', 35)]
m.wild += [('runerigus', 50, 52, 6, 'sand'), ('hippowdon', 51, 53, 4, 'sand')]
m.wild += [('sandyshocks', 54, 56, 2, 'ch4'), ('greattusk', 54, 56, 2, 'ch4')]   # 패러독스: the gate twisted time
m.surfwild = [('marill', 48, 50, 30), ('psyduck', 48, 50, 30)]
m.arena = 'desert'
m.save()

# --- 우제트의 성소 (Tanoby Ruins' Monean Chamber): 라 tells what the gate is.
u = Map.copy('asdal/ujet', 'fr:SevenIsland_TanobyRuins_MoneanChamber', name='우제트의 성소')
u.sec = 'ROUTE_119'
u.warp(*u.src_warps[0], 'asdal/abydos', 4)
u.trainer('ra', 11, 4, 'lance', '라', '우제트의 수장', [('aerodactyl', 53), ('charizard', 54), ('gyarados', 54), ('salamence', 55), ('dragonite', 56)], 'lance',
          '…왔구나. 나는 라. 우제트를 이끌고 있다.\n\n우리의 조상은 바다 건너 모래강 가에서 별을 읽던 사제들이었다. 그들은 탑 꼭대기의 문 너머를 보았다. 하늘이 이름을 얻기 전의 바다, 모든 것이 아직 정해지지 않은 물을.\n\n그 물이 넘치면 세상은 처음으로 돌아간다. 그래서 그들은 거울을 쪼개고, 문 앞에 눈을 새겼다. 「우제트」, 지켜보는 눈을.\n\n…마르두크는 그 물을 원한다. 너는 무엇을 원하지? 말로는 알 수 없겠지. 보여 다오.',
          '…그래. 네 손이라면 거울을 맡겨도 되겠다.',
          '…', face='down', sight=0, reward=80, skill=3, boss=True, when='t:anubis', unless='ujet', story=True, last='…태양은 지기 전에 가장 붉다. 받아라!')
u.arena = 'temple'
u.save()
