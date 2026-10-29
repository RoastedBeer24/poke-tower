"""5장 「문 너머」: what lies past the gate at the top of the tower. Real Emerald maps only: Navel Rock (the island
of 「처음의 바다」: its harbor, the shore, the caves down to the bottom, where the deep's heart sleeps) and Pacifidlog
Town as 「잠긴 마을」 (마르두크's village as it was on the evening before the tidal wave, kept by the old sea).

Reached from the tower top once 에레시키갈 has let you pass (`ch5_gate`); 토트 at the harbor takes you back.
Story roles by id in client/src/ui/asdal.ts (marduk3, kyogre, thoth_bd, ra_gate...)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

# --- 문 너머의 나루: where the gate lets you out (Navel Rock's harbor house, the ferry gone).
hb = Map.copy('asdal/bd_harbor', 'NavelRock_Harbor', name='문 너머의 나루')
hb.warp(8, 2, 'asdal/bd_shore', 0)
hb.npc('thoth_bd', 10, 4, 'will', '토트', '…', when='ch5_gate', story=True, face='left')
hb.arena = 'beach'
hb.sec = None
hb.autodir = True
hb.save()

# --- 처음의 바다: the island. The gate's harbor below, the cave into the rock above, the sea all round; west across the
# water the lights of the drowned village.
sh = Map.copy('asdal/bd_shore', 'NavelRock_Exterior', name='처음의 바다')
sh.outdoor = True
sh.warp(10, 18, 'asdal/bd_harbor', 0)                 # 0
sh.warp(10, 10, 'asdal/bd_entrance', 1)               # 1
for i, y in enumerate((11, 12, 13)):                  # 2-4: west over the sea to the village
    sh.warp(0, y, 'asdal/bd_village', 1 + i, dir='right')
sh.npc('lyra_seal', 10, 11, 'lyra', '리라', '…저기 봐. 서쪽 바다에 불빛이 있어. 이런 데에 마을이?\n\n동굴 안쪽에서는 물 우는 소리가 나. 무섭다는 게 아니라… 먼저 저 불빛부터 가 보자.\n\n그 사람은 바다를 오래 보는 사람이었잖아. 바다가 있는 쪽에 있을 거야.',
       when='ch5_gate', unless='ch5_marduk', story=True, face='down')
sh.sign(13, 16, '파도에 닳은 바위에 쐐기 문자가 새겨져 있다.\n\n「위에 하늘이 아직 이름을 얻지 못하고, 아래에 땅이 아직 이름을 얻지 못했을 때, 단물과 짠물이 한데 섞여 있었다…」')
sh.surfwild = [('relicanth', 60, 63, 25), ('omastar', 60, 63, 15), ('kabutops', 60, 63, 15), ('carracosta', 60, 63, 15), ('wailord', 61, 64, 15),
               ('dhelmise', 61, 64, 8), ('dracovish', 62, 64, 4), ('arctovish', 62, 64, 3)]
sh.arena = 'beach'
sh.sec = None
sh.autodir = True
# The ferry brought you here in the original: its sea is walled off. Here you cross it with 파도타기.
sh.save()
for y in range(sh.h):
    for x in range(sh.w):
        if sh.behav[y][x] == 0x15:
            sh.cells[y * sh.w + x] &= ~(3 << 10)
sh.save()

# --- 잠긴 마을: Pacifidlog on its rafts, the evening before the festival twenty years ago. Its people are memories
# (they don't see you), but for one boy who only ever watched the sea.
vg = Map.copy('asdal/bd_village', 'PacifidlogTown', name='잠긴 마을')
vg.outdoor = True
shut = '문이 열리지 않는다. 안에서 웃음소리가 들리는 것 같다…'
for x, y in vg.src_warps:
    if (x, y) != (16, 13):
        vg.close(x, y, shut)
vg.warp(16, 13, 'asdal/bd_house', 0)                  # 0: the house by the sea
for i, y in enumerate((17, 18, 19)):                  # 1-3: east over the sea, back to the island
    vg.warp(19, y, 'asdal/bd_shore', 2 + i, dir='left')
mem = '\n\n(희미하게 비치는 사람이다. 말을 걸어도 이쪽을 보지 않는다.)'
vg.npc('vg_girl', 10, 23, 'girl_1', '소녀', '내일은 바다 축제래! 아빠가 제일 큰 물고기를 잡아 온댔어.' + mem, when='ch5_gate', unless='ch5_marduk', wander=1)
vg.npc('vg_fisher', 16, 15, 'fisherman', '어부', '오늘 바람이 이상하구먼. 갈매기가 한 마리도 안 보여.\n\n…뭐, 별일이야 있겠나. 이 마을은 백 년 동안 바다 위에 떠 있었는데.' + mem, when='ch5_gate', unless='ch5_marduk', face='left')
vg.npc('vg_mom', 3, 24, 'woman_2', '아주머니', '우리 애 못 봤어요? 바다만 보면 넋을 놓는 녀석이라. 저녁 먹으라고 불러도 안 와요.' + mem, when='ch5_gate', unless='ch5_marduk', face='up')
vg.npc('vg_elder', 12, 26, 'old_man', '노인', '이 마을은 내 할아버지의 할아버지 때부터 물 위에 떠 있었지.\n\n뭍에 집을 지으면 땅이 사람을 갈라놓고, 물 위에 지으면 물이 사람을 이어 준다고들 했어.' + mem, when='ch5_gate', unless='ch5_marduk', face='up')
vg.npc('vg_youth', 2, 14, 'man_3', '청년', '축제 준비는 다 끝났어. 내일 아침 해가 뜨면 시작이야.\n\n…이상하네. 해가 진 지 한참 됐는데, 밤이 오질 않아.' + mem, when='ch5_gate', unless='ch5_marduk', face='down')
vg.npc('vg_boy', 9, 16, 'boy_1', '바다를 보는 소년', '바다는 화가 나면 무섭대. 그래도 우리 마을은 바다 위에 있으니까 괜찮대. 바다랑 친하니까.\n\n…어? 누구야? 처음 보는데. 다른 사람들은 아무도 대답을 안 해 주는데, 너는 들려?',
       when='ch5_gate', unless='ch5_marduk', face='up')
vg.trainer('marduk3', 11, 14, 'giovanni', '마르두크', '기원단 두목',
           [('honchkrow', 64), ('nidoking', 64), ('krookodile', 65), ('kingdra', 65), ('rhyperior', 66), ('tyranitar', 67)], 'giovanni',
           '…왔구나, 꿈꾸는 아이야.\n\n보아라. 내 마을이다. 스무 해 전 그 저녁 그대로다. 축제 전날, 바람이 이상하던 저녁.\n\n여기서는 아무도 죽지 않는다. 내일이 오지 않으니까.\n\n…나는 이곳을 지킨다. 문을 다시 열어, 바깥의 모든 것을 이 저녁으로 데려오겠다.\n\n막겠다면, 마지막으로 겨루자.',
           '…그런가.',
           '…', face='down', sight=0, reward=150, skill=3, boss=True, when='ch5_gate', unless='ch5_marduk', story=True,
           last='…이것이 내가 가진 전부다.')
vg.surfwild = [('mantine', 60, 63, 25), ('lanturn', 60, 63, 20), ('relicanth', 60, 63, 15), ('wailord', 61, 64, 15), ('lumineon', 60, 63, 15), ('alomomola', 61, 64, 10)]
vg.arena = 'beach'
vg.sec = None
vg.save()

hs = Map.copy('asdal/bd_house', 'PacifidlogTown_House1', name='바닷가의 집')
for x, y in hs.src_warps: hs.warp(x, y, 'asdal/bd_village', 0)
hs.npc('vg_father', 3, 5, 'man_5', '아버지', '내일 축제 배는 우리 애가 처음으로 노를 젓기로 했어. 녀석, 오늘 밤 잠도 못 자겠지.' + mem, when='ch5_gate', unless='ch5_marduk', face='right')
hs.npc('vg_mother', 6, 4, 'woman_4', '어머니', '그 애는 커서 뭐가 될까요. 바다를 저렇게 좋아하니 뱃사람이 되겠죠.\n\n…무엇이 되든, 무사하기만 하면 돼요.' + mem, when='ch5_gate', unless='ch5_marduk', face='down')
hs.sec = None
hs.save()

# --- 바다의 심장: the cave into the rock, down to the bottom where the deep sleeps. The way up is shut by light.
en = Map.copy('asdal/bd_entrance', 'NavelRock_Entrance', name='바다의 심장')
en.warp(10, 5, 'asdal/bd_b1f', 0)                      # 0
en.warp(10, 26, 'asdal/bd_shore', 1)                   # 1
en.arena = 'cave'
en.sec = None
en.autodir = True
en.save()

b1 = Map.copy('asdal/bd_b1f', 'NavelRock_B1F', name='바다의 심장')
b1.warp(4, 3, 'asdal/bd_entrance', 0)                  # 0
b1.warp(18, 9, 'asdal/bd_fork', 0)                     # 1
b1.arena = 'cave'
b1.sec = None
b1.autodir = True
b1.save()

fk = Map.copy('asdal/bd_fork', 'NavelRock_Fork', name='바다의 심장')
fk.close(4, 6, '위로 오르는 길은 눈부신 빛에 막혀 있다. 지금은 오를 수 없다.')
fk.warp(11, 79, 'asdal/bd_b1f', 1)                     # 0
fk.warp(22, 6, 'asdal/bd_down1', 0)                    # 1
fk.arena = 'cave'
fk.sec = None
fk.autodir = True
fk.save()

d1 = Map.copy('asdal/bd_down1', 'NavelRock_Down01', name='바다의 심장')
d1.warp(3, 3, 'asdal/bd_fork', 1)                      # 0
d1.warp(5, 5, 'asdal/bd_down2', 1)                     # 1
d1.sec = None
d1.autodir = True
d1.save()

d2 = Map.copy('asdal/bd_down2', 'NavelRock_Down11', name='바다의 심장')
d2.warp(5, 5, 'asdal/bd_bottom', 0)                    # 0
d2.warp(3, 3, 'asdal/bd_down1', 1)                     # 1
d2.sec = None
d2.autodir = True
d2.save()

bt = Map.copy('asdal/bd_bottom', 'NavelRock_Bottom', name='바다의 심장 밑바닥')
bt.warp(14, 19, 'asdal/bd_down2', 0)                   # 0
bt.npc('kyogre', 11, 13, 'mon:kyogre', '', '…', when='ch5_marduk', unless='kyo:caught', story=True, face='down')
bt.npc('marduk_bt', 10, 16, 'giovanni', '마르두크', '…저것이 처음의 바다, 티아마트의 심장이다.\n\n옛 마르두크는 저것을 둘로 갈라 하늘과 땅을 만들었다지. …나는 가르지 않겠다. 잠재울 뿐이다.', when='ch5_marduk', unless='ch5', story=True, face='up')
bt.npc('lyra_bt', 12, 16, 'lyra', '리라', '…엄청 커. 근데 화난 게 아니라, 잠이 덜 깬 것 같아.\n\n우리가 깨운 거니까, 우리가 다시 재워 주자.', when='ch5_marduk', unless='ch5', story=True, face='up')
bt.arena = 'abyss'
bt.sec = None
bt.autodir = True
bt.save()
