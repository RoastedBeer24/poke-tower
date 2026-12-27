import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import { ABILITY_KO_CHECK } from './mazeKit';
import { species, koMove, koItem } from '../src/game/dex';
import { covers } from '../src/game/legend/engine';
import { BOONS, FUSIONS, GEM, HEROES, ITEMS } from '../src/game/games/maze/boons';
import { Bot, CAREFUL, CASUAL, fight, manage, playRun } from '../src/game/games/maze/bot';
import { BODY, newHero, TURN, TURN_BOSS, World } from '../src/game/games/maze/engine';
import { itemSrcs } from '../src/ui/assets';
import { DEFS, RUN_ZONES, ZONES } from '../src/game/games/maze/foes';
import { mmove } from '../src/game/games/maze/moves';
import { ROOM_IDS, roomOf, dist } from '../src/game/games/maze/rooms';
import { answer, buildOf, cleanRun, clearRoom, EVENTS, goOn, movePool, newRun, optsOf, STEPS, zoneOf } from '../src/game/games/maze/run';
import { Guest, Host, type GuestMsg, type HostMsg } from '../src/game/games/maze/net';
import mons from '../src/data/mazemons.json';
import { FOE_ALL, FOE_SHOT, foeNames, fxOfRecipes, hasFx, namesOf, RECIPES } from '../src/ui/components/maze/pxfx';
import { split } from '../src/ui/components/legend/looks';
/** Effects the room itself still plays through the old ten-effect list (vendor/pixelfx/index.js). */
const OLD_FX = ['explosions/implosion', 'water/splash', 'water/geyser', 'explosions/plasma-explosion', 'impacts/crit-hit', 'explosions/small-explosion', 'explosions/dirt-explosion', 'fire/flame-pillar', 'lightning/lightning-strike', 'arcane/mana-burst'];

const env = process.env;
describe('시공의 미궁', () => {
  it('uses only things of the games', () => {
    for (const h of HEROES) { for (const s of h.st) { expect(species(s).exists, s).toBe(true); expect(mons, s).toHaveProperty(s); } h.first.forEach((m, i) => { expect(mmove(m), `${h.id} ${m}`).toBeTruthy(); if (!i) expect(mmove(m)!.quick, `${h.id} ${m} quick`).toBe(true); }); expect(ABILITY_KO_CHECK(h.ability), h.ability).toBe(true); expect(movePool(h.st[0]!).length, h.id).toBeGreaterThan(14); }
    for (const i of Object.keys(ITEMS)) expect(/[가-힣]/.test(koItem(i)), i).toBe(true); for (const [id, f] of Object.entries(DEFS)) { expect(species(id).exists).toBe(true); expect(mons, id).toHaveProperty(id); for (const a of f.acts) expect(/[가-힣]/.test(koMove(a.move)), a.move).toBe(true); }
    for (const z of ZONES) { for (const f of [...z.foes, ...z.bosses]) expect(DEFS[f], f).toBeTruthy(); expect(ROOM_IDS(z.id, 'fight').length).toBe(6); expect(ROOM_IDS(z.id, 'rest').length).toBe(1); }
    expect(Object.keys(BOONS).length).toBe(Object.keys(GEM).length * 4); for (const f of Object.values(FUSIONS)) for (const t of [f.a, f.b]) expect(GEM[t], f.ko).toBeTruthy();
  });
  it('rooms: everywhere can be reached from the way in, the doors too', () => {
    for (const z of ZONES) for (const k of ['fight', 'rest', 'boss'] as const) for (const id of ROOM_IDS(z.id, k)) { const r = roomOf(id); expect(r.spots.length, id).toBeGreaterThan(3000); expect(dist(r.walk, ...r.start), id).toBeGreaterThan(BODY); expect(r.doors.length).toBe(3); }
  });
  it('the same seed and the same play give the same room; nobody ends up inside a rock', () => {
    const go = () => { const r = newRun(4242, ['squirtle'], 0), b = [new Bot(1, CAREFUL)]; const { g } = fight(r, b, 40); for (const h of g.heroes) expect(dist(g.room.walk, h.x, h.y)).toBeGreaterThan(BODY - 3.5); return JSON.stringify([g.t, g.heroes.map(h => [h.x, h.y, h.hp, h.dealt]), g.kills, g.coins]); };
    expect(go()).toBe(go());
  });
  it('every foe attack can be got through: it is shown long enough, or a roll goes through it', () => {
    for (const z of ZONES) for (const sp of [...z.foes, ...z.bosses]) for (const act of DEFS[sp]!.acts) for (const phase of act.ph ? [1] : DEFS[sp]!.title ? [0, 1] : [0]) {
      let ok = 0; for (let s = 0; s < 12 && !ok; s++) {
        const g = new World(ROOM_IDS(z.id, 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1000, 1000)], { seed: s + 1, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight';
        const h = g.heroes[0]!, [x, y] = g.middle(); h.x = x; h.y = y + 60; const f = g.spawn(sp, '', x, y - Math.min(60, act.hi - 10), 0); f.phase = phase; f.rest = 99; const b = new Bot(s, { see: 0.6, miss: 0, aim: 0, react: 0.05 }); g.tg = h; g.step([{ mx: 0, my: 0 }]); f.rest = 99; g.begin(f, act);
        while (g.t < 9 && (f.cur || g.haz.some(q => q.own < 0))) { f.rest = 99; g.step([b.play(g, h)]); } if (h.took === 0) ok++;
      }
      expect(ok, `${sp} ${act.id} phase ${phase}`).toBeGreaterThan(0);
    }
  });
  it('close attacks are shown for 0.4 s at least', () => {
    for (const [sp, d] of Object.entries(DEFS)) for (const act of d.acts) { const g = new World(ROOM_IDS('wood', 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e6, 1e6)], { seed: 3, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const h = g.heroes[0]!, [x, y] = g.middle(); h.x = x; h.y = y + 50; const f = g.spawn(sp, '', x, y, 0); f.rest = 99; g.tg = h; g.step([{ mx: 0, my: 0 }]); f.rest = 99; g.begin(f, act); let first = 0; const t0 = g.t; while (g.t < t0 + 4 && !first) { g.step([{ mx: 0, my: 0 }]); f.rest = 99; if (h.took) first = g.t - t0; } if (first) expect(first, `${sp} ${act.id}`).toBeGreaterThan(0.34); void covers; }
  });
  it('a run goes through all its rooms, is kept and read back, and refuses what is not of the game', () => {
    const r = newRun(77, ['charmander', 'riolu'], 2), rng = new Rng(1), seen = new Set<string>(); let n = 0; while (r.state === 'room' && n++ < 40) { seen.add(r.gate.kind); const o = optsOf(r); if (!['shop', 'event', 'rest'].includes(r.gate.kind)) expect(o.waves.flat().length, `${r.zone} ${r.step}`).toBeGreaterThan(0); clearRoom(r); r.ps.forEach((_, i) => manage(r, i, rng)); expect(r.ps.every(p => p.ready || p.offers.length === 0)).toBe(true); const back = cleanRun(JSON.parse(JSON.stringify(r))); expect(back).toEqual(JSON.parse(JSON.stringify(r))); expect(goOn(r, n % Math.max(1, r.gates.length))).toBeTruthy(); }
    expect(r.state).toBe('won'); expect(n).toBe(RUN_ZONES * STEPS); expect(new Set(r.path).size).toBe(RUN_ZONES); expect(r.ps.map(p => p.sp)).toEqual(['charizard', 'lucario']); expect(seen.has('boss')).toBe(true); expect(cleanRun({ ...r, room: 'x' })).toBeNull(); expect(cleanRun({ ...r, ps: [{ ...r.ps[0]!, items: ['nope'] }] })).toBeNull(); expect(buildOf(r, 0).stage).toBe(2);
  });
  it('a run goes through four of the zones: the first is drawn, after each 우두머리 two doors lead to two zones not seen yet; a run kept before that still loads', () => {
    const first = new Set<number>(); for (let s = 0; s < 40; s++) first.add(newRun(500 + s, ['eevee'], 0).path[0]!); expect(first.size).toBe(ZONES.length);
    const r = newRun(91, ['eevee'], 0), rng = new Rng(4); let asked = 0;
    for (let n = 0; n < 40 && r.state === 'room'; n++) { clearRoom(r); manage(r, 0, rng); if (r.gate.kind === 'boss' && r.zone < RUN_ZONES - 1) { asked++; expect(r.gates.length).toBe(2); const z = r.gates.map(g => g.zone!); expect(z[0]).not.toBe(z[1]); for (const i of z) expect(r.path).not.toContain(i); const pick = z[1]!; goOn(r, 1); expect(zoneOf(r)).toBe(ZONES[pick]); expect(r.step).toBe(0); expect(r.room.startsWith(ZONES[pick]!.id)).toBe(true); } else goOn(r, 0); }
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
  it('events and their answers', () => { for (const id of Object.keys(EVENTS)) for (let k = 0; k < EVENTS[id]!.opts.length; k++) { const r = newRun(5, ['ralts'], 0); r.coins = 200; r.ev = id; r.ps[0]!.gems = { fire1: 1 }; const s = answer(r, 0, k); expect(s && /[가-힣]/.test(s), `${id} ${k}`).toBeTruthy(); expect(r.ps[0]!.hp).toBeGreaterThan(0); expect(cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy(); } });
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
    const used = new Set(Object.values(RECIPES).flat().map(l => l.fx)); for (const fx of used) { expect(files, fx).toContain(fx); expect(hasFx(fx), fx).toBe(true); } expect(files.filter(f => !/\/_/.test(f) && !used.has(f) && !OLD_FX.includes(f))).toEqual([]);
    // no two recipes of one kind are made the same
    const seen = new Map<string, string>(); for (const [n, l] of Object.entries(RECIPES)) { const k = `${n.split('.')[0]}|${l.map(q => `${q.fx}:${q.how}:${JSON.stringify(typeof q.o === 'function' ? q.o({ r: 40, len: 100, half: 0.5, k: 1 }) : q.o ?? {})}`).join(',')}`; expect(seen.get(k), `${n} = ${seen.get(k)}`).toBeUndefined(); seen.set(k, n); }
  });
  it('the foes\' attacks are pixelfx too: every flying thing has its shape, every strike its effects; only areas that stay keep the plain look', () => {
    /** Areas that stay or widen: the plain look shows exactly where they hurt. A new shape goes here or into `foeNames`. */
    const KEEP = new Set(['wave', 'pool', 'zone', 'vortex', 'lane', 'field', 'tide', 'lance']), seen = new Set<string>(), shots = new Set<string>(), plain = new Set<string>();
    for (const z of ZONES) for (const sp of [...z.foes, ...z.bosses]) for (const act of DEFS[sp]!.acts) for (const phase of act.ph ? [1] : DEFS[sp]!.title ? [0, 1] : [0]) {
      const g = new World(ROOM_IDS(z.id, 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: [], ability: '', pow: 1 }, 1e6, 1e6)], { seed: 3, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight';
      const h = g.heroes[0]!, [x, y] = g.middle(); h.x = x; h.y = y + 60; const f = g.spawn(sp, '', x, y - 40, 0); f.phase = phase; f.rest = 99; g.tg = h; g.step([{ mx: 0, my: 0 }]); f.rest = 99; g.begin(f, act);
      while (g.t < 7 && (f.cur || g.haz.some(q => q.own < 0))) { f.rest = 99; h.hp = h.max; g.step([{ mx: 0, my: 0 }]); for (const q of g.haz) if (q.own < 0 && q.look !== 'none' && !q.look.startsWith('dash')) { const L = split(q.look); expect(L, q.look).toBeTruthy(); if (L![0] === 'none') continue; if (q.k === 'shot') shots.add(L![0]); else if (q.k === 'ring' && q.half !== undefined && L![0] === 'cut') shots.add('blade'); else { const n = foeNames(q.k, L![0], L![1], q.r ?? 40); if (n) for (const m of n) seen.add(m); else plain.add(L![0]); } } }
    }
    for (const st of shots) { const n = FOE_SHOT[st]; expect(n, `shot ${st}`).toBeTruthy(); expect(RECIPES[n!]?.some(l => l.how === 'shot' || l.how === 'float'), n).toBe(true); }
    expect([...plain].filter(st => !KEEP.has(st)), 'shapes with neither effects nor a reason to stay plain').toEqual([]);
    expect(seen.size).toBeGreaterThan(12); for (const n of seen) expect(FOE_ALL, n).toContain(n);
    for (const n of FOE_ALL) expect(RECIPES[n], n).toBeTruthy(); for (const id of fxOfRecipes([...FOE_ALL, ...Object.values(FOE_SHOT)])) expect(hasFx(id), id).toBe(true);
  });
  it('no move of any hero fails to work', () => {
    const all = [...new Set(HEROES.flatMap(h => h.st.flatMap(movePool)))]; const g = new World(ROOM_IDS('wood', 'boss')[0]!, [newHero(0, { sp: 'eevee', stage: 0, moves: [null, null, null, null], ups: [0, 0, 0, 0], gems: Object.fromEntries(Object.keys(BOONS).map(b => [b, 2])), fus: Object.keys(FUSIONS), items: Object.keys(ITEMS), ability: 'protean', pow: 1 }, 500, 500)], { seed: 9, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 }); g.phase = 'fight'; const h = g.heroes[0]!;
    for (const id of all) { const m = mmove(id)!; h.b.moves[1] = id; h.cds = [0, 0, 0, 0]; h.act = null; h.dash = null; h.hp = 500; h.x = 480; h.y = 400; g.foes = []; g.haz = []; for (let i = 0; i < 3; i++) g.spawn('torkoal', '', 480 + 34 + i * 12, 400 + i * 8, 0); for (const f of g.foes) { f.hp = f.max = 1e6; f.rest = 99; } h.dealt = 0; for (let t = 0; t < 110; t++) g.step([{ mx: 0, my: 0, aim: 0.15, ad: 45, cast: t < 3 ? 1 : null }]); if (m.dmg > 0) expect(h.dealt, id).toBeGreaterThan(5); expect(Number.isFinite(h.x + h.hp), id).toBe(true); }
  }, 60000);
  it.runIf(env.MAZEBAL)('balance', () => {
    const N = Number(env.N ?? 8), off = Number(env.OFF ?? 0), k = env.CASUAL ? CASUAL : CAREFUL, asc = Number(env.ASC ?? 0), out = [], dmg: Record<string, number> = {}, tm: number[][] = [[], [], [], []], bt: number[][] = [[], [], [], []], hu: number[][] = [[], [], [], []];
    for (let i = off; i < off + N; i++) { const l = HEROES[i % HEROES.length]!.id, r = playRun(1000 + i * 17, env.DUO ? [l, HEROES[(i * 3 + 1) % HEROES.length]!.id] : [l], asc, k, (q, g, won) => { (q.gate.kind === 'boss' ? bt : tm)[q.zone]!.push(g.t); hu[q.zone]!.push(g.heroes[0]!.took); if (!won) { const f = g.foes[0]; dmg[f?.sp ?? '?'] = (dmg[f?.sp ?? '?'] ?? 0) + 1; } }); out.push(r); }
    const avg = (a: number[]) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) : '-'); console.log(`won ${out.filter(r => r.won).length}/${N}  min ${(out.reduce((s, r) => s + r.time, 0) / N / 60).toFixed(1)}  rooms(s) ${tm.map(avg)}  boss(s) ${bt.map(avg)}  hurt ${hu.map(avg)}  ends ${out.map(r => `${r.line.slice(0, 6)}:${r.won ? 'W' : `${r.zone + 1}-${r.step + 1}`}`).join(' ')}  by ${JSON.stringify(dmg)}`);
  }, 600000);
  it.runIf(env.MAZEPROBE)('probe: how each 우두머리 does at each place of a run', () => {
    const N = Number(env.N ?? 24), off = Number(env.OFF ?? 0), T: Record<string, { n: number; die: number; took: number; t: number }> = {}, Z: Record<string, { n: number; die: number; took: number; t: number }> = {};
    for (let i = off; i < off + N; i++) playRun(3000 + i * 13, [HEROES[i % HEROES.length]!.id], 0, CAREFUL, (q, g, won) => { const boss = q.gate.kind === 'boss', k = boss ? `${g.o.waves[0]![0]![0]}@${q.zone}` : `${zoneOf(q).id}@${q.zone}`, o = ((boss ? T : Z)[k] ??= { n: 0, die: 0, took: 0, t: 0 }); o.n++; if (!won) o.die++; o.took += g.heroes[0]!.took; o.t += g.t; });
    const show = (o: typeof T) => Object.keys(o).sort((a, b) => a.slice(-1).localeCompare(b.slice(-1)) || a.localeCompare(b)).map(k => `${k} n${o[k]!.n} die${o[k]!.die} took${(o[k]!.took / o[k]!.n).toFixed(0)} t${(o[k]!.t / o[k]!.n).toFixed(0)}`).join(' | ');
    console.log('BOSS ' + show(T)); console.log('ROOM ' + show(Z));
  }, 900000);
  it('every attack has a place, a size and a look that can be drawn (a missing length once hid all straight attacks)', () => {
    const step = World.prototype.step, bad = new Set<string>(), lines = new Set<string>();
    World.prototype.step = function (i) { const r = step.call(this, i); for (const h of this.haz) { const need = h.k === 'line' ? [h.x, h.y, h.a, h.len, h.w] : h.k === 'cone' ? [h.x, h.y, h.a, h.r, h.half] : [h.x, h.y]; if (!need.every(Number.isFinite)) bad.add(`${h.k} ${h.look}`); if (h.k === 'line' && h.own < 0) lines.add(h.look); } return r; };
    try { for (const [n, l] of ['squirtle', 'pikachu', 'charmander'].entries()) playRun(40 + n, [l], 0, CAREFUL); } finally { World.prototype.step = step; }
    expect([...bad]).toEqual([]); expect(lines.size).toBeGreaterThan(3);
  }, 60000);
});
