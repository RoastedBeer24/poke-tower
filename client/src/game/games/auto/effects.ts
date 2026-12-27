// 오토배틀: what the awake 유대, the 도구 held, the 작전 and the 사건 카드 do in a fight, as numbers the shared battle reads by name
// (front `K`: fractions, 0.1 = +10%). bonds.ts and items.ts say the same in words: a change here is a change there.
import { knobs, MONS, type K } from '../front';
import type { FightBonds } from './bonds';
import { held, type Held } from './items';
import { gradeK, lineOf, marksOf, typesOf } from './roster';

export interface Stood { key: number; id: string; up: boolean; x: number; y: number; items: Held[] }
export interface Ctx { bonds: FightBonds; plan: string; rules: string[]; units: Stood[] }
/** Numbers that multiply in the battle (1.3 = x1.3): one the Pokemon's own 세부 포지션 already has gets the part above 1 added. */
const TIMES = new Set(['freeK', 'farK', 'burstK', 'openK', 'chainK']);
/** How many awake 유대 the 다채로운 팀 plan pays for. */
export const mixBonus = (n: number) => (n >= 5 ? 0.22 : n >= 4 ? 0.16 : n >= 3 ? 0.1 : 0);
/** Is nobody in the eight cells round this Pokemon? */
export const alone = (units: Stood[], u: Stood) => !units.some(o => o !== u && Math.abs(o.x - u.x) <= 1 && Math.abs(o.y - u.y) <= 1);

/** Everything this game adds to one Pokemon on the field. */
export function memberK(c: Ctx, u: Stood): K {
  const l = lineOf(u.id), k: K = { ...gradeK(u.id) }, ts = typesOf(u.id), B = c.bonds, sub = knobs(MONS[u.id]!); // sub = what it has by itself (its 세부 포지션's and its 특성's numbers)
  const add = (name: string, n: number) => { if (n) k[name] = (k[name] ?? 0) + n; };
  const times = (name: string, n: number) => add(name, sub[name] || k[name] ? n - 1 : n); // see TIMES
  const on = (id: string, step = 1) => (B[id]?.step ?? 0) >= step, is = (t: string, step = 1) => ts.includes(t) && on(t, step), v = (id: string) => (B[id]?.v ?? 0) / 100, it = (id: string) => held(u.items, id);
  // 타입 유대
  if (on('Normal')) add('atk', v('Normal') * Object.keys(B).length); if (is('Normal', 2) && u.up) add('skillK', 0.4);
  if (is('Fire')) add('atk', v('Fire')); if (is('Fire', 2)) add('after', 0.4);
  if (is('Water')) add('hp', v('Water'));
  if (is('Electric')) { add('chain', 1); if (!sub.chain) add('chainK', v('Electric')); if (on('Electric', 2) && !sub.zap) add('zap', 0.4); }
  if (on('Grass')) add('regen', v('Grass')); if (is('Grass', 2)) add('leech', 0.1);
  if (is('Ice')) { add('slow', Math.max(0, v('Ice') - (sub.slow ?? 0))); if (!sub.slowT) add('slowT', 2); } if (is('Ice', 2)) { add('weaken', 0.2); if (!sub.weakenT) add('weakenT', 3); }
  if (is('Fighting')) { add('ramp', 0.1); add('rampMax', v('Fighting')); } if (is('Fighting', 2)) add('hitBlocked', sub.hitBlocked ? 0 : 1);
  if (on('Poison')) add('grace', v('Poison')); if (on('Poison', 2)) times('burstK', 1.25);
  if (is('Ground')) { add('def', v('Ground')); add('block', 1); } if (is('Ground', 2)) add('thorns', 0.5);
  if (is('Flying')) times('freeK', 1 + v('Flying')); if (is('Flying', 2)) add('dodge', 0.2);
  if (on('Psychic')) add('skillK', v('Psychic')); if (is('Psychic', 2)) add('cheer', 0.3);
  if (is('Bug')) add('aspd', v('Bug')); if (is('Bug', 2)) add('moxie', 0.06);
  if (is('Rock')) add('dr', v('Rock')); if (is('Rock', 2) && !sub.sturdy) add('sturdy', 1);
  if (is('Ghost')) add('fear', v('Ghost')); if (is('Ghost', 2)) add('snare', 0.15);
  if (is('Dragon')) { add('atk', v('Dragon')); add('hp', (B.Dragon?.w ?? 0) / 100); } if (is('Dragon', 2)) add('splash', 0.3);
  if (is('Dark')) add('crit', v('Dark')); if (is('Dark', 2)) add('lowAtk', 0.3);
  if (on('Steel') && u.items.length) add('atk', v('Steel')); if (is('Steel', 2)) add('def', u.items.reduce((a, h) => a + (h.plus ? 0.4 : 0.25), 0));
  if (is('Fairy')) add('cover', v('Fairy')); if (is('Fairy', 2)) add('bard', 0.1);
  // 포지션 유대
  if (on('vanguard')) { times('openK', 1 + v('vanguard')); if (!sub.openT) add('openT', 15); } if (l.pos === 'vanguard' && on('vanguard', 2)) add('skillK', 0.3);
  if (l.pos === 'guard' && on('guard')) add('aspd', v('guard')); if (l.pos === 'guard' && on('guard', 2)) add('hitHeal', 0.02);
  if (on('defender')) add('hp', v('defender')); if (l.pos === 'defender' && on('defender', 2)) add('cover', 0.15);
  if (l.pos === 'sniper' && on('sniper')) add('atk', v('sniper')); if (l.pos === 'sniper' && on('sniper', 2)) times('farK', 1.25);
  if (l.pos === 'caster' && on('caster')) add('skillK', v('caster')); if (l.pos === 'caster' && on('caster', 2)) add('splash', 0.25);
  if (l.pos === 'medic' && on('medic')) add('atk', v('medic'));
  if (on('supporter')) add('def', v('supporter'));
  if (l.pos === 'specialist' && on('specialist')) add('crit', v('specialist')); if (l.pos === 'specialist' && on('specialist', 2)) add('pierce', 0.3);
  // 표식
  if (on('loner') && marksOf(u.id).includes('loner') && alone(c.units, u)) { add('atk', v('loner')); add('hp', v('loner')); }
  // 도구
  add('atk', (it('muscleband') + it('lifeorb') + it('focussash') + it('choiceband')) / 100); add('dr', it('assaultvest') / 100 - (it('choiceband') ? 0.2 : 0)); if (it('lifeorb') && !sub.noHeal) add('noHeal', 1);
  add('skillK', it('powerherb') / 100); add('regen', it('leftovers') / 100); add('thorns', it('rockyhelmet') / 100); if (it('widelens')) times('farK', 1 + it('widelens') / 100);
  if (it('focussash') && !sub.sturdy && !k.sturdy) add('sturdy', 1); add('crit', it('scopelens') / 100); add('aspd', it('quickclaw') / 100); add('hitHeal', it('shellbell') / 100);
  if (!u.up && it('eviolite')) { add('hp', it('eviolite') / 100); add('def', it('eviolite') / 100); }
  if (it('expertbelt')) { add('stab', it('expertbelt') / 100); if (!sub.lens) add('lens', 1); }
  if (it('kingsrock')) { add('weaken', it('kingsrock') / 100); if (!sub.weakenT && !k.weakenT) add('weakenT', 3); } add('lowAtk', it('weaknesspolicy') / 100);
  // 작전, 사건 카드
  if (c.plan === 'mix') { const m = mixBonus(Object.keys(B).length); add('atk', m); add('hp', m); }
  if (c.rules.includes('fog')) add('aspd', -0.08);
  for (const name of Object.keys(k)) if (!TIMES.has(name) && Math.abs(k[name]!) < 1e-9) delete k[name];
  return k;
}
