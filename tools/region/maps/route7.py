"""7번 수로: the sea east of 등대시티, crossed with 파도타기 (Emerald's Route 105): reefs, sandbars, swimmers. On the
small island in the north, 얼음의 왕의 동굴 (Emerald's Island Cave, Regice): its inscription asks for stillness."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/route7', 'Route105', name='7번 수로')
m.outdoor = True
m.border = [m.cells[30 * m.w + 22]] * 4   # open sea all round
m.spawn = (2, 31)
# Emerald's reef walls off the strip along the west edge where 등대시티's sea comes in: take out the rock beside it, or
# nothing past the reef (the island cave, the swimmers) can be reached (tests/storyPlaythrough.test.ts).
gap = [(x, y) for y in (29, 30) for x in (2, 3)]
for x, y in gap: m.cells[y * m.w + x] = m.cells[30 * m.w + 22]
m.mend(gap)
for i, y in enumerate((30, 31)): m.warp(0, y, 'asdal/michuhol', 8 + i, dir='right')   # 0, 1: 등대시티
m.warp(*m.src_warps[0], 'asdal/icecave', 0)                                            # 2: 얼음의 왕의 동굴
m.trainer('r7_swim1', 10, 22, 'swimmer_m', '수영팬티소년', '수영팬티소년', [('floatzel', 38), ('tentacruel', 39)], 'swimmer_m',
          '등대시티 앞바다는 내 앞마당이야!', '파도에 밀렸어…', '북쪽 작은 섬에 동굴이 있어. 들어가면 이상하게 조용해져. 숨소리까지 크게 들릴 만큼.', face='left', sight=4)
m.trainer('r7_swim2', 22, 48, 'swimmer_f', '비키니 아가씨', '비키니 아가씨', [('lumineon', 38), ('golisopod', 39)], 'swimmer_f',
          '여기까지 헤엄쳐 오다니, 체력 좋네!', '숨이 차…', '모래톱에서 쉬어 가. 가끔 반짝이는 게 떠밀려 오거든.', face='up', sight=4)
m.trainer('r7_swim3', 14, 60, 'swimmer_m', '수영팬티소년', '수영팬티소년', [('wailmer', 39), ('pelipper', 39), ('barraskewda', 40)], 'swimmer_m',
          '남쪽 바다는 물살이 세. 조심해!', '오늘은 물살이 내 편이 아니었어.', '비 오는 날엔 랜턴처럼 빛나는 포켓몬이 올라와.', face='right', sight=4)
m.item('it_r7a', 14, 52, 'ppup', 1)
m.item('it_r7b', 16, 45, 'won', 6000, '모래톱에 떠밀려 온 상자다.')
m.item('it_r7c', 12, 21, 'fullrestore', 1)
m.surfwild = [('tentacruel', 37, 40, 25), ('wingull', 36, 39, 20), ('pelipper', 38, 40, 12), ('mantine', 38, 40, 8), ('lanturn', 38, 40, 10),
              ('finneon', 36, 39, 12), ('wailmer', 37, 40, 10), ('wailord', 40, 41, 2)]
m.fish = [('magikarp', 25, 35, 30), ('horsea', 36, 39, 20), ('chinchou', 36, 39, 15), ('seadra', 38, 40, 12, 'good'), ('relicanth', 38, 40, 4, 'good'),
          ('gyarados', 38, 41, 8, 'good')]
m.arena = 'sea'
m.weather = [('rain', 30), ('fog', 15)]
m.surfwild += [('lanturn', 38, 41, 15, 'rain'), ('dhelmise', 39, 41, 3, 'rain'), ('frillish', 37, 40, 15, 'fog'), ('jellicent', 39, 41, 6, 'fog')]
m.save()

# --- 얼음의 왕의 동굴 (Emerald's Island Cave): Regice behind a wall that opens for one who keeps still.
INSCRIPTION = '아무도 움직이지 말고 예순을 세라 고요한 자에게 얼음의 왕이 문을 연다'
ic = Map.copy('asdal/icecave', 'IslandCave', name='얼음의 왕의 동굴')
ic.warp(8, 29, 'asdal/route7', 2)                          # 0
ic.warp(8, 20, 'asdal/icecave', 2, dir='down')              # 1: the cave mouth into the inner chamber
ic.warp(8, 11, 'asdal/icecave', 1, dir='up')                # 2
ic.fixture('ic_seal', 8, 21, unless='ic_open')
ic.npc('ic_text', 7, 20, 'none', '', f'벽에 옛 글자가 새겨져 있다.\n\n⟪{INSCRIPTION}⟫', fixture=True, story=True)   # reading it starts the stillness (TownLobby)
ic.npc('regice', 8, 7, 'regice', '', '…', unless='regi:regice', story=True)
ic.sign(8, 2, '벽에 옛 글자가 새겨져 있다.\n\n⟪세 왕이 모두 모이면 거인이 깨어난다⟫')
ic.arena = 'ice_cave'
ic.save()
