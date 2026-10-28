"""아스달 리그 (A2): 우르 (Emerald's Ever Grande City: the shore in the south, the league on the heights), 챔피언로드
(Victory Road, its three floors with their boulders and rocks), the league hall, four rooms of the 사천왕 and the
champion's room (Ever Grande's own rooms), and the 전당. Open once 4장 is over (`ch4`).
사천왕 (ancient kings and queens): 길가메시 (Bruno, 격투), 아르테미시아 (Misty, 물), 다리우스 (Surge, 전기),
쿠푸 (Brock, 바위); champion 니므롯 (Blue), the builder of the first tower."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, map_meta

# --- 우르 (Ever Grande City).
m = Map.copy('asdal/ur', 'EverGrandeCity', name='우르')
m.outdoor = True
m.sec = 'EVER_GRANDE_CITY'
m.spawn = (19, 47)
m.warp(18, 5, 'asdal/lg_hall', 0)                 # 0: 리그 본관
m.warp(27, 48, 'asdal/ur_center', 0)              # 1
m.warp(18, 41, 'asdal/vr_1f', 0)                  # 2: 챔피언로드 입구
m.warp(18, 27, 'asdal/vr_1f', 1)                  # 3: 챔피언로드 출구
for i, y in enumerate((70, 71, 72, 73)): m.warp(0, y, 'asdal/route9', 5 + i, dir='right')   # 4..7: 9번 수로
m.sign(18, 52, '우르\n「가장 높은 계단을 쌓은 도시 — 아스달 리그」')
m.sign(19, 43, '챔피언로드\n「배지 여덟 개를 가진 트레이너만」')
m.sign(23, 15, '아스달 포켓몬 리그')
m.sign(29, 48, '포켓몬센터'); m.sign(28, 48, '포켓몬센터')
m.npc('ur_gate', 18, 42, 'man_4', '챔피언로드 경비원', '이 너머는 챔피언로드요. 배지 여덟 개를 모으고, 탑에서 벌어진 일을 끝맺은 트레이너만 들일 수 있소.', unless='ch4', face='down')
m.npc('ur_old', 22, 47, 'old_man', '할아버지', '우르는 옛날 가장 높은 계단 신전을 쌓았다는 도시의 이름이라네. 리그 본관도 그 신전 자리에 서 있지.\n\n챔피언은 그 계단을 처음 쌓은 왕의 이름을 받는다네.', face='down')
m.surfwild = [('tentacruel', 50, 53, 30), ('pelipper', 50, 53, 20), ('wailord', 52, 54, 10), ('lapras', 52, 54, 5), ('milotic', 52, 54, 3)]
m.fish = [('magikarp', 30, 40, 20), ('gyarados', 50, 54, 20, 'good'), ('kingdra', 52, 54, 5, 'good'), ('lanturn', 50, 53, 20)]
m.arena = 'mountain'
m.save()

cen = Map.copy('asdal/ur_center', 'EverGrandeCity_PokemonCenter_1F', name='우르 포켓몬센터')
for x, y in cen.src_warps[:2]: cen.warp(x, y, 'asdal/ur', 1)
for x, y in cen.src_warps[2:]: cen.close(x, y, '위층은 지금 닫혀 있다.')
cen.npc('nurse', 7, 2, 'nurse', '간호순', '…', story=True)
cen.save()

# --- 챔피언로드 (Victory Road): its floors wired as in the original; the boulders and rocks are real obstacles.
KEYS = {'EVER_GRANDE_CITY': 'asdal/ur', 'VICTORY_ROAD_1F': 'asdal/vr_1f', 'VICTORY_ROAD_B1F': 'asdal/vr_b1f', 'VICTORY_ROAD_B2F': 'asdal/vr_b2f'}
UR = {2: 2, 3: 3}   # Ever Grande's warp ids -> ours
LOOSE = {('asdal/vr_b1f', 20, 26), ('asdal/vr_b1f', 20, 25)}   # obstacles you could walk round anyway (no gate there)


def floor(key, src, name):
    f = Map.copy(key, src, name=name)
    f.autodir = True
    for w in map_meta(src)['warp_events']:
        to = KEYS[w['dest_map'].replace('MAP_', '')]
        f.warp(w['x'], w['y'], to, UR[int(w['dest_warp_id'])] if to == 'asdal/ur' else int(w['dest_warp_id']))
    for o in map_meta(src)['object_events']:
        g = o['graphics_id']
        if (g.endswith('PUSHABLE_BOULDER') or g.endswith('BREAKABLE_ROCK')) and (key, o['x'], o['y']) not in LOOSE:
            f.obstacle(f"{key.split('/')[1]}_ob{o['x']}_{o['y']}", o['x'], o['y'], 'boulder' if 'BOULDER' in g else 'rock')
    f.arena = 'cave'
    return f


v1 = floor('asdal/vr_1f', 'VictoryRoad_1F', '챔피언로드 1층')
v1.trainer('vr_a1', 33, 22, 'man_3', '정훈', '엘리트 트레이너', [('lucario', 54), ('staraptor', 54), ('glaceon', 55)], 'ace_trainer_m',
           '여기까지 왔다면 진짜야. 나도 그렇고.', '…진짜는 너였군.', '사천왕은 네 명. 쉬는 시간은 없어.', face='left', sight=4)
v1.trainer('vr_a2', 6, 15, 'woman_5', '세라', '엘리트 트레이너', [('gardevoir', 54), ('togekiss', 55)], 'ace_trainer_f',
           '배지 여덟 개? 나도 있어.', '…배지는 같아도 다르네.', '동굴 안은 길이 꼬여 있어. 바위를 잘 봐.', face='right', sight=4)
v1.trainer('vr_a3', 29, 17, 'woman_5', '나래', '엘리트 트레이너', [('altaria', 54), ('flygon', 55)], 'ace_trainer_f',
           '하늘을 나는 포켓몬도 이 동굴에선 걸어야 해!', '…날개가 꺾였어.', '…', face='down', sight=4)
v1.item('it_vr1', 40, 26, 'fullrestore', 1)
v1.item('it_vr2', 37, 39, 'maxrevive', 1)
v1.wild = [('golbat', 50, 53, 20), ('graveler', 50, 53, 15), ('onix', 50, 53, 10), ('hariyama', 51, 53, 10), ('lairon', 51, 53, 10), ('sableye', 50, 53, 8),
           ('medicham', 51, 53, 8), ('excadrill', 52, 54, 6), ('gabite', 52, 54, 3), ('carbink', 51, 53, 10)]
v1.save()
v2 = floor('asdal/vr_b1f', 'VictoryRoad_B1F', '챔피언로드 지하 1층')
v2.trainer('vr_b1', 37, 12, 'man_3', '승우', '엘리트 트레이너', [('metagross', 55), ('magnezone', 55)], 'ace_trainer_m',
           '강철은 꺾이지 않아!', '…휘었네.', '사천왕 중에 바위의 왕이 있대. 단단함으로는 아무도 못 당한다나.', face='left', sight=4)
v2.trainer('vr_b2', 26, 16, 'woman_5', '수정', '엘리트 트레이너', [('milotic', 55), ('vaporeon', 55)], 'ace_trainer_f',
           '물의 여왕을 만나기 전에 나부터!', '…파도에 휩쓸렸어.', '…', face='down', sight=4)
v2.item('it_vr3', 42, 8, 'ultraball', 5)
v2.wild = v1.wild
v2.save()
v3 = floor('asdal/vr_b2f', 'VictoryRoad_B2F', '챔피언로드 지하 2층')
v3.trainer('vr_c1', 15, 6, 'man_3', '형준', '엘리트 트레이너', [('salamence', 56), ('electivire', 55)], 'ace_trainer_m',
           '마지막 관문이다. 각오는 됐나?', '…됐군, 각오.', '나가면 바로 리그야. 센터에서 쉬고 가.', face='down', sight=4)
v3.trainer('vr_c2', 35, 22, 'woman_5', '은하', '엘리트 트레이너', [('roserade', 55), ('froslass', 55), ('lopunny', 55)], 'ace_trainer_f',
           '여기까지 오는 동안 무엇을 봤어?', '…많은 걸 봤구나.', '…', face='left', sight=4)
v3.item('it_vr4', 13, 8, 'fullrestore', 2)
v3.wild = v1.wild
v3.save()

# --- 리그 본관 and the rooms (Ever Grande's own). Each room's back door opens once its keeper is beaten.
hall = Map.copy('asdal/lg_hall', 'EverGrandeCity_PokemonLeague_1F', name='아스달 리그 본관')
for x, y in hall.src_warps[:2]: hall.warp(x, y, 'asdal/ur', 0)
for x, y in hall.src_warps[2:4]: hall.warp(x, y, 'asdal/lg_1', 0, dir='down')
hall.close(*hall.src_warps[4], '위층은 지금 닫혀 있다.')
hall.npc('nurse', 3, 2, 'nurse', '간호순', '…', story=True)
hall.npc('clerk_ball', 16, 2, 'mart_employee', '점원', '…', story=True, face='down')
hall.npc('lg_info', 8, 3, 'man_3', '리그 안내원', '이 문 너머는 사천왕의 방이오. 한번 들어가면 챔피언을 만나기 전까지 돌아 나올 수 없소.\n\n준비가 되었다면 들어가시오.', face='down')
hall.save()

E4 = [
    ('gilgamesh', '길가메시', 'bruno', 'bruno', 'EverGrandeCity_SidneysRoom', 'dojo',
     [('hitmonlee', 55), ('hitmonchan', 55), ('machamp', 56), ('conkeldurr', 56), ('lucario', 57)],
     '나는 길가메시. 사천왕의 첫 번째 방을 지킨다. 옛 우르크의 왕은 영원한 생명을 찾아 세상 끝까지 걸었다고 하지.\n\n그는 끝내 찾지 못했다. 대신 성벽을 남겼어. 사람은 자기가 쌓은 것으로 남는다. …자, 네가 쌓은 것을 보여라!',
     '…훌륭한 성벽이다.', '다음 방으로 가라. 물의 여왕이 기다린다.'),
    ('artemisia', '아르테미시아', 'misty', 'misty', 'EverGrandeCity_PhoebesRoom', 'sea',
     [('lapras', 56), ('gyarados', 56), ('kingdra', 57), ('starmie', 57), ('milotic', 58)],
     '나는 아르테미시아. 옛날 바다에서 함대를 이끌던 여왕의 이름을 받았어. 왕들이 다 도망칠 때도 그녀는 뱃머리에 서 있었대.\n\n물은 부드럽지만 바위도 깎아. 각오해!',
     '…파도가 너를 피해 가네.', '다음은 다리우스야. 번개를 조심해.'),
    ('darius', '다리우스', 'surge', 'lt_surge', 'EverGrandeCity_GlaciasRoom', 'power_plant',
     [('electivire', 57), ('jolteon', 57), ('magnezone', 57), ('raichu', 58), ('zeraora', 58)],
     '하하! 나는 다리우스! 옛 왕은 세상 끝까지 길을 닦고 소식을 전하는 기수를 달리게 했지. 빛보다 빠른 소식이란 바로 번개야!\n\n찌릿찌릿한 승부를 보여 주마!',
     '…감전된 건 나였군!', '마지막 방은 쿠푸야. 피라미드처럼 단단한 녀석이지.'),
    ('khufu', '쿠푸', 'brock', 'brock', 'EverGrandeCity_DrakesRoom', 'badlands',
     [('golem', 58), ('aerodactyl', 58), ('rhyperior', 58), ('tyranitar', 59), ('aggron', 59)],
     '…나는 쿠푸. 사막에 가장 큰 무덤을 쌓은 왕의 이름이다. 돌은 천 년을 버틴다. 사람의 이름보다 오래.\n\n하지만 돌을 쌓은 손은 사람의 것이었다. …네 손을 보여 다오.',
     '…무너졌군. 그래도 기초는 남는 법이다.', '챔피언이 기다린다. 처음으로 탑을 쌓은 왕의 이름을 가진 자다.'),
]
ROOM_KEYS = [f'asdal/lg_{i + 1}' for i in range(4)] + ['asdal/lg_champ']
prev = 'asdal/lg_hall'
for i, (tid, name, gfx, sprite, src, arena, team, intro, lose, after) in enumerate(E4):
    r = Map.copy(ROOM_KEYS[i], src, name=f'사천왕 {name}의 방')
    r.sec = 'EVER_GRANDE_CITY'
    r.warp(6, 13, prev, 2 if prev == 'asdal/lg_hall' else 1, dir='up')    # 0: back (the door you came in)
    r.warp(6, 2, ROOM_KEYS[i + 1], 0, dir='down')                      # 1: on
    r.npc(f'lg_seal{i}', 6, 3, 'none', '', '…', fixture=True, unless=f't:{tid}')
    r.trainer(tid, 6, 5, gfx, name, '아스달 리그 사천왕', team, sprite, intro, lose, after, face='down', sight=4, reward=100, skill=3, boss=True, story=True)
    r.arena = arena
    r.save()
    prev = ROOM_KEYS[i]

ch = Map.copy('asdal/lg_champ', 'EverGrandeCity_ChampionsRoom', name='챔피언의 방')
ch.sec = 'EVER_GRANDE_CITY'
ch.warp(6, 12, 'asdal/lg_4', 1, dir='up')
ch.warp(6, 2, 'asdal/lg_fame', 0, dir='down')
ch.npc('lg_seal4', 6, 3, 'none', '', '…', fixture=True, unless='t:nimrod')
ch.trainer('nimrod', 6, 5, 'blue', '니므롯', '아스달 리그 챔피언', [('pidgeot', 60), ('alakazam', 60), ('exeggutor', 60), ('arcanine', 61), ('gyarados', 61), ('blastoise', 62)], 'blue',
           '여어, 왔구나. 내가 챔피언 니므롯이다. 하늘에 닿는 탑을 처음 쌓았다는 왕의 이름이지. 거창하지?\n\n…탑 꼭대기 일은 들었어. 마르두크를 막은 게 너라며. 그래서 더 궁금했어. 그 손으로 어디까지 올라갈 수 있는지.\n\n이 방이 아스달에서 제일 높은 곳이야. 자, 시작하자!',
           '…하하. 졌다, 졌어. 탑은 결국 다음 사람이 더 높이 쌓는 법이지.',
           '전당으로 가. 네 이름을 새길 차례야.', face='down', sight=4, reward=200, skill=3, boss=True, story=True, last='마지막 한 마리다. 탑 꼭대기까지 같이 올라온 녀석이지!')
ch.arena = 'end'
ch.save()

fame = Map.copy('asdal/lg_fame', 'EverGrandeCity_HallOfFame', name='아스달 리그 전당')
fame.sec = 'EVER_GRANDE_CITY'
fame.warp(7, 11, 'asdal/lg_champ', 1, dir='up')
fame.npc('fame', 7, 6, 'none', '', '…', fixture=True, story=True)
fame.save()
