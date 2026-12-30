import { FX } from '../src/game/games/maze/moveFx';
import { mmove as mmoveOf } from '../src/game/games/maze/moves';
// 시공의 미궁 5단계 (성장): 18 types of 주얼, 희귀 주얼, 24 heroes with their starting moves, the held items.
import { ALL_SETS, EASE_KO, guideOf, REACH_KO, STYLE_KO } from '../src/game/games/maze/guide';
import EASE from '../src/data/mazeguide.json';
import { describe, expect, it } from 'vitest';
import { koItem, koMove } from '../src/game/dex';
import { BOONS, boonIds, EEVEE, FUSIONS, GEM, GEM_TYPES, HEROES, ITEMS, lineOf, lineOk, PER_TYPE, RARES, resIn } from '../src/game/games/maze/boons';
import { CAREFUL, playRun } from '../src/game/games/maze/bot';
import { BODY, newHero, ROLL_LEN, ROLL_T, World } from '../src/game/games/maze/engine';
import { DEFS } from '../src/game/games/maze/foes';
import { Guest, Host } from '../src/game/games/maze/net';
import { mmove } from '../src/game/games/maze/moves';
import { dist, ROOM_IDS } from '../src/game/games/maze/rooms';
import { buildOf, choose, cleanRun, clearRoom, learnPartner, movePool, newRun, offersFor, PARTNER, take } from '../src/game/games/maze/run';
import { itemSrcs } from '../src/ui/assets';
import { HOWTO } from '../src/game/games/howto';

describe('시공의 미궁: 성장', () => {
  it('every one of the eighteen types has six 주얼 with numbers that grow, and a 공명 at three', () => {
    expect(GEM_TYPES.length).toBe(18); expect(Object.keys(BOONS).length).toBe(18 * PER_TYPE);
    const names = new Set<string>();
    for (const t of GEM_TYPES) { expect(GEM[t].res.length).toBeGreaterThan(8); for (const id of boonIds(t)) { const b = BOONS[id]!; expect(b, id).toBeTruthy(); expect(b.type).toBe(t); expect(b.n.length).toBe(3); expect(b.n[0]! < b.n[1]! && b.n[1]! < b.n[2]!, id).toBe(true); expect(names.has(b.ko), b.ko).toBe(false); names.add(b.ko); for (const n of b.n) expect(b.desc(n)).not.toMatch(/undefined|NaN/); } }
    expect(resIn({ fairy1: 1, fairy5: 2 }, 'fairy')).toBe(false); expect(resIn({ fairy1: 1, fairy5: 2, fairy6: 1 }, 'fairy')).toBe(true);
    const pairs = new Set<string>(); for (const [id, f] of Object.entries(FUSIONS)) { const k = [f.a, f.b].sort().join('+'); expect(pairs.has(k), id).toBe(false); pairs.add(k); expect(f.a).not.toBe(f.b); }
    for (const t of GEM_TYPES) expect(Object.values(FUSIONS).some(f => f.a === t || f.b === t), t).toBe(true);
  });
  it('twenty-four heroes, each with two or three sets of starting moves it can really learn', () => {
    expect(HEROES.length).toBe(24); expect(new Set(HEROES.map(h => h.id)).size).toBe(24);
    for (const h of HEROES) {
      expect(h.sets.length, h.id).toBeGreaterThanOrEqual(2); expect(h.sets.length).toBeLessThanOrEqual(3); expect(h.first).toEqual(h.sets[0]!.m); expect(new Set(h.sets.map(s => s.ko)).size).toBe(h.sets.length); expect(new Set(h.sets.map(s => s.m.join())).size).toBe(h.sets.length);
      const pool = h.st.flatMap(movePool);
      h.sets.forEach((s, n) => { expect(s.m.length).toBe(3); expect(new Set(s.m).size).toBe(3); s.m.forEach((m, k) => { expect(pool.includes(m), `${h.id} ${m}`).toBe(true); expect(mmove(m), m).toBeTruthy(); if (!k) expect(mmove(m)!.quick, `${h.id} ${m}`).toBe(true); expect(/[가-힣]/.test(koMove(m))).toBe(true); }); expect(s.m.some(m => mmove(m)!.dmg > 0 && m !== s.m[0]), `${h.id} set ${n} has a move that hurts`).toBe(true);
        const r = newRun(5, [n ? `${h.id}:${n}` : h.id], 0); expect(r.ps[0]!.line).toBe(h.id); expect(r.ps[0]!.moves).toEqual([...s.m, null]); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); });
    }
    expect(lineOk('riolu')).toBe(true); expect(lineOk('riolu:2')).toBe(true); expect(lineOk('riolu:0')).toBe(false); expect(lineOk('riolu:9')).toBe(false); expect(lineOk('riolu:1.5')).toBe(false); expect(lineOk('nobody')).toBe(false); expect(lineOk(3)).toBe(false); expect(lineOf('aron:1')).toEqual(['aron', 1]);
    const open = { best: 99, clears: 99, kills: 1e6, finals: 99, heroes: 99 }, none = { best: 0, clears: 0, kills: 0, finals: 0, heroes: 0 }; for (const h of HEROES) if (h.open) { expect(h.open.need(open), h.id).toBe(true); expect(h.open.need(none), h.id).toBe(false); }
    expect(HEROES.filter(h => !h.open).length).toBe(4);
  });
  it('forty-one held items, none of them used up, all with a name and a picture', () => {
    expect(Object.keys(ITEMS).length).toBe(41);
    for (const [id, it] of Object.entries(ITEMS)) { expect(/[가-힣]/.test(koItem(id)), id).toBe(true); expect(itemSrcs(id).length, id).toBeGreaterThan(0); expect(it.price).toBeGreaterThan(0); if (id !== 'maxrevive') expect(it.ko, id).not.toMatch(/한 번만|쓰면 사라/); }
  });
  it('희귀 주얼: twelve, one a run, offered behind a 우두머리, and a hero fights with each', () => {
    expect(Object.keys(RARES).length).toBe(12); for (const [id, x] of Object.entries(RARES)) { expect(itemSrcs(x.icon).length, id).toBeGreaterThan(0); expect(/[가-힣]/.test(koItem(x.icon)), x.icon).toBe(true); expect(x.desc.length).toBeGreaterThan(10); }
    const r = newRun(11, ['pikachu'], 0); r.gate = { kind: 'boss', prize: 'gem', t: r.pool[0]! }; const l = offersFor(r, 0); expect(l.filter(o => o.k === 'rare').length).toBe(1); expect(l.length).toBe(4);
    r.cleared = true; r.ps[0]!.offers = l; r.ps[0]!.ready = false; expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); choose(r, 0, l.findIndex(o => o.k === 'rare')); expect(r.ps[0]!.rare).toBeTruthy(); expect(buildOf(r, 0).rare).toBe(r.ps[0]!.rare);
    expect(offersFor(r, 0).some(o => o.k === 'rare')).toBe(false); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); const bad = JSON.parse(JSON.stringify(r)); bad.ps[0].rare = 'nothing'; expect(cleanRun(bad)).toBeNull();
    const a = newRun(3, ['aron'], 0), b = newRun(3, ['aron'], 0); take(a, 0, { k: 'rare', id: 'glass' }); expect(a.ps[0]!.max).toBe(60); expect(a.ps[0]!.hp).toBe(60); take(b, 0, { k: 'rare', id: 'giant' }); expect(b.ps[0]!.max).toBe(160); take(b, 0, { k: 'rare', id: 'glass' }); expect(b.ps[0]!.rare).toBe('giant');
    for (const rare of Object.keys(RARES)) {
      const g = new World(ROOM_IDS('wood', 'boss')[0]!, [newHero(0, { sp: 'pikachu', stage: 0, moves: ['thundershock', 'thunderbolt', 'quickattack', 'agility'], ups: [0, 0, 0, 0], gems: Object.fromEntries(Object.keys(BOONS).map(q => [q, 3])), fus: Object.keys(FUSIONS), items: Object.keys(ITEMS), ability: 'static', pow: 1, rare, gold: 400 }, 300, 300)], { seed: 4, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const h = g.heroes[0]!;
      for (let i = 0; i < 4; i++) g.spawn('torkoal', '', 480 + 40 + i * 14, 400 + i * 10, 0); for (const f of g.foes) f.hp = f.max = 4000;
      for (let t = 0; t < 900; t++) g.step([{ mx: t % 200 < 20 ? 1 : 0, my: 0, aim: 0.1, ad: 60, cast: t % 3 === 0 ? (Math.floor(t / 3) % 4) : null, roll: t % 150 === 100 }]);
      expect(Number.isFinite(h.x + h.y + h.hp + h.armor + h.veil + h.dealt), rare).toBe(true); expect(h.dealt, rare).toBeGreaterThan(200); for (const f of g.foes) expect(Number.isFinite(f.hp + f.x + f.y), rare).toBe(true);
    }
  }, 60000);
  it('텔레포트: at once at the other end, over whatever stands between, never off the floor; a roll\'s own 주얼 still work', () => {
    const at = (id: string, gems: Record<string, number>) => { const g = new World(id, [newHero(0, { sp: 'ralts', stage: 0, moves: ['confusion', null, null, null], ups: [0, 0, 0, 0], gems, fus: [], items: [], ability: 'synchronize', pow: 1, gold: 0 }, 300, 300)], { seed: 4, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; return g; };
    const ids = (['wood', 'cave', 'fort', 'rift', 'lake', 'tower', 'dune', 'grave', 'deep'] as const).flatMap(z => [...ROOM_IDS(z, 'fight'), ...ROOM_IDS(z, 'boss')]).concat('final:mewtwo'); let over = 0, most = 0;
    for (const lv of [1, 2, 3]) { const g = at(ids[0]!, {}), h = g.heroes[0]!, w = at(ids[0]!, { psychic3: lv }), k = w.heroes[0]!; // open ground: a roll as long as said, a 텔레포트 longer by the 주얼's number
      const spot = g.room.spots.map(s => [((s % 240) + 0.5) * 4, (Math.floor(s / 240) + 0.5) * 4] as const).find(([x, y]) => [0, 40, 80, 120].every(d => dist(g.room.walk, x + d, y) > 12))!; [h.x, h.y] = spot; [k.x, k.y] = spot;
      g.step([{ mx: 1, my: 0, roll: true }]); for (let i = 0; i < Math.ceil(ROLL_T * 60) + 1 && h.roll > 0; i++) g.step([{ mx: 0, my: 0 }]); expect(Math.abs(h.x - spot[0] - ROLL_LEN)).toBeLessThan(4);
      w.step([{ mx: 1, my: 0, roll: true }]); const want = ROLL_LEN * (1 + BOONS.psychic3!.n[lv - 1]! / 100); expect(Math.abs(k.x - spot[0] - want), `${lv}`).toBeLessThan(6); }
    for (const id of ids) { const g = at(id, { psychic3: 3, fire2: 1, water6: 1 }), h = g.heroes[0]!; for (let n = 0; n < 60; n++) { const s = g.room.spots[(n * 7919) % g.room.spots.length]!, o = id.startsWith('final') ? [320, 240] : [0, 0]; h.x = ((s % 240) + 0.5) * 4 - o[0]!; h.y = (Math.floor(s / 240) + 0.5) * 4 - o[1]!; h.roll = 0; h.rcd = 0; g.haz = []; const x = h.x, y = h.y, a = n * 2.4;
      if (dist(g.room.walk, x, y) < BODY) continue; g.tryRoll(h, a); expect(dist(g.room.walk, h.x, h.y), id).toBeGreaterThanOrEqual(BODY - 0.6); const l = Math.hypot(h.x - x, h.y - y); most = Math.max(most, l); let wall = false; for (let d = 0; d < l; d += 3) if (dist(g.room.walk, x + ((h.x - x) * d) / l, y + ((h.y - y) * d) / l) < 0) wall = true; if (wall) over++;
      if (l > 60 && !wall) expect(g.haz.filter(z => z.tag === 'trail').length, id).toBeGreaterThanOrEqual(3); expect(g.haz.some(z => z.k === 'line' && z.type === 'Water')).toBe(true); } }
    expect(over).toBeGreaterThan(40); expect(most).toBeLessThan(ROLL_LEN * 1.6 + 1);
    const g = at(ids[0]!, { water6: 1, psychic3: 1 }), h = g.heroes[0]!; const [x0, y0] = g.room.spots.map(s => [((s % 240) + 0.5) * 4, (Math.floor(s / 240) + 0.5) * 4] as const).find(([x, y]) => [0, 40, 80, 120].every(d => dist(g.room.walk, x + d, y) > 12))!; h.x = x0; h.y = y0; g.spawn('torkoal', '', x0 + 45, y0, 0); const f = g.foes[0]!; f.hp = f.max = 4000; g.step([{ mx: 1, my: 0, roll: true }]); for (let i = 0; i < 4; i++) g.step([{ mx: 0, my: 0 }]); expect(f.hp).toBeLessThan(4000);
  });
  it('텔레포트 between two players: each sees the other gone and there, never sliding across', () => {
    const r = newRun(41, ['ralts', 'pikachu'], 0); for (const p of r.ps) p.gems = { psychic3: 3 }; const toG: string[] = [], toH: string[] = [], host = new Host(r, m => toG.push(JSON.stringify(m))), guest = new Guest(m => toH.push(JSON.stringify(m)));
    const wire = () => { for (const m of toG.splice(0)) guest.hear(JSON.parse(m)); for (const m of toH.splice(0)) host.hear(JSON.parse(m)); }, still = { mx: 0, my: 0 }; for (let i = 0; i < 60; i++) { wire(); host.step(still); guest.step(still); }
    for (const who of [0, 1]) { for (let i = 0; i < 90; i++) { wire(); host.step(still); guest.step(still); } const own = () => (who ? guest.g : host.g).heroes[who]!, seen = () => (who ? host.g : guest.g).heroes[who]!, x0 = own().x, y0 = own().y, way = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => dist(own() && host.g.room.walk, x0 + a! * 115, y0 + b! * 115) > 9)!, go = { mx: way[0]!, my: way[1]!, roll: true }; let mid = 0;
      for (let i = 0; i < 14; i++) { host.step(who === 0 && i === 0 ? go : still); guest.step(who === 1 && i === 0 ? go : still); wire(); const d = Math.hypot(seen().x - x0, seen().y - y0); if (d > 12 && d < 85) mid++; }
      expect(Math.hypot(own().x - x0, own().y - y0), `${who}`).toBeGreaterThan(100); expect(mid, `${who}`).toBe(0); expect(Math.hypot(own().x - seen().x, own().y - seen().y), `${who}`).toBeLessThan(8); }
  });
  it('a run with the new heroes plays to its end without an error', () => { for (const [n, l] of ['scyther:1', 'flabebe', 'goomy:2', 'chimchar:1'].entries()) { const r = playRun(700 + n, [l], 0, CAREFUL); expect(r.time).toBeGreaterThan(30); } }, 240000);
  it('이브이 learns the partner Eevee\'s move of its new type: into a free place, else over its weakest but the first', () => {
    expect(Object.keys(PARTNER).sort()).toEqual(EEVEE.map(e => e[1]).sort());
    for (const [t, sp] of EEVEE) {
      const m = mmove(PARTNER[sp]!)!; expect(m.type.toLowerCase(), sp).toBe(t); expect(koMove(PARTNER[sp]!)).toMatch(/[가-힣]/);
      const p = newRun(3, ['eevee:1'], 0).ps[0]!; p.sp = sp; const first = p.moves[0]; p.moves = [first!, 'shadowball', 'calmmind', null]; expect(learnPartner(p)).toEqual({ learn: m.id }); expect(p.moves[3]).toBe(m.id); expect(learnPartner(p)).toEqual({});
      const q = newRun(3, ['eevee'], 0).ps[0]!; q.sp = sp; q.moves = [q.moves[0]!, 'shadowball', 'quickattack', 'bite']; q.ups = [0, 0, 1, 0]; expect(learnPartner(q)).toEqual({ learn: m.id, lost: 'quickattack' }); expect(q.moves[2]).toBe(m.id); expect(q.ups[2]).toBe(1);
      const r = newRun(3, ['eevee'], 0); r.ps[0]!.sp = sp; learnPartner(r.ps[0]!); expect(cleanRun(JSON.parse(JSON.stringify(r)))!.ps[0]!.moves).toContain(m.id);
    }
  });
  it('the HOWTO says the same numbers', () => { const t = JSON.stringify(HOWTO.maze); expect(t).toContain('열여덟'); expect(t).toContain('희귀 주얼'); expect(t).toContain('시작 기술'); void clearRoom; });
});

describe('a word on each set of starting moves', () => {
  it('every set has been measured and is told in words the picker has', () => {
    expect(Object.keys(EASE).sort()).toEqual([...ALL_SETS].sort());
    for (const l of ALL_SETS) { const g = guideOf(l); expect(EASE_KO[g.ease], l).toBeTruthy(); expect(REACH_KO[g.reach], l).toBeTruthy(); expect(STYLE_KO[g.style], l).toBeTruthy(); }
    for (const e of [0, 1, 2]) expect(ALL_SETS.filter(l => guideOf(l).ease === e).length).toBeGreaterThan(9);
  });
  it('says what the moves do', () => {
    expect(guideOf('charmander:2')).toMatchObject({ reach: 'near', style: 'up' }); expect(guideOf('squirtle:2')).toMatchObject({ reach: 'far', style: 'guard' });
    expect(guideOf('ralts:2').style).toBe('heal'); expect(guideOf('gastly:1').style).toBe('ail'); expect(guideOf('scyther')).toMatchObject({ reach: 'near', style: 'hit' });
  });
  it('a move goes off in the way its own picture was made for (else the plain one is shown)', () => { const l = Object.entries(FX).filter(([id, f]) => { const m = mmoveOf(id); return m && m.way !== f.way; }).map(([id, f]) => `${id}: ${f.way} / ${mmoveOf(id)!.way}`); expect(l).toEqual([]); });
});
