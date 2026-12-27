#!/usr/bin/env python3
"""실시간 던전 (client/src/game/games/maze): the Pokemon in it, from PMDCollab's SpriteCollab with every gesture they have (as tools/legend.py, which does the work).

  python3 -I tools/maze.py   ->  client/public/maze/mons, client/src/data/mazemons.json, mazecredits.json

A new hero line, foe or boss = its species here, run again. The rooms are drawn by tools/mazeplaces."""
import concurrent.futures as cf, importlib.util, json, os, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sp = importlib.util.spec_from_file_location('legend', ROOT + '/tools/legend.py'); L = importlib.util.module_from_spec(sp); sp.loader.exec_module(L)
L.OUT = ROOT + '/client/public/maze'
MONS = dict(bulbasaur=1, ivysaur=2, venusaur=3, charmander=4, charmeleon=5, charizard=6, squirtle=7, wartortle=8, blastoise=9, pichu=172, pikachu=25, raichu=26, riolu=447, lucario=448, ralts=280, kirlia=281, gardevoir=282, gastly=92, haunter=93, gengar=94,
    dratini=147, dragonair=148, dragonite=149, gible=443, gabite=444, garchomp=445, froakie=656, frogadier=657, greninja=658, larvitar=246, pupitar=247, tyranitar=248, litwick=607, lampent=608, chandelure=609, swinub=220, piloswine=221, mamoswine=473, zorua=570, zoroark=571,
    eevee=133, vaporeon=134, jolteon=135, flareon=136, espeon=196, umbreon=197, leafeon=470, glaceon=471, sylveon=700, rowlet=722, dartrix=723, decidueye=724,
    shroomish=285, combee=415, bellsprout=69, hoothoot=163, paras=46, venonat=48, seedot=273, nuzleaf=274, spinarak=167, hoppip=187, heracross=214, victreebel=71,
    zubat=41, geodude=74, sableye=302, aron=304, mawile=303, snorunt=361, nosepass=299, carbink=703, machop=66, steelix=208, gigalith=526,
    numel=322, houndour=228, magmar=126, ponyta=77, marowak=105, torkoal=324, growlithe=58, slugma=218, darumaka=554, magmortar=467, houndoom=229,
    spheal=363, snover=459, cubchoo=613, bergmite=712, vanillite=582, delibird=225, sneasel=215, seel=86, smoochum=238, walrein=365, weavile=461,
    magnemite=81, voltorb=100, electrike=309, emolga=587, rufflet=627, shinx=403, klink=599, drifloon=425, joltik=595, ampharos=181, braviary=628,
    beldum=374, duskull=355, misdreavus=200, absol=359, bronzor=436, chimecho=358, natu=177, elgyem=605, golett=622, dusknoir=477, metagross=376, kecleon=352, chansey=113, audino=531,
    # 2026-12: eight 우두머리 a zone, and the small ones that call others / charge / shoot from afar
    shiftry=275, ariados=168, noctowl=164, breloom=286, vespiquen=416, venomoth=49, illumise=314, yanma=193, scyther=123,
    crobat=169, golem=76, aggron=306, probopass=476, machamp=68, excadrill=530, boldore=525, lunatone=337, rhyhorn=111,
    camerupt=323, arcanine=59, rapidash=78, magcargo=219, darmanitan=555, turtonator=776, salandit=757, heatmor=631, pignite=499,
    mismagius=429, bronzong=437, xatu=178, golurk=623, beheeyem=606, spiritomb=442, yamask=562, sigilyph=561, honedge=679,
    abomasnow=460, beartic=614, avalugg=713, vanilluxe=584, dewgong=87, jynx=124, vanillish=583, cryogonal=615, sealeo=364,
    magnezone=462, electrode=101, manectric=310, luxray=405, klinklang=601, drifblim=426, magneton=82, electabuzz=125, luxio=404,
    # 2026-12: three more zones (모래에 묻힌 유적 · 달 없는 묘지 · 가라앉은 신전)
    sandile=551, trapinch=328, cacnea=331, baltoy=343, sandshrew=27, hippopotas=449, krokorok=552, phanpy=231, maractus=556,
    flygon=330, krookodile=553, claydol=344, cacturne=332, hippowdon=450, sandslash=28, donphan=232, cofagrigus=563,
    shuppet=353, phantump=708, pumpkaboo=710, murkrow=198, sinistea=854, dreepy=885, drakloak=886, greavard=971, rotom=479,
    banette=354, trevenant=709, gourgeist=711, honchkrow=430, dragapult=887, mimikyu=778, aegislash=681, houndstone=972,
    tentacool=72, staryu=120, krabby=98, chinchou=170, corsola=222, remoraid=223, mantine=226, carvanha=318, seadra=117,
    gyarados=130, kingdra=230, sharpedo=319, starmie=121, lanturn=171, crawdaunt=342, tentacruel=73, octillery=224,
    # 2026-12 (stage 5): eight more hero lines
    scizor=212, lairon=305, flabebe=669, floette=670, florges=671, goomy=704, sliggoo=705, goodra=706, helioptile=694, heliolisk=695, starly=396, staravia=397, staraptor=398, chimchar=390, monferno=391, infernape=392)

def main():
    shutil.rmtree(L.OUT + '/mons', ignore_errors=True); os.makedirs(L.OUT + '/mons'); jobs = [(k, f'{v:04d}', L.GEST) for k, v in MONS.items()]
    with cf.ThreadPoolExecutor(24) as p: list(p.map(L.fetch, jobs))
    res = dict(map(L.mon, jobs)); info = {k: v for k, v in sorted(res.items()) if v}; ids = sorted({w for v in info.values() for w in v.pop('who')} - {'CHUNSOFT'}); names = {}
    for l in open(L.get('credit_names.txt'), encoding='utf8').read().splitlines()[1:]:
        c = l.split('\t')
        if len(c) > 1: names[c[1]] = c[0]
    pack = lambda i: [i['w'], i['h'], i['x'], i['y'], i['r'], i['t'], i.get('hit', -1), *i['d']]
    json.dump({k: [v['s'], {a: pack(i) for a, i in v['a'].items()}] for k, v in info.items()}, open(L.DATA + '/mazemons.json', 'w'), separators=(',', ':'))
    json.dump(sorted({names.get(w) or w for w in ids if not (names.get(w) or w).startswith('<@')}, key=str.lower), open(L.DATA + '/mazecredits.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(info), 'sets; without:', [j[0] for j in jobs if j[0] not in info], 'MB', sum(os.path.getsize(f'{L.OUT}/mons/{x}') for x in os.listdir(L.OUT + '/mons')) / 1e6)
    for k, v in info.items():
        miss = [a for a in ('attack', 'idle', 'hurt') if a not in v['a']]
        if miss: print(k, 'has no', miss)

if __name__ == '__main__': main()
