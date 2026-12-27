// 전설 보스전 (game/legend): the rules in real time, played by bots. LEGBAL=1 [N=20] prints how the fights go.
import { appendFileSync, writeFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { Fight, TUNE, type Input } from '../src/game/legend/engine';
import { BOSSES } from '../src/game/legend';
import { LEGEND_BOSSES, bossGroup } from '../src/game/legend/list';
import { botFight, botInput, CAREFUL, CASUAL } from '../src/game/legend/bot';
import { lmove } from '../src/game/legend/moves';
import { makeSet } from '../src/game/facility/sets';
import { Dex, species } from '../src/game/dex';
import { wildMon } from '../src/game/catch';
import { atLevel } from '../src/game/facility/rules';
import { Rng } from '../src/game/rng';

const TEAMS = [['garchomp', 'gardevoir', 'milotic'], ['snorlax', 'gengar', 'dragonite'], ['ludicolo', 'machamp', 'magnezone'], ['swampert', 'houndoom', 'lucario'], ['pikachu', 'butterfree', 'ariados'], ['blastoise', 'charizard', 'venusaur']];
const fight = (sp: string, seed: number, team = TEAMS[seed % TEAMS.length]!) => { const r = new Rng(seed * 77 + 1); return new Fight(BOSSES[sp]!, team.map(s => atLevel(makeSet(r, s, 50), 50)), wildMon(`t${seed}`, sp, false), seed); };

// what a player who picks for the boss brings: the three of a pool of strong Pokemon whose own types hit it hardest
const POOL = ['garchomp', 'metagross', 'volcarona', 'greninja', 'tyranitar', 'dragapult', 'excadrill', 'weavile', 'mamoswine', 'togekiss', 'gengar', 'lucario', 'scizor', 'hydreigon', 'salamence', 'kingdra', 'gyarados', 'rillaboom', 'cinderace', 'toxapex', 'gardevoir', 'magnezone', 'azumarill', 'conkeldurr', 'chandelure', 'haxorus', 'roserade', 'electivire'];
const eff = (a: string, d: string) => { let best = 0; for (const t of species(a).types) { let m = 1; for (const u of species(d).types) { if (!Dex.getImmunity(t, u)) m = 0; else m *= 2 ** Dex.getEffectiveness(t, u); } best = Math.max(best, m); } return best; };
const suited = (sp: string) => [...POOL].sort((x, y) => eff(y, sp) - eff(x, sp) || species(y).bst - species(x).bst).slice(0, 3);
const ONLY = process.env.SP ? process.env.SP.split(',') : Object.keys(BOSSES);
describe('전설 보스전', () => {
  it('the town and the screen know the same bosses', () => { expect([...LEGEND_BOSSES].sort()).toEqual(Object.keys(BOSSES).sort()); expect(new Set(LEGEND_BOSSES).size).toBe(LEGEND_BOSSES.length); for (const k of LEGEND_BOSSES) { expect(species(k).exists, k).toBe(true); expect(bossGroup(k)).toBeTruthy(); } });
  // LEGTUNE=<file>: finds [HP, strength] of each boss (SP=a,b) so that a careful bot wins about 72%, a casual one about 28%, in two and a half minutes; writes them to <file>
  it.runIf(process.env.LEGTUNE)('tune', () => {
    const out: Record<string, number[]> = {}, N = Number(process.env.N ?? 12), teams = TEAMS.length;
    for (const sp of ONLY) {
      const play = (s: number, k: typeof CAREFUL, hp: number, pw: number) => { const g = fight(sp, s), r = new Rng(s + 100); g.hpk = hp; g.pow = pw; botFight(g, k, () => r.next(), 420); return g; };
      let hp = 10, T = 0; for (let s = 0; s < teams; s++) T += play(s, CAREFUL, hp, 0).t; T /= teams; hp = Math.max(3, Math.round((hp * 150) / T * 2) / 2);
      let pw = 1, a = 0, b = 0, t = 0;
      // from a boss's numbers of today with LEGFROM; a win that comes too soon or too late, or a boss that is too gentle even at full strength, gets another HP and a second look
      if (process.env.LEGFROM) { const q = TUNE[sp]!; hp = q[0]; pw = q[1]; }
      for (let round = 0; round < 3; round++) {
        let lo = 0.3, hi = 2.6;
        for (let k = 0; k < 5; k++) { a = b = t = 0; for (let s = 0; s < N; s++) { const g = play(s, CAREFUL, hp, pw); if (g.over === 'win') { a++; t += g.t; } if (play(s, CASUAL, hp, pw).over === 'win') b++; } const e = a / N - 0.72 + (b / N - 0.28); if (Math.abs(e) < 0.13) break; if (e > 0) lo = pw; else hi = pw; pw = k === 0 ? (e > 0 ? Math.min(2.4, pw * 1.6) : pw * 0.65) : (lo + hi) / 2; }
        const m = t / Math.max(1, a), k = !a ? 0.8 : m < 88 ? Math.min(1.7, 112 / m) : m > 170 ? 135 / m : pw > 2.35 && a + b > N * 1.35 ? 1.25 : 1;
        if (k === 1 || round === 2) break; hp = Math.round(hp * k * 2) / 2; pw = Math.max(0.4, Math.min(2.4, pw / k ** 0.8));
      }
      out[sp] = [hp, Math.round(pw * 100) / 100]; writeFileSync(process.env.LEGTUNE!, JSON.stringify(out)); appendFileSync(process.env.LEGTUNE! + '.txt', [sp, out[sp].join(' '), `careful ${a}/${N} casual ${b}/${N} ${(t / Math.max(1, a)).toFixed(0)}s`].join(' ') + '\n');
    }
  }, 3600000);
  it('every move does something sensible', () => {
    let none = 0;
    for (const m of Dex.moves.all()) { if (m.isNonstandard === 'CAP') continue; const l = lmove(m.id); expect(l.wind, m.id).toBeGreaterThan(0); expect(l.wind, m.id).toBeLessThan(3); expect(l.cd, m.id).toBeGreaterThan(1); expect(l.cd, m.id).toBeLessThan(30); if (l.none) none++; }
    expect(none).toBeLessThan(160);
  });
  it.each(ONLY)('%s: a fight ends, stays on the ground and is the same each time', sp => {
    const run = () => { const rnd = new Rng(5), g = fight(sp, 3); let most = 0; botFight(g, CAREFUL, () => rnd.next(), 500, f => { most = Math.max(most, f.haz.length); const [x, y] = f.clip(f.hero.x, f.hero.y); expect(Math.hypot(x - f.hero.x, y - f.hero.y)).toBeLessThan(0.6); expect(Number.isFinite(f.boss.hp + f.boss.x + f.mon.x)).toBe(true); }); return [g.over, g.t, g.hero.hp, g.boss.hp, most] as const; };
    const a = run(); expect(a[0]).not.toBeNull(); expect(a[4]).toBeLessThan(170); expect(run()).toEqual(a);
  });
  it.each(ONLY)('%s: its forms and moves are real ones, every attack can be got through', sp => {
    const d = BOSSES[sp]!; for (const f of d.forms) expect(species(f).exists, f).toBe(true);
    for (const a of d.acts) { expect(Dex.moves.get(a.move).exists, a.move).toBe(true); for (const ph of a.phases) {
      // the best of a few careful tries takes no harm at all
      let least = Infinity, seen = false;
      for (let s = 1; s <= 8 && least > 0; s++) { const g = fight(sp, s), r = new Rng(s); g.intro = 0; g.boss.phase = ph; g.shrink = d.shrink?.[ph] ?? 0; d.onPhase && ph && d.onPhase(g, 1); g.boss.form = d.forms[ph]!; g.boss.hp = [1, 0.6, 0.3][ph]!; for (const m of g.team) m.moves = []; g.start(a); const mem = { mx: 0, my: 0, until: 0 }; for (let i = 0; i < 60 * 11 && !g.over; i++) { g.boss.rest = 9; if (g.cur) seen = true; const n: Input = botInput(g, { react: 0.12, slip: 0 }, () => r.next(), mem); n.heal = false; g.step(n); } least = Math.min(least, 100 - g.hero.hp); }
      expect(seen).toBe(true); expect(least, `${a.id} phase ${ph}`).toBeLessThanOrEqual(0);
    } }
  });
  // LEGTIME=1 [N=6] [SP=a,b]: how long a fight takes by the kind of team (the bots' usual teams, a strong team that suits nobody in particular, the three of a strong pool that suit this boss best, legends)
  it.runIf(process.env.LEGTIME)('time by team', () => {
    const N = Number(process.env.N ?? 6), K = Number(process.env.HPK ?? 1), LEG = [['mewtwo', 'rayquaza', 'kyogre'], ['zacian', 'calyrexshadow', 'groudon'], ['koraidon', 'miraidon', 'zekrom']];
    const all: Record<string, number[]> = {};
    for (const sp of ONLY) {
      const suit = suited(sp), row: string[] = [];
      for (const [name, teams] of [['usual', TEAMS], ['strong', [['garchomp', 'metagross', 'volcarona'], ['dragapult', 'tyranitar', 'greninja']]], ['suited', [suit]], ['legends', LEG]] as const) {
        let win = 0, t = 0, hp = 0; for (let s = 0; s < N; s++) { const g = fight(sp, s, [...teams[s % teams.length]!]), r = new Rng(s + 100); g.hpk *= K; botFight(g, CAREFUL, () => r.next(), 900); if (g.over === 'win') { win++; t += g.t; hp += g.hero.hp; } }
        row.push(`${name} ${win}/${N} ${(t / Math.max(1, win)).toFixed(0)}s hp ${(hp / Math.max(1, win)).toFixed(0)}`); (all[name] ??= []).push(win ? t / win : NaN);
      }
      console.log(sp, TUNE[sp]?.join('/'), '|', row.join(' | '), '| suited:', suit.join(','));
    }
    console.log('MEAN', Object.entries(all).map(([k, v]) => { const q = v.filter(x => x === x); return `${k} ${(q.reduce((a, b) => a + b, 0) / Math.max(1, q.length)).toFixed(0)}s`; }).join(', '));
  }, 3600000);
  // LEGLONG=<file> [PART=i/n]: longer fights (owner's call, 2026-12: they were over too soon). For every boss the time a careful bot needs with the usual teams and with the three of a strong pool that suit it
  // best; its HP goes up by K so that those come to about three and two minutes, and its strength down by K^E (default 0.85) so that the longer fight costs about as much as the shorter one did. Writes <file>.
  it.runIf(process.env.LEGLONG)('longer', () => {
    const N = Number(process.env.N ?? 6), E = Number(process.env.E ?? 0.85), [pi, pn] = (process.env.PART ?? '0/1').split('/').map(Number), out: Record<string, number[]> = {};
    for (const sp of ONLY.filter((_, i) => i % pn! === pi)) {
      const time = (teams: readonly (readonly string[])[]) => { let win = 0, t = 0; for (let s = 0; s < N; s++) { const g = fight(sp, s, [...teams[s % teams.length]!]), r = new Rng(s + 100); botFight(g, CAREFUL, () => r.next(), 600); if (g.over === 'win') { win++; t += g.t; } } return win >= 2 ? t / win : 0; };
      const tu = time(TEAMS), ts = time([suited(sp)]), [hp, pw] = TUNE[sp]!, k = Math.max(1.3, Math.min(2.6, Math.sqrt((tu ? 180 / tu : 1.3) * (ts ? 120 / ts : 1.3))));
      out[sp] = [Math.round(hp * k * 2) / 2, Math.max(0.35, Math.round((pw / k ** E) * 100) / 100)]; writeFileSync(process.env.LEGLONG!, JSON.stringify(out)); appendFileSync(process.env.LEGLONG! + '.txt', `${sp} usual ${tu.toFixed(0)}s suited ${ts.toFixed(0)}s x${k.toFixed(2)} ${TUNE[sp]!.join('/')} -> ${out[sp]!.join('/')}\n`);
    }
  }, 7200000);
  it.runIf(process.env.LEGBAL)('balance', () => {
    const N = Number(process.env.N ?? 24);
    for (const sp of (process.env.SP ?? Object.keys(BOSSES).join()).split(',')) for (const [name, skill] of [['careful', CAREFUL], ['casual', CASUAL]] as const) {
      let win = 0, time = 0, left = 0, hit = 0, mons = 0, dodge = 0; const ph = [0, 0, 0], who = new Map<string, number>(), hurts = new Map<string, number>();
      for (let s = 0; s < N; s++) { const r = new Rng(s + 100), g = botFight(fight(sp, s), skill, () => r.next(), 600, f => { for (const z of f.haz) if (z.hit.has('hero') && z.hit.get('hero') === f.t && f.hero.inv > 0.4) hurts.set(z.look, (hurts.get(z.look) ?? 0) + 1); }); if (g.over === 'win') { win++; time += g.t; } else ph[g.boss.phase]!++; left += g.boss.hp; hit += g.hits; dodge += g.dodges; mons += g.team.filter(a => a.hp <= 0).length; if (g.over === 'lose') who.set(g.hero.hp <= 0 ? 'hero' : 'mons', (who.get(g.hero.hp <= 0 ? 'hero' : 'mons') ?? 0) + 1); }
      console.log(sp, name, `win ${win}/${N}`, `time ${(time / Math.max(1, win)).toFixed(0)}s`, `boss left ${(left / N).toFixed(2)}`, `hits ${(hit / N).toFixed(1)}`, `rolls through ${(dodge / N).toFixed(1)}`, `mons down ${(mons / N).toFixed(1)}`, 'lost at', ph.join('/'), [...who], [...hurts].sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x.join(' ')).join(', '));
    }
  }, 600000);
});
