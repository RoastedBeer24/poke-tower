"""별의 신전: the sand-buried tower on 6번 도로 (Emerald's Mirage Tower, all four floors), a Babylonian star temple.
On the roof, at night, the star-reader's tablet asks you to join tonight's constellation (ui/components/Stars.tsx,
game/stars.ts); the Pokemon of that constellation comes down. On meteor nights something else comes."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

f1 = Map.copy('asdal/st_1f', 'MirageTower_1F', name='별의 신전 1층')
f1.warp(10, 14, 'asdal/route6', 10)                       # 0
f1.warp(15, 2, 'asdal/st_2f', 1, dir='down')              # 1
f1.npc('st_reader', 6, 13, 'scientist_2', '별지기 학자', '모래 속에 이런 신전이 있을 줄이야. 옛사람들은 여기서 밤마다 별을 읽었네. 해와 달이 지나는 길을 열둘로 나누고, 사자, 황소, 전갈, 염소물고기를 놓았지.\n\n꼭대기 제단에 밤에 올라가 보게. 그날 밤의 별자리를 이어 주면 그 별의 포켓몬이 내려온다는 기록이 있어.\n\n…나는 아직 한 번도 성공 못 했지만.',
       face='right', later=[('ch4', '탑의 문이 열린 뒤로 별똥별이 잦아졌네. 별비가 내리는 밤에는 꼭 꼭대기에 올라가 보게.\n\n옛 기록에 따르면, 그런 밤에는 소원을 들어주는 별이 내려온다더군.')])
f1.trainer('st_ruin1', 5, 5, 'maniac', '영철', '유적마니아', [('baltoy', 36), ('sigilyph', 37)], 'ruin_maniac',
           '모래 속에서 신전을 찾았어! 비켜 줄 수 없어!', '유적은 도망가지 않지…', '벽의 그림은 별이야. 점 사이를 이으면 동물이 돼.', face='right', sight=4)
f1.arena = 'ruins'
f1.save()

f2 = Map.copy('asdal/st_2f', 'MirageTower_2F', name='별의 신전 2층')
f2.warp(18, 12, 'asdal/st_3f', 0, dir='left')             # 0
f2.warp(15, 2, 'asdal/st_1f', 1, dir='down')              # 1
f2.trainer('st_psy1', 17, 10, 'psychic_f', '채원', '초능력자', [('solrock', 37), ('lunatone', 37), ('beheeyem', 38)], 'psychic_f',
           '별이 너를 데려왔구나.', '별이 이번엔 네 편이네.', '해와 달은 서로를 쫓아. 하나만 있으면 쓸쓸하대.', face='left', sight=4)
f2.item('it_st2', 3, 12, 'won', 5000, '모래에 묻힌 옛 동전 꾸러미다.')
f2.arena = 'ruins'
f2.save()

f3 = Map.copy('asdal/st_3f', 'MirageTower_3F', name='별의 신전 3층')
f3.warp(18, 12, 'asdal/st_2f', 0, dir='left')             # 0
f3.warp(2, 4, 'asdal/st_4f', 0, dir='down')               # 1
f3.obstacle('st_rock1', 3, 7, 'rock')
f3.obstacle('st_rock2', 4, 8, 'rock')
f3.item('it_st3', 16, 4, 'ultraball', 3)
f3.arena = 'ruins'
f3.save()

f4 = Map.copy('asdal/st_4f', 'MirageTower_4F', name='별의 신전 꼭대기')
f4.warp(1, 4, 'asdal/st_3f', 1, dir='right')              # 0
f4.npc('st_altar', 6, 4, 'none', '', '…', fixture=True, story=True)   # the star-reader's tablet (asdal.ts: stars)
f4.obstacle('st_rock3', 6, 7, 'rock')
f4.arena = 'ruins'
f4.save()
