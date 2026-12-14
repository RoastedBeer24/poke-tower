// 포켓슬론 (the Smart Rotom's game app), after HGSS's Pokeathlon: three box Pokemon take part in three events in a row.
// Each Pokemon has five performance stats of 1-5 stars made from its base stats (스피드 = Speed, 파워 = the better attack,
// 테크닉 = the special side, 스태미나 = HP and defences, 점프 = speed and lightness). Events (rules here, play in
// ui/components/games/Athlon.tsx): 허들 대시 (a relay over hurdles), 블록 스매시 (break blocks; tired Pokemon hit softer,
// swap them out) and 디스크 캐치 (catch falling discs). Each event scores 0-150 points; TP from the total.
import { species } from '../dex';

export type AthStat = 'speed' | 'power' | 'skill' | 'stamina' | 'jump';
export const ATH_STATS: AthStat[] = ['speed', 'power', 'skill', 'stamina', 'jump'];
export const ATH_KO: Record<AthStat, string> = { speed: '스피드', power: '파워', skill: '테크닉', stamina: '스태미나', jump: '점프' };
export type Stars = Record<AthStat, number>;

const star = (v: number) => (v <= 50 ? 1 : v <= 70 ? 2 : v <= 90 ? 3 : v <= 110 ? 4 : 5);
export function starsOf(id: string): Stars {
  const s = species(id), b = s.baseStats;
  const light = Math.max(0, 100 - Math.min(100, s.weightkg)); // 0 kg = +100, 100 kg+ = nothing
  return {
    speed: star(b.spe),
    power: star(Math.max(b.atk, b.spa)),
    skill: star((b.spa + b.spd) / 2 + 5),
    stamina: star((b.hp + b.def + b.spd) / 3 + 5),
    jump: star(b.spe * 0.6 + light * 0.5 + 10),
  };
}
export const starTotal = (s: Stars) => ATH_STATS.reduce((a, k) => a + s[k], 0);
/** The three with the most stars among `pool` (filled with defaults when the box has fewer). */
export function autoTeam(pool: string[], fill = ['pikachu', 'eevee', 'machamp']): string[] {
  const uniq = [...new Set(pool.map(id => species(id).id as string))].sort((a, b) => starTotal(starsOf(b)) - starTotal(starsOf(a)));
  const out = uniq.slice(0, 3);
  for (const f of fill) if (out.length < 3 && !out.includes(f)) out.push(f);
  return out;
}

// ---- 허들 대시: run speed, jump length (frames at 60 fps; distances in course units) ----
export const HURDLE_LEG = 1400; // each Pokemon runs one leg
export const hurdleSpeed = (s: Stars) => 3.4 + 0.42 * s.speed;
export const hurdleJump = (s: Stars) => 26 + 4 * s.jump; // frames in the air
export const HURDLE_TRIP = 40; // frames standing after hitting a hurdle
export const HURDLE_AIR_SLOW = 0.72; // speed in the air: jumping for nothing costs time
export const HURDLE_LAND = 10; // frames after landing before the next jump
export function hurdles(r: () => number = Math.random): number[] {
  const out: number[] = [];
  for (let x = 260; x < HURDLE_LEG * 3 - 120; x += 170 + Math.floor(r() * 110)) out.push(x);
  return out;
}
/** 150 points at 13 s, none at 30 s. */
export const hurdlePoints = (sec: number) => Math.round(150 * Math.max(0, Math.min(1, (30 - sec) / 17)));

// ---- 블록 스매시 ----
export const SMASH_TIME = 20;
export const BLOCK_HP = 10;
export const smashHit = (s: Stars, tired: number) => (1.2 + 0.45 * s.power) * Math.max(0.35, 1 - tired);
/** Tiredness added per hit and lost per second of rest. */
export const smashTire = (s: Stars) => 0.028 - 0.004 * s.stamina;
export const SMASH_REST = 0.35;
export const smashPoints = (blocks: number) => Math.min(150, blocks * 3);

// ---- 디스크 캐치 ----
export const DISC_TIME = 30;
export const discMove = (s: Stars) => 2.2 + 0.5 * s.speed; // px per frame on a 360 px field
export const discReach = (s: Stars) => 8 + 2 * s.skill + 1.5 * s.jump;
export const discPoints = (pts: number) => Math.min(150, pts);

export const athlonPay = (total: number) => Math.round(Math.max(0, total) * 0.9);
export const medalOf = (total: number) => (total >= 360 ? '금메달' : total >= 260 ? '은메달' : total >= 160 ? '동메달' : '');
