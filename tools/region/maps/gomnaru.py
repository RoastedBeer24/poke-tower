"""물보라시티: the ferry town on the great river. 우트나's water gym, the ferry pier where chapter 1 ends.
West road -> 3번 도로."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

# Emerald's Dewford Town, whole: the pier on the bay, the hall, the gym and the houses.
m = Map.copy('asdal/gomnaru', 'DewfordTown', name='물보라시티')
m.outdoor = True
# The sand ran off the top of the map (to Route 106 in the game): a row of the trees from the west edge closes it.
for x in range(6, 11):
    m.cells[x] = m.cells[3 * m.w]; m.cells[m.w + x] = m.cells[4 * m.w]
m.spawn = (6, 12)
for i, y in enumerate((6, 7, 11, 12)): m.warp(0, y, 'asdal/route3', 2 + i, dir='right')     # 0..3 west road
m.warp(2, 10, 'asdal/gn_center', 0)       # 4
m.warp(8, 17, 'asdal/gym_water', 0)       # 5
m.warp(17, 14, 'asdal/gn_house', 0)       # 6
m.warp(8, 8, 'asdal/gn_house2', 0)        # 7
m.warp(3, 3, 'asdal/gn_hall', 0)          # 8
for i, y in enumerate((8, 9)): m.warp(19, y, 'asdal/route4', i, dir='left')     # 9, 10: 4번 수로 (파도타기)
for i, y in enumerate((13, 8, 9, 10)): m.warp(0, y, 'asdal/route3', 2 + min(i, 3), dir='right')     # 11..14 the rest of the west edge
m.sign(10, 10, '물보라\n큰 강의 나루터. 강물이 크게 불어나는 해에는 강바닥의 옛 돌기둥이 드러난다고 한다.')
m.sign(11, 16, '물보라시티 포켓몬 체육관\n관장 우트나 — 「흐름을 거스르지 않는 자」')
m.sign(2, 4, '우트나 회관\n「뱃사람과 나루터 사람들의 모임터」')
m.npc('gn_boatman', 10, 11, 'man_3', '뱃사공', '강 건너 섬으로 가는 배가 요즘 뜸해. 청동 목걸이를 건 사람들이 배를 죄다 빌려 가거든.\n\n뱃삯을 두 배로 쳐 주니 거절할 수도 없고, 원.', wander=1, later=[('ch2', '청동 목걸이 녀석들이 떠나고 배가 다시 다니기 시작했어. 고맙다, 꼬마 트레이너.'), ('ch4', '요즘 강물이 이상하게 짜. 바다가 거꾸로 올라오는 것 같단 말이지. 탑에서 무슨 일이 있었다던데…')])
m.npc('gn_girl', 12, 12, 'girl_3', '소녀', '우트나 관장님은 매일 새벽 강에 나가 물소리를 들으셔. 그러고 나서 그날 물때를 알려 주셔.', wander=2, later=[('ch3', '우트나 관장님이 네 얘기를 하셨어. 「흐름을 바꾸는 녀석」이래.')])
m.npc('naru_pier', 13, 9, 'morty', '우트나', '…', when='ch1', story=True, face='right')
m.npc('prof_dock', 13, 9, 'oak', '시더 박사', '…', when='badge:water', unless='ch1', story=True, face='down')
# Item balls off the beaten path.
m.item('it_gn1', 1, 4, 'fullheal', 2)
m.item('it_gn2', 18, 17, 'greatball', 5)
# Berry trees.
m.berry('br_gn1', 12, 13, 'pecha')
m.berry('br_gn2', 13, 13, 'sitrus')
# What bites (낡은낚싯대).
m.fish = [('magikarp', 12, 18, 35), ('goldeen', 14, 18, 20), ('wooper', 14, 18, 12), ('corphish', 14, 18, 15), ('feebas', 15, 18, 4),
          ('basculin', 15, 18, 10), ('tynamo', 15, 18, 6),
          ('wailmer', 17, 21, 12, 'good'), ('feebas', 17, 21, 8, 'good'), ('whiscash', 18, 21, 8, 'good'), ('frillish', 17, 21, 8, 'good'), ('bruxish', 18, 21, 4, 'good')]   # good: 좋은낚싯대 only
# Night: lanterns on the river.
m.npc('gn_lantern', 12, 11, 'old_woman', '등불 할머니', '보름이면 강에 등불을 띄운단다. 물에 빠진 사람들 넋을 달래려고.\n\n…우트나 관장님 아버님도 저 강에서 돌아오지 못하셨지.', time='night', face='down')
m.item('it_gn_night', 17, 11, 'sitrusberry', 2, '강가에 떠밀려 온 열매다.', time='night')
m.save()

cen = Map.copy('asdal/gn_center', 'DewfordTown_PokemonCenter_1F', name='물보라시티 포켓몬센터')
for x, y in cen.src_warps[:2]: cen.warp(x, y, 'asdal/gomnaru', 4)
cen.npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터입니다. 포켓몬을 쉬게 해 드릴까요?', story=True)
cen.npc('clerk_ball', 11, 4, 'mart_employee', '출장 판매원', '어서 오세요.', story=True, face='left')
cen.save()
# 물보라시티 체육관: a pavilion over a lotus pond. Plank bridges zigzag up to 우트나's 누각.
gym = Map.copy('asdal/gym_water', 'DewfordTown_Gym', name='물보라시티 체육관')
for x, y in gym.src_warps[:2]: gym.warp(x, y, 'asdal/gomnaru', 5)
# Dark like Dewford's gym: you see 2 tiles round you, 1.5 more for each trainer beaten; lit once both are.
gym.dark = {'base': 2, 'step': 1.5, 'trainers': ['gw_1', 'gw_2']}
gym.trainer('gw_1', 5, 22, 'fisherman', '상철', '뱃사공', [('lotad', 15), ('chewtle', 16)], 'fisherman',
            '물살을 거스르면 휩쓸릴 뿐이다!', '…흐름을 탔군.', '관장님은 상대 흐름부터 읽으신다. 첫 수에 너무 힘주지 마라.', face='right', sight=4)
gw2 = gym.trainer('gw_2', 12, 14, 'swimmer_f', '이슬', '수영 선수', [('goldeen', 16), ('finizen', 16)], 'swimmer_f',
            '거기 멈춰! 어두워도 물소리는 다 들리거든!', '물 먹은 기분이야…', '관장님은 저 안쪽 누각에 계셔. 발밑 조심해.', face='left', sight=4)
gym.trainer('naru', 7, 5, 'morty', '우트나', '물보라시티 체육관 관장', [('frillish', 17), ('wooper', 17), ('marill', 18), ('milotic', 19)], 'morty',
            '어서 와. 물보라시티 체육관 관장, 우트나다.\n\n이 강은 수천 년을 같은 자리로 흘렀지만, 같은 물은 한 번도 없었지. 옛날엔 온 땅을 덮은 적도 있다더라.\n\n자, 네 흐름을 보여 줘. 고여 있는지, 흐르고 있는지.',
            '허허… 맑은 물이구나. 거스르지도, 고이지도 않았어.',
            '물보라 배지야. 이제 네 포켓몬들이 더 높은 곳까지 따라올 거다.\n\n난 아침마다 나루터에 나가 있어. 볼일 있으면 그리로 와.', face='down', sight=0, reward=40, skill=3, boss=True, story=True, last='물은 막혀도 돌아서 흐르는 법이지. 이게 마지막 물줄기다!')
gym.arena = "lake"
gym.save()
house = Map.copy('asdal/gn_house', 'DewfordTown_House1', name='뱃사람의 집')
for x, y in house.src_warps[:2]: house.warp(x, y, 'asdal/gomnaru', 6)
house.npc('gn_old', 2, 4, 'old_man', '늙은 뱃사람', '어젯밤 청동 목걸이를 건 자들이 배 한 척을 빌려 갔다. 강 건너, 바다 쪽으로.\n\n품에 번쩍이는 걸 안고 있더군. 거울 반쪽이라는 소문이야.')
house.save()

house2 = Map.copy('asdal/gn_house2', 'DewfordTown_House2', name='나루터 집')
for x, y in house2.src_warps[:2]: house2.warp(x, y, 'asdal/gomnaru', 7)
house2.npc('gn_mother', 6, 5, 'woman_2', '아주머니', '물보라라는 이름은 강물이 바위 기둥에 부딪혀 이는 물보라에서 왔대. 그런데 우리 할머니 말로는, 아주 먼 옛날 별을 읽는 사람들이 이 강을 건너 탑을 쌓으러 갔다는구나. 거울을 품고서.\n\n…강바닥 돌기둥에서 떼어 왔다는 돌조각이 집에 있는데, 글자가 새겨져 있어. 난 못 읽으니 네가 가져가렴.', glyph=3, wander=1)
house2.save()

hall = Map.copy('asdal/gn_hall', 'DewfordTown_Hall', name='우트나 회관')
for x, y in hall.src_warps[:2]: hall.warp(x, y, 'asdal/gomnaru', 8)
hall.npc('gn_elder', 9, 6, 'old_man', '회관 어르신', '여긴 뱃사람들이 모여 물때를 의논하는 곳이지.\n\n요 며칠 밤마다 강 건너 섬에서 불빛이 보여. 청동 목걸이를 건 자들이 뭘 짓는 모양이야.', wander=1)
hall.npc('gn_sailor', 13, 4, 'sailor', '뱃사람', '우트나 관장님도 이 회관 출신이야. 꼬마 때부터 물소리만 듣고 물때를 맞혔다니까. 우린 아직도 못 해.', wander=1)
hall.save()
