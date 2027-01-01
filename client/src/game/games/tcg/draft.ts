// 포켓몬 카드 배틀 · 골라 뽑아 대전: no cards needed. One of three, 24 times over, gives a deck on the spot (six cards are the same for everybody), then match after match until three are lost or nine won. Pure; the run is kept per device by Tcg.tsx.
import { isPoke, poke, POKE, suits, TMS, trainer, TRAINERS } from './cards';
import { cardWorth } from './collect';
import { typesIn } from './engine';

export interface Draft { v: 1; /** its dice */ r: number; picks: string[]; offer: string[]; wins: number; losses: number }
export const DRAFT_PICKS = 24, DRAFT_WINS = 9, DRAFT_LOSSES = 3, DRAFT_GP = 50, DRAFT_FIXED = ['t:oak', 't:oak', 't:pokeball', 't:pokeball', 't:ether', 't:ether'];
/** GP by wins */
export const DRAFT_PRIZE = [20, 30, 50, 80, 110, 150, 200, 260, 330, 400];
/** what is on offer at each pick: p 보통, x ex, m 미니, t 트레이너스, h 기술머신, g 기믹 or 트레이너스 */
export const DRAFT_LINE = 'pppxtptpmtppthtxtpthtptt';
const rnd = (d: { r: number }) => { d.r = (d.r + 0x6d2b79f5) >>> 0; let t = d.r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function offer(d: Draft): string[] {
  const k = DRAFT_LINE[d.picks.length]!, sp = new Set(d.picks.filter(isPoke).map(c => poke(c).sp)), most = typesIn(d.picks)[0], mons = d.picks.filter(isPoke), n = (c: string) => d.picks.filter(x => x === c).length + DRAFT_FIXED.filter(x => x === c).length;
  let l = k === 'p' || k === 'x' || k === 'm' ? POKE.filter(c => !c.ub && !c.alp && c.g === (k === 'p' ? 0 : k === 'x' ? 1 : 2) && !sp.has(c.sp) && (!c.evo || sp.has(c.evo))).map(c => c.id) : k === 'h' ? TMS.filter(t => n(t.id) < 2 && mons.filter(c => poke(c).tm.includes(t.m)).length >= 3).map(t => t.id) : TRAINERS.filter(t => t.k !== 'gim' && t.k !== 'trial' && t.k !== 'std' && t.k !== 'mat' && !t.mat && !t.alp && n(t.id) < 2 && suits(t.id, mons) && (!t.ty || mons.some(c => poke(c).ty.includes(t.ty!)))).map(t => t.id); if (l.length < 3) l = TRAINERS.filter(t => t.k !== 'gim' && t.k !== 'trial' && t.k !== 'std' && t.k !== 'mat' && !t.mat && !t.alp && !t.evo && !t.fit && !t.ub && !t.tri && !t.gm && !t.std && !t.par && !t.sky && n(t.id) < 2).map(t => t.id);
  const out: string[] = []; if (k === 'p' && most && mons.length > 3 && rnd(d) < 0.6) { const same = l.filter(c => poke(c).ty.includes(most)); if (same.length) out.push(same[Math.floor(rnd(d) * same.length)]!); } while (out.length < 3) { const c = l[Math.floor(rnd(d) * l.length)]!; if (!out.includes(c)) out.push(c); } return out;
}
export function newDraft(seed: number): Draft { const d: Draft = { v: 1, r: seed >>> 0, picks: [], offer: [], wins: 0, losses: 0 }; d.offer = offer(d); return d; }
export function draftPick(d: Draft, id: string): boolean { if (!d.offer.includes(id) || d.picks.length >= DRAFT_PICKS) return false; d.picks.push(id); d.offer = d.picks.length < DRAFT_PICKS ? offer(d) : []; return true; }
export const draftDeck = (d: Draft) => [...d.picks, ...DRAFT_FIXED];
export const draftOver = (d: Draft) => d.wins >= DRAFT_WINS || d.losses >= DRAFT_LOSSES;
export const draftLevel = (d: Draft): 1 | 2 | 3 => (d.wins < 2 ? 1 : d.wins < 5 ? 2 : 3);
/** The next one to play: somebody who picked the same way, by feel. */
export function draftFoe(d: Draft): string[] { const f = newDraft((d.r ^ Math.imul(d.wins * 31 + d.losses * 7 + 1, 0x9e3779b1)) >>> 0); while (f.picks.length < DRAFT_PICKS) { const top = typesIn(f.picks)[0], v = (c: string) => (isPoke(c) ? cardWorth(c) + (top && poke(c).ty.includes(top) ? 14 : 0) : trainer(c)?.k === 'sup' ? 12 : 8) + rnd(f) * 12; const l = f.offer.map(c => [v(c), c] as const).sort((a, b) => b[0] - a[0]); draftPick(f, l[0]![1]); } return draftDeck(f); }
export const validDraft = (x: unknown): x is Draft => { const d = x as Draft; return !!d && d.v === 1 && Array.isArray(d.picks) && Array.isArray(d.offer) && [...d.picks, ...d.offer].every(c => isPoke(c) || !!trainer(c) || TMS.some(t => t.id === c)) && Number.isInteger(d.wins) && Number.isInteger(d.losses) && (d.picks.length === DRAFT_PICKS || d.offer.length === 3); };
