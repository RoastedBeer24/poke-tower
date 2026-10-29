"""4장 「탑의 문」 (2): 9번 수로 (Emerald's Route131) south of 에리두시, and 하늘기둥 (Sky Pillar, whole: entrance cave,
outside, five floors, the top). The last stair the sky builders raised before the tower; the sky dragon sleeps on top.
우제트 keep the way shut until 토트 is beaten; inside, 기원단 grunts and 네르갈 (Proton); on top 마르두크 and 리라."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, map_meta

# --- 9번 수로 (Route131).
r = Map.copy('asdal/route9', 'Route131', name='9번 수로')
r.outdoor = True
r.border = [r.cells[25 * r.w + 30]] * 4
# The pool round the pillar is shut in by rocks in the original: open a two-tile channel to the open sea.
water = r.cells[15 * r.w + 31]
for x, y in ((31, 17), (32, 17), (31, 18), (32, 18)):
    r.cells[y * r.w + x] = water
for i, x in enumerate((30, 31, 32, 33)): r.warp(x, 0, 'asdal/eridu', 9 + i, dir='down')    # 0..3: 에리두시
r.warp(*r.src_warps[0], 'asdal/sp_entrance', 0, dir='down')                              # 4: 하늘기둥 (a cave mouth over the water)
for i, y in enumerate((22, 23, 24, 25)): r.warp(59, y, 'asdal/ur', 4 + i, dir='left')      # 5..8: 우르 (아스달 리그)
for i, x in enumerate((50, 51, 52, 53)): r.warp(x, 0, 'asdal/eridu', 13 + i, dir='down')   # 9..12: 에리두 south-east sea
r.trainer('r9_swim1', 41, 32, 'swimmer_m', '도현', '수영팬티소년', [('golduck', 46), ('kingler', 46)], 'swimmer_m',
          '하늘기둥까지 가려고? 그 전에 나부터!', '물살이 반대였어…', '기둥 근처는 늘 바람이 거세. 새들도 안 다가가.', face='left', sight=4)
r.trainer('r9_swim2', 18, 19, 'swimmer_m', '경민', '수영팬티소년', [('floatzel', 46), ('starmie', 47)], 'swimmer_m',
          '여기서 수평선 끝까지 헤엄쳐 봤어!', '오늘은 여기까지…', '밤에 기둥 꼭대기가 빛나는 걸 봤어. 무언가 움직였어.', face='right', sight=4)
r.trainer('r9_swim3', 31, 25, 'swimmer_f', '예린', '비키니 아가씨', [('lumineon', 46), ('milotic', 47)], 'swimmer_f',
          '검은 배가 이 바다를 지나갔어. 너도 그쪽이야?', '…강하네.', '기둥 앞에는 하얀 옷 입은 사람들이 서 있었어.', face='down', sight=4)
r.trainer('r9_swim4', 52, 20, 'swimmer_f', '가은', '비키니 아가씨', [('pelipper', 46), ('dewgong', 46), ('lapras', 47)], 'swimmer_f',
          '노을 질 때 헤엄치는 게 제일 좋아!', '해가 졌네…', '기둥 쪽 하늘이 가끔 초록빛으로 번쩍여. 번개는 아닌 것 같아.', face='left', sight=4)
r.item('it_r9a', 15, 7, 'ultraball', 3)
r.surfwild = [('tentacruel', 45, 48, 30), ('pelipper', 45, 48, 20), ('wailmer', 45, 47, 15), ('mantine', 46, 48, 10), ('sharpedo', 46, 48, 10),
              ('lapras', 48, 49, 3)]
r.fish = [('magikarp', 30, 40, 25), ('staryu', 45, 47, 20), ('qwilfish', 45, 47, 15), ('lanturn', 46, 48, 10, 'good'), ('gyarados', 47, 49, 8, 'good')]
r.weather = [('rain', 30), ('fog', 20)]
r.surfwild += [('lanturn', 46, 48, 15, 'rain'), ('dhelmise', 47, 49, 3, 'fog')]
r.arena = 'sea'
r.save()

# --- 하늘기둥: every floor keeps its own warps, wired as in the original.
KEYS = {'ROUTE131': 'asdal/route9', 'SKY_PILLAR_ENTRANCE': 'asdal/sp_entrance', 'SKY_PILLAR_OUTSIDE': 'asdal/sp_outside',
        'SKY_PILLAR_1F': 'asdal/sp_1f', 'SKY_PILLAR_2F': 'asdal/sp_2f', 'SKY_PILLAR_3F': 'asdal/sp_3f', 'SKY_PILLAR_4F': 'asdal/sp_4f',
        'SKY_PILLAR_5F': 'asdal/sp_5f', 'SKY_PILLAR_TOP': 'asdal/sp_top'}


# Where you step when you arrive on these warps, when it isn't the tile below a top-wall stair.
LAND = {('asdal/sp_entrance', 14, 4): 'left', ('asdal/sp_outside', 17, 13): 'down', ('asdal/sp_top', 16, 14): 'down'}


def floor(key, src, name):
    f = Map.copy(key, src, name=name)
    for w in map_meta(src)['warp_events']:
        to = KEYS[w['dest_map'].replace('MAP_', '')]
        # Stairs along the top wall: you arrive on the tile below them.
        f.warp(w['x'], w['y'], to, 4 if to == 'asdal/route9' else int(w['dest_warp_id']), dir=LAND.get((key, w['x'], w['y']), 'down' if w['y'] < f.h // 2 else None))
    f.arena = 'temple'
    return f


ent = floor('asdal/sp_entrance', 'SkyPillar_Entrance', '하늘기둥 입구')
ent.arena = 'cave'
for i, x in enumerate((6,)):
    ent.npc(f'sp_guard{i}', x, 11, 'psychic_m', '우제트 수호자', '이 위는 하늘의 계단이다. 토트 님의 허락 없이는 아무도 오르지 못한다.\n\n…에리두의 관측소로 가라. 그분이 너를 보고 계신다.', unless='t:thoth', face='down')
ent.save()
out = floor('asdal/sp_outside', 'SkyPillar_Outside', '하늘기둥 바깥')
out.close(15, 20, '바위에 막힌 옛 문이다.')
out.trainer('sp_grunt1', 13, 7, 'giwon_m', '단원', '기원단 단원', [('mightyena', 47), ('crobat', 47)], 'giwon_m',
            '「거울은 하나로, 하늘은 처음으로!」 …여, 여기까지 쫓아왔어? 두목님은 벌써 꼭대기셔!', '…교리를 세 번이나 외웠는데.', '용이 깨어나면 하늘의 길이 열린대.\n\n…근데 용한테 물어보긴 한 걸까.', face='down', sight=4)
out.save()
f1 = floor('asdal/sp_1f', 'SkyPillar_1F', '하늘기둥 1층')
f1.trainer('sp_grunt2', 12, 4, 'giwon_f',   # beside the way up, not in it (9, 4 is the only way through)
           '단원', '기원단 단원', [('golbat', 47), ('weezing', 47), ('skuntank', 48)], 'giwon_f',
           '계단마다 우리가 지키고 있어!', '…이럴 수가.', '네르갈 님은 위층에 계셔. 그분은 웃으면서 싸워.', face='left', sight=4)
f1.save()
f2 = floor('asdal/sp_2f', 'SkyPillar_2F', '하늘기둥 2층')
f2.trainer('sp_grunt3', 4, 3, 'giwon_m', '단원', '기원단 단원', [('houndoom', 48), ('sandslash', 48)], 'giwon_m',
           '바닥이 무너지기 전에 돌아가!', '…바닥보다 내가 먼저 무너졌군.', '이 기둥은 하늘 거울을 만든 사람들이 쌓았대. 금 간 바닥은 밟지 마. 진짜로 무너지니까.', face='right', sight=4)
f2.save()
f3 = floor('asdal/sp_3f', 'SkyPillar_3F', '하늘기둥 3층')
f3.save()
f4 = floor('asdal/sp_4f', 'SkyPillar_4F', '하늘기둥 4층')
# The cracked floor over 3F's middle room gives way (as in Emerald, where you fall through it): that room's stairs are the
# only way up to the 4F corner with the stairs to 5F. You land below those stairs.
f4.warp(7, 4, 'asdal/sp_3f', 2, dir='down')
# Coming back down: the cracked floor in that corner drops you to 3F's main floor, below its east stairs (else the corner is a dead end).
f4.warp(1, 3, 'asdal/sp_3f', 1, dir='down')
f4.trainer('sp_grunt4', 3, 6, 'giwon_f', '단원', '기원단 단원', [('drapion', 48), ('honchkrow', 48)], 'giwon_f',   # not in the one-tile way to the hole
           '두목님의 의식을 방해하지 마!', '…두목님, 죄송합니다.', '마르두크 님은 옛날 신의 이름을 받으셨어. 혼돈의 바다를 가른 신.', face='up', sight=2)
f4.save()
f5 = floor('asdal/sp_5f', 'SkyPillar_5F', '하늘기둥 5층')
f5.trainer('nergal', 9, 3, 'proton', '네르갈', '기원단 간부', [('golbat', 48), ('weezing', 48), ('scizor', 49), ('drapion', 50)], 'proton',
           '아, 네가 그 꼬마구나. 아누를 이기고, 이슈타르를 두 번이나 울린.\n\n난 네르갈. 역병과 저승의 신 이름이지. 무너지는 걸 구경하는 게 취미야. 탑이든, 사람이든.\n\n…위로는 못 가. 네가 무너지는 걸 먼저 봐야겠거든.',
           '…하, 웃음이 안 나오네.',
           '두목님은 위에서 용을 깨우고 계셔. …가 봐. 어차피 무너질 거면, 제일 높은 데서 무너지는 게 볼만하잖아.', face='down', sight=4, reward=50, skill=3, boss=True, story=True)
f5.save()
top = floor('asdal/sp_top', 'SkyPillar_Top', '하늘기둥 꼭대기')
top.npc('rayquaza', 14, 6, 'mon:rayquaza', '', '…', unless='sky', story=True, face='down')
top.trainer('marduk1', 13, 9, 'giovanni', '마르두크', '기원단 두목', [('honchkrow', 50), ('nidoking', 51), ('krookodile', 51), ('rhyperior', 52), ('garchomp', 53)], 'giovanni',
            '왔구나, 꿈꾸는 아이야.\n\n이 용은 하늘의 길을 지킨다. 두물 왕국의 옛 사제들은 무슈후슈라 불렀지. 내 이름의 신이 부리던 짐승이다.\n\n용이 깨어나면 문까지 길이 열린다. …막겠다면, 막아 봐라.',
            '…훌륭하다. 거울이 너를 고른 이유를 알겠군.',
            '…', face='down', sight=0, reward=80, skill=3, boss=True, when='t:nergal', unless='sky', story=True, last='…용이 지켜보고 있다. 실망시키지 마라.')
top.npc('hanui_sky', 10, 9, 'lyra', '리라', '…', when='t:nergal', unless='sky', story=True, face='right')
top.save()
