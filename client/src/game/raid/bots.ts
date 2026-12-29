// 레이드: who fills an empty place. They bring three Pokemon that suit the boss (the battle factory's own builds), get out of the way about as well as somebody who plays now and then, and cheer when it helps.
import { botInput, type BotSkill } from '../legend/bot';
import { TRAINER_HP, type Input } from '../legend/engine';
import { Dex, species } from '../dex';
import { buildMon, factoryPool, type Build, type Entry } from '../facility/factoryPool';
import { atLevel } from '../facility/rules';
import { Rng } from '../rng';
import type { Mon } from '../types';
import type { Raid, Seat } from './fight';

export const MATE: BotSkill = { react: 0.32, slip: 0.16 };
export const BOT_NAMES: [string, 'm' | 'f'][] = [['민재', 'm'], ['서윤', 'f'], ['도현', 'm'], ['하은', 'f'], ['지훈', 'm'], ['유나', 'f'], ['시우', 'm'], ['다은', 'f'], ['준서', 'm'], ['소희', 'f']];
const mult = (t: string, d: readonly string[]) => { let m = 1; for (const u of d) { if (!Dex.getImmunity(t, u)) return 0; m *= 2 ** Dex.getEffectiveness(t, u); } return m; };
/** How well a build suits the boss: its best two attacks against it, and how it stands the boss's own types. */
function suits(e: Entry, b: Build, foe: readonly string[]) {
  const s = species(e.id), hits = b.moves.map(id => Dex.moves.get(id)).filter(m => m.category !== 'Status').map(m => (m.basePower || 60) * mult(m.type, foe) * (s.types.includes(m.type) ? 1.5 : 1) * (m.category === 'Physical' ? s.baseStats.atk : s.baseStats.spa) / 100).sort((x, y) => y - x);
  const bad = Math.max(...foe.map(t => mult(t, s.types))); return ((hits[0] ?? 0) + 0.6 * (hits[1] ?? 0)) * (bad > 1 ? 0.8 : bad < 1 ? 1.12 : 1) * (0.8 + s.bst / 2600);
}
const memo = new Map<string, [Entry, Build][]>();
export function botTeam(rng: Rng, sp: string, avoid: Set<string>): Mon[] {
  let l = memo.get(sp); if (!l) { const foe = species(sp).types; l = factoryPool().filter(e => !e.special && (e.grade === 'A' || e.grade === 'S' || e.grade === 'B')).map(e => { const b = [...e.builds].sort((x, y) => suits(e, y, foe) - suits(e, x, foe))[0]!; return [e, b, suits(e, b, foe)] as [Entry, Build, number]; }).sort((x, y) => y[2] - x[2]).slice(0, 26).map(q => [q[0], q[1]]); memo.set(sp, l); }
  const out: Mon[] = [], left = l.filter(q => !avoid.has(q[0].base)); while (out.length < 3 && left.length) { const [e, b] = left.splice(Math.floor(rng.next() * Math.min(left.length, 16)), 1)[0]!; avoid.add(e.base); const m = atLevel(buildMon(rng, b, 50), 50); m.uid = `raid-${e.id}-${out.length}-${Math.floor(rng.next() * 1e6)}`; out.push(m); }
  return out;
}
/** The four places: whoever is there, the rest bots (the same for one seed). */
export function fillSeats(people: Seat[], sp: string, seed: number, n = 4): Seat[] {
  const rng = new Rng(seed ^ 0x5eed), used = new Set<string>(), names = [...BOT_NAMES], out = [...people];
  while (out.length < n) { const [name, look] = names.splice(Math.floor(rng.next() * names.length), 1)[0]!; out.push({ name, look, bot: true, team: botTeam(rng, sp, used) }); }
  return out;
}

export interface BotMem { mx: number; my: number; until: number; cheerAt: number }
export const botMem = (i: number): BotMem => ({ mx: 0, my: 0, until: 0, cheerAt: 14 + i * 9 });
/** What the bot at place `k` does now. */
export function mateInput(g: Raid, k: number, s: BotSkill, rnd: () => number, mem: BotMem): Input {
  const was = g.w; g.w = k; const c = g.me; let out: Input = { mx: 0, my: 0 };
  if (!c.out && c.down <= 0) {
    out = botInput(g, s, rnd, mem);
    if (c.cheers > 0 && c.cheerCd <= 0 && g.t > mem.cheerAt) {
      const up = g.up4(), low = up.filter(i => g.crew[i]!.hero.hp <= TRAINER_HP * 0.45).length, b = g.boss;
      const want = low >= 2 || (low === 1 && c.hero.hp <= 35) ? 2 : g.atkT <= 0 && (b.exposed > 2.5 || g.shell > 0.5) ? 0 : g.defT <= 0 && g.cur?.act.big && b.hp < 0.7 ? 1 : null;
      if (want !== null) { out.cheer = want; mem.cheerAt = g.t + 16 + rnd() * 16; }
    }
  }
  g.w = was; return out;
}
/** Plays a whole raid with bots; `skill[i]` = how well place i plays. */
export function botRaid(g: Raid, skill: BotSkill[], rnd: () => number, max = 600, each?: (g: Raid) => void) {
  const mem = g.crew.map((_, i) => botMem(i)); while (!g.over && g.t < max) { g.stepAll(g.crew.map((_, i) => mateInput(g, i, skill[i] ?? MATE, rnd, mem[i]!))); each?.(g); } return g;
}
