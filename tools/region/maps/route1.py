"""1번 도로: 솔뫼마을 (south) to 송학시티 (north). Dolmen fields later; for now grass, trees, a ledge."""
import json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map, OUT

m = Map('asdal/route1', 20, 36, 'Route101', base=(6, 3), name='1번 도로')
m.fill('tree', 0, 0, 8, 36); m.fill('tree', 12, 0, 8, 36)       # a corridor x 8..11 to start with
m.fill('grass', 3, 4, 14, 28)                                     # open the middle up
m.fill('tree', 0, 0, 2, 36); m.fill('tree', 18, 0, 2, 36)
m.fill('tallgrass', 3, 6, 5, 6); m.fill('tallgrass', 12, 10, 5, 7); m.fill('tallgrass', 4, 20, 6, 5); m.fill('tallgrass', 11, 25, 5, 4)
m.fill('tree', 8, 14, 2, 4); m.fill('tree', 4, 14, 2, 2)
m.fill('path', 8, 0, 4, 4); m.fill('path', 8, 32, 4, 4)
m.put('ledge', 12, 19); m.put('ledge', 15, 19)
m.put('sign', 7, 31)
m.spawn = (10, 33)
m.sign(7, 31, '1번 도로\n↑ 송학시티   ↓ 솔뫼마을')
# North edge -> 송학시티 south road (its last three warps); south edge -> 솔뫼마을's north road.
mv = json.load(open(os.path.join(OUT, '..', 'town', 'mauville.json')))
south = [i for i, w in enumerate(mv['warps']) if w['to'] == 'asdal/route1']
for i, x in enumerate((9, 10, 11)):
    m.warp(x, 0, 'MAP_MAUVILLE_CITY', south[i], dir='down')
for i, x in enumerate((8, 9, 10, 11)):
    m.warp(x, 35, 'asdal/solmoe', 3 + i, dir='up')
m.npc('youngster', 9, 28, 'youngster', '반바지 꼬마', '풀숲에서는 야생 포켓몬이 튀어나와!\n\n(야생 조우는 곧 열려요.)', wander=1)
m.save()
