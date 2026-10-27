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
gym_door = m.building('hall', 9, 13, 7, 6)          # 체육관: a riverside hall
house_door = m.building('choga', 2, 15, 4, 4)        # 뱃사람의 집
m.building('choga', 24, 14, 4, 4); m.building('choga', 19, 16, 4, 3)   # 나루터 사람들의 집
m.prop('jangseung', 1, 16); m.sign(1, 16, '곰나루 장승. 「물 건너 오는 것을 막는다」고 새겨져 있다.')
m.prop('dolmen', 7, 11); m.sign(7, 11, '강가의 고인돌. 옛날 이곳에 사람이 된 곰이 살았다는 전설이 있다.'); m.sign(8, 11, '덮개돌에 강물 무늬와 곰 발자국이 새겨져 있다.')
m.spawn = (6, 20)
for i, y in enumerate((18, 19, 20, 21)): m.warp(0, y, 'asdal/route3', 4 + i, dir='right')     # 0..3
m.warp(3, 9, 'asdal/gn_center', 0)        # 4
m.warp(*gym_door, 'asdal/gym_water', 0)    # 5
m.warp(*house_door, 'asdal/gn_house', 0)   # 6
m.sign(15, 19, '곰나루시 포켓몬 체육관\n관장 나루 — 「흐름을 거스르지 않는 자」')
m.npc('gn_boatman', 22, 12, 'man_3', '뱃사공', '강 건너 섬으로 가는 배는 요즘 뜸해. 흰 옷 입은 사람들이 배를 빌려 가거든.', wander=1)
m.npc('gn_girl', 17, 20, 'girl_3', '소녀', '나루 관장님은 매일 새벽 강에 나가 물소리를 들으셔.', wander=2)
m.npc('prof_dock', 20, 11, 'prof_birch', '단목 박사', '…', when='badge:water', unless='ch1', story=True, face='down')
# Item balls off the beaten path.
m.item('it_gn1', 0, 2, 'fullheal', 2)
m.item('it_gn2', 29, 23, 'greatball', 3)
m.save()

cen = Map.copy('asdal/gn_center', 'DewfordTown_PokemonCenter_1F', name='곰나루시 포켓몬센터')
for x, y in cen.src_warps[:2]: cen.warp(x, y, 'asdal/gomnaru', 4)
cen.npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터입니다. 포켓몬을 쉬게 해 드릴까요?', story=True)
cen.npc('clerk_ball', 11, 4, 'mart_employee', '출장 판매원', '어서 오세요.', story=True, face='left')
cen.save()
# 곰나루시 체육관: a pavilion over a lotus pond. Plank bridges zigzag up to 나루's 누각.
gym = Map.room('asdal/gym_water', 15, 20, name='곰나루시 체육관', door=7, floor='maru')
gym.paint('water', 1, 2, 13, 17)
for x, y in ((5, 12), (9, 13), (4, 7), (8, 7), (1, 17), (13, 16), (10, 3), (1, 4), (13, 12)):
    gym.paint('lotus', x, y)
gym.paint('deck', 6, 14, 3, 5)     # from the door
gym.paint('deck', 2, 14, 7, 2)
gym.paint('deck', 2, 9, 2, 7)
gym.paint('deck', 1, 12)           # 강산's platform
gym.paint('deck', 2, 9, 11, 2)
gym.paint('deck', 11, 5, 2, 6)
gym.paint('deck', 13, 7)           # 이슬's platform
gym.paint('deck', 3, 2, 10, 4)     # the 누각
gym.warp(7, 19, 'asdal/gomnaru', 5)
gym.furn('pillar', 3, 3); gym.furn('pillar', 12, 3)
gym.furn('brazier', 5, 3); gym.furn('brazier', 9, 3)
gym.sign(3, 3, '기둥에 물결무늬가 새겨져 있다. 「같은 물은 두 번 흐르지 않는다.」')
gym.trainer('gw_1', 1, 12, 'man_3', '강산', '뱃사공', [('lotad', 15), ('marill', 16)], 'fisherman',
            '물살을 거스르면 휩쓸릴 뿐이다!', '…흐름을 탔군.', '관장님은 상대의 흐름을 먼저 읽으신다.', face='right', sight=3)
gw2 = gym.trainer('gw_2', 13, 7, 'woman_5', '이슬', '수영 선수', [('goldeen', 16), ('psyduck', 16)], 'swimmer_f',
            '여기서 멈춰!', '물에 빠진 기분이야…', '관장님은 저 안쪽에 계셔.', face='left', sight=3)
gym.trainer('naru', 7, 3, 'man_5', '나루', '곰나루시 체육관 관장', [('wooper', 17), ('psyduck', 17), ('marill', 18), ('quagsire', 19)], 'marlon',
            '강은 수천 년 동안 같은 자리를 흘렀지만, 같은 물은 한 번도 없었다.\n\n…네 안의 흐름을 보여 다오. 고여 있는지, 흐르고 있는지.',
            '…맑은 물이군. 거스르지도, 고이지도 않았다.',
            '나루 배지를 받아라. 이제 네 포켓몬들은 더 높은 곳까지 너를 따를 것이다.\n\n…나루터에 단목 박사가 와 있더군. 너를 찾던데.', face='down', sight=0, reward=40, skill=3, boss=True, story=True)
gym.save()
house = Map.room('asdal/gn_house', 9, 8, name='뱃사람의 집', door=4, windows=(1,), decor=[('rug_blue', 3, 4), ('scroll', 4, 0)])
house.warp(4, 7, 'asdal/gomnaru', 6)
house.furn('nets', 6, 2, '손질하다 만 그물이다. 바다 냄새가 밴다.')
house.furn('soban', 4, 5, '소반 위에 말린 생선 몇 마리가 놓여 있다.')
house.furn('jangdok', 1, 6, '젓갈 항아리다. 뚜껑을 열지 않아도 냄새가 난다.')
house.furn('deungjan', 7, 6)
house.npc('gn_old', 2, 4, 'old_man', '늙은 뱃사람', '어젯밤 흰 옷 입은 자들이 배 한 척을 빌려 갔다. 강 건너, 바다 쪽으로.\n\n거울 반쪽을 품에 안고 있었다더군.')
house.save()
