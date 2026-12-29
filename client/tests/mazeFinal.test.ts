// 시공의 미궁's 최종 보스: every 전설급 boss of the boss fights as the last room of a run (game/games/maze/final.ts).
// MAZEFINAL=1 [SP=a,b|all] [N=4] [CASUAL=1] [ASC=0] [DUO=1] ... -t measure   = wins, time and damage taken by boss
// MAZEFTUNE=<out.json> [SP=..] [N=5] [ROUNDS=3] ... -t tune                  = the [HP, damage] factor of each boss (finaltune.json)
import { describe, expect, it } from 'vitest';
import { Bot, CAREFUL, CASUAL, fight, playRun } from '../src/game/games/maze/bot';
import { HEROES } from '../src/game/games/maze/boons';
import { World, newHero } from '../src/game/games/maze/engine';
import { FINAL_TIERS, finalOf, finalTier, finalTune, loadFinals, setFinalTune } from '../src/game/games/maze/final';
import { RUN_ZONES } from '../src/game/games/maze/foes';
import { roomOf, dist } from '../src/game/games/maze/rooms';
import { buildOf, cleanRun, clearRoom, defsOf, finalIn, goOn, optsOf, roomPay, STEPS, type Run } from '../src/game/games/maze/run';
import { LEGEND_BOSSES } from '../src/game/legend/list';
import { Session } from '../src/game/games/maze/session';
import { Guest, Host, type GuestMsg, type HostMsg } from '../src/game/games/maze/net';
import { Dex } from '../src/game/dex';

const env = (k: string) => (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env[k];
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** A run as it stands after the last zone's 우두머리, played up to there by a careful bot (so the heroes have what a run gives). */
function atBoss(seed: number, lines: string[], asc = 0): Run | null {
  let out: Run | null = null;
  playRun(seed, lines, asc, CAREFUL, (r, _g, won) => { if (won && r.gate.kind === 'boss' && r.zone === RUN_ZONES - 1 && r.step === STEPS - 1 && !out) out = copy(r); });
  return out;
}
/** From there into the last room, against `sp`. */
function enter(base: Run, sp: string): Run { const r = copy(base); clearRoom(r); for (const p of r.ps) { p.offers = []; p.ready = true; } const m = goOn(r, 0); if (!m?.final) throw new Error('no final room'); r.room = `final:${sp}`; return r; }
function bases(n: number, asc = 0, duo = false): Run[] { const l: Run[] = []; for (let s = 0; l.length < n && s < n * 6; s++) { const a = HEROES[(s * 5) % HEROES.length]!.id, b = atBoss(3000 + s * 7, duo ? [a, HEROES[(s * 5 + 3) % HEROES.length]!.id] : [a], asc); if (b) l.push(b); } return l; }
interface Got { wins: number; n: number; t: number; hurt: number }
function measure(sp: string, B: Run[], skill = CAREFUL): Got { let wins = 0, t = 0, hurt = 0; for (const [n, base] of B.entries()) { const r = enter(base, sp), { g, won } = fight(r, r.ps.map((_p, i) => new Bot(77 + n * 3 + i, skill))); if (won) wins++; t += g.t; hurt += Math.max(...g.heroes.map(h => h.took / h.max)); } return { wins, n: B.length, t: t / B.length, hurt: hurt / B.length }; }

describe('시공의 미궁: 최종 보스', () => {
  it('every 전설급 boss is in exactly one group, and the difficulty decides the groups', () => {
    const all = FINAL_TIERS.flat(); expect(all.length).toBe(LEGEND_BOSSES.length); expect(new Set(all).size).toBe(all.length); for (const sp of LEGEND_BOSSES) expect(all, sp).toContain(sp);
    for (const sp of FINAL_TIERS[2]!) expect(Dex.species.get(sp).tags, sp).toContain('Restricted Legendary'); for (const sp of FINAL_TIERS[1]!) expect(Dex.species.get(sp).tags, sp).toContain('Mythical');
    for (let asc = 0; asc <= 5; asc++) { const seen = new Set<number>(); for (let id = 1; id < 400; id++) seen.add(finalTier(finalOf(id, asc))); expect([...seen].sort().join(), `난이도 ${asc}`).toBe(asc >= 4 ? '0,1,2' : asc >= 2 ? '0,1' : '0'); }
    expect(finalOf(77, 0)).toBe(finalOf(77, 0));
  });
  it('the last room is a ground of its own, with the boss fights\' middle as its middle', () => {
    const room = roomOf('final:mewtwo'); expect(room.final).toBe('mewtwo'); expect(dist(room.walk, 0, 0)).toBeGreaterThan(100); expect(dist(room.walk, 300, 0)).toBeLessThan(0); expect(dist(room.walk, 0, 200)).toBeLessThan(0); expect(dist(room.walk, 0, 150)).toBeGreaterThan(0);
    expect(Math.abs(dist(room.walk, 250, 0))).toBeLessThan(12); expect(room.doors.length).toBe(0);
  });
  it('a run: the last 우두머리, the door to the end, the 최종 보스, won', async () => {
    await loadFinals(); let base: Run | null = null; for (let s = 3000; !base && s < 3008; s++) base = atBoss(s, ['bulbasaur']); /* a bot's run may end before the last 우두머리 */ expect(base).toBeTruthy(); const r = copy(base!); clearRoom(r);
    expect(r.gates.length).toBe(1); expect(r.gates[0]!.kind).toBe('final'); for (const p of r.ps) { p.offers = []; p.ready = true; }
    const hp = r.ps[0]!.hp, m = goOn(r, 0)!; expect(m.final).toBe(finalIn(r)); expect(r.gate.kind).toBe('final'); expect(r.room).toBe(`final:${finalOf(r.id, r.asc)}`); expect(r.ps[0]!.hp).toBeGreaterThanOrEqual(hp); expect(r.state).toBe('room');
    const o = optsOf(r); expect(o.final).toBe(m.final); expect(o.waves).toEqual([[[m.final]]]); expect(defsOf(r)[m.final!]!.title).toBeTruthy(); expect(roomPay(r)).toBeGreaterThan(1000);
    // kept and read back: the same room; a room that is no boss is refused
    const kept = cleanRun(copy(r)); expect(kept?.room).toBe(r.room); const bad = copy(r); bad.room = 'final:pikachu'; expect(cleanRun(bad)).toBeNull(); const odd = copy(r); odd.gate = { kind: 'fight' }; expect(cleanRun(odd)).toBeNull();
    // as the game itself runs it (session.ts): the boss falls, the room pays, and the run is won without another door
    const s = new Session(copy(r)), bot = new Bot(5, CAREFUL), got: string[] = []; let pay = 0, movedWon = false; for (let n = 0; n < 60 * 420 && s.r.state === 'room'; n++) { s.step([bot.play(s.g, s.g.heroes[0]!)]); for (const e of s.drain()) { got.push(e.k); if (e.k === 'cleared') pay = e.pay; if (e.k === 'moved' && e.m.won) movedWon = true; } }
    expect(s.g.final).toBeTruthy(); expect(s.r.state).toBe('won'); expect(pay).toBe(roomPay(r)); expect(movedWon).toBe(true); expect(s.g.spots.filter(q => q.k === 'door' || q.k === 'prize').length).toBe(0);
    const { g, won } = fight(r, [new Bot(5, CAREFUL)]); expect(g.final).toBeTruthy(); expect(won).toBe(true); clearRoom(r); expect(r.gates.length).toBe(0); goOn(r, 0); expect(r.state).toBe('won');
  }, 120_000);
  it('all of them fight a while without an error, in their own ground, and their attacks have real numbers', async () => {
    await loadFinals(); const base = atBoss(3000, ['squirtle'])!; expect(base).toBeTruthy();
    for (const sp of LEGEND_BOSSES) {
      const r = enter(base, sp), o = optsOf(r), g = new World(r.room, r.ps.map((p, i) => newHero(i, buildOf(r, i), p.max, p.max)), o), bot = new Bot(9, CAREFUL); let cast = 0, hazards = 0;
      for (let n = 0; n < 60 * 24 && g.phase !== 'lost' && g.phase !== 'open'; n++) { g.heroes[0]!.hp = Math.max(g.heroes[0]!.hp, 40); g.step([bot.play(g, g.heroes[0]!)]); for (const e of g.ev) { if (e.k === 'foecast') cast++; if (e.k === 'live') hazards++; }
        for (const z of g.haz) { for (const v of [z.x, z.y, z.t, z.tell, z.live, z.dmg]) if (!Number.isFinite(v)) throw new Error(`${sp}: ${z.move} has a number that is none`); }
        const h = g.heroes[0]!, A = g.arena; if (A && (h.x / (A.rx + 2)) ** 2 + (h.y / (A.ry + 2)) ** 2 > 1.001) throw new Error(`${sp}: the hero stands outside the ground (${h.x.toFixed(0)}, ${h.y.toFixed(0)})`); }
      expect(g.final, sp).toBeTruthy(); expect(g.arena?.sp, sp).toBe(sp); expect(cast, `${sp} attacked`).toBeGreaterThan(2); expect(hazards, sp).toBeGreaterThan(2); const B = g.foes.find(f => f.d.title)!; expect(B, sp).toBeTruthy(); expect(B.hp, `${sp} can be hurt`).toBeLessThan(B.max);
    }
  }, 300_000);
  it('two players: the guest has the same ground, boss, things, copies and attacks, and judges its own hits', async () => {
    await loadFinals(); const base = atBoss(Number(process.env.FSEED ?? 3003), ['charmander', 'squirtle'])!; /* the run before the boss decides the build, so who shows copies within the minute hangs on the seed: 3003 since the nine zones */ expect(base).toBeTruthy(); const seen = new Set<string>();
    for (const sp of ['mew', 'celebi', 'kyogre', 'registeel', 'darkrai']) {
      const r = enter(base, sp), lag = 4, toG: { at: number; m: string }[] = [], toH: { at: number; m: string }[] = []; let n = 0; const host = new Host(r, m => toG.push({ at: n + lag, m: JSON.stringify(m) })), guest = new Guest(m => toH.push({ at: n + lag, m: JSON.stringify(m) })), bots = [new Bot(1, CAREFUL), new Bot(2, CAREFUL)];
      let both = 0, same = 0, far = 0, hurt = 0, bytes = 0, stood = 0, since: number | undefined;
      for (; n < 60 * 60 && host.g.phase !== 'lost' && host.g.phase !== 'open'; n++) {
        while (toG[0] && toG[0].at <= n) { const q = toG.shift()!; bytes += q.m.length; guest.hear(JSON.parse(q.m) as HostMsg); } while (toH[0] && toH[0].at <= n) host.hear(JSON.parse(toH.shift()!.m) as GuestMsg);
        for (const h of host.g.heroes) h.hp = Math.max(h.hp, h.max * 0.6); const B = host.g.foes.find(f => f.d.title); if (B && n === 60 * 10) B.hp = Math.min(B.hp, B.max * 0.6); if (B && n === 60 * 26) B.hp = Math.min(B.hp, B.max * 0.3); if (B) B.hp = Math.max(B.hp, B.max * 0.04);
        host.step(bots[0]!.play(host.g, host.g.heroes[0]!)); if (guest.on) { const t0 = guest.g.hurts.length; guest.step(bots[1]!.play(guest.g, guest.g.heroes[1]!)); hurt += Math.max(0, guest.g.hurts.length - t0); } host.drain(); guest.drain();
        if (!guest.on || guest.roomNo !== host.roomNo || n % 6) continue; const A = host.g.arena, Ag = guest.g.arena; if (!A) continue; if ((since ??= n) + 40 > n) continue; /* the first snapshots are on their way */ expect(Ag, `${sp}: the guest knows the ground`).toBeTruthy(); expect(Ag!.sp).toBe(sp);
        const Bg = guest.g.foes.find(f => f.d.title); expect(Bg, `${sp}: the guest sees the boss`).toBeTruthy(); if (A.things.length) seen.add('things'); if (A.clones.length) seen.add('clones'); if (A.dark) seen.add('dark'); if (A.ward) seen.add('ward'); if (A.water) seen.add('water'); if (A.hid) seen.add('hid');
        for (const [id] of [...Ag!.things, ...Ag!.clones]) { const f = guest.g.foes.find(q => q.id === id); if (f) { stood++; expect(f.d.title, `${sp}: what stands about is no second boss`).toBeFalsy(); expect(f.d.acts.length).toBe(0); } }
        for (const z of host.g.haz) if (z.fin && z.t > 0.3 && z.t < z.tell + z.live - 0.3) { both++; const q = guest.g.haz.find(o => o.id === z.id); if (q) { same++; if (Math.hypot(q.x - z.x, q.y - z.y) > 45) far++; expect(q.ext, 'the guest moves its copy itself').toBeFalsy(); expect(q.fin).toBe(true); } }
      }
      expect(both, `${sp}: attacks seen`).toBeGreaterThan(40); expect(same / both, `${sp}: the guest has the host's attacks`).toBeGreaterThan(0.9); expect(far / same, `${sp}: and where the host has them`).toBeLessThan(0.08); expect(bytes / (n / 60), `${sp}: bytes a second`).toBeLessThan(90000); void hurt; void stood;
    }
    for (const k of ['things', 'clones', 'dark', 'ward', 'water', 'hid']) expect([...seen], k).toContain(k);
  }, 300_000);
  it('nothing breaks off a 최종 보스: its attacks stay on the ground, for a guest too (왕의징표석 used to take them away)', async () => {
    await loadFinals(); const r = enter(atBoss(3000, ['squirtle'])!, 'kyogre'), g = new World(r.room, r.ps.map((p, i) => newHero(i, buildOf(r, i), p.max, p.max)), optsOf(r)), bot = new Bot(9, CAREFUL); let n = 0;
    while (!g.haz.some(z => z.fin && z.own < 0 && z.src === g.foes.find(f => f.d.title)?.id) && n++ < 60 * 40) { g.heroes[0]!.hp = g.heroes[0]!.max; g.step([bot.play(g, g.heroes[0]!)]); }
    const B = g.foes.find(f => f.d.title)!, k = g.haz.length; expect(k).toBeGreaterThan(0); (g as unknown as { breakOff(f: typeof B, s: number): void }).breakOff(B, 0.8); expect(g.haz.length).toBe(k); expect(B.stun).toBe(0);
  });
  it('each boss has its measured factors', () => { for (const sp of LEGEND_BOSSES) { const [h, p] = finalTune(sp); expect(h, sp).toBeGreaterThan(0.3); expect(h, sp).toBeLessThan(3); expect(p, sp).toBeGreaterThan(0.25); expect(p, sp).toBeLessThan(3); } });

  it.skipIf(!env('MAZEFINAL'))('measure', async () => {
    await loadFinals(); const list = (env('SP') ?? 'all').split(',').filter(Boolean), sps = list[0] === 'all' ? LEGEND_BOSSES : list, B = bases(Number(env('N') ?? 4), Number(env('ASC') ?? 0), !!env('DUO')), skill = env('CASUAL') ? CASUAL : CAREFUL;
    console.log('bases', B.map(b => b.ps.map(p => `${p.sp} ${p.hp}/${p.max}`).join('+')).join(', ')); let W = 0, N = 0, T = 0, H = 0; const rows: string[] = [];
    for (const sp of sps) { const q = measure(sp, B, skill); W += q.wins; N += q.n; T += q.t; H += q.hurt; rows.push(`${sp.padEnd(20)} win ${q.wins}/${q.n} t ${q.t.toFixed(0)}s hurt ${(q.hurt * 100).toFixed(0)}%`); }
    console.log(rows.join('\n')); console.log(`ALL win ${W}/${N} (${(W / N * 100).toFixed(0)}%) t ${(T / sps.length).toFixed(0)}s hurt ${(H / sps.length * 100).toFixed(0)}%`);
  }, 6_000_000);
  it.skipIf(!env('MAZEFTUNE'))('tune', async () => {
    await loadFinals(); const fs = await import('node:fs'), out = env('MAZEFTUNE')!, list = (env('SP') ?? 'all').split(',').filter(Boolean), sps = list[0] === 'all' ? LEGEND_BOSSES : list, B = bases(Number(env('N') ?? 5)), rounds = Number(env('ROUNDS') ?? 3), T0 = Number(env('T') ?? 95), H0 = Number(env('H') ?? 0.42);
    const res: Record<string, [number, number]> = {}, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    for (const sp of sps) { let k: [number, number] = [...finalTune(sp)], last = '';
      for (let n = 0; n < rounds; n++) { setFinalTune(sp, k); const q = measure(sp, B); last = `t ${q.t.toFixed(0)}s hurt ${(q.hurt * 100).toFixed(0)}% win ${q.wins}/${q.n}`; if (n === rounds - 1) break; const lost = q.wins < q.n; k = [clamp(k[0] * clamp(T0 / q.t, 0.6, 1.6) ** 0.9, 0.35, 2.6), clamp(k[1] * clamp(H0 / Math.max(0.05, q.hurt), 0.55, 1.7) ** (lost ? 1 : 0.8), 0.28, 1)]; k = [Math.round(k[0] * 100) / 100, Math.round(k[1] * 100) / 100]; }
      res[sp] = finalTune(sp); console.log(sp.padEnd(20), JSON.stringify(res[sp]), last); fs.writeFileSync(out, JSON.stringify(res)); }
  }, 6_000_000);
});
