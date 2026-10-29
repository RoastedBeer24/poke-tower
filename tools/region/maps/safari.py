"""사파리존: Emerald's Safari Zone, whole (its four areas and the rest house), behind a gate off the west side of 5번 도로.
No battles inside: you pay at the gate (원) and get 사파리볼 and a number of steps; wild Pokemon are met with ball, bait and
mud (ui/components/Safari.tsx, rules in game/safari.ts). Many of them live only here."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

gate = Map.copy('asdal/sf_gate', 'Route121_SafariZoneEntrance', name='사파리존 입구')
AREAS = {'south': ('SafariZone_South', '사파리존 입구 지역'), 'sw': ('SafariZone_Southwest', '사파리존 연못 지역'),
         'north': ('SafariZone_North', '사파리존 산 지역'), 'nw': ('SafariZone_Northwest', '사파리존 숲 지역')}
A = {}
for k, (src, name) in AREAS.items():
    a = Map.copy(f'asdal/sf_{k}', src, name=name)
    a.outdoor = True
    A[k] = a
free = lambda m, x, y: not (m.cells[y * m.w + x] >> 10) & 3


def link_h(a, b):
    """a is west of b: each row open on both edges becomes a pair of edge warps."""
    rows = [y for y in range(a.h) if free(a, a.w - 1, y) and free(a, a.w - 2, y) and free(b, 0, y) and free(b, 1, y)]
    ia, ib = len(a.warps), len(b.warps)
    for k, y in enumerate(rows): a.warp(a.w - 1, y, b.key, ib + k, dir='left')
    for k, y in enumerate(rows): b.warp(0, y, a.key, ia + k, dir='right')


def link_v(a, b):
    """a is north of b."""
    cols = [x for x in range(a.w) if free(a, x, a.h - 1) and free(a, x, a.h - 2) and free(b, x, 0) and free(b, x, 1)]
    ia, ib = len(a.warps), len(b.warps)
    for k, x in enumerate(cols): a.warp(x, a.h - 1, b.key, ib + k, dir='up')
    for k, x in enumerate(cols): b.warp(x, 0, a.key, ia + k, dir='down')


# Warp 0 of the south area: the gate building's door; warp 0 of the south-west area: the rest house.
A['south'].warp(32, 33, 'asdal/sf_gate', 0)
A['sw'].warp(29, 7, 'asdal/sf_rest', 0)
link_h(A['sw'], A['south'])
link_h(A['nw'], A['north'])
link_v(A['north'], A['south'])
link_v(A['nw'], A['sw'])
# (The south and north areas' east sides led to Emerald's later extension: left out, the edge stays shut.)

# The gate: the inner door into the zone (you are sent in by the desk once you pay), the outer door to 5번 도로.
gate.warp(2, 5, 'asdal/sf_south', 0); gate.warp(3, 5, 'asdal/sf_south', 0)
for x in (14, 15): gate.warp(x, 13, 'asdal/route5', 7)
gate.npc('sf_desk', 12, 4, 'mart_employee', '사파리존 안내원', '…', story=True, face='down')
gate.npc('sf_g1', 12, 9, 'gentleman', '신사', '사파리존에서는 싸워서 포켓몬을 약하게 만들 수 없다네. 먹이를 던지면 덜 도망가고, 진흙을 던지면 잡기는 쉬워지지만 화가 나서 달아나기 쉽지.\n\n…그 사이에서 줄타기를 하는 게 이곳의 재미라네.', wander=1)
gate.save()

rest = Map.copy('asdal/sf_rest', 'SafariZone_RestHouse', name='사파리존 쉼터')
for x, y in rest.src_warps[:2]: rest.warp(x, y, 'asdal/sf_sw', 0)
rest.npc('sf_r1', 1, 5, 'woman_1', '관람객', '여기 포켓몬들은 사람을 잘 못 봐서 그런지 겁이 많아. 빠른 녀석일수록 금방 도망가더라. 사파리볼만 세 개 날렸어…', wander=1)
rest.npc('sf_r2', 7, 4, 'man_4', '사육사', '사파리존 포켓몬은 아스달 다른 데서는 못 보는 녀석들이야. 먼 지방에서 데려와 기르기 시작했지. 다들 여기가 고향인 줄 알아.', face='left')
rest.save()

S, SW, N, NW = A['south'], A['sw'], A['north'], A['nw']
S.spawn = (32, 32)
S.wild = [('doduo', 27, 30, 15), ('girafarig', 28, 31, 12), ('nidoranf', 26, 29, 12), ('nidoranm', 26, 29, 12), ('rhyhorn', 28, 31, 10),
          ('kangaskhan', 29, 31, 4), ('tauros', 29, 31, 6, 'day'), ('miltank', 29, 31, 6, 'day'), ('exeggcute', 27, 30, 10)]
SW.wild = [('farfetchd', 27, 30, 10), ('lickitung', 28, 31, 8), ('chansey', 29, 31, 3), ('paras', 26, 29, 12), ('nidoranf', 26, 29, 10),
           ('exeggcute', 27, 30, 10), ('scyther', 29, 31, 4)]
SW.surfwild = [('psyduck', 27, 30, 30), ('slowpoke', 27, 30, 20), ('golduck', 30, 32, 6)]
SW.fish = [('magikarp', 20, 26, 40), ('goldeen', 26, 29, 30), ('dratini', 28, 31, 6, 'good'), ('seaking', 30, 32, 10, 'good')]
N.wild = [('phanpy', 28, 31, 15), ('rhyhorn', 28, 31, 12), ('heracross', 29, 31, 5), ('pinsir', 29, 31, 5), ('gligar', 28, 31, 10),
          ('pikachu', 27, 30, 8), ('doduo', 27, 30, 10)]
NW.wild = [('natu', 27, 30, 12), ('girafarig', 28, 31, 10), ('venomoth', 29, 31, 8, 'night'), ('pinsir', 29, 31, 6), ('heracross', 29, 31, 6),
           ('kangaskhan', 29, 31, 3), ('chansey', 29, 31, 2)]
NW.surfwild = [('psyduck', 27, 30, 25), ('marill', 27, 30, 20), ('slowpoke', 27, 30, 15)]
for a in A.values():
    a.arena = 'plains'
    a.weather = [('rain', 15)]
SW.wild += [('wooper', 26, 29, 15, 'rain'), ('quagsire', 30, 32, 4, 'rain')]
for a in A.values():
    a.save()
