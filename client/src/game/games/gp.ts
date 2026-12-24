// 게임 포인트 (GP, owner's call 2026-12: 「코너 포인트」 is called 게임 포인트 / GP): earned by playing the Game Corner's games
// and the two consoles, spent at the 경품 교환소 (prizes) and the 캡슐 머신 (capsule machine). TP never buys GP.
//  - betting / fixed-stake games: 1 GP per GP_STAKE TP put in a round (at least 1);
//  - free games (the consoles, the puzzle machine): by result, 1 GP per GP_PAY TP paid (at least 1 a finished round).
import type { Meta } from '../types';
import { DECOR } from '../home';
import { CATCH_BALLS, ballsOf, type BallId } from '../catch';
import { WALLS, hasWall, giveWall } from '../boxWalls';
import { noteStat } from '../stats';

export const GP_STAKE = 100, GP_PAY = 300;
/** Games that pay no GP (they are not Game Corner games). */
const NO_GP = new Set(['fishing', 'cafe']);
export const gpOf = (meta: Meta) => meta.gp ?? 0;
export function addGp(meta: Meta, n: number) {
  n = Math.floor(n);
  if (!n) return;
  meta.gp = Math.max(0, (meta.gp ?? 0) + n);
  if (n > 0) noteStat(meta, 'gp', n);
}
/** GP for one finished round of game `id`: `stake` put in, `paid` paid out. */
export function roundGp(id: string, stake: number, paid: number): number {
  if (NO_GP.has(id)) return 0;
  if (stake > 0) return Math.max(1, Math.floor(stake / GP_STAKE));
  return Math.max(1, Math.floor(paid / GP_PAY));
}

// --- 경품 교환소 ---
export type PrizeKind = 'decor' | 'ball' | 'wall' | 'frame';
export interface Prize { id: string; kind: PrizeKind; key: string; n?: number; gp: number; name: string }
/** Furniture only the Game Corner gives (DecorDef.corner): Emerald's own Game Corner prizes (the Hoenn starters' dolls) and
 *  Battle Frontier's big Regi dolls; never sold at the stall or in the 꾸미기 tab. */
export const CORNER_DECOR = Object.keys(DECOR).filter(id => DECOR[id]!.corner);
export const PRIZES: Prize[] = [
  { id: 'd:treecko', kind: 'decor', key: 'treecko_doll', gp: 1000, name: '나무지기 인형' },
  { id: 'd:torchic', kind: 'decor', key: 'torchic_doll', gp: 1000, name: '아차모 인형' },
  { id: 'd:mudkip', kind: 'decor', key: 'mudkip_doll', gp: 1000, name: '물짱이 인형' },
  { id: 'd:regirock', kind: 'decor', key: 'big_regirock_doll', gp: 6000, name: '큰 레지락 인형' },
  { id: 'd:regice', kind: 'decor', key: 'big_regice_doll', gp: 6000, name: '큰 레지아이스 인형' },
  { id: 'd:registeel', kind: 'decor', key: 'big_registeel_doll', gp: 6000, name: '큰 레지스틸 인형' },
  { id: 'b:ultra', kind: 'ball', key: 'ultra', n: 5, gp: 400, name: '하이퍼볼 5개' },
  { id: 'b:quick', kind: 'ball', key: 'quick', n: 5, gp: 500, name: '퀵볼 5개' },
  { id: 'b:timer', kind: 'ball', key: 'timer', n: 5, gp: 500, name: '타이머볼 5개' },
  { id: 'b:dusk', kind: 'ball', key: 'dusk', n: 5, gp: 500, name: '다크볼 5개' },
  { id: 'b:moon', kind: 'ball', key: 'moon', n: 5, gp: 500, name: '문볼 5개' },
  ...WALLS.filter(w => w.gp).map(w => ({ id: `w:${w.id}`, kind: 'wall' as const, key: w.id, gp: w.gp!, name: `박스 배경 「${w.name}」` })),
  { id: 'f:coin', kind: 'frame', key: 'coin', gp: 2000, name: '카드 테두리 「코인」' },
  { id: 'f:jackpot', kind: 'frame', key: 'jackpot', gp: 5000, name: '카드 테두리 「잭팟」' },
  { id: 'f:capsule', kind: 'frame', key: 'capsule', gp: 3000, name: '카드 테두리 「캡슐」' },
];
/** The card frames only the prize counter gives (cardThemes.ts asks this). */
export const hasPrizeFrame = (meta: Meta, id: string) => !!meta.prizes?.includes(`f:${id}`);
/** Already owned (things kept once: wallpapers, frames). */
export function prizeOwned(meta: Meta, p: Prize): boolean {
  if (p.kind === 'wall') return hasWall(meta, p.key);
  if (p.kind === 'frame') return hasPrizeFrame(meta, p.key);
  return false;
}
function give(meta: Meta, p: Prize) {
  if (p.kind === 'decor') { const h = meta.home; if (h) h.decor[p.key] = (h.decor[p.key] ?? 0) + 1; }
  else if (p.kind === 'ball') { const b = ballsOf(meta); b[p.key as BallId] = (b[p.key as BallId] ?? 0) + (p.n ?? 1); }
  else if (p.kind === 'wall') giveWall(meta, p.key);
  else (meta.prizes ??= []).includes(`f:${p.key}`) || meta.prizes.push(`f:${p.key}`);
}
/** Trade GP for a prize; '' = done, else why not. */
export function takePrize(meta: Meta, id: string): string {
  const p = PRIZES.find(x => x.id === id);
  if (!p) return '없는 경품이에요.';
  if (p.kind === 'decor' && !meta.home) return '마이 하우스가 있어야 받을 수 있어요.';
  if (prizeOwned(meta, p)) return '이미 가지고 있어요.';
  if (gpOf(meta) < p.gp) return 'GP가 모자라요.';
  addGp(meta, -p.gp);
  give(meta, p);
  noteStat(meta, 'prize');
  return '';
}

// --- 캡슐 머신 (owner's call: spun with GP, blanks included) ---
export const CAPSULE_GP = 200;
/** A duplicate becomes a 캡슐 조각; CAPSULE_SWAP pieces buy any capsule prize you choose. */
export const CAPSULE_SWAP = 10;
/** The capsule's furniture: Emerald's small dolls and cushions (not the corner-only ones). */
export const CAPSULE_DECOR = Object.keys(DECOR).filter(id => (DECOR[id]!.cat === 'doll' && !DECOR[id]!.big || DECOR[id]!.cat === 'cushion') && !CORNER_DECOR.includes(id));
/** Odds: furniture / small GP back / 꽝. */
export const CAPSULE_ODDS = { decor: 0.45, gp: 0.25 };
export const CAPSULE_GP_BACK = [50, 100, 300] as const;
export type Capsule = { k: 'decor'; id: string; dup: boolean } | { k: 'gp'; n: number } | { k: 'miss' };
/** One spin: GP paid, the result given (`rnd` for tests). */
export function spinCapsule(meta: Meta, rnd: () => number = Math.random): Capsule | string {
  if (gpOf(meta) < CAPSULE_GP) return 'GP가 모자라요.';
  if (!meta.home) return '마이 하우스가 있어야 돌릴 수 있어요.';
  addGp(meta, -CAPSULE_GP);
  noteStat(meta, 'capsule');
  const r = rnd();
  if (r < CAPSULE_ODDS.decor) {
    const id = CAPSULE_DECOR[Math.floor(rnd() * CAPSULE_DECOR.length)]!;
    const cap = (meta.capsule ??= { got: [], pieces: 0 });
    const dup = cap.got.includes(id);
    if (dup) cap.pieces += 1; else { cap.got.push(id); meta.home.decor[id] = (meta.home.decor[id] ?? 0) + 1; }
    return { k: 'decor', id, dup };
  }
  if (r < CAPSULE_ODDS.decor + CAPSULE_ODDS.gp) {
    const n = CAPSULE_GP_BACK[Math.min(2, Math.floor(rnd() * rnd() * 3))]!;   // smaller ones more often
    addGp(meta, n);
    return { k: 'gp', n };
  }
  return { k: 'miss' };
}
/** Trade CAPSULE_SWAP pieces for capsule furniture of your choice; '' = done. */
export function swapPieces(meta: Meta, id: string): string {
  if (!CAPSULE_DECOR.includes(id)) return '캡슐 경품이 아니에요.';
  const cap = meta.capsule;
  if (!cap || cap.pieces < CAPSULE_SWAP || !meta.home) return `캡슐 조각이 ${CAPSULE_SWAP}개 필요해요.`;
  cap.pieces -= CAPSULE_SWAP;
  if (!cap.got.includes(id)) cap.got.push(id);
  meta.home.decor[id] = (meta.home.decor[id] ?? 0) + 1;
  return '';
}
export const ballName = (b: string) => CATCH_BALLS[b as BallId]?.name ?? b;
