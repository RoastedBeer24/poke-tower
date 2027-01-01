// 레이드 (game/raid): four trainers against one boss, played by bots. RAIDTUNE=<file> [PART=i/n] [SP=a,b] [N=8] = finds every boss's [HP, strength]; RAIDBAL=1 [N=12] [SP=..] prints how raids go.
import { appendFileSync, writeFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { BACK_CUT, BACK_HP, BACK_MORE, BACK_T, CHARGE_T, HELP_K, LEFT_ATK, LEFT_CHARGE, LIMIT, Raid, RAID_TUNE, REST_TO, WIDER } from '../src/game/raid/fight';
import { deedOf } from '../src/game/raid/score';
import { botRaid, botTeam, fillSeats, MATE } from '../src/game/raid/bots';
import { HAND_MADE, raidBoss, RAID_KINDS } from '../src/game/raid/bosses';
import { modeOf, SECOND_KINDS } from '../src/game/raid/second';
import { COMMON_KINDS, starsOf } from '../src/game/raid/stars';
import { Fight, TUNE } from '../src/game/legend/engine';
import { LEGEND_BOSSES } from '../src/game/legend/list';
import { botInput, CAREFUL, CASUAL, type BotSkill } from '../src/game/legend/bot';
import { Dex, species } from '../src/game/dex';
import { wildMon } from '../src/game/catch';
import { Rng } from '../src/game/rng';

const raid = (sp: string, seed: number, hard = starsOf(sp) >= 5) => new Raid(raidBoss(sp), fillSeats([], sp, seed + 1), wildMon(`r${seed}`, sp, false), seed + 3, hard);
const team = botTeam(new Rng(3), 'snorlax', new Set());
const play = (g: Raid, me: BotSkill, seed: number, max?: number) => { const r = new Rng(seed + 100); return botRaid(g, [me, MATE, MATE, MATE], () => r.next(), max); };
const ONLY = process.env.SP ? process.env.SP.split(',') : null, SOME = ONLY ?? [...RAID_KINDS.filter((_, i) => i % 41 === 7), ...SECOND_KINDS.filter((_, i) => i % 13 === 5)], mine = () => { const [i, n] = (process.env.PART ?? '0/1').split('/').map(Number); return (ONLY ?? [...RAID_KINDS, ...SECOND_KINDS]).filter((_, k) => k % n! === i); };
describe('레이드', () => {
  it.each(SOME)('%s: a raid ends, is the same each time, and nobody leaves the ground', sp => {
    const run = () => { const g = raid(sp, 2), r = new Rng(7); let most = 0; botRaid(g, [CASUAL, MATE, MATE, MATE], () => r.next(), 600, f => { most = Math.max(most, f.haz.length); for (const c of f.crew) { const [x, y] = f.clip(c.hero.x, c.hero.y); expect(Math.hypot(x - c.hero.x, y - c.hero.y)).toBeLessThan(0.6); } expect(Number.isFinite(f.boss.hp + f.boss.x)).toBe(true); }); return [g.over, g.t, g.boss.hp, g.shells, most, ...g.crew.map(c => c.dealt)] as const; };
    const a = run(); expect(a[0]).not.toBeNull(); expect(a[1]).toBeLessThanOrEqual(LIMIT + 1); expect(a[4]).toBeLessThan(260); expect(run()).toEqual(a);
  }, 60000);
  // RAIDALL=1 [PART=i/n]: every one that is no 전설급 (those have legend.test.ts), else a few and all the hand-made ones of one group
  it('every attack can be got through unhurt, with moves that are real ones', () => {
    const l = ONLY ?? (process.env.RAIDALL ? mine().filter(sp => !LEGEND_BOSSES.includes(sp)) : [...HAND_MADE.filter((_, i) => i % 6 === 1), ...COMMON_KINDS.filter((_, i) => i % 61 === 9), ...SECOND_KINDS.filter((_, i) => i % 9 === 4)]), bad: string[] = [];
    for (const sp of l) {
      const d = raidBoss(sp), wide = { ...d, rx: d.rx * WIDER, ry: d.ry * WIDER }; expect(d.acts.length, sp).toBeGreaterThan(3); for (const f of d.forms) expect(species(f).exists, f).toBe(true); expect(d.acts.filter(a => a.big)).toHaveLength(1); expect(new Set(d.acts.map(a => a.id)).size, sp).toBe(d.acts.length);
      for (const a of d.acts) { expect(Dex.moves.get(a.move).exists, `${sp} ${a.move}`).toBe(true); const ph = a.phases[a.phases.length - 1]!; let least = Infinity, look = '';
        for (let k = 1; k <= 8 && least > 0; k++) { const g = new Fight(wide, team, wildMon('x1', sp, false), k), r = new Rng(k); g.intro = 0; if (modeOf(sp) === 'gmax') g.boss.y = 6 - wide.ry; g.boss.phase = ph; g.boss.form = d.forms[ph]!; g.boss.hp = 0.3; for (const m of g.team) m.moves = []; g.start(a); const mem = { mx: 0, my: 0, until: 0 }; for (let i = 0; i < 60 * 12 && !g.over; i++) { g.boss.rest = 9; const n = botInput(g, { react: 0.12, slip: 0 }, () => r.next(), mem); n.heal = false; g.step(n); for (const z of g.haz) if (z.hit.has('hero')) look = z.look; } least = Math.min(least, 100 - g.hero.hp); }
        if (least > 0) bad.push(`${sp} ${a.id} ${look} ${least.toFixed(0)}`); }
    }
    expect(bad).toEqual([]);
  }, 900000);
  it('whoever rises into the air for an attack is down again after it (메가한카리아스Z stayed out of reach for the whole raid)', () => {
    const bad: string[] = []; for (const sp of [...SECOND_KINDS, ...HAND_MADE]) { const d = raidBoss(sp); for (const a of d.acts) { const g = new Fight(d, team, wildMon('x1', sp, false), 3); g.intro = 0; g.boss.phase = a.phases.at(-1)!; g.boss.hp = 0.3; for (const m of g.team) m.moves = []; g.start(a); for (let i = 0; i < 60 * 25 && g.cur; i++) { g.hero.hp = 100; g.step({ mx: 0, my: 0 }); } if (g.cur || g.boss.airTo) bad.push(`${sp} ${a.id}`); } } expect(bad).toEqual([]);
  }, 120000);
  it('a fallen trainer is up again by themselves; who has no Pokemon left only looks on', () => {
    const g = raid('groudon', 1); g.intro = 0; g.w = 1; g.crew[1]!.hero.hp = 0; const inp = () => g.crew.map(() => ({ mx: 0, my: 0 })); g.stepAll(inp()); expect(g.crew[1]!.down).toBeGreaterThan(19); expect(g.over).toBeNull();
    g.boss.rest = 999; for (let i = 0; i < 60 * 21; i++) { g.boss.rest = 999; g.haz = []; g.stepAll(inp()); } expect(g.crew[1]!.down).toBe(0); expect(g.crew[1]!.hero.hp).toBe(60);
    const c = g.crew[2]!; for (const a of c.team) a.hp = 0; c.out = true; const x = c.hero.x; for (let i = 0; i < 60; i++) { g.boss.rest = 999; g.stepAll(g.crew.map(() => ({ mx: 1, my: 0 }))); } expect(c.hero.x).toBe(x); expect(g.up4()).not.toContain(2);
    expect(g.crew.every(q => q.heals === 0)).toBe(true);
  });
  const still = (g: Raid, s: number, act?: (i: number) => object) => { for (let i = 0; i < 60 * s; i++) { g.boss.rest = 999; g.haz = []; g.stepAll(g.crew.map((_, k) => ({ mx: 0, my: 0, ...(i === 0 ? act?.(k) : {}) }))); } };
  it('Pokemon rest in their balls, but not for ever and never the fallen ones', () => {
    const g = raid('groudon', 1); g.intro = 0; const c = g.crew[0]!; c.team[0]!.hp = 0.3; c.team[1]!.hp = 0.3; c.team[2]!.hp = 0; still(g, 10); expect(c.team[0]!.hp).toBeCloseTo(0.3); expect(c.team[1]!.hp).toBeCloseTo(0.4, 2); still(g, 30); expect(c.team[1]!.hp).toBe(REST_TO); expect(c.team[2]!.hp).toBe(0);
  });
  it('with all three fallen one gets up again, later each time, sooner by a healing cheer; the raid is lost only with nobody left at one moment', () => {
    const g = raid('groudon', 1); g.intro = 0; const fall = (k: number) => { const c = g.crew[k]!; g.w = k; for (const a of c.team) a.hp = 0; (g as unknown as { faint: (a: unknown) => void }).faint(g.mon); g.w = 0; };
    fall(1); const c = g.crew[1]!; expect(c.out).toBe(true); expect(c.wait).toBe(BACK_T); c.hero.hp = 10; still(g, BACK_T - 1); expect(c.out).toBe(true); expect(g.over).toBeNull(); still(g, 1.2);
    expect(c.out).toBe(false); expect(c.team.filter(a => a.hp > 0)).toHaveLength(1); expect(c.team[c.act]!.hp).toBeCloseTo(BACK_HP); expect(c.team.filter(a => a.out)).toHaveLength(1); expect(c.hero.hp).toBeGreaterThanOrEqual(60);
    fall(1); expect(c.wait).toBe(BACK_T + BACK_MORE); g.crew[2]!.charge = 1; still(g, 0.1, k => (k === 2 ? { cheer: 2 } : {})); expect(c.wait).toBeCloseTo(BACK_T + BACK_MORE - BACK_CUT - 0.1, 1); expect(g.crew[2]!.helped).toBeGreaterThan(0);
    for (const k of [0, 2, 3]) fall(k); still(g, 0.1); expect(g.over).toBe('lose');
  });
  it('a shell at two thirds and at one third takes the blows first and leaves the boss open', () => {
    const g = raid('groudon', 1); g.intro = 0; const inp = () => g.crew.map(() => ({ mx: 0, my: 0 })); g.boss.hp = 0.66; g.stepAll(inp()); expect(g.shell).toBe(1); expect(g.boss.phase).toBe(1);
    const hp = g.boss.hp; let opened = false; for (let i = 0; i < 60 * 120 && !opened; i++) { g.boss.rest = 9; g.haz = []; g.stepAll(g.crew.map((_, k) => ({ mx: 0, my: 0, order: (i + k) % 4 }))); if (g.shell <= 0) opened = true; else expect(g.boss.hp).toBeGreaterThan(hp - 0.02); } expect(opened).toBe(true); expect(g.boss.exposed).toBeGreaterThan(3);
  });
  it('a cheer is charged: stronger, safer, and strength for the trainers and the Pokemon that are out', () => {
    const g = raid('groudon', 1); g.intro = 0; g.boss.rest = 999; g.crew[0]!.hero.hp = 20; g.crew[3]!.team[0]!.hp = 0.4; const say = (k: number, c: number) => g.stepAll(g.crew.map((_, i) => ({ mx: 0, my: 0, ...(i === k ? { cheer: c } : {}) })));
    say(1, 0); expect(g.atkT).toBe(0); expect(g.crew[1]!.calls).toBe(0); for (const c of g.crew) c.charge = 1;
    say(1, 0); expect(g.atkT).toBeGreaterThan(14); say(2, 1); expect(g.defT).toBeGreaterThan(14); say(3, 2); expect(g.crew[0]!.hero.hp).toBe(65); expect(g.crew[3]!.team[0]!.hp).toBeCloseTo(0.65); expect(g.crew[1]!.calls).toBe(1); expect(g.crew[1]!.charge).toBeLessThan(0.01);
    say(1, 0); expect(g.crew[1]!.calls).toBe(1);
  });
  it('the fewer are left the faster it charges and the harder they hit; whoever is out or down can still cheer', () => {
    const g = raid('groudon', 1); g.intro = 0; const idle = () => g.crew.map(() => ({ mx: 0, my: 0 })), wait = (s: number) => { for (let i = 0; i < 60 * s; i++) { g.boss.rest = 999; g.haz = []; g.stepAll(idle()); } }; for (const c of g.crew) c.charge = 0;
    wait(CHARGE_T / 4); expect(g.crew[0]!.charge).toBeCloseTo(0.25, 2); for (const c of g.crew.slice(1)) { for (const a of c.team) a.hp = 0; c.out = true; c.charge = 0; } g.crew[0]!.charge = 0; expect(g.left).toBe(1); wait(CHARGE_T / 6); expect(g.crew[0]!.charge).toBeCloseTo(LEFT_CHARGE[1]! / 6, 2); expect(g.crew[2]!.charge).toBeGreaterThan(0.1);
    g.crew[2]!.charge = 1; g.stepAll(g.crew.map((_, i) => ({ mx: 0, my: 0, ...(i === 2 ? { cheer: 0 } : {}) }))); expect(g.atkT).toBeGreaterThan(14); expect(LEFT_ATK[1]).toBeGreaterThan(LEFT_ATK[2]!);
  });
  it('somebody at the side of a fallen trainer has them up sooner', () => {
    const up = (help: boolean) => { const g = raid('groudon', 1); g.intro = 0; g.boss.rest = 999; for (const [i, c] of g.crew.entries()) if (i > 1) { c.hero.x = -150; c.hero.y = 0; } const [a, b] = g.crew; b!.hero.x = help ? a!.hero.x + 12 : 150; b!.hero.y = a!.hero.y; a!.hero.hp = 0; let t = 0; while ((t === 0 || a!.down > 0) && t < 60 * 40) { g.boss.rest = 999; g.haz = []; g.stepAll(g.crew.map(() => ({ mx: 0, my: 0 }))); t++; } return t / 60; };
    expect(up(false)).toBeCloseTo(20, 0); expect(up(true)).toBeCloseTo(20 / HELP_K, 0);
  });
  it('the score gives 6 to 12 balls, the share of the damage one to two times the odds', () => {
    for (let s = 0; s < 4; s++) { const g = play(raid('articuno', s), CAREFUL, s); let all = 0; for (const c of g.crew) { const d = deedOf(g, c); expect(d.balls).toBeGreaterThanOrEqual(6); expect(d.balls).toBeLessThanOrEqual(12); expect(d.luck).toBeGreaterThanOrEqual(1); expect(d.luck).toBeLessThanOrEqual(2); expect(d.score).toBeLessThanOrEqual(100); expect(d.parts.reduce((a, p) => a + p[1], 0)).toBe(d.score); all += d.dmg; } expect(all).toBeCloseTo(1, 5); }
  });
  it('the bots bring three different Pokemon that can hurt the boss', () => {
    for (const sp of ['groudon', 'gengar', 'zacian']) { const l = fillSeats([], sp, 5); expect(l).toHaveLength(4); expect(new Set(l.map(q => q.name)).size).toBe(4); expect(new Set(l.flatMap(q => q.team.map(m => species(m.species).num))).size).toBe(12); }
    expect(botTeam(new Rng(1), 'groudon', new Set())).toHaveLength(3);
  });
  // hard ones (5 stars and up): five stars about two in three, six a little over half, seven a little under (owner's call, 2027-01-01, with the healing); the others four in five. Three minutes or a little more.
  it.runIf(process.env.RAIDTUNE)('tune', () => {
    // FINE=1 = small steps from the numbers there are: some bosses go from always won to never won within a third more strength
    const [UP, DN] = process.env.FINE ? [1.15, 0.88] : [1.6, 0.7], N0 = Number(process.env.N ?? 8), out: Record<string, number[]> = {}, file = process.env.RAIDTUNE!;
    for (const sp of mine()) {
      const st = starsOf(sp), hard = st >= 5, N = hard ? N0 : Math.max(6, Math.round(N0 * 0.3) * 2), goal = st === 7 ? 0.48 : st === 6 ? 0.58 : hard ? 0.68 : 0.84; const own = !LEGEND_BOSSES.includes(sp); let hp = RAID_TUNE[sp]?.[0] ?? (own ? 9 : 4.6), pw = RAID_TUNE[sp]?.[1] ?? (own ? 3 : 1.6), lo = 0.35, hi = 60, best = { e: 9, hp, pw, w: 0, t: 0 };
      for (let k = 0; k < (hard ? 7 : 5); k++) {
        let w = 0, t = 0, end = 0, left = 0, n = 0; for (let s = 0; s < N; s++, n++) { if (s === N / 2 && (Math.abs(w / s - goal) > 0.3 || end / s / Math.max(0.2, 1 - left / s) > 300)) break; /* plainly off: no need to see the other half */ const g = raid(sp, s, hard); g.hpk *= hp / (RAID_TUNE[sp]?.[0] ?? 2.6); g.setPow((TUNE[sp]?.[1] ?? 1) * pw); play(g, s % 2 ? CAREFUL : CASUAL, s); if (g.over === 'win') { w++; t += g.t; } else left += g.boss.hp; end += g.t; }
        // how long the whole fight would have been: a lost one is worked out from what was left
        const T = end / n / Math.max(0.2, 1 - left / n), e = w / n - goal, off = Math.abs(e) + Math.abs(Math.log(T / 195)) * 0.5; if (off < best.e) best = { e: off, hp, pw, w: w / n, t: t / Math.max(1, w) };
        if ((Math.abs(e) <= 0.13 || !hard && e > 0 && pw > 5) && T > 145 && T < 245) break;
        const f = Math.max(0.6, Math.min(1.7, 195 / T)); if (T <= 145 || T >= 245) { hp = Math.max(0.6, Math.min(40, hp * f)); lo = 0.35; hi = 60; }
        if (e > 0.13) { lo = Math.max(lo, pw); pw = hi < 60 ? (pw + hi) / 2 : Math.min(60, pw * UP); } else if (e < -0.13) { hi = Math.min(hi, pw); pw = lo > 0.35 ? (pw + lo) / 2 : pw * DN; }
      }
      out[sp] = [Math.round(best.hp * 100) / 100, Math.round(best.pw * 100) / 100]; writeFileSync(file, JSON.stringify(out)); appendFileSync(file + '.txt', `${sp} ${starsOf(sp)}* ${out[sp]!.join(' ')} win ${best.w.toFixed(2)} ${best.t.toFixed(0)}s off ${best.e.toFixed(2)}\n`);
    }
  }, 7200000);
  it.runIf(process.env.RAIDBAL)('balance', () => {
    const N = Number(process.env.N ?? 12), sum = new Map<string, number[]>();
    for (const sp of mine()) for (const [name, me] of [['careful', CAREFUL], ['casual', CASUAL]] as const) {
      let w = 0, t = 0, downs = 0, outs = 0, sc = 0, b = 0, l = 0; for (let s = 0; s < N; s++) { const g = play(raid(sp, s + 40), me, s + 40), d = deedOf(g, g.crew[0]!); if (g.over === 'win') { w++; t += g.t; } downs += g.crew[0]!.downs; outs += g.crew.filter(c => c.out).length; sc += d.score; b += d.balls; l += d.luck; }
      if (ONLY) console.log(sp, `${starsOf(sp)}*`, name, `win ${w}/${N} ${(t / Math.max(1, w)).toFixed(0)}s my falls ${(downs / N).toFixed(1)} out ${(outs / N).toFixed(1)} score ${(sc / N).toFixed(0)} balls ${(b / N).toFixed(1)} luck ${(l / N).toFixed(2)}`);
      const k = `${starsOf(sp)}* ${name}`, q = sum.get(k) ?? [0, 0, 0, 0, 0, 0, 0]; [w, N, t, downs, sc, b, l].forEach((v, i) => { q[i]! += v; }); sum.set(k, q);
    }
    for (const [k, q] of [...sum].sort()) console.log(k, `win ${Math.round((q[0]! / q[1]!) * 100)}% ${(q[2]! / Math.max(1, q[0]!)).toFixed(0)}s falls ${(q[3]! / q[1]!).toFixed(1)} score ${(q[4]! / q[1]!).toFixed(0)} balls ${(q[5]! / q[1]!).toFixed(1)} luck ${(q[6]! / q[1]!).toFixed(2)}`);
  }, 7200000);
});
