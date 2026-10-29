"""4장 「탑의 문」 (1): 8번 수로 (Emerald's Route124, the open sea east of 해송시티) and 에리두시 (Mossdeep City, whole):
the oldest city of star readers, with its 별 관측소 (the Space Center) and 니사바's 에스퍼 체육관 (Mossdeep's gym with its
warp pads). 우제트's 토트 (Will) waits at the observatory once you hold her badge. South sea: 9번 수로 (to 하늘기둥)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

# --- 8번 수로 (Route124): 해송시티 west, 에리두시 east.
r = Map.copy('asdal/route8', 'Route124', name='8번 수로')
r.outdoor = True
r.border = [r.cells[20 * r.w + 40]] * 4
for i, y in enumerate((23, 24, 25, 26)): r.warp(0, y, 'asdal/haesong', 20 + i, dir='right')    # 0..3: 해송시티
for i, y in enumerate((52, 53, 54, 55)): r.warp(79, y, 'asdal/eridu', i, dir='left')           # 4..7: 에리두시
r.close(*r.src_warps[0], '문이 잠겨 있다. 「잠수부의 집 — 바다 밑을 아는 사람만」')
r.trainer('r8_swim1', 20, 24, 'swimmer_f', '수진', '비키니 아가씨', [('golduck', 44), ('lumineon', 45)], 'swimmer_f',
          '에리두까지 헤엄쳐 가는 길이야? 나도!', '파도가 높네…', '에리두 사람들은 밤새 별을 본대. 낮에는 다들 졸려 해.', face='right', sight=4)
r.trainer('r8_swim2', 46, 36, 'swimmer_m', '태윤', '수영팬티소년', [('tentacruel', 45), ('sharpedo', 45)], 'swimmer_m',
          '이 바다 한가운데서 승부다!', '물을 너무 먹었어…', '섬 사이 물살이 센 곳에서는 큰 녀석들이 올라온대.', face='down', sight=4)
r.trainer('r8_fish', 62, 40, 'fisherman', '봉수', '낚시꾼', [('seaking', 44), ('gyarados', 45), ('lanturn', 44)], 'fisherman',
          '쉿! 고기가 달아나잖아!', '오늘은 허탕이다…', '좋은낚싯대로 여기서 낚으면 별처럼 빛나는 놈이 걸린다네.', face='left', sight=3)
r.trainer('r8_bird', 40, 30, 'swimmer_m', '지호', '수영팬티소년', [('swellow', 44), ('pelipper', 44), ('noivern', 46)], 'swimmer_m',
          '새들을 따라 헤엄치다 보니 여기까지 왔어!', '날개가 젖었네…', '남쪽 바다에 하늘까지 닿는 기둥이 있대. 새들도 그 위로는 안 날아가.', face='up', sight=4)
r.item('it_r8a', 57, 37, 'ultraball', 3)
r.item('it_r8b', 71, 66, 'won', 9000, '파도에 떠밀려 온 상자다.')
r.surfwild = [('tentacruel', 43, 46, 25), ('pelipper', 43, 46, 20), ('wailmer', 43, 45, 15), ('mantine', 44, 46, 10), ('lanturn', 44, 46, 10),
              ('clamperl', 43, 45, 10), ('wailord', 46, 47, 4), ('lapras', 46, 47, 2)]
r.fish = [('magikarp', 30, 40, 25), ('staryu', 43, 46, 20), ('chinchou', 43, 45, 15), ('starmie', 45, 47, 10, 'good'),
          ('relicanth', 45, 47, 4, 'good'), ('gyarados', 45, 47, 8, 'good')]
r.weather = [('rain', 25), ('fog', 10)]
r.surfwild += [('lanturn', 45, 47, 15, 'rain'), ('mantine', 45, 47, 10, 'fog')]
r.arena = 'sea'
r.sec = 'ROUTE_124'
r.save()

# --- 에리두시 (Mossdeep City).
m = Map.copy('asdal/eridu', 'MossdeepCity', name='에리두시')
m.outdoor = True
m.spawn = (28, 17)
door = {}


def warp(name, x, y, to, at=0, **kw):
    door[name] = len(m.warps)
    m.warp(x, y, to, at, **kw)


for i, y in enumerate((10, 11, 12, 13)): m.warp(0, y, 'asdal/route8', 4 + i, dir='right')   # 0..3: 8번 수로
m.close(28, 9, '문이 잠겨 있다. 「별지기 연구회 — 낮에는 잡니다」')
warp('gym', 38, 9, 'asdal/gym_psy')                       # 4
warp('center', 28, 16, 'asdal/er_center')                 # 5
m.close(67, 25, '문이 잠겨 있다.')
warp('mart', 37, 18, 'asdal/er_mart')                     # 6
m.close(49, 6, '문이 잠겨 있다. 「점성술사의 집 — 별자리 상담은 밤에만」')
warp('scribe', 19, 10, 'asdal/er_scribe')                 # 7: 서기관의 집 (Steven's house)
m.close(18, 16, '문이 잠겨 있다.')
warp('obs', 64, 15, 'asdal/er_obs')                       # 8: 별 관측소 (Space Center)
m.close(36, 24, '문이 잠겨 있다. 「놀이방 — 오늘은 쉽니다」')
# 9..12: 9번 수로 (to 하늘기둥), off the south-west shoal: the town's way out to sea (tests/storyPlaythrough.test.ts).
for i, x in enumerate((28, 29, 30, 31)): m.warp(x, 39, 'asdal/route9', i, dir='up')
# 13..16: the south-east sea, walled off from the town by trees and cliffs, is reached from 9번 수로 only.
for i, x in enumerate((50, 51, 52, 53)): m.warp(x, 39, 'asdal/route9', 9 + i, dir='up')
m.sign(25, 16, '에리두시\n「가장 먼저 별을 적은 도시」')
m.sign(34, 9, '에리두시 포켓몬 체육관\n관장 니사바 — 「별은 이미 다 적혀 있다」')
m.sign(66, 16, '에리두 별 관측소\n「하늘의 길을 적는 곳」')
m.npc('er_man', 33, 21, 'man_3', '아저씨', '에리두는 아스달에서 가장 오래된 도시라네. 옛사람들은 여기서 별의 움직임을 점토판에 적었지.\n\n그런데 그 기록이 바다 건너 두물 왕국의 점토판과 한 줄도 다르지 않아. 이상하지 않나?', wander=2,
         later=[('ch4', '바다 건너 점토판과 똑같은 기록… 이제는 이상하지 않네.\n\n같은 문을 올려다본 사람들이 적었으니, 같을 수밖에.')])
m.npc('er_girl', 45, 23, 'girl_2', '소녀', '니사바 관장님은 별을 읽고 내일 일을 맞히신대요. …그런데 요즘 관장님 얼굴이 어두워요.', wander=2,
         later=[('ch4', '관장님 얼굴이 다시 밝아졌어요! 별에 적힌 것보다 좋은 일이 생겼대요.\n\n관장님이 틀리는 건 처음 봤어요. 근데 기뻐 보이셨어요.')])
m.npc('er_old', 54, 30, 'old_man', '할아버지', '남쪽 바다 끝에 하늘까지 닿는 기둥이 있지. 하늘 거울을 만든 사람들이 마지막으로 쌓은 탑이라더군.\n\n그 꼭대기에는 하늘을 지키는 용이 잠들어 있다네. …깨우지 않는 게 좋을 텐데.', face='left',
       later=[('sky', '하늘기둥의 용이 날아갔다지. 여기서도 구름이 갈라지는 걸 봤네.\n\n평생 바다만 보고 살았는데, 그날은 하늘만 봤어.')])
m.npc('er_ujet', 62, 17, 'psychic_m', '하얀 옷의 남자', '…거울을 지닌 아이로군. 관측소로 가라. 너를 기다리는 분이 있다.', when='badge:psy', unless='t:thoth', face='down')
m.item('it_er1', 5, 31, 'won', 7000, '모래톱에 묻혀 있던 지갑이다.')
m.item('it_er2', 75, 37, 'ppup', 1)
m.berry('br_er1', 61, 4, 'sitrus')
m.berry('br_er2', 62, 4, 'lum')
m.surfwild = [('tentacruel', 43, 46, 30), ('wingull', 42, 45, 20), ('pelipper', 44, 46, 15), ('staryu', 43, 45, 15)]
m.fish = [('magikarp', 30, 40, 30), ('staryu', 43, 45, 25), ('corsola', 43, 45, 15, 'good'), ('starmie', 45, 47, 8, 'good')]
m.arena = 'beach'
m.save()


def room(key, src, back, name, n=2):
    rr = Map.copy('asdal/' + key, src, name=name)
    for x, y in rr.src_warps[:n]:
        rr.warp(x, y, 'asdal/eridu', door[back])
    for x, y in rr.src_warps[n:]:
        rr.close(x, y, '위층은 지금 닫혀 있다.')
    return rr


cen = room('er_center', 'MossdeepCity_PokemonCenter_1F', 'center', '에리두시 포켓몬센터')
cen.npc('nurse', 7, 2, 'nurse', '간호순', '…', story=True)
cen.npc('er_c1', 2, 5, 'scientist_2', '천문학자', '밤하늘의 별자리 중에는 포켓몬 모양도 있어. 옛사람들도 그렇게 봤나 봐.\n\n유성이 많이 떨어지는 밤엔 관측소가 시끌벅적하지.', wander=1)
cen.save()
mart = room('er_mart', 'MossdeepCity_Mart', 'mart', '에리두 상점')
mart.npc('clerk_ball', 1, 3, 'mart_employee', '점원', '…', story=True, face='right')
mart.save()
scr = room('er_scribe', 'MossdeepCity_StevensHouse', 'scribe', '서기관의 집', n=1)
scr.npc('er_scribe', 7, 5, 'expert_m', '늙은 서기관', '우리 집안은 대대로 점토판을 베꼈네. 별의 길, 왕들의 이름, 그리고 문에 관한 기록을.\n\n마지막 장의 마지막 줄은 이렇지. 「하늘의 문은 거울로 열리고, 눈으로 닫힌다.」\n…눈이 무엇인지는 아무도 모른다네.', face='down',
        later=[('ujet', '「눈으로 닫힌다」… 우제트라는 이들이 그 눈이었다고?\n\n허허, 평생 베낀 글자의 뜻을 이 나이에 남에게 배우는군.'),
               ('ch4', '…저 아이는 나부. 내 아들일세. 스무 해 전에 지하의 점토판을 안고 집을 나가, 기원단의 서기가 되었지.\n\n스무 해 만에 돌아왔는데, 나를 보러 온 게 아니더군. 점토판을 찾으러 왔어.'),
               ('nabu', '…아들이 집에 남았네. 함께 점토판을 베끼고 있어. 스무 해 만이야.\n\n손은 나보다 빨라졌더군. 글씨는 여전히 엉망이지만.'),
               ('giwon', '「하늘의 문은 거울로 열리고, 눈으로 닫힌다.」 그 아래에 아들이 한 줄을 더 적었다네.\n\n「그리고 기다림으로 지켜진다.」')])
# 4장 뒤: 기원단의 서기 나부가 아버지의 점토판을 찾으러 와 있다 (기원단의 남은 자들, game/asdal.ts afterStory 'nabu').
scr.trainer('nabu', 5, 5, 'petrel', '나부', '기원단 간부', [('bronzong', 58), ('slowking', 58), ('porygonz', 59), ('alakazam', 60)], 'petrel',
            '…아버지 집에 손님이 왔군. 나는 나부. 기원단의 서기다.\n\n두목님이 문 너머로 가신 뒤, 남은 사람들은 문을 이쪽에서 다시 열 방법을 찾고 있다. 그 방법이 이 집 점토판 어딘가에 있을지 모른다.\n\n…솔직히 말하지. 나는 그걸 찾고 싶은지 모르겠다. 그래도 끝까지 읽는 게 내 일이다.',
            '…이 줄은 지울 수 없겠군.', '…', face='down', sight=0, reward=60, skill=3, boss=True, when='ch4', unless='nabu', story=True,
            last='…기록은 끝까지 읽어야 하는 법이다.')
scr.npc('nabu_home', 5, 5, 'petrel', '나부', '…아버지와 점토판을 정리하고 있다. 스무 해 동안 미뤄 둔 일이지.\n\n남은 사람들은 해송의 옛 아지트에 있다. 에레시키갈 님은 거울을 원할 거다. …그분을 너무 탓하지는 말아 다오. 그분도 누군가를 기다리는 것뿐이니까.',
        when='nabu', face='down', later=[('giwon', '…끝을 적었다고 들었다. 이 집 점토판에 네 이름도 적어 두지.\n\n기원단의 이야기는 여기까지다. 다음 줄은 문이 열리는 날에 적히겠지.')])
scr.save()
obs = room('er_obs', 'MossdeepCity_SpaceCenter_1F', 'obs', '에리두 별 관측소')
obs.npc('er_o1', 4, 4, 'scientist_1', '관측원', '오늘 밤 하늘은 이상해. 첨탑시티 쪽 별들만 흐려 보여. 탑 위에 무언가 걸려 있는 것처럼.', wander=1,
        later=[('ch4', '첨탑시티 쪽 별이 다시 또렷해졌어. 탑 위에 걸려 있던 게 걷힌 것처럼.\n\n…그 대신 문이 있던 자리에서 가끔 빛이 새어 나와. 기록은 해 두고 있어.')])
obs.npc('er_o2', 11, 6, 'scientist_2', '관측원', '이 관측소의 기록은 에리두가 생길 때부터 이어져 왔어. 처음 몇 장은 아무도 못 읽는 글자로 적혀 있지.', face='left')
obs.trainer('thoth', 8, 3, 'will', '토트', '우제트', [('xatu', 46), ('slowking', 47), ('exeggutor', 47), ('jynx', 47), ('gallade', 48)], 'will',
            '나는 토트. 우제트의 기록을 맡고 있다. 우리는 바다 건너 모래강 가에서 별을 읽던 이들의 후예다.\n\n네 품의 거울은 문을 여는 열쇠다. 우리 조상은 문을 닫으려고 그것을 쪼갰지. 그런데 너는 그것을 다시 맞췄다.\n\n…기록에 없는 일이다. 그러니 직접 보는 수밖에. 그 손이 무엇을 할 수 있는지.',
            '…눈이 흐려졌던 것은 내 쪽이었나.',
            '…', face='down', sight=0, reward=50, skill=3, boss=True, when='badge:psy', unless='t:thoth', story=True)
obs.arena = 'space'
obs.save()

# --- 에리두시 체육관: Sabrina's own gym from FireRed (Saffron Gym): nine rooms joined by teleport pads, as there.
gym = Map.copy('asdal/gym_psy', 'fr:SaffronCity_Gym', name='에리두시 체육관')
gym.sec = 'MOSSDEEP_CITY'
PADS = [None, None, None, 32, 22, 20, 30, 11, 28, 19, 18, 7, 17, 15, 26, 13, 24, 12, 10, 9, 5, 23, 4, 21, 16, 27, 14, 25, 8, 31, 6, 29, 3]
for i, (x, y) in enumerate(gym.src_warps):
    gym.warp(x, y, 'asdal/eridu', door['gym']) if PADS[i] is None else gym.warp(x, y, 'asdal/gym_psy', PADS[i])
gym.trainer('gp_1', 4, 20, 'psychic_m', '수정', '초능력자', [('kadabra', 45), ('meowstic', 45)], 'psychic_m',
            '발판이 어디로 데려갈지 알아?', '…미래가 안 보였어.', '방마다 발판이 다른 방으로 이어져 있어. 길을 기억해 둬.', face='right', sight=3)
gym.trainer('gp_2', 24, 20, 'hex_maniac', '미령', '초능력자', [('gothorita', 45), ('bronzor', 45), ('hatenna', 46)], 'psychic_f',
            '네 별자리를 맞혀 볼까?', '…별이 거짓말을 했어.', '관장님은 한가운데 방에 계셔.', face='left', sight=3)
gym.trainer('gp_3', 4, 13, 'psychic_m', '준서', '초능력자', [('girafarig', 46), ('grumpig', 46)], 'psychic_m',
            '네가 올 줄 알고 있었어.', '…이건 예상 못 했어.', '관장님은 네가 올 날까지 알고 계셨대.', face='right', sight=3)
gym.trainer('gp_4', 24, 13, 'hex_maniac', '소희', '초능력자', [('chimecho', 46), ('espeon', 47)], 'psychic_f',
            '별빛 아래에서는 내가 더 강해!', '…구름이 꼈네.', '관장님은 네 이름을 벌써 적어 두셨대. 승부 결과 칸만 비워 두고.', face='left', sight=3)
gym.trainer('nisaba', 14, 11, 'sabrina', '니사바', '에리두시 체육관 관장', [('xatu', 47), ('bronzong', 47), ('gardevoir', 48), ('alakazam', 50)], 'sabrina',
            '…정확하군. 별에 적힌 그대로, 오늘 이 시각에 왔어.\n\n다만 별은 결과까지 적어 주지 않는다. 그 칸은 비어 있다. 네가 채워라.',
            '…그래. 이 줄은 네 이름으로 적히는구나.',
            '별 배지다. 가져가라.\n\n…하나 더 적혀 있는 것이 있다. 관측소에 하얀 옷의 남자가 와 있어. 모래강 말씨를 쓰는 학자다. 오늘 밤 안에 너를 만날 거다.', face='down', sight=0, reward=60, skill=3, boss=True, when='ch3', story=True, last='…이 줄은 아직 적히지 않았다.')
gym.npc('gp_away', 14, 11, 'psychic_m', '관장 대리', '니사바 관장님은 지금 별을 읽고 계십니다. 「검은 배가 북쪽으로 떠나는 날, 거울을 든 아이가 온다」고 하시더군요.\n\n…그날이 오면 다시 와 주십시오.', unless='ch3', face='down')
gym.arena = 'space'
gym.save()

# --- 9번 수로 is in skypillar.py (south edge of 에리두).
