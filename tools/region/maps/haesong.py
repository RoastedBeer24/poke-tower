"""해송시티: the harbour city across the sea from 물보라 (Emerald's Lilycove City, whole): the 비행 체육관 (관장 에타나) in
the old museum, the 콘테스트 회장, the 키우미집 (in the old motel), a department store, the harbour, and the 기원단's
hideout in the sea cave to the north-east (Aqua Hideout). West road: 5번 도로. West sea: 4번 수로."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

m = Map.copy('asdal/haesong', 'LilycoveCity', name='해송시티')
m.outdoor = True
# Lilycove's own doors, in its order (0..13), then the roads.
DOORS = ['hs_mart', 'hs_daycare', 'hs_center', 'gym_wind', 'contest', 'hs_lab', 'hideout1', 'hs_tutor', 'hs_house1',
         'hs_house2', 'hs_house3', 'hs_house4', 'hs_harbor', 'gym_wind']
for i, (x, y) in enumerate(m.src_warps):
    m.warp(x, y, 'asdal/' + DOORS[i], 1 if i == 13 else 0)
for i, y in enumerate((15, 16, 17)): m.warp(0, y, 'asdal/route5', i, dir='right')      # 14..16: 5번 도로
for i, y in enumerate((27, 28, 29)): m.warp(0, y, 'asdal/route4', 2 + i, dir='right')  # 17..19: 4번 수로
for i, y in enumerate((13, 14, 15, 16)): m.warp(79, y, 'asdal/route8', i, dir='left')  # 20..23: 8번 수로 (4장)
m.spawn = (24, 16)
# Lilycove's reef shuts the south sea (where 4번 수로 comes in) off from the shoal by the town: a gap in it, or the town
# can't be reached from 물보라 by surf (tests/storyPlaythrough.test.ts).
gap = [(x, y) for y in (33, 34) for x in (72, 73)]   # one reef rock, taken out whole
for x, y in gap: m.cells[y * m.w + x] = m.cells[34 * m.w + 75]
m.mend(gap)
m.sign(6, 15, '해송시티\n「바다와 소나무가 만나는 항구 도시」')
m.sign(25, 14, '포켓몬센터'); m.sign(26, 14, '포켓몬센터')
m.sign(19, 7, '해송시티 포켓몬 체육관\n관장 에타나 — 「바람을 읽는 사람」')
m.sign(29, 7, '해송 백화점\n모험에 필요한 물건이 다 있습니다')
m.sign(29, 24, '해송 콘테스트 회장\n멋짐 · 아름다움 · 귀여움 · 슬기로움 · 강인함')
m.sign(35, 24, '키우미집\n포켓몬을 맡아 드립니다. 알이 생길지도…?')
m.sign(6, 30, '해송항')
m.sign(36, 14, '포켓몬 서식지 연구소')
m.sign(34, 6, '기술 떠올리기의 집')
m.npc('hs_sailor', 16, 34, 'sailor', '뱃사람', '저 바다 건너 동굴에 청동 목걸이 녀석들이 배를 대고 있어. 파도타기로 북동쪽 바다를 건너면 닿을 거야.', wander=2)
m.npc('hs_girl', 15, 18, 'girl_3', '소녀', '콘테스트에 나가려면 포켓블럭으로 컨디션부터 올려야 한대! 회장 안에서 열매로 만들 수 있어.', wander=2)
m.npc('hs_man', 16, 9, 'man_1', '아저씨', '에타나 관장은 갈매기 소리만 듣고도 바람 방향을 안다더군. 말도 바람처럼 짧고.', wander=1)
m.npc('hs_old', 35, 27, 'old_woman', '할머니', '키우미집에 두 마리를 맡기면 가끔 알이 생긴단다. 어디서 왔는지는 아무도 몰라. 그게 재미지.', face='left')
m.npc('hs_night', 57, 17, 'hex_maniac', '밤바다의 여인', '…밤에만 들리는 노래가 있어. 바다 밑에 잠든 것들이 부르는 노래.\n\n오늘 밤엔 동쪽 바닷가에 반짝이는 것이 떠밀려 왔대.', time='night', face='down')
m.item('it_hs_night', 61, 36, 'won', 8000, '파도에 떠밀려 온 보물 상자다. (밤에만 보인다)', time='night')
m.trainer('hanui3', 28, 28, 'lyra', '리라', '라이벌', [('RIVAL', 24), ('fletchinder', 22), ('kirlia', 23), ('pawmo', 23)], 'rival_f',
          '늦었잖아! 기원단은 이 도시 북동쪽 바다 동굴에 숨어 있어.\n\n들어가기 전에 몸 좀 풀자. 이번엔 안 봐줄 거야!', '…흥, 꽤 하네. 아니, 많이 하네.',
          '…', face='left', sight=4, reward=20, skill=3, unless='t:hanui3', story=True)
# Gates: the hideout cave is watched until 에타나's badge; the west road is closed until the hideout is cleared.
m.npc('hs_cave_grunt', 70, 5, 'giwon_m', '기원단 단원', '여긴 기원단의 배가 드나드는 곳이다. 배지 몇 개 달고 우쭐대는 꼬마가 올 데가 아니야.\n\n…해송 관장이라도 이기고 오면 생각해 보지. 아, 이건 말하지 말걸.', unless='badge:wind', face='down')
for i, y in enumerate((15, 16, 17)):
    m.npc(f'hs_road{i}', 1, y, 'man_4', '도로 경비원', '5번 도로는 지금 막아 두었소. 청동 목걸이를 건 패거리가 길목마다 진을 치고 있어서 말이오.\n\n저들 아지트를 누가 손봐 주면 좋으련만.', unless='hideout', face='right')
m.surfwild = [('tentacool', 21, 24, 30), ('wingull', 21, 24, 25), ('pelipper', 23, 25, 10), ('mareanie', 21, 24, 8), ('pyukumuku', 21, 24, 6),
          ('alomomola', 22, 24, 5), ('lapras', 25, 27, 2)]
m.fish = [('magikarp', 17, 23, 35), ('staryu', 21, 24, 20), ('remoraid', 21, 24, 15), ('luvdisc', 21, 24, 10), ('corsola', 21, 24, 12, 'good'),
          ('sharpedo', 24, 26, 6, 'good'), ('bruxish', 22, 24, 6, 'good'), ('dhelmise', 24, 26, 1, 'good')]
m.arena = 'beach'
m.save()


def room(key, src, back, name, n_exits=2):
    """A Lilycove room whose first doors lead back out; any other stairs are closed."""
    r = Map.copy('asdal/' + key, src, name=name)
    for x, y in r.src_warps[:n_exits]:
        r.warp(x, y, 'asdal/haesong', back)
    for x, y in r.src_warps[n_exits:]:
        r.close(x, y, '위층은 지금 공사 중이다.')
    return r


cen = room('hs_center', 'LilycoveCity_PokemonCenter_1F', 2, '해송시티 포켓몬센터')
cen.npc('nurse', 7, 2, 'nurse', '간호순', '…', story=True)
cen.save()
mart = room('hs_mart', 'LilycoveCity_DepartmentStore_1F', 0, '해송 백화점')
mart.npc('clerk_ball', 8, 2, 'mart_employee', '점원', '…', story=True, face='right')
mart.npc('hs_shopper', 14, 5, 'woman_3', '손님', '위층은 공사 중이래. 그래도 1층에 필요한 건 다 있어. …옷 구경을 못 해서 아쉽지만.', wander=1)
mart.save()
day = Map.copy('asdal/hs_daycare', 'Route117_PokemonDayCare', name='해송 키우미집')
for x, y in day.src_warps[:2]: day.warp(x, y, 'asdal/haesong', 1)
day.npc('daycare', 2, 2, 'old_woman', '키우미집 할머니', '…', story=True, face='down')
day.save()
lab = room('hs_lab', 'LilycoveCity_PokemonTrainerFanClub', 5, '포켓몬 서식지 연구소')
lab.npc('habitat', 11, 5, 'scientist_2', '서식지 연구원', '…', story=True, face='down')
lab.save()
tut = room('hs_tutor', 'LilycoveCity_MoveDeletersHouse', 7, '기술 떠올리기의 집')
tut.npc('hs_tutor_man', 4, 4, 'old_man', '떠올리기 할아버지', '포켓몬은 잊은 기술도 마음 한구석에 품고 있지. 외부 박스의 「기술」에서 언제든 다시 가르칠 수 있다네.', face='down')
tut.save()
for i, (key, src, nm, who) in enumerate([
        ('hs_house1', 'LilycoveCity_House1', '바닷가 집', ('hs_h1', 'woman_2', '아주머니', '남편이 해송항에서 배를 타. 요즘은 청동 목걸이를 건 사람들 때문에 배가 안 뜬대.\n\n덕분에 하루 종일 집에 있어. 아주 귀찮아 죽겠어.')),
        ('hs_house2', 'LilycoveCity_House2', '언덕 위 집', ('hs_h2', 'gentleman', '노신사', '옛날 이 도시는 거울 장인들의 마을이었지. 청동거울을 배에 실어 바다 건너까지 팔았다네.')),
        ('hs_house3', 'LilycoveCity_House3', '어부의 집', ('hs_h3', 'fisherman', '어부', '밤바다에는 낮에 안 보이는 녀석들이 떠올라. 좋은낚싯대가 있으면 한번 드리워 보게.')),
        ('hs_house4', 'LilycoveCity_House4', '꼬마의 집', ('hs_h4', 'little_boy', '꼬마', '나도 크면 에타나 관장님처럼 새 포켓몬 타고 하늘을 날 거야! 엄마는 안 된대.'))]):
    h = room(key, src, 8 + i, nm)
    h.npc(who[0], *[(4, 5), (0, 4), (7, 4), (7, 4)][i], who[1], who[2], who[3])
    h.save()
harbor = room('hs_harbor', 'LilycoveCity_Harbor', 12, '해송항')
harbor.npc('hs_harbor_man', 3, 13, 'sailor', '항구 직원', '정기선은 기원단이 항구를 막은 뒤로 끊겼어. 언젠가는 다시 뜨겠지.', face='down')
harbor.save()

# 해송 콘테스트 회장 (Lilycove's contest lobby): the reception runs contests (ui/components/Contest.tsx), and the
# berry blender lady makes Pokéblocks.
con = room('contest', 'LilycoveCity_ContestLobby', 4, '해송 콘테스트 회장')
con.npc('contest_desk', 14, 2, 'woman_3', '접수원', '…', story=True, face='down')
con.npc('blender', 5, 6, 'woman_5', '포켓블럭 아가씨', '…', story=True, face='down')
con.npc('con_judge', 26, 5, 'contest_judge', '심사위원장', '콘테스트는 기술의 「어필」로 겨루는 무대입니다. 같은 부문의 기술을 이어 쓰면 관객이 달아오르지요.', face='down')
con.save()

# 해송시티 체육관 (Emerald's Fortree gym), in the old museum: 비행 관장 에타나.
gym = Map.copy('asdal/gym_wind', 'FortreeCity_Gym', name='해송시티 체육관')
for x, y in gym.src_warps[:2]: gym.warp(x, y, 'asdal/haesong', 3)
gym.trainer('gw_bird1', 5, 17, 'expert_m', '새사냥꾼', '새사냥꾼', [('swellow', 23), ('tranquill', 23)], 'bird_keeper',
            '바람을 거슬러 날 수 있겠어?', '추락이다…!', '에타나 관장님은 높은 데서 내려다보며 싸우셔. 바위나 전기 기술이 잘 통할 거야.', face='left', sight=3)
gym.trainer('gw_bird2', 10, 10, 'expert_f', '새사냥꾼', '새사냥꾼', [('altaria', 24), ('corvisquire', 24)], 'bird_keeper_f',
            '날개를 펼쳐라!', '바람이 멎었어.', '관장님의 그 포켓몬은 날개가 강철처럼 단단해. 불꽃이나 전기로 노려.', face='right', sight=3)
gym.trainer('haram', 15, 2, 'clair', '에타나', '관장', [('swanna', 24), ('skarmory', 25), ('flamigo', 25), ('altaria', 26)], 'clair',
            '해송시티 체육관 관장, 에타나다.\n\n바람은 거스르는 게 아니라 타는 거다. 넌 어느 쪽이지? 날아 보면 알겠지.', '…좋은 바람이었다. 인정하지.',
            '갈매기 배지면 가 본 곳 어디로든 날아갈 수 있다.\n\n기원단 놈들의 동굴은 북동쪽 바다다. 바람이 무겁다. 조심해.', face='down', sight=0, reward=24, skill=3, boss=True, story=True, last='바람은 멎기 직전에 가장 세게 분다!')
gym.arena = 'mountain'
gym.save()

# 기원단 아지트 (Emerald's Aqua Hideout): the entrance hall, then the dock with its warp pads.
h1 = Map.copy('asdal/hideout1', 'AquaHideout_1F', name='기원단 아지트')
h1.warp(13, 27, 'asdal/haesong', 6); h1.warp(14, 27, 'asdal/haesong', 6, dir='up')
h1.warp(22, 1, 'asdal/hideout2', 0, dir='down')
h1.trainer('hd_grunt1', 13, 11, 'giwon_m', '단원', '기원단 단원', [('mightyena', 26), ('qwilfish', 26)], 'giwon_m',
           '뭐야, 여길 어떻게 알고 왔지?!', '크윽… 간부님께 알려야 해!', '이슈타르 간부님은 아래층 부두에 계셔. 바닥 발판을 밟으면 딴 데로 날아가… 앗, 길 알려 주면 안 되는데.', face='down', sight=4)
h1.trainer('hd_grunt2', 20, 4, 'giwon_f', '단원', '기원단 단원', [('mareanie', 27), ('sharpedo', 26)], 'giwon_f',
           '거울은 원래 하나였어. 우리는 그걸 되돌릴 뿐이야. 교리 제1장 제1절!', '…진짜 강하네.', '거울의 반쪽은 이미 옛 도읍으로 보냈어. 늦었다고!', face='left', sight=4)
# 4장 뒤 (기원단의 남은 자들): 나부를 이기면 남은 단원들이 다시 모여 있다.
h1.trainer('hd_rem1', 4, 18, 'giwon_m', '단원', '기원단 단원', [('honchkrow', 56), ('toxicroak', 56)], 'giwon_m',
           '「거울은 하나로, 하늘은 처음으로!」 두목님이 안 계셔도 교리는 남았다!', '…끝난 건가, 정말로.', '네르갈 님은 진 단원을 이 동굴 물속 방에 가두셔. 하룻밤 내내. …그래서 다들 지는 게 무서워.', face='right', sight=4, when='nabu', unless='giwon')
h1.trainer('nergal2', 21, 2, 'proton', '네르갈', '기원단 간부', [('crobat', 59), ('weezing', 59), ('scizor', 60), ('drapion', 60), ('kingambit', 61)], 'proton',
           '또 너냐. 이번엔 웃을 기분이 아니야.\n\n누님이 두목님을 모셔 오겠대. 그 길이 저승길이라도 난 따라가. 누님 혼자 보낼 순 없거든.\n\n…비켜 줄 생각 없지? 나도 없어.',
           '…누님한테 혼나겠네.', '…아래 부두에 누님이 계셔. 거울을 지키고 싶으면 가 봐. 난 이제 안 막아.', face='right', sight=2, reward=60, skill=3, boss=True, when='nabu', unless='giwon',
           last='…웃음이 안 나와. 진짜로.')
h1.arena = 'cave'
h1.save()
h2 = Map.copy('asdal/hideout2', 'AquaHideout_B2F', name='기원단 아지트 지하 부두')
h2.warp(18, 1, 'asdal/hideout1', 2, dir='down')                    # 0
# Emerald reaches two of these rooms from B1F, which isn't here: the pads run one way round instead, so every room
# (the 기원단 dock with 에레시키갈 too) can be reached and left: hall -> south-west room -> north room -> dock -> hall.
PADS = {(31, 8): (5, 8), (5, 8): (31, 8), (18, 13): (12, 13), (12, 13): (8, 8), (8, 8): (31, 17), (31, 17): (18, 13)}
ARRIVE = {(5, 8): 'down', (31, 8): 'down', (8, 8): 'down', (31, 17): 'left', (12, 13): 'down', (18, 13): 'down'}   # step off the pad
order = list(PADS)
for (x, y) in order:                                               # 1..6: the warp pads (as in the game)
    h2.warp(x, y, 'asdal/hideout2', 1 + order.index(PADS[(x, y)]), dir=ARRIVE[(x, y)])
for x, y in ((12, 1), (3, 3), (32, 20)): h2.close(x, y)
h2.trainer('hd_grunt3', 23, 10, 'giwon_m', '단원', '기원단 단원', [('golbat', 27), ('clauncher', 27)], 'giwon_m',
           '발판 미로를 뚫고 왔다고?', '…말도 안 돼.', '간부님 방은 저 오른쪽 발판에서 이어져. 어차피 넌 못 이길 테니까 알려 주는 거야.', face='down', sight=4)
h2.trainer('mago1', 2, 5, 'ariana', '이슈타르', '기원단 간부', [('sharpedo', 28), ('toxapex', 28), ('golisopod', 29)], 'ariana',
           '어머, 손님이네. 기원단 간부, 이슈타르야. 별과 싸움의 이름을 받았지.\n\n아누를 이겼다는 꼬마가 너구나? 귀엽기도 해라. 거울 반쪽은 벌써 옛 도읍으로 떠났어.\n\n그래도 굳이 싸우겠다면… 좋아, 놀아 줄게.',
           '…뭐? 이 내가, 꼬마한테?!', '…', face='down', sight=3, reward=28, skill=3, boss=True, story=True)
h2.trainer('hd_rem2', 17, 11, 'giwon_f', '단원', '기원단 단원', [('drapion', 56), ('crawdaunt', 57)], 'giwon_f',
           '에레시키갈 님께 가려면 나부터 넘어!', '…으으.', '에레시키갈 님은 두목님이 떠난 날부터 한숨도 안 주무셨어.', face='down', sight=4, when='nabu', unless='giwon')
h2.trainer('ereshkigal', 27, 19, 'mystic_f', '에레시키갈', '기원단 간부', [('spiritomb', 60), ('mismagius', 60), ('dusknoir', 61), ('chandelure', 61), ('gengar', 63)], 'hex_maniac',
           '…네르갈을 이기고 왔구나. 그 아이는 지면 늘 웃는데, 오늘은 웃지 않더군.\n\n나는 에레시키갈. 저승의 여왕의 이름을 받았다. 두목님은 따라오지 말라 하셨지. 하지만 그분은 지금 그 바다에 혼자 계신다. 평생 혼자 남는 것을 가장 두려워하신 분이.\n\n…거울을 내놓아라. 문은 내가 열겠다.',
           '…거울이 나를 비추지 않는구나.', '…', face='left', sight=3, reward=90, skill=3, boss=True, when='nabu', unless='giwon', story=True,
           last='…아직이다. 아직 끝나지 않았다!')
h2.npc('ishtar_rem', 24, 18, 'ariana', '이슈타르', '…에레시키갈을 말리러 왔어. 두목님이 마지막에 한 말, 너도 들었잖아.', when='nabu', unless='giwon', story=True, face='right')
h2.item('it_hd', 3, 13, 'superpotion', 3)
h2.arena = 'cave'
h2.save()
