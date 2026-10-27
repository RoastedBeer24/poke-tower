"""곰나루시: the bear ferry town on the great river. 나루's water gym, the ferry pier where chapter 1 ends.
West road -> 3번 도로."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

D = 'DewfordTown'
m = Map('asdal/gomnaru', 30, 24, D, base=(8, 12), name='곰나루시')
S = lambda sx, sy, w, h, x, y: m.stamp(D, sx, sy, w, h, x, y)
S(0, 18, 20, 2, 0, 22); S(0, 18, 10, 2, 20, 22)           # woods along the south
S(11, 0, 9, 11, 21, 0); S(11, 0, 9, 11, 12, 0)             # the river and its pier (north-east)
S(0, 18, 2, 2, 0, 0); S(0, 18, 10, 2, 0, 0); S(0, 18, 2, 2, 10, 0)
S(1, 7, 4, 4, 2, 6)              # 포켓몬센터, door (3,9)
gym_door = m.place('df_gym', 9, 14)           # 체육관
house_door = m.place('df_house', 2, 15)       # 뱃사람의 집
house2_door = m.place('df_house_b', 24, 14); hall_door = m.place('df_hall', 18, 15)   # 나루터 사람들의 집, 나루 회관
S(11, 15, 1, 2, 15, 18)          # the gym's sign post
S(2, 4, 1, 1, 7, 11); m.sign(7, 11, '곰나루\n옛날 이 강가에 사람이 된 곰이 살았다는 전설이 있다. 나루터의 이름도 거기서 왔다.')
m.spawn = (6, 20)
for i, y in enumerate((18, 19, 20, 21)): m.warp(0, y, 'asdal/route3', 4 + i, dir='right')     # 0..3
m.warp(3, 9, 'asdal/gn_center', 0)        # 4
m.warp(*gym_door, 'asdal/gym_water', 0)    # 5
m.warp(*house_door, 'asdal/gn_house', 0)   # 6
m.warp(*house2_door, 'asdal/gn_house2', 0)   # 7
m.warp(*hall_door, 'asdal/gn_hall', 0)       # 8
for i, y in enumerate((8, 9)): m.warp(29, y, 'asdal/route4', i, dir='left')     # 9, 10: 4번 수로 (파도타기)
m.sign(15, 19, '곰나루시 포켓몬 체육관\n관장 나루 — 「흐름을 거스르지 않는 자」')
m.npc('gn_boatman', 22, 12, 'man_3', '뱃사공', '강 건너 섬으로 가는 배는 요즘 뜸해. 흰 옷 입은 사람들이 배를 빌려 가거든.', wander=1)
m.npc('gn_girl', 17, 20, 'girl_3', '소녀', '나루 관장님은 매일 새벽 강에 나가 물소리를 들으셔.', wander=2)
m.npc('naru_pier', 20, 11, 'wallace', '나루', '…', when='ch1', story=True, face='right')
m.npc('prof_dock', 20, 11, 'prof_birch', '단목 박사', '…', when='badge:water', unless='ch1', story=True, face='down')
# Item balls off the beaten path.
m.item('it_gn1', 0, 2, 'fullheal', 2)
m.item('it_gn2', 29, 23, 'greatball', 5)
m.obstacle('ob_gn1', 29, 22, 'boulder'); m.obstacle('ob_gn2', 28, 23, 'boulder')
# Berry trees.
m.berry('br_gn1', 6, 2, 'pecha')
m.berry('br_gn2', 7, 2, 'sitrus')
# What bites (낡은낚싯대).
m.fish = [('magikarp', 12, 18, 35), ('goldeen', 14, 18, 20), ('wooper', 14, 18, 12), ('corphish', 14, 18, 15), ('feebas', 15, 18, 4),
          ('basculin', 15, 18, 10), ('tynamo', 15, 18, 6),
          ('wailmer', 17, 21, 12, 'good'), ('feebas', 17, 21, 8, 'good'), ('whiscash', 18, 21, 8, 'good'), ('frillish', 17, 21, 8, 'good'), ('bruxish', 18, 21, 4, 'good')]   # good: 좋은낚싯대 only
# Night: lanterns on the river.
m.npc('gn_lantern', 15, 14, 'old_woman', '등불 할머니', '보름이면 강에 등불을 띄운단다. 물에 빠진 사람들 넋을 달래려고.\n\n…나루 관장님 아버님도 저 강에서 돌아오지 못하셨지.', time='night', face='down')
m.item('it_gn_night', 25, 18, 'sitrusberry', 2, '강가에 떠밀려 온 열매다.', time='night')
m.save()

cen = Map.copy('asdal/gn_center', 'DewfordTown_PokemonCenter_1F', name='곰나루시 포켓몬센터')
for x, y in cen.src_warps[:2]: cen.warp(x, y, 'asdal/gomnaru', 4)
cen.npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터입니다. 포켓몬을 쉬게 해 드릴까요?', story=True)
cen.npc('clerk_ball', 11, 4, 'mart_employee', '출장 판매원', '어서 오세요.', story=True, face='left')
cen.save()
# 곰나루시 체육관: a pavilion over a lotus pond. Plank bridges zigzag up to 나루's 누각.
gym = Map.copy('asdal/gym_water', 'DewfordTown_Gym', name='곰나루시 체육관')
for x, y in gym.src_warps[:2]: gym.warp(x, y, 'asdal/gomnaru', 5)
# Dark like Dewford's gym: you see 2 tiles round you, 1.5 more for each trainer beaten; lit once both are.
gym.dark = {'base': 2, 'step': 1.5, 'trainers': ['gw_1', 'gw_2']}
gym.trainer('gw_1', 5, 22, 'fisherman', '강산', '뱃사공', [('lotad', 15), ('chewtle', 16)], 'fisherman',
            '물살을 거스르면 휩쓸릴 뿐이다!', '…흐름을 탔군.', '관장님은 상대의 흐름을 먼저 읽으신다.', face='right', sight=4)
gw2 = gym.trainer('gw_2', 12, 14, 'swimmer_f', '이슬', '수영 선수', [('goldeen', 16), ('finizen', 16)], 'swimmer_f',
            '여기서 멈춰!', '물에 빠진 기분이야…', '관장님은 저 안쪽에 계셔.', face='left', sight=4)
gym.trainer('naru', 7, 5, 'wallace', '나루', '곰나루시 체육관 관장', [('frillish', 17), ('wooper', 17), ('marill', 18), ('milotic', 19)], 'wallace',
            '강은 수천 년 동안 같은 자리를 흘렀지만, 같은 물은 한 번도 없었다.\n\n…네 안의 흐름을 보여 다오. 고여 있는지, 흐르고 있는지.',
            '…맑은 물이군. 거스르지도, 고이지도 않았다.',
            '나루 배지를 받아라. 이제 네 포켓몬들은 더 높은 곳까지 너를 따를 것이다.\n\n…나루터에 단목 박사가 와 있더군. 너를 찾던데.', face='down', sight=0, reward=40, skill=3, boss=True, story=True)
gym.arena = "lake"
gym.save()
house = Map.copy('asdal/gn_house', 'DewfordTown_House1', name='뱃사람의 집')
for x, y in house.src_warps[:2]: house.warp(x, y, 'asdal/gomnaru', 6)
house.npc('gn_old', 2, 4, 'old_man', '늙은 뱃사람', '어젯밤 흰 옷 입은 자들이 배 한 척을 빌려 갔다. 강 건너, 바다 쪽으로.\n\n거울 반쪽을 품에 안고 있었다더군.')
house.save()

house2 = Map.copy('asdal/gn_house2', 'DewfordTown_House2', name='나루터 집')
for x, y in house2.src_warps[:2]: house2.warp(x, y, 'asdal/gomnaru', 7)
house2.npc('gn_mother', 6, 5, 'woman_2', '아주머니', '곰나루라는 이름은 말이지, 강을 건너던 곰이 사람이 되어 처음 닿은 나루라서 붙었대.\n\n그 곰이 품고 있던 게 거울이었다는 얘기도 있어.', wander=1)
house2.save()

hall = Map.copy('asdal/gn_hall', 'DewfordTown_Hall', name='나루 회관')
for x, y in hall.src_warps[:2]: hall.warp(x, y, 'asdal/gomnaru', 8)
hall.npc('gn_elder', 9, 6, 'old_man', '회관 어르신', '여기선 뱃사람들이 모여 물때를 의논하지.\n\n요 며칠 밤마다 강 건너 섬에서 불빛이 보여. 흰 옷 입은 자들이 무언가를 짓고 있는 모양이야.', wander=1)
hall.npc('gn_sailor', 13, 4, 'sailor', '뱃사람', '나루 관장님은 이 회관 출신이야. 어릴 때부터 물소리만 듣고도 물때를 맞혔지.', wander=1)
hall.save()
