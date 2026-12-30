import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import { ABILITY_KO_CHECK } from './mazeKit';
import { species, koMove, koItem } from '../src/game/dex';
import { covers, lit, radiusOf } from '../src/game/legend/engine';
import { BOONS, FUSIONS, GEM, HEROES, ITEMS } from '../src/game/games/maze/boons';
import { Bot, CAREFUL, CASUAL, fight, manage, playRun } from '../src/game/games/maze/bot';
import { ACT_WALK, BODY, CLOSE, FLINCH, FLOOR_IN, FLOOR_K, GUARD, newHero, TURN, TURN_BOSS, World, type Foe, type Input, type Mz } from '../src/game/games/maze/engine';
import { itemSrcs } from '../src/ui/assets';
import { DEFS, ELITE_IDS, ELITES, ROLES, RUN_ZONES, ZONES } from '../src/game/games/maze/foes';
import { BASIC_ARC, BASIC_BLOW, BASIC_K, mmove } from '../src/game/games/maze/moves';
import { ROOM_IDS, roomOf, dist } from '../src/game/games/maze/rooms';
import { answer, buildOf, choose, cleanRun, clearRoom, EVENTS, goOn, movePool, newRun, offersFor, optsOf, roomPay, SECRETS, sneak, STEPS, trialOf, zoneOf } from '../src/game/games/maze/run';
import { DEVS, TRIALS, ZONE_DEVS } from '../src/game/games/maze/devs';
import { Session } from '../src/game/games/maze/session';
import devCut from '../src/data/mazedevs.json';
import { Guest, Host, type GuestMsg, type HostMsg } from '../src/game/games/maze/net';
import mons from '../src/data/mazemons.json';
import { FLOOR_FX, FOE_ALL, FOE_SHOT, fxOfRecipes, GEM_ALL, hasFx, namesOf, RECIPES, strikeNames } from '../src/ui/components/maze/pxfx';
import { floorOf, stays } from '../src/ui/components/maze/floorFx';
import { split } from '../src/ui/components/legend/looks';
/** Effects the room itself still plays through the old ten-effect list (vendor/pixelfx/index.js). */
const OLD_FX = ['explosions/implosion', 'water/splash', 'water/geyser', 'explosions/plasma-explosion', 'impacts/crit-hit', 'explosions/small-explosion', 'explosions/dirt-explosion', 'fire/flame-pillar', 'lightning/lightning-strike', 'arcane/mana-burst'];

const env = process.env;
describe('시공의 미궁', () => {
  it('uses only things of the games', () => {
    for (const h of HEROES) { for (const s of h.st) { expect(species(s).exists, s).toBe(true); expect(mons, s).toHaveProperty(s); } h.first.forEach((m, i) => { expect(mmove(m), `${h.id} ${m}`).toBeTruthy(); if (!i) expect(mmove(m)!.quick, `${h.id} ${m} quick`).toBe(true); }); expect(ABILITY_KO_CHECK(h.ability), h.ability).toBe(true); expect(movePool(h.st[0]!).length, h.id).toBeGreaterThan(14); }
    for (const i of Object.keys(ITEMS)) expect(/[가-힣]/.test(koItem(i)), i).toBe(true); for (const [id, f] of Object.entries(DEFS)) { expect(species(id).exists).toBe(true); expect(mons, id).toHaveProperty(id); for (const a of f.acts) expect(/[가-힣]/.test(koMove(a.move)), a.move).toBe(true); }
    for (const z of ZONES) { for (const f of [...z.foes, ...z.bosses]) expect(DEFS[f], f).toBeTruthy(); expect(ROOM_IDS(z.id, 'fight').length).toBe(6); expect(ROOM_IDS(z.id, 'rest').length).toBe(1); }
    expect(Object.keys(BOONS).length).toBe(Object.keys(GEM).length * 6); for (const f of Object.values(FUSIONS)) for (const t of [f.a, f.b]) expect(GEM[t], f.ko).toBeTruthy();
  });
  it('rooms: everywhere can be reached from the way in, the doors too', () => {
    for (const z of ZONES) for (const k of ['fight', 'rest', 'boss'] as const) for (const id of ROOM_IDS(z.id, k)) { const r = roomOf(id); expect(r.spots.length, id).toBeGreaterThan(3000); expect(dist(r.walk, ...r.start), id).toBeGreaterThan(BODY); expect(r.doors.length).toBe(3); }
  });
  it('the same seed and the same play give the same room; nobody ends up inside a rock', () => {
    const go = () => { const r = newRun(4242, ['squirtle'], 0), b = [new Bot(1, CAREFUL)]; const { g } = fight(r, b, 40); for (const h of g.heroes) expect(dist(g.room.walk, h.x, h.y)).toBeGreaterThan(BODY - 3.5); return JSON.stringify([g.t, g.heroes.map(h => [h.x, h.y, h.hp, h.dealt]), g.kills, g.coins]); };
    expect(go()).toBe(go());
  });
  it('every foe attack can be got through: it is shown long enough, or a roll goes through it', () => {
    const bad: string[] = [];
    for (const z of ZONES) for (const sp of [...z.foes, ...z.bosses]) for (const act of DEFS[sp]!.acts) for (const phase of act.ph ? [1] : DEFS[sp]!.title ? [0, 1] : [0]) {
      let ok = 0; for (let s = 0; s < 12 && !ok; s++) {
        const g = new World(ROOM_IDS(z.id, 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1000, 1000)], { seed: s + 1, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight';
        const h = g.heroes[0]!, [x, y] = g.middle(); h.x = x; h.y = y + 60; const f = g.spawn(sp, '', x, y - Math.min(60, act.hi - 10), 0); f.phase = phase; f.rest = 99; const b = new Bot(s, { see: 0.6, miss: 0, aim: 0, react: 0.05 }); g.tg = h; g.step([{ mx: 0, my: 0 }]); f.rest = 99; g.begin(f, act);
        while (g.t < 9 && (f.cur || g.haz.some(q => q.own < 0))) { f.rest = 99; g.step([b.play(g, h)]); } if (h.took === 0) ok++;
      }
      if (!ok) bad.push(`${sp} ${act.id} phase ${phase}`);
    }
    expect(bad).toEqual([]);
  });
  it('close attacks are shown for 0.4 s at least', () => {
    for (const [sp, d] of Object.entries(DEFS)) for (const act of d.acts) { const g = new World(ROOM_IDS('wood', 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e6, 1e6)], { seed: 3, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const h = g.heroes[0]!, [x, y] = g.middle(); h.x = x; h.y = y + 50; const f = g.spawn(sp, '', x, y, 0); f.rest = 99; g.tg = h; g.step([{ mx: 0, my: 0 }]); f.rest = 99; g.begin(f, act); let first = 0; const t0 = g.t; while (g.t < t0 + 4 && !first) { g.step([{ mx: 0, my: 0 }]); f.rest = 99; if (h.took) first = g.t - t0; } if (first) expect(first, `${sp} ${act.id}`).toBeGreaterThan(0.34); void covers; }
  });
  it('a run goes through all its rooms, is kept and read back, and refuses what is not of the game', () => {
    const r = newRun(77, ['charmander', 'riolu'], 2), rng = new Rng(1), seen = new Set<string>(); let n = 0; while (r.state === 'room' && n++ < 40) { seen.add(r.gate.kind); const o = optsOf(r); if (!['shop', 'event', 'rest'].includes(r.gate.kind)) expect(o.waves.flat().length, `${r.zone} ${r.step}`).toBeGreaterThan(0); clearRoom(r); r.ps.forEach((_, i) => manage(r, i, rng)); expect(r.ps.every(p => p.ready || p.offers.length === 0)).toBe(true); const back = cleanRun(JSON.parse(JSON.stringify(r))); expect(back).toEqual(JSON.parse(JSON.stringify(r))); expect(goOn(r, n % Math.max(1, r.gates.length))).toBeTruthy(); }
    expect(r.state).toBe('won'); expect(n).toBe(RUN_ZONES * STEPS + 1); /* and the 최종 보스's room */ expect(seen.has('final')).toBe(true); expect(new Set(r.path).size).toBe(RUN_ZONES); expect(r.ps.map(p => p.sp)).toEqual(['charizard', 'lucario']); expect(seen.has('boss')).toBe(true); expect(cleanRun({ ...r, room: 'x' })).toBeNull(); expect(cleanRun({ ...r, ps: [{ ...r.ps[0]!, items: ['nope'] }] })).toBeNull(); expect(buildOf(r, 0).stage).toBe(2);
  });
  it('a run goes through four of the zones: the first is drawn, after each 우두머리 three doors lead to three zones not seen yet; a run kept before that still loads', () => {
    const first = new Set<number>(); for (let s = 0; s < 40; s++) first.add(newRun(500 + s, ['eevee'], 0).path[0]!); expect(first.size).toBe(ZONES.length);
    const r = newRun(91, ['eevee'], 0), rng = new Rng(4); let asked = 0;
    for (let n = 0; n < 40 && r.state === 'room'; n++) { clearRoom(r); manage(r, 0, rng); if (r.gate.kind === 'boss' && r.zone < RUN_ZONES - 1) { asked++; expect(r.gates.length).toBe(3); const z = r.gates.map(g => g.zone!); expect(z[0]).not.toBe(z[1]); for (const i of z) expect(r.path).not.toContain(i); const pick = z[1]!; goOn(r, 1); expect(zoneOf(r)).toBe(ZONES[pick]); expect(r.step).toBe(0); expect(r.room.startsWith(ZONES[pick]!.id)).toBe(true); } else goOn(r, 0); }
    expect(asked).toBe(RUN_ZONES - 1); expect(r.state).toBe('won');
    const old = JSON.parse(JSON.stringify(newRun(5, ['eevee'], 0))); old.path = [0]; old.room = ROOM_IDS('wood', 'fight')[0]; const kept = JSON.parse(JSON.stringify(old)); delete kept.path; expect(cleanRun(kept)?.path).toEqual([0]);
    for (const z of ZONES) { expect(ROOM_IDS(z.id, 'fight').length, z.id).toBeGreaterThan(4); expect(ROOM_IDS(z.id, 'rest').length).toBe(1); expect(ROOM_IDS(z.id, 'boss').length).toBe(1); expect(z.foes.length, z.id).toBeGreaterThan(8); for (const b of z.bosses) expect(DEFS[b]!.sting, b).toBeGreaterThan(0); }
  });
  it('two players over a wire: the guest sees the same room, both choose and go on together; the friend leaving lets the host go on', () => {
    const lag = 5, toG: { at: number; m: string }[] = [], toH: { at: number; m: string }[] = []; let n = 0; const host = new Host(newRun(31, ['charmander', 'squirtle'], 0), m => toG.push({ at: n + lag, m: JSON.stringify(m) })), guest = new Guest(m => toH.push({ at: n + lag, m: JSON.stringify(m) })), bots = [new Bot(1, CAREFUL), new Bot(2, CAREFUL)], rng = new Rng(3); let bytes = 0, rooms = 0, err = 0, dealt = 0, cleared = 0;
    for (; n < 60 * 150 && rooms < 3 && host.r.state === 'room'; n++) {
      while (toG[0] && toG[0].at <= n) { const q = toG.shift()!; bytes += q.m.length; guest.hear(JSON.parse(q.m) as HostMsg); } while (toH[0] && toH[0].at <= n) host.hear(JSON.parse(toH.shift()!.m) as GuestMsg);
      if (guest.on && guest.roomNo === host.roomNo) { const a = guest.g.heroes[1]!, b = host.g.heroes[1]!; if (b.down <= 0 && a.down <= 0) err = Math.max(err, Math.hypot(a.x - b.x, a.y - b.y)); dealt = Math.max(dealt, b.dealt); }
      host.step(bots[0]!.play(host.g, host.g.heroes[0]!)); if (guest.on) guest.step(bots[1]!.play(guest.g, guest.g.heroes[1]!)); host.drain(); guest.drain();
      if (host.r.cleared && n % 20 === 0) { cleared = 1; for (const i of [0, 1]) { const p = (i ? guest.r : host.r).ps[i]!; if (!p.ready && p.offers.length) { const o = p.offers[0]!; const a = { k: 'choose' as const, n: 0, slot: o.k === 'move' ? (p.moves.indexOf(null) > 0 ? p.moves.indexOf(null) : 2) : undefined }; if (i) guest.ask(a); else host.ask(a); } } if (host.r.ps.every(p => p.ready)) { const before = host.roomNo; host.s.go(Math.floor(rng.next() * host.r.gates.length)); if (host.roomNo !== before) rooms++; } }
    }
    expect(cleared).toBe(1); expect(rooms).toBe(3); expect(dealt).toBeGreaterThan(50); expect(err).toBeLessThan(75); expect(bytes / (n / 60)).toBeLessThan(60000); expect(guest.r.ps.length).toBe(2); console.log(`wire ${(bytes / (n / 60) / 1000).toFixed(1)} KB/s, guest apart at most ${err.toFixed(0)} px`);
    host.drop(); expect(host.r.ps[1]!.ready).toBe(true); for (let i = 0; i < 60; i++) host.step({ mx: 0, my: 0 });
  });
  it('events and their answers', () => { for (const id of Object.keys(EVENTS)) for (let k = 0; k < EVENTS[id]!.opts.length; k++) { const r = newRun(5, ['ralts'], 0); r.coins = 200; r.ev = id; r.ps[0]!.gems = { fire1: 1, water2: 2 }; r.ps[0]!.items = ['leftovers']; const s = answer(r, 0, k); expect(s && /[가-힣]/.test(s), `${id} ${k}`).toBeTruthy(); expect(r.ps[0]!.hp).toBeGreaterThan(0); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); } });
  it('an attack begun keeps its way: going round behind the foe gets out of it (its aim swings TURN rad a second at most)', () => {
    const r = newRun(77, ['squirtle'], 0), { g } = fight(r, [new Bot(1, CAREFUL)], 6), f = g.foes.find(q => q.hp > 0)!, h = g.heroes[0]!; expect(f, 'a foe').toBeTruthy();
    g.me = f; g.tg = h; h.vx = h.vy = 0; h.x = f.x + 60; h.y = f.y; f.cur = { act: f.d.acts[0]!, s: {} as never, t: 0, end: 9, bx: h.x, by: h.y, dt: 0 }; expect(Math.abs(g.aim())).toBeLessThan(1e-6);
    h.x = f.x - 60; h.y = f.y + 1; f.cur.t = 0.1; const lim = (f.d.title ? TURN_BOSS : TURN) * 0.1, a = Math.abs(g.aim()); expect(a).toBeGreaterThan(0); expect(a).toBeLessThanOrEqual(lim + 1e-6); // the hero is behind it at once; the attack is not
    f.cur.t = 0.2; expect(Math.abs(g.aim())).toBeLessThanOrEqual(lim * 2 + 1e-6); f.cur.bx = undefined; expect(Math.abs(g.aim())).toBeGreaterThan(3); // a blink aims afresh
  });
  it('every event and reward has a picture that exists (PP Max, HP Up, Odd Keystone and Fresh Water once had none)', () => {
    for (const [id, e] of Object.entries(EVENTS)) expect(e.icon, id).toBeTruthy(); const want: Record<string, string> = { ppmax: 'pp-max', hpup: 'hp-up', oddkeystone: 'odd-keystone', freshwater: 'fresh-water', gimmighoulcoin: 'gimmighoul-coin' };
    for (const [k, file] of Object.entries(want)) expect(itemSrcs(k)[0], k).toContain(`/${file}.png`); for (const e of Object.values(EVENTS)) expect(itemSrcs(e.icon)[0], e.icon).toMatch(/\.png$/);
  });
  it('every hero move has a picture of its own made of pixelfx effects; two moves of one kind and colour never share one (물의파동 and 물의맹세 once looked alike)', () => {
    const all = [...new Set(HEROES.flatMap(h => h.st.flatMap(movePool)))], by = new Map<string, string[]>(), files = Object.keys(import.meta.glob('../src/vendor/pixelfx/fx/*/*.js')).map(f => f.replace(/^.*\/fx\//, '').replace(/\.js$/, ''));
    for (const id of all) { const m = mmove(id)!; expect(m.fx, id).toBeTruthy(); const k = `${m.way}.${m.fx}|${m.tint}`; by.set(k, [...(by.get(k) ?? []), id]); for (const n of namesOf(m.way, m.fx)) expect(RECIPES[n], `${id}: ${n}`).toBeTruthy(); if (m.way === 'bolt') expect(RECIPES[namesOf(m.way, m.fx)[0]!]!.some(l => l.how === 'shot' || l.how === 'float'), id).toBe(true); }
    expect([...by].filter(([, l]) => l.length > 1).map(([k, l]) => `${k}: ${l}`)).toEqual([]);
    expect(mmove('watershuriken')!.fx).toBe('shuriken'); expect(RECIPES['bolt.shuriken']![0]!.fx).toBe('projectiles/shuriken'); expect(mmove('waterpledge')!.way).toBe('fall'); expect(mmove('waterpulse')!.way).toBe('bolt');
    // every effect a recipe names was copied in and measured, and nothing copied in goes unused
    const used = new Set([...Object.values(RECIPES).flat().map(l => l.fx), ...FLOOR_FX]); for (const fx of used) { expect(files, fx).toContain(fx); expect(hasFx(fx), fx).toBe(true); } expect(files.filter(f => !/\/_/.test(f) && !used.has(f) && !OLD_FX.includes(f))).toEqual([]);
    // no two recipes of one kind are made the same
    const seen = new Map<string, string>(); for (const [n, l] of Object.entries(RECIPES)) { const k = `${n.split('.')[0]}|${l.map(q => `${q.fx}:${q.how}:${JSON.stringify(typeof q.o === 'function' ? q.o({ r: 40, len: 100, half: 0.5, k: 1 }) : q.o ?? {})}`).join(',')}`; expect(seen.get(k), `${n} = ${seen.get(k)}`).toBeUndefined(); seen.set(k, n); }
  });
  it('the foes\' attacks are pixelfx too: every flying thing has its shape, every strike its effects, and what lies on the floor (warnings, areas that stay, waves) is a floor picture whose shape is the attack\'s own', () => {
    const seen = new Set<string>(), shots = new Set<string>(), tells = new Set<string>(), areas = new Set<string>(); let waves = 0;
    const check = (g: World, q: (typeof g.haz)[number]) => {
      const L = split(q.look); if (q.look.startsWith('dash')) { if (!lit(q)) { const l = floorOf(q, 1, g.haz)!; expect(l[0]!.o.shape).toBe('runway'); expect(l[0]!.o.len).toBe(Math.round(q.len!)); } return; }
      expect(L, q.look).toBeTruthy(); if (L![0] === 'none') return; if (q.k === 'shot') { shots.add(L![0]); return; } if (q.k === 'ring' && q.half !== undefined && lit(q)) { shots.add('blade'); return; }
      const l = floorOf(q, 1, g.haz), on = lit(q);
      if (!on) { // every warning lies on the floor, as wide as what will hurt
        expect(l?.length, `no warning for ${q.look} ${q.k}`).toBeTruthy(); const p = l!.find(x => x.id === 'floor/tell' && x.o.shape !== 'aim') ?? l![0]!; tells.add(`${q.k}:${p.o.shape}`);
        if (p.o.shape === 'disc' || p.o.shape === 'cone') expect(p.o.r, q.look).toBe(Math.round(q.r!)); if (p.o.shape === 'cone') expect(Math.abs((p.o.half as number) - q.half!)).toBeLessThan(0.03);
        if (p.o.shape === 'bar') { expect(p.o.len).toBe(Math.round(q.len!)); expect(p.o.w).toBe(Math.round(q.w!)); } if (p.o.shape === 'wave') expect(p.o.r).toBe(Math.round((q.r0 ?? 16) + (q.rv ?? 0) * q.live));
        for (const x of l!) for (const v of x.box) expect(Number.isFinite(v), q.look).toBe(true); return;
      }
      if (stays(q, L![0])) { expect(l?.length, `nothing on the floor for ${q.look} ${q.k}`).toBeTruthy(); if (q.k === 'ring') { waves++; const c = l!.find(x => x.ring); if (c) expect(c.o.w).toBe(Math.max(6, Math.round(q.w!))); } else { const p = l![0]!; areas.add(`${q.k}:${p.o.kind}`); if (q.k === 'circle' && p.o.kind !== 'vortex' && p.o.kind !== 'well') expect(p.o.r, q.look).toBe(Math.round(q.r!)); if (q.k === 'line') { expect(p.o.len).toBe(Math.round(q.len!)); expect(p.o.w).toBe(Math.round(q.w!)); } } }
      const n = strikeNames(q.k, L![0], L![1], q.r ?? 40); if (n) for (const m of n) seen.add(m); else expect(stays(q, L![0]), `${q.look} ${q.k}: neither a strike's picture nor a floor picture`).toBe(true);
    };
    for (const z of ZONES) for (const sp of [...z.foes, ...z.bosses]) for (const act of DEFS[sp]!.acts) for (const phase of act.ph ? [1] : DEFS[sp]!.title ? [0, 1] : [0]) {
      const g = new World(ROOM_IDS(z.id, 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e6, 1e6)], { seed: 3, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight';
      const h = g.heroes[0]!, [x, y] = g.middle(); h.x = x; h.y = y + 60; const f = g.spawn(sp, '', x, y - 40, 0); f.phase = phase; f.rest = 99; g.tg = h; g.step([{ mx: 0, my: 0 }]); f.rest = 99; g.begin(f, act);
      while (g.t < 7 && (f.cur || g.haz.some(q => q.own < 0))) { f.rest = 99; h.hp = h.max; g.step([{ mx: 0, my: 0 }]); for (const q of g.haz) if (q.own < 0 && q.look !== 'none') check(g, q); }
    }
    for (const st of shots) { const n = FOE_SHOT[st]; expect(n, `shot ${st}`).toBeTruthy(); expect(RECIPES[n!]?.some(l => l.how === 'shot' || l.how === 'float'), n).toBe(true); }
    expect(tells.size).toBeGreaterThan(3); expect(areas.size).toBeGreaterThan(2); expect(waves).toBeGreaterThan(0);
    expect(seen.size).toBeGreaterThan(12); for (const n of seen) expect(FOE_ALL, n).toContain(n);
    for (const n of [...FOE_ALL, ...GEM_ALL]) expect(RECIPES[n], n).toBeTruthy(); for (const id of [...FLOOR_FX, ...fxOfRecipes([...FOE_ALL, ...GEM_ALL, ...Object.values(FOE_SHOT)])]) expect(hasFx(id), id).toBe(true);
    console.log(`floor: warnings ${[...tells].sort().join(' ')} | areas ${[...areas].sort().join(' ')}`);
  });
  it('the floor pictures of the devices, the 주얼 and the 최종 보스: a device\'s pull is a well, a hero\'s own area a dotted one, a 최종 보스\'s attacks are left to the boss fights\' look', () => {
    const z = (o: Record<string, unknown>) => ({ id: 5, t: 0.2, tell: 0.5, live: 2, x: 0, y: 0, hit: new Set(), ...o }) as never;
    expect(floorOf(z({ k: 'circle', look: 'pool.poison', r: 40, fin: true }), 0, [])).toBeNull();
    const w = floorOf(z({ k: 'circle', look: 'vortex.space', r: 12, dv: 'well', pull: 60, pullR: 70, own: -1 }), 0, [])!; expect(w[0]!.o.kind).toBe('well'); expect(w[0]!.o.pull).toBe(70);
    const mine = floorOf(z({ k: 'circle', look: 'pool.poison', r: 36, own: 0, t: 1, tick: 0.5 }), 0, [])!; expect(mine[0]!.id).toBe('floor/area'); expect(mine[0]!.o.friend).toBe(true);
    const warn = floorOf(z({ k: 'circle', look: 'blast.fire', r: 30, own: -1, t: 0.45 }), 0, [])!; expect(warn[0]!.id).toBe('floor/tell'); expect(warn[0]!.u).toBeCloseTo(0.9); expect(warn[0]!.swap).toBeTruthy(); // about to land: its rim blinks
    expect(floorOf(z({ k: 'circle', look: 'blast.fire', r: 30, own: -1, t: 0.55, live: 0.1 }), 0, [])).toBeNull(); // a strike: its own picture, nothing left lying
    for (const h of Object.keys({ blast: 1, arc: 1, steam: 1, freeze: 1, crack: 1, curse: 1, spread: 1, shock: 1, exec: 1, sand: 1, blink: 1, dive: 1, veil: 1, ping: 1, call: 1, revive: 1, dash: 1, self: 1, block: 1, none: 1, roar: 1 })) expect(RECIPES[`gem.${h}`], h).toBeTruthy();
  });
  it('no move of any hero fails to work', () => {
    const all = [...new Set(HEROES.flatMap(h => h.st.flatMap(movePool)))]; const g = new World(ROOM_IDS('wood', 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: Object.fromEntries(Object.keys(BOONS).map(b => [b, 2])), fus: Object.keys(FUSIONS), items: Object.keys(ITEMS), ability: 'protean', pow: 1 }, 500, 500)], { seed: 9, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const h = g.heroes[0]!;
    for (const id of all) { const m = mmove(id)!; h.b.moves[1] = id; h.cds = [0, 0, 0, 0]; h.act = null; h.dash = null; h.hp = 500; h.x = 480; h.y = 400; g.foes = []; g.haz = []; for (let i = 0; i < 3; i++) g.spawn('torkoal', '', 480 + 34 + i * 12, 400 + i * 8, 0); for (const f of g.foes) { f.hp = f.max = 1e6; f.rest = 99; } h.dealt = 0; for (let t = 0; t < 110; t++) g.step([{ mx: 0, my: 0, aim: 0.15, ad: 45, cast: t < 3 ? 1 : null }]); if (m.dmg > 0) expect(h.dealt, id).toBeGreaterThan(5); expect(Number.isFinite(h.x + h.hp), id).toBe(true); }
  }, 60000);
  it.runIf(env.MAZEBAL)('balance', () => {
    const N = Number(env.N ?? 8), off = Number(env.OFF ?? 0), k = env.CASUAL ? CASUAL : CAREFUL, asc = Number(env.ASC ?? 0), out = [], dmg: Record<string, number> = {}, tm: number[][] = [[], [], [], []], bt: number[][] = [[], [], [], []], hu: number[][] = [[], [], [], []];
    const P = World.prototype as unknown as { touch: (z: { dv?: string }, h: { took: number }) => void; devHit: (z: { dv?: string }) => void; foes: { hp: number }[] }, touch = P.touch, devHit = P.devHit, dv: Record<string, number> = {}, df: Record<string, number> = {}, tr: Record<string, number[]> = {}, tt: Record<string, number[]> = {}, cl: number[] = []; let all = 0, devRooms = 0, secrets = 0;
    P.touch = function (z, h) { const b = h.took; touch.call(this, z, h); if (z.dv) dv[z.dv] = (dv[z.dv] ?? 0) + h.took - b; }; P.devHit = function (z) { const b = this.foes.reduce((s2, f) => s2 + Math.max(0, f.hp), 0); devHit.call(this, z); df[z.dv!] = (df[z.dv!] ?? 0) + b - this.foes.reduce((s2, f) => s2 + Math.max(0, f.hp), 0); };
    try { for (let i = off; i < off + N; i++) { const l = HEROES[i % HEROES.length]!.id, r = playRun(1000 + i * 17, env.DUO ? [l, HEROES[(i * 3 + 1) % HEROES.length]!.id] : [l], asc, k, (q, g, won) => { (q.gate.kind === 'boss' ? bt : tm)[q.zone]!.push(g.t); hu[q.zone]!.push(g.heroes[0]!.took); all += g.heroes[0]!.took; if (won && q.gate.kind !== 'boss' && q.gate.trial !== 'hold') (tt[`${q.zone}/${g.o.waves.length}${q.gate.kind === 'elite' ? 'e' : ''}`] ??= []).push(g.t); if (g.trial?.k === 'clean') cl.push(g.heroes[0]!.took); if (g.devs.length) devRooms++; if (g.trial) (tr[g.trial.k] ??= [0, 0])[g.trial.ok ? 0 : 1]!++; if (!won) { const f = g.foes[0]; dmg[f?.sp ?? '?'] = (dmg[f?.sp ?? '?'] ?? 0) + 1; } }); out.push(r); secrets += r.hid; } } finally { P.touch = touch; P.devHit = devHit; }
    const rd = (o: Record<string, number>) => Object.entries(o).map(([q, v]) => `${q} ${v.toFixed(0)}`).join(', '); console.log(`devices: rooms with ${devRooms}, of all damage taken ${(Object.values(dv).reduce((x, y) => x + y, 0) / Math.max(1, all) * 100).toFixed(0)}%  to heroes {${rd(dv)}}  to foes {${rd(df)}}  trials won/lost ${JSON.stringify(tr)}  secret rooms ${secrets}`);
    console.log(`times(s) zone/waves: p50 p70 p85 (n)  ${Object.keys(tt).sort().map(q => { const l = tt[q]!.sort((x, y) => x - y), at = (f: number) => l[Math.min(l.length - 1, Math.floor(l.length * f))]!.toFixed(0); return `${q}: ${at(0.5)} ${at(0.7)} ${at(0.85)} (${l.length})`; }).join('  ')}  taken in 무결 rooms ${cl.map(v => v.toFixed(0)).join(',')}`);
    const avg = (a: number[]) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) : '-'); console.log(`won ${out.filter(r => r.won).length}/${N}  min ${(out.reduce((s, r) => s + r.time, 0) / N / 60).toFixed(1)}  rooms(s) ${tm.map(avg)}  boss(s) ${bt.map(avg)}  hurt ${hu.map(avg)}  ends ${out.map(r => `${r.line.slice(0, 6)}:${r.won ? 'W' : `${r.zone + 1}-${r.step + 1}`}`).join(' ')}  by ${JSON.stringify(dmg)}`);
  }, 600000);
  it.runIf(env.MAZEPROBE)('probe: how each 우두머리 does at each place of a run', () => {
    const N = Number(env.N ?? 24), off = Number(env.OFF ?? 0), T: Record<string, { n: number; die: number; took: number; t: number }> = {}, Z: Record<string, { n: number; die: number; took: number; t: number }> = {};
    for (let i = off; i < off + N; i++) playRun(3000 + i * 13, [HEROES[i % HEROES.length]!.id], 0, CAREFUL, (q, g, won) => { const boss = q.gate.kind === 'boss', k = boss ? `${g.o.waves[0]![0]![0]}@${q.zone}` : `${zoneOf(q).id}@${q.zone}`, o = ((boss ? T : Z)[k] ??= { n: 0, die: 0, took: 0, t: 0 }); o.n++; if (!won) o.die++; o.took += g.heroes[0]!.took; o.t += g.t; });
    const show = (o: typeof T) => Object.keys(o).sort((a, b) => a.slice(-1).localeCompare(b.slice(-1)) || a.localeCompare(b)).map(k => `${k} n${o[k]!.n} die${o[k]!.die} took${(o[k]!.took / o[k]!.n).toFixed(0)} t${(o[k]!.t / o[k]!.n).toFixed(0)}`).join(' | ');
    console.log('BOSS ' + show(T)); console.log('ROOM ' + show(Z));
  }, 900000);
  it.runIf(env.MAZEDUEL)('duel: what each 우두머리 does to a hero by itself (its `sting`), next to the ones measured before', () => {
    // A hero that cannot fall against a 우두머리 that cannot either, both halves of the fight, a careful and a casual player: damage a second at strength 1. `sting` = that, over the same of the first zone.
    const N = Number(env.N ?? 6), T = Number(env.T ?? 45), only = env.SP?.split(','), rows: [string, string, number, number][] = [];
    for (const z of ZONES) for (const sp of z.bosses) { if (only && !only.includes(sp)) continue; let took = 0, time = 0;
      for (let s = 0; s < N; s++) for (const ph of [0, 1]) for (const k of [CAREFUL, CASUAL]) {
        const line = HEROES[s % HEROES.length]!.id, r = newRun(900 + s, [line], 0), h = newHero(0, buildOf(r, 0), 1e6, 1e6), g = new World(ROOM_IDS(z.id, 'boss')[s % ROOM_IDS(z.id, 'boss').length]!, [h], { seed: 77 + s * 3 + ph, pow: 1, hpk: 1e5, asc: 0, waves: [[[sp]]], defs: DEFS, coin: 1 }), b = new Bot(s * 5 + ph, k);
        let set = false; while (g.t < T && g.phase !== 'lost') { g.step([b.play(g, h)]); const f = g.foes[0]; if (f && ph && !set && f.born <= g.t) { f.hp = f.max * 0.49; set = true; } } took += h.took; time += g.t;
      }
      rows.push([z.id, sp, took / time, DEFS[sp]!.sting ?? 1]);
    }
    const base = rows.filter(q => ['heracross', 'victreebel', 'steelix', 'gigalith', 'magmortar', 'houndoom', 'dusknoir', 'metagross', 'walrein', 'weavile', 'ampharos', 'braviary'].includes(q[1])), K = base.length ? base.reduce((a, q) => a + q[2] / q[3], 0) / base.length : 1;
    console.log(`DUEL K ${K.toFixed(3)}\n` + rows.map(q => `${q[0]} ${q[1]} dps ${q[2].toFixed(2)} sting ${q[3]} -> ${(q[2] / K).toFixed(2)}`).join('\n'));
  }, 1800000);
  /** One attack of a small foe, alone in a room with a hero that stands still: the most ground it warns of or hurts at one moment (px²), when its first hit can land, its waves and how far they come. */
  const probeAct = (zone: string, sp: string, act: (typeof DEFS)[string]['acts'][number], seed = 3) => {
    const areaOf = (q: Mz) => q.k === 'circle' ? Math.PI * q.r! * q.r! : q.k === 'cone' ? q.half! * q.r! * q.r! : q.k === 'line' ? q.len! * q.w! : q.k === 'ring' ? 2 * (q.half ?? Math.PI) * Math.max(8, radiusOf(q)) * q.w! : Math.PI * (q.r ?? 5) ** 2;
    const h = newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e5, 1e5), g = new World(ROOM_IDS(zone as never, 'fight')[0]!, [h], { seed, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight';
    const [x, y] = g.middle(); h.x = x; h.y = y + 50; const f = g.spawn(sp, '', x, y - Math.min(50, act.hi - 10), 0); f.rest = 99; g.tg = h; g.step([{ mx: 0, my: 0 }]); f.rest = 99; if (act.can && !act.can(g, f)) return null; g.begin(f, act);
    const seen = new Set<number>(); let peak = 0, first = 9, waves = 0, reach = 0, t = 0;
    while (g.t < 10 && (f.cur || g.haz.some(q => q.own < 0))) { f.rest = 99; for (const k of g.foes) if (k !== f) k.rest = 99; g.step([{ mx: 0, my: 0 }]); t += 1 / 60; let a = 0;
      for (const q of g.haz) if (q.own < 0 && q.dmg > 0) { if (q.k !== 'shot') a += areaOf(q); if (!seen.has(q.id)) { seen.add(q.id); first = Math.min(first, t - 1 / 60 + (q.k === 'shot' ? 0 : q.tell)); if (q.k === 'ring') { reach = Math.max(reach, (q.r0 ?? 0) + (q.rv ?? 0) * q.live); if (q.half === undefined) waves++; } } } peak = Math.max(peak, a); }
    return { peak, first, waves, reach };
  };
  it.runIf(env.MAZEAREA)('area: how much ground each small foe\'s attacks take (owner: plain foes should not flood the room)', () => {
    const rows: string[] = []; for (const z of ZONES) for (const sp of z.foes) for (const act of DEFS[sp]!.acts) { const q = probeAct(z.id, sp, act); if (q) rows.push(`${String(Math.round(q.peak)).padStart(6)} (${((q.peak / 126000) * 100).toFixed(0)}%) ${z.id} ${sp} c${DEFS[sp]!.cost} ${act.id}${act.wide ? ' WIDE' : ''}: first hit ${q.first.toFixed(2)} s${q.reach ? `, reach ${q.reach.toFixed(0)}` : ''}`); }
    console.log('AREA peak px² (share of a 420 x 300 ground)\n' + rows.sort().reverse().join('\n'));
  }, 600000);
  it('small foes (owner\'s call, 2026-12): every attack is warned of, a wave comes alone and stops short of the walls, and what takes much ground is one at a time in a room', () => {
    const seenSp = new Set<string>();
    for (const z of ZONES) for (const sp of z.foes) { if (seenSp.has(sp)) continue; seenSp.add(sp); for (const act of DEFS[sp]!.acts) { const q = probeAct(z.id, sp, act); if (!q) continue; const who = `${sp} ${act.id}`;
      expect(q.first, `${who}: the first hit comes too soon`).toBeGreaterThanOrEqual(0.44);
      expect(q.waves, `${who}: one wave an attack`).toBeLessThanOrEqual(1); if (q.waves) expect(q.reach, `${who}: the wave comes too far`).toBeLessThanOrEqual(125);
      expect(q.reach, `${who}: flies too far`).toBeLessThanOrEqual(165); expect(q.peak, `${who}: takes too much ground`).toBeLessThan(13000);
      if (q.waves || q.peak >= 12000) expect(act.wide, `${who}: takes much ground, so it must be marked wide`).toBe(true); } }
    // three foes with a wave each round a hero that stands among them: never two waves on the ground at once, and they still come
    const h = newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e6, 1e6), g = new World(ROOM_IDS('wood', 'fight')[0]!, [h], { seed: 5, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight';
    const [x, y] = g.middle(); h.x = x; h.y = y; for (let i = 0; i < 3; i++) g.spawn('venonat', '', x + Math.cos(i * 2.1) * 70, y + Math.sin(i * 2.1) * 70, 0);
    const waves = new Set<number>(); let most = 0; for (let i = 0; i < 60 * 40; i++) { g.step([{ mx: 0, my: 0 }]); const now = g.haz.filter(q => q.own < 0 && q.k === 'ring' && q.half === undefined); for (const q of now) waves.add(q.id); most = Math.max(most, now.length); }
    expect(most).toBe(1); expect(waves.size).toBeGreaterThanOrEqual(4);
  }, 120000);
  it('close quarters: a contact move that lands guards its hero for a moment and can break a small foe\'s attack off; a move from afar does neither', () => {
    const mk = () => { const h = newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e5, 1e5), g = new World(ROOM_IDS('wood', 'fight')[0]!, [h], { seed: 9, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const [x, y] = g.middle(); h.x = x; h.y = y; return { g, h, x, y }; };
    const touch = mmove('tackle')!, far = mmove('watergun')!; expect(touch.contact).toBe(true); expect(far.contact).toBe(false);
    for (const [m, share] of [[touch, CLOSE[1]], [far, 1]] as const) { const { g, h, x, y } = mk(), f = g.spawn('shroomish', '', x + 30, y, 0); f.hp = f.max = 1e6; g.strike(f, h, 10, { m, slot: 0, type: m.type }); g.hurt(h, 100, 'Normal', undefined); expect(h.took).toBe(Math.round(100 * share)); }
    { const { g, h } = mk(); h.cq = g.t - 0.01; g.hurt(h, 100, 'Normal', undefined); expect(h.took).toBe(100); } // and it runs out
    const broke = (m: typeof touch, slot: number, elite = '') => { let n = 0; const { g, h, x, y } = mk(); for (let i = 0; i < 300; i++) { const f = g.spawn('shroomish', elite, x + 30, y, 0); f.hp = f.max = 1e6; g.tg = h; g.begin(f, f.d.acts[0]!); f.cur!.t = 0.3; g.strike(f, h, 10, { m, slot, type: m.type }); if (!f.cur) n++; f.hp = 0; g.foes = []; } return n / 300; };
    expect(broke(touch, 0)).toBeGreaterThan(FLINCH[0]! - 0.1); expect(broke(touch, 0)).toBeLessThan(FLINCH[0]! + 0.1); expect(broke(touch, 1)).toBeGreaterThan(FLINCH[1]! - 0.1); expect(broke(touch, 1)).toBeLessThan(FLINCH[1]! + 0.1);
    expect(broke(far, 0)).toBe(0); expect(broke(far, 1)).toBeGreaterThan(0.3); expect(broke(far, 1)).toBeLessThan(0.5); expect(broke(touch, 1, 'tough')).toBe(0);
  });
  it("the owner's play notes (2026-12): a roll cuts a dash short, a blow lets go sooner and reaches further, what lies on the floor only hurts whoever stands in it", () => {
    const mk = () => { const h = newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e5, 1e5), g = new World(ROOM_IDS('wood', 'fight')[0]!, [h], { seed: 9, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const [x, y] = g.middle(); h.x = x; h.y = y; const f = g.spawn('shroomish', '', x + 170, y, 0); f.hp = f.max = 1e6; const idle = (n: number, i: Input = { mx: 0, my: 0 }) => { for (let k = 0; k < n; k++) { f.rest = 99; f.x = x + 170; f.y = y; g.step([i]); } }; return { g, h, x, y, idle }; };
    { const { h, idle } = mk(); h.dash = { vx: 430, vy: 0, t: 0.2 }; idle(1, { mx: 0, my: -1, roll: true }); expect(h.dash).toBe(null); expect(h.roll).toBeGreaterThan(0); }
    const walked = (id: string) => { const { h, idle } = mk(); h.act = { slot: 1, m: mmove(id)!, t: 0, done: true, a: 0, ad: 100, step: 0 }; idle(8, { mx: 0, my: 1 }); expect(h.act).not.toBe(null); return h.vy; };
    expect(walked('tackle')).toBeGreaterThan(walked('watergun') * 1.15); expect(ACT_WALK.blow[0]).toBeGreaterThan(ACT_WALK.far[0]);
    { const { g, h } = mk(), m = mmove('scratch')!; expect(m.way).toBe('arc'); g.fire(h, 0, m, 0, 100, 0); const z = g.haz.find(q => q.own === 0)!; expect(z.r).toBe(BASIC_ARC); expect(z.dmg).toBeCloseTo(m.dmg * BASIC_K * BASIC_BLOW, 5); }
    { const { g, h } = mk(), m = mmove('watergun')!; g.fire(h, 0, m, 0, 100, 0); expect(g.haz.find(q => q.own === 0)!.dmg).toBeCloseTo(m.dmg * BASIC_K, 5); }
    const pool = (g: World, x: number, y: number) => g.add({ k: 'circle', look: 'pool.water', x, y, r: 40, tell: 0, live: 9, dmg: 10, tick: 0.6, floor: true, kb: 0 }, -1, 0);
    { const { g, h, x, y, idle } = mk(); pool(g, x, y); h.x = x + 44; idle(200); expect(h.took).toBe(0); }                                   // beside it, nearer than a body's width: nothing
    { const { g, h, x, y, idle } = mk(); pool(g, x, y); h.x = x + 60; idle(90); h.x = x + 20; idle(Math.round(FLOOR_IN * 60) - 2); expect(h.took).toBe(0); idle(6); expect(h.took).toBe(Math.round(10 * FLOOR_K)); idle(20); expect(h.took).toBe(Math.round(10 * FLOOR_K)); idle(30); expect(h.took).toBe(2 * Math.round(10 * FLOOR_K)); }
    { const { g, h, x, y, idle } = mk(); pool(g, x, y); h.x = x + 60; idle(90); for (let k = 0; k < 6; k++) { h.x = x + 20; idle(12); h.x = x + 60; idle(4); } expect(h.took).toBe(0); }  // in and out again and again: it never counts up
  });
  it.runIf(env.MAZEHERO)('heroes: how each one does, those who fight up close next to those who fight from afar', () => {
    const N = Number(env.N ?? 4), k = env.CASUAL ? CASUAL : CAREFUL, rows: string[] = [], G: Record<string, { n: number; won: number; hurt: number; rooms: number }> = {};
    for (const H of HEROES.filter(q => !env.SP || env.SP.split(',').includes(q.id))) { const m = mmove(buildOf(newRun(1, [H.id], 0), 0).moves[0]!)!, key = m.contact ? 'close' : 'far'; let won = 0, hurt = 0, rooms = 0; const ends: string[] = [];
      for (let i = 0; i < N; i++) { const rep = playRun(7000 + (i + Number(env.OFF ?? 0)) * 17, [H.id], 0, k, (_q, g) => { rooms++; hurt += g.heroes[0]!.took / g.heroes[0]!.max; }); if (rep.won) won++; ends.push(rep.won ? 'W' : `${rep.zone + 1}-${rep.step + 1}`); }
      const o = (G[key] ??= { n: 0, won: 0, hurt: 0, rooms: 0 }); o.n += N; o.won += won; o.hurt += hurt; o.rooms += rooms; rows.push(`${H.id} ${key} won ${won}/${N} hurt/room ${((hurt / rooms) * 100).toFixed(1)}% ${ends.join(' ')}`); }
    console.log('HERO\n' + rows.join('\n') + '\n' + Object.entries(G).map(([key, o]) => `${key}: won ${o.won}/${o.n} (${((o.won / o.n) * 100).toFixed(0)}%) hurt/room ${((o.hurt / o.rooms) * 100).toFixed(1)}% of max HP`).join('\n'));
  }, 1800000);
  it('every attack has a place, a size and a look that can be drawn (a missing length once hid all straight attacks)', () => {
    const step = World.prototype.step, bad = new Set<string>(), lines = new Set<string>();
    World.prototype.step = function (i) { const r = step.call(this, i); for (const h of this.haz) { const need = h.k === 'line' ? [h.x, h.y, h.a, h.len, h.w] : h.k === 'cone' ? [h.x, h.y, h.a, h.r, h.half] : [h.x, h.y]; if (!need.every(Number.isFinite)) bad.add(`${h.k} ${h.look}`); if (h.k === 'line' && h.own < 0) lines.add(h.look); } return r; };
    try { for (const [n, l] of ['squirtle', 'pikachu', 'charmander'].entries()) playRun(40 + n, [l], 0, CAREFUL); } finally { World.prototype.step = step; }
    expect([...bad]).toEqual([]); expect(lines.size).toBeGreaterThan(3);
  }, 60000);
  it('적: nine zones, eight 우두머리 a zone with five attacks each, a 소환 · 돌진 · 저격 foe a zone, six 정예 traits that each do what they say', () => {
    const bare = { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, M = mons as Record<string, unknown>;
    const room = (zone: string) => { const h = newHero(0, { ...bare }, 9000, 9000), g = new World(ROOM_IDS(zone as never, 'boss')[0]!, [h], { seed: 4, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const [x, y] = g.middle(); h.x = x; h.y = y + 90; g.tg = h; return { g, h, x, y }; };
    expect(ZONES.length).toBe(9); expect(ZONES.flatMap(z => z.bosses).length).toBe(72); expect(new Set(ZONES.flatMap(z => z.bosses)).size).toBe(72);
    for (const z of ZONES) {
      expect(z.bosses.length, z.id).toBe(8); expect(new Set(z.foes).size).toBe(z.foes.length);
      for (const b of z.bosses) { const d = DEFS[b]!; expect(d.title, b).toBeTruthy(); expect(d.say?.length, b).toBe(2); expect(d.acts.length, b).toBeGreaterThanOrEqual(3); expect(d.acts.some(a => a.ph), `${b} has no second-half attack`).toBe(true); expect(M[b], `no pictures of ${b}`).toBeTruthy(); }
      for (const role of ['call', 'charge', 'snipe'] as const) expect(z.foes.filter(f => DEFS[f]!.role === role).length, `${z.id} ${role}`).toBe(1);
      for (const f of z.foes) expect(M[f], `no pictures of ${f}`).toBeTruthy();
    }
    for (const b of ZONES.flatMap(z => z.bosses).filter(b => !['heracross', 'victreebel', 'steelix', 'gigalith', 'magmortar', 'houndoom', 'dusknoir', 'metagross', 'walrein', 'weavile', 'ampharos', 'braviary'].includes(b))) expect(DEFS[b]!.acts.length, b).toBe(5);
    expect([...ELITE_IDS].sort()).toEqual(['blast', 'guard', 'quick', 'spiky', 'split', 'tough']); for (const e of ELITE_IDS) { expect(ELITES[e]!.ko).toBeTruthy(); expect(ELITES[e]!.say).toBeTruthy(); } for (const r of Object.values(ROLES)) expect(r.say).toBeTruthy();
    // 소환: calls up to its cap, its little ones give nothing; without it nobody new comes
    for (const z of ZONES) { const { g, x, y } = room(z.id), sp = z.foes.find(f => DEFS[f]!.role === 'call')!, f = g.spawn(sp, '', x, y - 40, 0), act = DEFS[sp]!.acts.find(a => a.can)!; expect(act, `${sp} has no call`).toBeTruthy();
      for (let n = 0; n < 4; n++) { f.rest = 99; g.step([{ mx: 0, my: 0 }]); if (act.can!(g, f)) { g.begin(f, act); while (f.cur && g.t < 60) { f.rest = 99; for (const k of g.foes) if (k !== f) k.rest = 99; g.step([{ mx: 0, my: 0 }]); } } }
      const kids = g.foes.filter(k => k.mem.mom === f.id); expect(kids.length, sp).toBeGreaterThan(0); expect(kids.length, sp).toBeLessThanOrEqual(3); expect(act.can!(g, f), `${sp} calls without end`).toBe(false); expect(kids.every(k => k.mem.kid === 1 && k.max < DEFS[k.sp]!.hp)).toBe(true);
      const c0 = g.drops.length; g.kill(kids[0]!, g.heroes[0]!); expect(g.drops.length, 'a called one drops nothing').toBe(c0); }
    // 돌진: into a wall = dazed
    { const { g, h, x, y } = room('wood'), f = g.spawn('scyther', '', x, y, 0), act = DEFS.scyther!.acts.find(a => /charge|dash|rush/.test(a.id)) ?? DEFS.scyther!.acts[0]!; h.x = x; h.y = y + 60; f.rest = 99; g.step([{ mx: 0, my: 0 }]); g.begin(f, act); let dazed = 0; while (f.cur && g.t < 12) { f.rest = 99; h.inv = 1; g.step([{ mx: 0, my: 0 }]); if (f.anim === 'hurt') dazed += 1 / 60; } expect(dazed, 'a charge that ends at a wall leaves it dazed').toBeGreaterThan(0.8); }
    // 저격: the line follows, then holds still before it lands
    { const { g, h, x, y } = room('wood'), f = g.spawn('yanma', '', x, y - 80, 0), act = DEFS.yanma!.acts.find(a => /snipe|aim|shot/.test(a.id)) ?? DEFS.yanma!.acts[0]!; f.rest = 99; g.step([{ mx: 0, my: 0 }]); g.begin(f, act); const as: number[] = []; let tell = 0; for (let n = 0; n < 200 && f.cur; n++) { f.rest = 99; h.x += 1.2; g.step([{ mx: 0, my: 0 }]); const q = g.haz.find(q2 => q2.own < 0 && q2.k === 'line'); if (q && q.t < q.tell) { as.push(q.a!); tell = q.tell; } }
      expect(tell).toBeGreaterThan(1); expect(as.length).toBeGreaterThan(40); const moved = (i: number, j: number) => Math.abs(as[j]! - as[i]!); expect(moved(0, 20), 'it follows at first').toBeGreaterThan(0.01); expect(moved(as.length - 18, as.length - 1), 'it holds still before it lands').toBeLessThan(1e-6); }
    // 접두사가 붙은 적: a plain fight has one at most (none in a run's first two rooms), about 0.6-0.8 a room; an elite room one, two from the third zone on
    { let rooms = 0, pre = 0; for (let sd = 1; sd <= 60; sd++) for (const zone of [0, 1, 2, 3]) for (const step of [0, 1, 3, 5]) { const r = newRun(sd, [HEROES[0]!.id], 0); r.zone = zone; r.step = step; r.gate = { kind: 'fight', prize: 'coin' }; const n = optsOf(r).waves.flat().filter(q => q[1]).length; expect(n).toBeLessThanOrEqual(1); if (!zone && step < 2) expect(n).toBe(0); else { rooms++; pre += n; } r.gate = { kind: 'elite', prize: 'coin' }; expect(optsOf(r).waves.flat().filter(q => q[1]).length).toBe(zone > 1 ? 2 : 1); }
      expect(pre / rooms).toBeGreaterThan(0.55); expect(pre / rooms).toBeLessThan(0.9); }
    // 정예 traits
    { const { g, h, x, y } = room('wood'), hit = (f: Foe) => { f.hp = f.max = 1e5; const was = f.hp; g.strike(f, h, 100, { type: 'Normal', crit: 0 }); return was - f.hp; };
      const plain = g.spawn('paras', '', x - 200, y, 0), tough = g.spawn('paras', 'tough', x + 200, y, 0); const base = hit(plain); expect(hit(tough) / base).toBeCloseTo(0.72, 1);
      const guard = g.spawn('paras', 'guard', x, y, 0), near = g.spawn('paras', '', x + 40, y, 0); g.step([{ mx: 0, my: 0 }]); expect(g.guarded(near)).toBe(true); expect(g.guarded(plain)).toBe(false); expect(g.guarded(guard)).toBe(false); expect(hit(near) / base).toBeCloseTo(GUARD, 1); g.kill(guard, h); expect(g.guarded(near)).toBe(false);
      const split = g.spawn('paras', 'split', x, y - 60, 0), n0 = g.foes.length; g.kill(split, h); const two = g.foes.slice(n0); expect(two.length).toBe(2); expect(two.every(k => k.sp === 'paras' && !k.elite && k.mem.kid === 1 && k.max < split.max / 2)).toBe(true);
      const blast = g.spawn('paras', 'blast', x - 100, y - 60, 0); g.haz = []; g.kill(blast, h); const b = g.haz.find(q => q.own < 0 && q.k === 'circle')!; expect(b, 'a 폭발하는 one leaves a blast').toBeTruthy(); expect(b.tell).toBeGreaterThanOrEqual(0.8);
      const spiky = g.spawn('paras', 'spiky', x + 100, y - 60, 0); g.haz = []; let seen = 0; for (let n = 0; n < 60 * 7; n++) { for (const f of g.foes) f.rest = 99; h.inv = 1; g.step([{ mx: 0, my: 0 }]); const q = g.haz.find(q2 => q2.own < 0 && q2.src === spiky.id && q2.look.startsWith('spike.')); if (q) { seen++; expect(q.tell).toBeGreaterThanOrEqual(0.7); } } expect(seen, 'a 가시 돋친 one raises spikes').toBeGreaterThan(0); }
  }, 60000);
  it('방 장치: two a zone; each stands on open ground, shows its attack before it hurts, and hurts heroes and foes alike', () => {
    expect(Object.keys(DEVS).length).toBe(18); expect(new Set(Object.values(ZONE_DEVS).flat()).size).toBe(18); const cut = devCut as Record<string, number[]>, bare = { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 };
    for (const z of ZONES) for (const k of ZONE_DEVS[z.id]) {
      expect(DEVS[k], k).toBeTruthy(); if (DEVS[k]!.solid) expect(cut[k], `no picture of ${k}`).toBeTruthy();
      const h = newHero(0, { ...bare }, 9000, 9000), g = new World(ROOM_IDS(z.id, 'fight')[0]!, [h], { seed: 9, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1, devs: [k] });
      expect(g.devs.length, k).toBe(1); expect(g.spots.filter(q => q.k === 'dev' && q.tag === k && !q.on).length).toBe(1); expect(dist(g.room.walk, g.devs[0]!.x, g.devs[0]!.y)).toBeGreaterThan(30);
      g.phase = 'fight'; const f = g.spawn(z.foes[0]!, '', h.x, h.y - 30, 0); f.hp = f.max = 1e6; let shown = 0, slowH = false, slowF = false;
      while (g.t < 18) {
        f.rest = 99; f.st.slow = 0; h.slow = 0; const live = g.haz.find(q => q.dv && lit(q) && (q.dmg > 0 || q.slow)); if (live) { const a = live.a ?? 0, r = live.k === 'ring' ? radiusOf(live) : 0, x = live.k === 'line' ? live.x + Math.cos(a) * 40 : live.x + r, y = live.k === 'line' ? live.y + Math.sin(a) * 40 : live.y; h.x = f.x = x; h.y = f.y = y; h.inv = 0; }
        g.step([{ mx: 0, my: 0 }]); if (h.slow > 0) slowH = true; if (f.st.slow > 0) slowF = true;
        for (const q of g.haz) if (q.dv) { expect(q.dv).toBe(k); expect(q.own).toBe(-1); expect(split(q.look), q.look).toBeTruthy(); if (q.t < 0.03 && q.tell >= 0.8) shown++; expect(q.tell >= 0.8 || q.tell < 0.05, `${k} is shown for ${q.tell} s`).toBe(true); { const area = q.k === 'circle' ? Math.PI * (q.pullR ?? q.r!) ** 2 : q.k === 'line' ? q.len! * q.w! : 2 * Math.PI * (q.r0! + q.rv! * q.live) * q.w!; expect(area, `${k} takes too much of the room (owner's call: a device keeps to its corner)`).toBeLessThan(16000); if (q.k === 'ring') expect(q.r0! + q.rv! * q.live, `${k}: its wave comes too far`).toBeLessThanOrEqual(110); } expect(dist(g.room.fly, q.x, q.y), `${k} begins inside a rock`).toBeGreaterThan(0); }
      }
      expect(shown, `${k} never acted`).toBeGreaterThan(0); expect(h.took > 0 || slowH, `${k} does nothing to a hero`).toBe(true); expect(f.hp < 1e6 || slowF, `${k} does nothing to a foe`).toBe(true); expect(g.phase).toBe('fight');
    }
    // a run: the first room has none, later fights often do, a 우두머리's room and a peaceful one never
    const r = newRun(3, ['pikachu'], 0), rng = new Rng(4); let with_ = 0, fights = 0; expect(optsOf(r).devs).toBeUndefined();
    for (let n = 0; n < 40 && r.state === 'room'; n++) { const o = optsOf(r); if (r.gate.kind === 'boss' || !o.waves.length) expect(o.devs).toBeUndefined(); else if (n) { fights++; if (o.devs) { with_++; expect(o.devs.every(k => ZONE_DEVS[zoneOf(r).id].includes(k))).toBe(true); } } clearRoom(r); r.ps.forEach((_, i) => manage(r, i, rng)); goOn(r, 0); }
    expect(with_).toBeGreaterThan(fights * 0.3); expect(with_).toBeLessThan(fights);
  });
  it('도전 방: 시간 is lost when the time is up, 무결 when too much is taken, 버티기 ends by itself; a trial won makes the reward better', () => {
    const bare = { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, room = ROOM_IDS('wood', 'fight')[0]!, idle = [{ mx: 0, my: 0 }];
    const mk = (k: 'time' | 'clean' | 'hold', n: number) => { const h = newHero(0, { ...bare }, 1e6, 1e6), g = new World(room, [h], { seed: 4, pow: 1, hpk: 1, asc: 0, waves: [[['shroomish']], [['combee']]], defs: DEFS, coin: 1, trial: { k, n } }), ev: boolean[] = []; return { g, h, ev, run: (till: number, each?: () => void) => { while (g.t < till && g.phase !== 'clear') { each?.(); g.step(idle); for (const e of g.ev) if (e.k === 'trial') ev.push(e.ok); } } }; };
    { const a = mk('time', 3); a.run(5); expect(a.g.trial!.ok).toBe(false); expect(a.ev).toEqual([false]); expect(a.g.phase).toBe('fight'); }
    { const a = mk('time', 30); a.run(20, () => { for (const f of a.g.foes) if (a.g.here(f)) a.g.strike(f, a.h, 1e7, { type: 'Normal' }); }); expect(a.g.phase).toBe('clear'); expect(a.g.trial!.ok).toBe(true); expect(a.ev).toEqual([true]); expect(a.g.trial!.left).toBeGreaterThan(20); }
    { const a = mk('clean', 12); a.run(2); expect(a.g.trial!.ok).toBeNull(); a.h.took = 13; a.run(2.2); expect(a.g.trial!.ok).toBe(false); }
    { const a = mk('hold', 6); let most = 0; a.run(12, () => { most = Math.max(most, a.g.wave); for (const f of a.g.foes) if (a.g.here(f)) a.g.strike(f, a.h, 1e7, { type: 'Normal' }); }); expect(a.g.phase).toBe('clear'); expect(a.g.trial!.ok).toBe(true); expect(a.g.t).toBeGreaterThan(6); expect(a.g.t).toBeLessThan(7.5); expect(most, 'the waves of a 버티기의 방 come again and again').toBeGreaterThan(1); expect(a.g.foes.length).toBe(0); }
    // in a run: the door says what it is, the room gets its condition, and a trial won counts like a 정예 room
    const r = newRun(5, ['ralts'], 0); let seen = 0; for (let s = 0; s < 60; s++) { const q = newRun(100 + s, ['ralts'], 0); clearRoom(q); q.ps.forEach((_, i) => manage(q, i, new Rng(1))); goOn(q, 0); clearRoom(q); for (const g of q.gates) if (g.kind === 'trial') { seen++; expect(TRIALS[g.trial!]).toBeTruthy(); expect(g.prize).toBeTruthy(); } }
    expect(seen).toBeGreaterThan(5); r.gate = { kind: 'trial', trial: 'time', prize: 'gem', t: r.pool[0]! }; expect(optsOf(r).trial).toEqual(trialOf(r, optsOf(r).waves.length)); expect(optsOf(r).trial!.n).toBe(5 + optsOf(r).waves.length * 9); const plain = roomPay(r);
    r.gate.won = true; expect(roomPay(r)).toBeGreaterThan(plain); for (const o of offersFor(r, 0)) if (o.k === 'boon') expect(o.lv).toBe(2); r.gate.trial = 'hold'; expect(optsOf(r).waves.length).toBe(3); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); expect(cleanRun({ ...JSON.parse(JSON.stringify(r)), gate: { kind: 'trial', trial: 'nope' } })).toBeNull();
  });
  it('비밀 방: a crack in the wall of a room won leads to a treasure and back to the same doors; two a run at most', () => {
    const r = newRun(11, ['pikachu'], 0), rng = new Rng(2); clearRoom(r); r.ps.forEach((_, i) => manage(r, i, rng)); expect(sneak(r)).toBe(false); r.sec = true; const gates = JSON.stringify(r.gates), step = r.step, rooms = r.rooms;
    const s = new Session(r), spot = s.g.spots.find(q => q.k === 'secret')!; expect(spot?.on).toBe(true); expect(dist(s.g.room.walk, spot.x, spot.y)).toBeGreaterThan(10); expect(Math.hypot(spot.x - s.g.room.start[0], spot.y - s.g.room.start[1])).toBeGreaterThan(80);
    const h = s.g.heroes[0]!; s.useBy(0, 'secret'); expect(r.gate.kind).toBe('fight'); h.x = spot.x; h.y = spot.y; s.useBy(0, 'secret'); expect(r.gate.kind).toBe('secret'); expect(s.drain().some(e => e.k === 'moved' && e.m.secret)).toBe(true);
    expect(r.step).toBe(step); expect(r.rooms).toBe(rooms + 1); expect(optsOf(r).waves.length).toBe(0); expect(roomPay(r)).toBe(0); expect(r.ps[0]!.offers.map(o => o.k)).toEqual(['boon', 'item', 'hp']); expect(JSON.stringify(r.gates)).toBe(gates); expect(s.g.spots.some(q => q.k === 'prize')).toBe(true); expect(s.g.spots.filter(q => q.k === 'door' && q.on).length).toBe(r.gates.length);
    const kept = JSON.parse(JSON.stringify(r)); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toEqual(kept); expect(choose(r, 0, 0)).toBeTruthy(); expect(sneak(r)).toBe(false); expect(goOn(r, 0)).toBeTruthy(); expect(r.step).toBe(step + 1); expect(r.back).toBeUndefined(); expect(r.sec).toBeUndefined();
    let some = 0, total = 0; for (let q = 0; q < 40; q++) { const a = newRun(500 + q, ['squirtle'], 0), x = new Rng(q); let n = 0, k = 0; while (a.state === 'room' && k++ < 60) { clearRoom(a); a.ps.forEach((_, i) => manage(a, i, x)); if (a.sec) { n++; expect(a.gate.kind).not.toBe('boss'); expect(sneak(a)).toBe(true); clearRoom(a); a.ps.forEach((_, i) => manage(a, i, x)); } goOn(a, 0); } expect(a.state).toBe('won'); expect(n).toBeLessThanOrEqual(SECRETS); total += n; if (n) some++; }
    expect(some, 'runs with a secret room').toBeGreaterThan(30); expect(total, 'one or two a run').toBeLessThan(70);
  });
  it('two players: the guest sees the devices where the host has them, their attacks, and how the 도전 방 stands', () => {
    let r = newRun(1, ['charmander', 'squirtle'], 0); for (let sd = 1; sd < 300; sd++) { r = newRun(sd, ['charmander', 'squirtle'], 0); r.cleared = true; r.ps.forEach(p => { p.ready = true; p.offers = []; }); r.gates = [{ kind: 'trial', trial: 'time', prize: 'gem', t: r.pool[0]! }]; goOn(r, 0); const o = optsOf(r); if (o.devs && o.waves.length === 3) break; }
    const toG: string[] = [], toH: string[] = [], host = new Host(r, m => toG.push(JSON.stringify(m))), guest = new Guest(m => toH.push(JSON.stringify(m))), want = optsOf(r).trial!; let seen = 0;
    expect(want.n).toBe(5 + 27 + 4); expect(host.g.trial!.n).toBe(want.n); expect(host.g.devs.length).toBe(3);
    for (let n = 0; n < 60 * 9; n++) { while (toG.length) guest.hear(JSON.parse(toG.shift()!) as HostMsg); while (toH.length) host.hear(JSON.parse(toH.shift()!) as GuestMsg); for (const h of host.g.heroes) { h.hp = h.max; h.inv = 1; } host.step({ mx: 0, my: 0 }); if (guest.on) { guest.step({ mx: 0, my: 0 }); if (guest.g.haz.some(z => z.own < 0 && z.tag === 'dev')) seen++; } host.drain(); guest.drain(); }
    expect(guest.on).toBe(true); expect(guest.g.trial!.n).toBe(want.n); expect(Math.abs(guest.g.trial!.left - host.g.trial!.left)).toBeLessThan(0.6); expect(guest.g.trial!.left).toBeLessThan(want.n - 5);
    expect(guest.g.spots.filter(q => q.k === 'dev').map(q => [q.tag, q.x, q.y])).toEqual(host.g.devs.map(d => [d.k, d.x, d.y])); expect(seen, 'the guest never saw a device act').toBeGreaterThan(20);
  });
});
