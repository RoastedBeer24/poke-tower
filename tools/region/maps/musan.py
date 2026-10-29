"""천둥봉: a temple dojo on the mountain past 5번 도로, built from the fan-made Dojo tilesets (TAAR, assets/taar).
The dojo is the 격투 체육관 (관장 엔키두); the monks' quarters (요사채) heal you and sell supplies. East: 옛 도읍 유적."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

SAND = 527
RAKED = [648 + r * 8 + c for r in range(4) for c in range(4)]      # raked-sand circles
WALK = [SAND, 519, 512] + RAKED

m = Map.taar('asdal/musan', 32, 26, 'dojo_exterior', SAND, name='천둥봉', walkable=WALK)
m.sec = 'FORTREE_CITY'   # region map: Fortree's square (a fan tileset, no Emerald map of its own)
def hall(x, y):
    """The dojo building (7 wide, 9 tall): roof, then the front wall with its sliding door at (x + 3, y + 7)."""
    m.block(520, 7, 7, x, y)
    for i, v in enumerate([576, 577, 578, 583, 577, 581, 582]):
        m.tile(v, x + i, y + 7, walk=(i == 3))
    for i, v in enumerate([SAND, 585, 586, SAND, 585, 586, SAND]):
        m.tile(v, x + i, y + 8, walk=v == SAND)
    return (x + 3, y + 7)


# The temple's palisade all round (the dojo set's own wall, as in its example map), with the south gate
# (5번 도로) and a gap east (옛 도읍 유적).
FENCE, WALL_W, WALL_E = 604, 551, (551, 551)
m.tile(FENCE, 0, 0, 32, 2, walk=False)
m.tile(FENCE, 0, 24, 13, 2, walk=False); m.tile(FENCE, 19, 24, 13, 2, walk=False)
m.tile(526, 13, 24, 1, 2, walk=False); m.tile(600, 18, 24, 1, 2, walk=False); m.tile(609, 18, 23, walk=False)   # gate posts
m.tile(WALL_W, 0, 2, 1, 22, walk=False)
for y in list(range(2, 12)) + list(range(14, 24)):
    m.tile(WALL_E[y % 2], 31, y, walk=False)
gym_door = hall(12, 2)                     # 체육관 (도장)
yosa_door = hall(22, 12)                   # 요사채
for x, y in ((3, 3), (7, 3), (3, 15), (23, 3)):   # cherry trees
    m.block(624, 3, 3, x, y)
for x, y in ((4, 9), (26, 7), (20, 19)):    # red maples
    m.block(579, 1, 2, x, y)
m.block(648, 4, 4, 6, 11)                  # the raked-sand garden
m.block(592, 2, 2, 12, 21); m.block(592, 2, 2, 18, 21)    # stone lions at the gate
for x, y in ((2, 19), (3, 20), (2, 21), (28, 3), (29, 4)):  # bamboo
    m.block(591, 1, 2, x, y)
m.block(609, 3, 2, 26, 21)                  # stacked logs
m.block(653, 2, 2, 8, 20)                   # mossy rock
m.stamp('LittlerootTown', 7, 8, 1, 1, 16, 12); m.sign(16, 12, '천둥봉\n「몸을 닦는 자, 마음도 닦는다」\n북쪽: 천둥봉 도장 (포켓몬 체육관) · 동쪽: 옛 도읍 유적')
m.spawn = (15, 22)
m.warp(*gym_door, 'asdal/gym_fist', 0)      # 0
m.warp(*yosa_door, 'asdal/ms_yosa', 0)      # 1
for i, x in enumerate(range(14, 18)): m.warp(x, 25, 'asdal/route5', 4 + i // 2, dir='up')   # 2..5 south gate
for i, y in enumerate((12, 13)): m.warp(31, y, 'asdal/ruins', i, dir='left')          # 6, 7 east path
m.npc('ms_monk1', 9, 15, 'expert_m', '스님', '천둥봉은 천 년 동안 무예 닦는 이들이 머물러 온 산이네. 도장의 엔키두 사범은 젊지만, 그 주먹은 바위도 가르지. 목소리는 더 크고.', wander=2, later=[('ch2', '엔키두 사범이 자네 칭찬을 하더군. 그 녀석이 남을 칭찬하는 건 처음 봤네.'), ('ch4', '탑의 문 이야기는 들었네. 무예든 무엇이든, 결국 지키려는 마음이 이기는 법이지.')])
m.npc('ms_monk2', 20, 9, 'black_belt', '수련생', '하나! 둘! …사범님께 도전하려면 도장 안의 선배님들부터 넘어야 할걸!', face='left')
m.npc('ms_girl', 24, 22, 'girl_1', '참배객', '동쪽 너머에 옛 도읍의 폐허가 있대요. 밤이면 돌이 우는 소리가 들린다나 봐요.', wander=1, later=[('ch2', '폐허에서 돌 우는 소리가 그쳤대요. 쇠의 왕이 잠잠해졌나 봐요.')])
m.npc('ms_ghost', 7, 13, 'hex_maniac', '흐릿한 그림자', '…돌아가라… 쇠의 왕이 잠든 곳에… 손대지 마라…', time='night', story=True, face='down')
for i, y in enumerate((12, 13)):              # the east path is closed until 엔키두 lets you through
    m.npc(f'ms_gate{i}', 30, y, 'black_belt', '문지기 수련생', '동쪽 유적은 사범님 허락 없이는 못 지나간다. 도장에서 사범님을 이기고 와라!', unless='badge:fist', face='left')
m.item('it_ms1', 29, 21, 'superpotion', 2)
m.berry('br_ms1', 3, 11, 'lum')
# Field weather (a daily roll) and who comes out only then.
m.weather = [('snow', 30), ('fog', 10)]
m.save()

# --- 천둥봉 도장 (the 격투 gym): plank floor, shoji walls, the master's dais at the far end.
FLOOR = 556
gym = Map.taar('asdal/gym_fist', 13, 14, 'dojo_interior', FLOOR, outdoor=False, name='천둥봉 도장',
               walkable=[FLOOR, 555, 557, 563, 564, 565, 520, 521, 528, 529, 539, 540, 541, 547, 548, 549])
for x in range(0, 13, 3):
    gym.block(536, 3, 3, x, 0)              # shoji wall
gym.block(539, 3, 2, 5, 3)                 # the master's dais
for y in range(6, 12):                     # tatami lanes along both sides
    gym.tile(520 + (y % 2), 2, y); gym.tile(520 + (y % 2), 10, y)
gym.block(573, 2, 2, 6, 12, walk=['11', '11'])   # the sliding door
for x in (6, 7): gym.warp(x, 13, 'asdal/musan', 0)
gym.trainer('gf_1', 3, 8, 'black_belt', '수련생', '태권왕', [('timburr', 26), ('pancham', 26), ('mienfoo', 27)], 'black_belt_m',
            '주먹으로 대화하자!', '…졌다. 수련이 부족했어.', '사범님 포켓몬은 한 방 한 방이 무겁다. 상성을 잘 생각해.', face='right', sight=3, reward=10)
gym.trainer('gf_2', 9, 6, 'expert_f', '수련생', '배틀걸', [('meditite', 27), ('crabrawler', 27), ('riolu', 28)], 'black_belt_f',
            '마음을 비우고, 덤벼!', '훌륭한 집중력이야.', '사범님은 맞을수록 강해지는 포켓몬을 쓰셔. 오래 끌면 불리해.', face='left', sight=3, reward=10)
gym.trainer('danya', 6, 4, 'chuck', '엔키두', '관장', [('hitmontop', 29), ('hawlucha', 29), ('lucario', 30), ('hariyama', 31)], 'chuck',
            '하하하! 왔구나! 천둥봉 도장 사범, 엔키두다!\n\n말은 필요 없다. 주먹이 다 말해 줄 테니까. 덤벼라!', '하하하! 졌다, 졌어! 네 주먹엔 망설임이 없구나!',
            '…', face='down', sight=0, reward=24, skill=3, boss=True, story=True, last='좋다, 마지막 한 수다! 온 힘으로 간다!')
gym.arena = 'dojo'
gym.save()

# --- 요사채: the monks' quarters (a monk heals your Pokémon, another sells supplies).
yosa = Map.taar('asdal/ms_yosa', 11, 9, 'dojo_interior', 520, outdoor=False, name='도장 숙소',
                walkable=[520, 521, 528, 529, 514, 516, 524, 517, 518, 519, 525, 526, 527, 533, 534, 535])
for x in range(0, 11, 3):
    yosa.block(536, 3, 3, x, 0)
for y in range(3, 7):
    for x in range(11):
        yosa.tile(520 + ((x + y) % 2), x, y)
yosa.block(517, 3, 3, 4, 3)                # rug
yosa.block(598, 2, 1, 1, 4)                # low tea table
yosa.block(573, 2, 2, 5, 7, walk=['11', '11'])
for x in (5, 6): yosa.warp(x, 8, 'asdal/musan', 1)
yosa.npc('monk', 4, 4, 'old_man', '주지 스님', '…', story=True, face='down')
yosa.npc('clerk_ball', 8, 5, 'old_woman', '보살', '…', story=True, face='left')
yosa.npc('ms_novice', 2, 6, 'boy_2', '동자승', '스님 말씀이, 마음이 흐린 사람은 유적의 문을 못 연대요. 거울처럼 맑아야 한대요.\n\n…이건 비밀인데요, 법당 기둥 뒤에서 이런 걸 주웠어요. 옛 글자 같아요. 드릴게요.', wander=1, glyph=4)
yosa.save()
