"""4장 「탑의 문」 (3): 니네베 (Emerald's Fortree City, whole): the hanging gardens, a town built in the treetops, and
아루루's 풀 체육관 (Fortree Gym). Reached by the forest path off 5번 도로's north end once the sky dragon has flown (`sky`).
After her badge, 우제트's 세크메트 (Karen) waits at the west gate; the west road leads to 아비도스 계곡."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/nineveh', 'FortreeCity', name='니네베')
m.outdoor = True
m.spawn = (6, 8)
door = {}


def warp(name, x, y, to, at=0, **kw):
    door[name] = len(m.warps)
    m.warp(x, y, to, at, **kw)


warp('center', 5, 6, 'asdal/nv_center')          # 0
m.close(10, 3, '문이 잠겨 있다. 「정원사의 집」')
warp('gym', 22, 11, 'asdal/gym_garden')          # 1
warp('mart', 4, 14, 'asdal/nv_mart')             # 2
m.close(17, 3, '문이 잠겨 있다.')
warp('house', 25, 3, 'asdal/nv_house')           # 3: 정원의 기록관
m.close(32, 2, '문이 잠겨 있다.')
m.close(12, 13, '문이 잠겨 있다.')
m.close(37, 13, '문이 잠겨 있다. 「장식품 가게 — 휴업」')
for i, y in enumerate((7, 8, 9, 10)): m.warp(39, y, 'asdal/route5', 10 + min(i // 2, 1), dir='left')     # 4..7: 5번 도로 (the forest path)
for i, y in enumerate((7, 8, 9, 10)): m.warp(0, y, 'asdal/abydos', i, dir='right')                # 8..11: 아비도스 계곡
m.sign(6, 9, '니네베\n「하늘에 매단 정원의 도시」')
m.sign(26, 10, '니네베 포켓몬 체육관\n관장 아루루 — 「뿌리는 하늘에서도 흙을 찾는다」')
m.npc('nv_man', 31, 3, 'man_2', '정원사', '니네베의 정원은 나무 위에 매달려 있어. 옛날 어느 왕비가 산을 그리워해서 만들었다는 이야기가 있지.\n\n물은 저 아래 강에서 끌어 올려. 그 장치는 지금도 아무도 원리를 몰라.', face='down')
m.npc('nv_girl', 32, 16, 'girl_1', '소녀', '아루루 관장님은 진흙으로 사람을 빚었다는 옛 여신의 이름을 받으셨대. 그래서 그런지 손에 늘 흙이 묻어 있어.', wander=1)
m.npc('nv_woman', 32, 10, 'woman_5', '아주머니', '서쪽 문으로 나가면 아비도스 계곡이야. 하얀 옷 입은 사람들이 드나드는데, 다들 말이 없더라.\n\n물건을 사 갈 때도 손짓으로만 해. 값은 꼬박꼬박 치르고.', face='left',
         later=[('ujet', '하얀 옷 사람들이 요즘은 인사를 해! 무슨 일이 있었던 걸까?\n\n어제는 한 사람이 웃는 것도 봤어. 처음이었어.')])
m.npc('nv_old', 8, 10, 'old_man', '할아버지', '하늘의 용이 탑 쪽으로 날아가는 걸 봤네. 구름이 갈라지더군. 평생 그런 하늘은 처음이야.', face='down', when='sky')
m.npc('nv_boy', 11, 14, 'boy_1', '소년', '정원 꼭대기에 올라가면 바다 건너 에리두까지 보인대! 난 아직 무서워서 중간까지밖에 못 갔지만.', wander=1)
m.trainer('sekhmet', 3, 8, 'karen', '세크메트', '우제트', [('umbreon', 51), ('houndoom', 52), ('weavile', 52), ('tyranitar', 53)], 'karen',
          '멈춰. 나는 세크메트, 우제트의 칼이다.\n\n라 님은 너를 데려오라 하셨지. 하지만 난 생각이 달라. 거울을 든 아이가 탑에 닿기 전에, 여기서 꺾는 게 맞아.\n\n…말은 여기까지. 네 포켓몬으로 증명해 봐. 강한 포켓몬이 아니라, 네가 믿는 포켓몬으로.',
          '…쳇. 인정하지. 라 님이 왜 널 보자고 하셨는지 알겠어.',
          '서쪽 계곡으로 가. 아누비스가 길을 열어 줄 거야.', face='right', sight=3, reward=60, skill=3, boss=True, when='badge:garden', unless='t:sekhmet', story=True)
m.npc('nv_race', 35, 10, 'man_4', '전차 경주 관리인', '…', face='left', story=True)   # 전차 경주 (asdal.ts: nv_race, game/race.ts)
for i, (x, y) in enumerate([(x, 17) for x in range(4, 10)]):   # 공중정원 텃밭 (game/garden.ts PLOTS)
    m.npc(f'gd_{i + 1}', x, y, 'berry_dirt', '', '', story=True)
m.item('it_nv1', 37, 17, 'won', 8000, '나무 그늘에 떨어져 있던 지갑이다.')
m.berry('br_nv1', 15, 14, 'sitrus')
m.berry('br_nv2', 16, 14, 'lum')
m.arena = 'forest'
m.weather = [('rain', 25)]   # rain waters the garden plots
m.save()


def room(key, src, back, name, n=2):
    rr = Map.copy('asdal/' + key, src, name=name)
    for x, y in rr.src_warps[:n]:
        rr.warp(x, y, 'asdal/nineveh', door[back])
    for x, y in rr.src_warps[n:]:
        rr.close(x, y, '위층은 지금 닫혀 있다.')
    return rr


cen = room('nv_center', 'FortreeCity_PokemonCenter_1F', 'center', '니네베 포켓몬센터')
cen.npc('nurse', 7, 2, 'nurse', '간호순', '…', story=True)
cen.npc('nv_c1', 4, 7, 'gentleman', '신사', '니네베의 정원에는 아스달에 없는 꽃들이 피지. 씨앗은 먼 서쪽에서 왔다고 하더군.', wander=1)
cen.save()
mart = room('nv_mart', 'FortreeCity_Mart', 'mart', '니네베 상점')
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '…', story=True, face='right')
mart.save()
house = room('nv_house', 'FortreeCity_House1', 'house', '정원의 기록관', n=1)
house.npc('nv_keeper', 7, 4, 'expert_f', '기록관', '이 정원을 처음 만든 사람들은 별을 보고 물길을 냈다고 해요. 에리두의 별지기들과 같은 사람들이었죠.\n\n기록에는 그들끼리 다툰 이야기도 남아 있어요. 문을 열려는 쪽과, 닫으려는 쪽.\n\n…천 년이 지나도 사람은 같은 일로 다투나 봐요.', face='left')
house.save()

# --- 니네베 체육관 (Fortree Gym): the trainers stand where Emerald's did.
gym = Map.copy('asdal/gym_garden', 'FortreeCity_Gym', name='니네베 체육관')
for x, y in gym.src_warps: gym.warp(x, y, 'asdal/nineveh', door['gym'])
gym.trainer('gg_1', 4, 14, 'picnicker', '유나', '피크니커', [('sunflora', 49), ('bellossom', 49)], 'camper_f',
            '정원 길은 미로 같지? 나도 아직 헷갈려!', '시들어 버렸어…', '관장님은 맨 위 정원에 계셔.', face='right', sight=3)
gym.trainer('gg_2', 10, 10, 'camper', '민규', '캠프보이', [('tangrowth', 49), ('breloom', 50)], 'camper_m',
            '덩굴이 길을 막고 있다고? 아니, 내가 막고 있는 거야!', '…길을 비켜 줄게.', '덩굴 옆 좁은 길로 돌아가 봐.', face='down', sight=3)
gym.trainer('gg_3', 9, 8, 'man_5', '성호', '원예가', [('ludicolo', 50), ('roserade', 50)], 'worker_m',
            '흙 냄새 좋지 않아? 비 온 다음 날이 제일이야.', '…흙이 묻었네.', '관장님 정원의 흙은 매일 아침 관장님이 직접 손으로 고르셔.', face='left', sight=3)
gym.trainer('gg_4', 4, 23, 'man_5', '기현', '원예가', [('torterra', 50), ('cradily', 50)], 'worker_m',
            '뿌리가 깊은 나무는 쓰러지지 않아!', '…뿌리째 뽑혔어.', '왼쪽 길로 돌아가면 위로 올라갈 수 있어.', face='right', sight=3)
gym.trainer('aruru', 15, 2, 'erika', '아루루', '니네베 체육관 관장', [('jumpluff', 50), ('victreebel', 50), ('lilligant', 51), ('venusaur', 53)], 'erika',
            '…어서 오세요. 꽃들이 아침부터 수군거리더니, 당신이 오려고 그랬나 봐요.\n\n저는 아루루. 흙으로 처음 사람을 빚었다는 여신의 이름을 받았어요.\n\n꽃은 다투지 않지만… 오늘은 조금 다퉈 볼까요.',
            '…졌네요. 그래도 꽃잎은 지는 게 아니라 다음 꽃을 위해 떨어지는 거예요.',
            '정원 배지예요. 받아 주세요.\n\n…서쪽 문에 붉은 옷의 여자분이 서 있어요. 아침부터 꼼짝도 않고요. 꽃들이 그쪽으로는 고개를 돌리지 않네요.\n\n당신을 기다리는 것 같아요. 조심하세요.', face='down', sight=0, reward=60, skill=3, boss=True, story=True, last='마지막 꽃이 피어요. 지켜봐 주세요.')
gym.arena = 'forest'
gym.save()
