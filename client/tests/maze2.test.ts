import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HEROES } from '../src/game/games/maze/boons';
import { Bot, CAREFUL, CASUAL, playRun } from '../src/game/games/maze/bot';
import { newHero, World, type Hero, type Input } from '../src/game/games/maze/engine';
import { DEFS } from '../src/game/games/maze/foes';
import { mmove, setEdition } from '../src/game/games/maze/moves';
import { moreKo } from '../src/game/games/maze/moves2';
import { Guest, Host, type GuestMsg, type HostMsg } from '../src/game/games/maze/net';
import { ROOM_IDS } from '../src/game/games/maze/rooms';
import { movePool, newRun } from '../src/game/games/maze/run';

const env = process.env;
/** A room with a hero that knows `moves` and foes that only stand there. */
function room(moves: string[], o: { sp?: string; foes?: string[]; at?: [number, number]; hp?: number; items?: string[] } = {}) {
  const g = new World(ROOM_IDS('wood', 'boss')[0]!, [newHero(0, { sp: o.sp ?? 'eevee', stage: 0, moves: [moves[0] ?? null, moves[1] ?? null, moves[2] ?? null, moves[3] ?? null], ups: [0, 0, 0, 0], gems: {}, fus: [], items: o.items ?? [], ability: '', pow: 1 }, o.hp ?? 500, 500)], { seed: 9, pow: 1, hpk: 1, asc: 0, waves: [[]], defs: DEFS, coin: 1 });
  g.phase = 'fight'; const h = g.heroes[0]!; h.x = 480; h.y = 400; const [dx, dy] = o.at ?? [40, 0], foes = (o.foes ?? ['torkoal']).map((sp, i) => g.spawn(sp, '', 480 + dx + i * 14, 400 + dy + i * 10, 0)); for (const f of foes) { f.hp = f.max = 1e5; f.rest = 1e3; } h.dealt = 0; return { g, h, foes, f: foes[0]! };
}
const run = (g: World, s: number, i: Partial<Input> | ((t: number) => Partial<Input>) = {}) => { for (let t = 0; t < s * 60; t++) g.step([{ mx: 0, my: 0, aim: 0, ad: 40, ...(typeof i === 'function' ? i(t) : i) }]); };
const cast = (g: World, k: number, s = 1.6) => run(g, s, t => ({ cast: t < 3 ? k : null }));
const dealt = (id: string, set?: (q: ReturnType<typeof room>) => void, s = 1.8, o: Parameters<typeof room>[1] = {}) => { const q = room(['tackle', id], o); set?.(q); q.h.dealt = 0; cast(q.g, 1, s); return q.h.dealt; };

describe('시공의 미궁 2.0: 기술', () => {
  beforeAll(() => setEdition(2)); afterAll(() => setEdition(1));
  const all = () => [...new Set(HEROES.flatMap(h => h.st.flatMap(movePool)))];
  it('every move of every hero works, and what hurts hurts', () => {
    const bad: string[] = []; for (const id of all()) { const m = mmove(id)!, { g, h, foes } = room(['tackle', id], { foes: ['torkoal', 'torkoal', 'torkoal'], at: [34, 0] }); for (const f of foes) f.mem.slp = id === 'dreameater' ? g.t + 9 : 0; h.kit!.used.add(2).add(3); run(g, 5, t => ({ cast: t < 3 ? 1 : null, aim: 0.15, ad: 45 })); if (m.dmg > 0 && h.dealt <= 5) bad.push(id); if (!Number.isFinite(h.x + h.y + h.hp) || h.act || h.kit!.away ) bad.push('stuck ' + id); }
    expect(bad).toEqual([]);
  }, 60000);
  it('구멍파기 · 공중날기: out of reach while under the ground or in the air, then comes out where it stands', () => {
    for (const id of ['dig', 'fly', 'dive', 'phantomforce']) { const { g, h } = room(['tackle', id]); run(g, 0.9, t => ({ cast: t < 3 ? 1 : null })); expect(h.kit!.away, id).toBeTruthy(); expect(h.inv).toBeGreaterThan(0); expect(h.dealt).toBe(0); run(g, 1.6); expect(h.kit!.away).toBeNull(); expect(h.dealt, id).toBeGreaterThan(20); }
  });
  it('솔라빔 gathers light, and needs none in the sun', () => { const q = room(['tackle', 'solarbeam', 'sunnyday']); cast(q.g, 1, 0.6); expect(q.h.dealt).toBe(0); run(q.g, 1); expect(q.h.dealt).toBeGreaterThan(20); cast(q.g, 2, 1.5); q.h.dealt = 0; q.h.cds[1] = 0; cast(q.g, 1, 0.6); expect(q.h.dealt).toBeGreaterThan(20); });
  it('날씨 and 필드 lift their type', () => { const rain = (q: ReturnType<typeof room>) => { q.g.w2!.wx = 'rain'; q.g.w2!.wxT = 99; }; expect(dealt('surf', rain)).toBeGreaterThan(dealt('surf') * 1.2); expect(dealt('flamethrower', rain)).toBeLessThan(dealt('flamethrower') * 0.8); expect(dealt('thunderbolt', q => { q.g.w2!.fd = 'electric'; q.g.w2!.fdT = 99; })).toBeGreaterThan(dealt('thunderbolt') * 1.2); });
  it('strength by the moment: 병상첨병, 객기, 전기쇼크파... each by its own rule', () => {
    expect(dealt('hex', q => { q.f.st.brn = 2; q.f.st.brnT = 9; })).toBeGreaterThan(dealt('hex') * 1.7); expect(dealt('venoshock', q => { q.f.st.psn = 5; q.f.st.psnT = 9; })).toBeGreaterThan(dealt('venoshock') * 1.6); expect(dealt('storedpower', q => { q.h.up.def = 2; q.h.upT.def = 9; })).toBeGreaterThan(dealt('storedpower') * 2); expect(dealt('acrobatics', undefined, 1.8, { items: ['leftovers', 'widelens', 'zoomlens', 'razorclaw'] })).toBeLessThan(dealt('acrobatics') * 0.7);
    expect(dealt('dreameater')).toBeLessThan(8); expect(dealt('dreameater', q => { q.f.mem.slp = 9; })).toBeGreaterThan(20); expect(dealt('reversal', q => { q.h.hp = 30; })).toBeGreaterThan(dealt('reversal') * 2);
  });
  it('유턴 strikes and is gone; 역린 goes on striking, then is worn out; 파괴광선 wants a rest', () => {
    const a = room(['tackle', 'uturn']); cast(a.g, 1); expect(a.h.dealt).toBeGreaterThan(10); expect(a.f.x - a.h.x).toBeGreaterThan(60);
    const b = room(['tackle', 'outrage']); cast(b.g, 1, 0.5); const one = b.h.dealt; run(b.g, 1.7); expect(b.h.dealt).toBeGreaterThan(one * 1.8); expect(b.h.kit!.tired).toBeGreaterThan(b.g.t); const c = room(['tackle', 'hyperbeam']); cast(c.g, 1, 1); expect(c.h.kit!.tired).toBeGreaterThan(c.g.t);
  });
  it('잠재우기 · 혼란 · 헤롱헤롱: a small foe sleeps, a 우두머리 only nods off for a moment', () => {
    const a = room(['tackle', 'hypnosis']); a.f.rest = 0; cast(a.g, 1, 0.9); expect(a.f.mem.slp).toBeGreaterThan(a.g.t); expect(a.f.cur).toBeFalsy(); const x = a.f.x; run(a.g, 0.6); expect(Math.abs(a.f.x - x)).toBeLessThan(3);
    const b = room(['tackle', 'confuseray']); cast(b.g, 1, 0.8); expect(b.f.mem.conf).toBeGreaterThan(b.g.t); const boss = Object.keys(DEFS).find(s => DEFS[s]!.title)!, c = room(['tackle', 'hypnosis'], { foes: [boss] }); cast(c.g, 1, 0.9); expect(c.f.mem.slp! - c.f.mem.wake!).toBeLessThan(-10); expect(c.f.mem.slp).toBeLessThan(c.g.t + 1);
  });
  it('빛의장막 · 대타출동 · 버티기 · 카운터: what comes through', () => {
    const hit = (moves: string[], mv = 'flamethrower') => { const q = room(['tackle', ...moves], { hp: 400 }); if (moves[0]) cast(q.g, 1, 0.5); const hp = q.h.hp; q.h.inv = 0; q.h.guard = 0; q.g.hurt(q.h, 80, 'Fire', q.f, { mv }); return hp - q.h.hp; }, plain = hit([]);
    expect(hit(['lightscreen'])).toBeLessThan(plain * 0.75); expect(hit(['reflect'])).toBeCloseTo(plain, 0); expect(hit(['reflect'], 'firepunch')).toBeLessThan(plain * 0.75); expect(hit(['substitute'])).toBe(0);
    const e = room(['tackle', 'endure'], { hp: 30 }); cast(e.g, 1, 0.5); e.h.inv = 0; e.h.guard = 0; e.g.hurt(e.h, 400, 'Fire', e.f); expect(e.h.hp).toBe(1); const c = room(['tackle', 'counter']); cast(c.g, 1, 0.4); c.h.inv = 0; c.h.guard = 0; c.h.dealt = 0; c.g.hurt(c.h, 40, 'Fire', c.f); expect(c.h.dealt).toBeGreaterThan(40);
  });
  it('스텔스록 hits whoever comes in; 압정뿌리기 whoever steps on it; 멸망의노래 is the end of a small foe', () => {
    const a = room(['tackle', 'stealthrock']); cast(a.g, 1, 1); const n = a.g.spawn('paras', '', 600, 400, 0); n.hp = n.max = 500; n.rest = 99; run(a.g, 0.3); expect(n.hp).toBeLessThan(500); const b = room(['tackle', 'spikes']); cast(b.g, 1, 3); expect(b.h.dealt).toBeGreaterThan(8); const c = room(['tackle', 'perishsong']); cast(c.g, 1, 8); expect(c.f.hp).toBeGreaterThan(0); run(c.g, 4); expect(c.f.hp).toBeLessThanOrEqual(0);
  });
  it('every move says in words what it does beside its numbers', () => { for (const id of all()) for (const l of moreKo(mmove(id)!)) { expect(l, id).not.toMatch(/undefined|NaN|때리고.*때리고/); expect(l.length, id + l).toBeLessThan(60); } });
  it('two players: the guest sees the weather and whoever is under the ground, and its own moves strike on the host', () => {
    const lag = 5, toG: { at: number; m: string }[] = [], toH: { at: number; m: string }[] = []; let n = 0; const host = new Host(newRun(31, ['charmander', 'squirtle'], 0), m => toG.push({ at: n + lag, m: JSON.stringify(m) })), guest = new Guest(m => toH.push({ at: n + lag, m: JSON.stringify(m) })); let hid = 0, wet = 0, tk = 0; const set = (h: Hero, m: string[]) => { h.b.moves = [h.b.moves[0]!, m[0]!, m[1]!, m[2]!]; };
    for (; n < 60 * 14; n++) { while (toG[0] && toG[0].at <= n) guest.hear(JSON.parse(toG.shift()!.m) as HostMsg); while (toH[0] && toH[0].at <= n) host.hear(JSON.parse(toH.shift()!.m) as GuestMsg); if (!guest.on) { host.step({ mx: 0, my: 0 }); host.drain(); continue; }
      for (const g of [host.g, guest.g]) { set(g.heroes[0]!, ['dig', 'raindance', 'tackle']); set(g.heroes[1]!, ['fly', 'outrage', 'doublehit']); for (const q of g.heroes) q.hp = q.max; } const go = (g: World, i: number): Input => { const h = g.heroes[i]!, f = g.foes[0], a = f ? Math.atan2(f.y - h.y, f.x - h.x) : 0, d = f ? Math.hypot(f.x - h.x, f.y - h.y) : 0; return { mx: d > 30 ? Math.cos(a) : 0, my: d > 30 ? Math.sin(a) : 0, aim: a, ad: d, cast: [1, 2, 3][Math.floor(n / 70) % 3]! }; };
      host.step(go(host.g, 0)); guest.step(go(guest.g, 1)); if (guest.g.heroes[0]!.kit!.away) hid++; if (guest.g.w2!.wx === 'rain' && guest.g.w2!.wxT > guest.g.t) wet++; tk = Math.max(tk, host.g.heroes[1]!.dealt); host.drain(); guest.drain(); }
    expect(hid).toBeGreaterThan(10); expect(wet).toBeGreaterThan(30); expect(tk).toBeGreaterThan(30);
  });
  it('a run plays to its end', () => { const r = playRun(4242, ['riolu'], 0, CAREFUL); expect(r.time).toBeGreaterThan(20); void Bot; }, 60000);
  it.runIf(env.MAZE2BAL)('balance', () => { const N = Number(env.N ?? 6), off = Number(env.OFF ?? 0), k = env.CASUAL ? CASUAL : CAREFUL; let far = 0; for (let i = 0; i < N; i++) { const s = 500 + (off + i) * 7, r = playRun(s, [HEROES[(off + i) % HEROES.length]!.id], 0, k); far += r.zone * 7 + r.step; console.log(s, r.line, r.zone, r.step, r.won, r.time.toFixed(0)); } console.log('mean depth', far / N); }, 600000);
});
