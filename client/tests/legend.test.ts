// 전설 보스전 (game/legend): the rules in real time, played by bots. LEGBAL=1 [N=20] prints how the fights go.
import { describe, expect, it } from 'vitest';
import { Fight, type Input } from '../src/game/legend/engine';
import { BOSSES } from '../src/game/legend';
import { botFight, botInput, CAREFUL, CASUAL } from '../src/game/legend/bot';
import { lmove } from '../src/game/legend/moves';
import { makeSet } from '../src/game/facility/sets';
import { Dex, species } from '../src/game/dex';
import { wildMon } from '../src/game/catch';
import { atLevel } from '../src/game/facility/rules';
import { Rng } from '../src/game/rng';

const TEAMS = [['garchomp', 'gardevoir', 'milotic'], ['snorlax', 'gengar', 'dragonite'], ['ludicolo', 'machamp', 'magnezone'], ['swampert', 'houndoom', 'lucario'], ['pikachu', 'butterfree', 'ariados'], ['blastoise', 'charizard', 'venusaur']];
const fight = (sp: string, seed: number, team = TEAMS[seed % TEAMS.length]!) => { const r = new Rng(seed * 77 + 1); return new Fight(BOSSES[sp]!, team.map(s => atLevel(makeSet(r, s, 50), 50)), wildMon(`t${seed}`, sp, false), seed); };

describe('전설 보스전', () => {
  it('every move does something sensible', () => {
    let none = 0;
    for (const m of Dex.moves.all()) { if (m.isNonstandard === 'CAP') continue; const l = lmove(m.id); expect(l.wind, m.id).toBeGreaterThan(0); expect(l.wind, m.id).toBeLessThan(3); expect(l.cd, m.id).toBeGreaterThan(1); expect(l.cd, m.id).toBeLessThan(30); if (l.none) none++; }
    expect(none).toBeLessThan(160);
  });
  it.each(Object.keys(BOSSES))('%s: a fight ends, stays on the ground and is the same each time', sp => {
    const run = () => { const rnd = new Rng(5), g = fight(sp, 3); let most = 0; botFight(g, CAREFUL, () => rnd.next(), 500, f => { most = Math.max(most, f.haz.length); const [x, y] = f.clip(f.hero.x, f.hero.y); expect(Math.hypot(x - f.hero.x, y - f.hero.y)).toBeLessThan(0.01); expect(Number.isFinite(f.boss.hp + f.boss.x + f.mon.x)).toBe(true); }); return [g.over, g.t, g.hero.hp, g.boss.hp, most] as const; };
    const a = run(); expect(a[0]).not.toBeNull(); expect(a[4]).toBeLessThan(170); expect(run()).toEqual(a);
  });
  it.each(Object.keys(BOSSES))('%s: its forms and moves are real ones, every attack can be got through', sp => {
    const d = BOSSES[sp]!; for (const f of d.forms) expect(species(f).exists, f).toBe(true);
    for (const a of d.acts) { expect(Dex.moves.get(a.move).exists, a.move).toBe(true); for (const ph of a.phases) {
      // the best of a few careful tries takes no harm at all
      let least = Infinity;
      for (let s = 1; s <= 8 && least > 0; s++) { const g = fight(sp, s), r = new Rng(s); g.intro = 0; g.boss.phase = ph; g.shrink = d.shrink?.[ph] ?? 0; d.onPhase && ph && d.onPhase(g, 1); g.boss.form = d.forms[ph]!; g.boss.hp = [1, 0.6, 0.3][ph]!; for (const m of g.team) m.moves = []; g.start(a); const mem = { mx: 0, my: 0, until: 0 }; for (let i = 0; i < 60 * 11 && !g.over; i++) { g.boss.rest = 9; const n: Input = botInput(g, { react: 0.12, slip: 0 }, () => r.next(), mem); n.heal = false; g.step(n); } least = Math.min(least, 100 - g.hero.hp); }
      expect(least, `${a.id} phase ${ph}`).toBeLessThanOrEqual(0);
    } }
  });
  it.runIf(process.env.LEGBAL)('balance', () => {
    const N = Number(process.env.N ?? 24);
    for (const sp of (process.env.SP ?? Object.keys(BOSSES).join()).split(',')) for (const [name, skill] of [['careful', CAREFUL], ['casual', CASUAL]] as const) {
      let win = 0, time = 0, left = 0, hit = 0, mons = 0, dodge = 0; const ph = [0, 0, 0], who = new Map<string, number>(), hurts = new Map<string, number>();
      for (let s = 0; s < N; s++) { const r = new Rng(s + 100), g = botFight(fight(sp, s), skill, () => r.next(), 600, f => { for (const z of f.haz) if (z.hit.has('hero') && z.hit.get('hero') === f.t && f.hero.inv > 0.4) hurts.set(z.look, (hurts.get(z.look) ?? 0) + 1); }); if (g.over === 'win') { win++; time += g.t; } else ph[g.boss.phase]!++; left += g.boss.hp; hit += g.hits; dodge += g.dodges; mons += g.team.filter(a => a.hp <= 0).length; if (g.over === 'lose') who.set(g.hero.hp <= 0 ? 'hero' : 'mons', (who.get(g.hero.hp <= 0 ? 'hero' : 'mons') ?? 0) + 1); }
      console.log(sp, name, `win ${win}/${N}`, `time ${(time / Math.max(1, win)).toFixed(0)}s`, `boss left ${(left / N).toFixed(2)}`, `hits ${(hit / N).toFixed(1)}`, `rolls through ${(dodge / N).toFixed(1)}`, `mons down ${(mons / N).toFixed(1)}`, 'lost at', ph.join('/'), [...who], [...hurts].sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x.join(' ')).join(', '));
    }
  }, 600000);
});
