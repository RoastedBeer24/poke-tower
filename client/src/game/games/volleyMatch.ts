// 피카츄 배구: a whole match around the court rules of volley.ts (ready → play → slow motion after a point → fade → next
// rally, the end after WIN_SCORE), plus the sky's clouds and the wave. Shared by the solo game (Volley.tsx) and the online
// 1v1 (ui/multi/volley.ts: the host steps the match with both players' inputs and sends `snapOf` 25 times a second; the
// guest draws `applySnap`).
import { newCourt, resetRally, step, HALF, WIN_SCORE, type Court, type Input, type Sounds } from './volley';

export type VPhase = 'ready' | 'play' | 'slow' | 'fade' | 'end';
export const V_PHASES: VPhase[] = ['ready', 'play', 'slow', 'fade', 'end'];
export interface VGame {
  demo: boolean; court: Court; score: [number, number]; phase: VPhase; t: number; rightServes: boolean;
  clouds: { x: number; y: number; v: number; s: number }[]; wave: { v: number; dv: number; ys: number[] };
}
/** A match; a demo (the computer on both sides, as the original shows before a game) runs behind the start button.
 * `cpuRight` false = two players (online). */
export function newVGame(demo: boolean, rnd: () => number = Math.random, cpuRight = true): VGame {
  const court = newCourt(false, rnd);
  court.p[0].cpu = demo;
  court.p[1].cpu = cpuRight || demo;
  return {
    demo, court, score: [0, 0], phase: 'ready', t: 0, rightServes: false,
    clouds: Array.from({ length: 10 }, () => ({ x: -68 + Math.floor(rnd() * 500), y: Math.floor(rnd() * 152), v: 1 + Math.floor(rnd() * 2), s: Math.floor(rnd() * 11) })),
    wave: { v: 0, dv: 2, ys: Array(27).fill(314) },
  };
}
/** The sky moves on (drawn only: never part of the match). */
export function tickSky(gm: VGame, rnd: () => number = Math.random) {
  for (const c of gm.clouds) { c.x += c.v; if (c.x > 432) { c.x = -68; c.y = Math.floor(rnd() * 152); c.v = 1 + Math.floor(rnd() * 2); } c.s = (c.s + 1) % 11; }
  const w = gm.wave; w.v += w.dv;
  if (w.v > 32) { w.v = 32; w.dv = -1; } else if (w.v < 0 && w.dv < 0) { w.dv = 2; w.v = -Math.floor(rnd() * 40); }
  w.ys = w.ys.map(() => 314 - w.v + Math.floor(rnd() * 3));
}
export interface VTick { snd: Sounds; scored: boolean; over: boolean }
/** One frame of the match (25 a second; 5 a second in the slow motion after a point). `over` = the end screen is done. */
export function tickVGame(gm: VGame, inputs: [Input, Input]): VTick {
  const snd: Sounds = {};
  gm.t++;
  const ended = gm.phase === 'end';
  const ground = step(gm.court, inputs, snd, ended, gm.score[1] > gm.score[0]);
  if (gm.court.ball.punchR > 0) gm.court.ball.punchR -= 2;
  let scored = false, over = false;
  if (gm.phase === 'ready' && gm.t > 30) { gm.phase = 'play'; gm.t = 0; }
  if (ground && (gm.phase === 'play' || gm.phase === 'ready')) {
    const leftLost = gm.court.ball.x < HALF;
    gm.score[leftLost ? 1 : 0]++;
    gm.rightServes = leftLost;
    scored = true;
    gm.phase = 'slow'; gm.t = 0;
  } else if (gm.phase === 'slow' && gm.t > 6) {
    if (Math.max(...gm.score) >= WIN_SCORE) { gm.phase = 'end'; gm.t = 0; }
    else { gm.phase = 'fade'; gm.t = 0; }
  } else if (gm.phase === 'fade' && gm.t > 14) {
    resetRally(gm.court, gm.rightServes); gm.phase = 'ready'; gm.t = 0;
  } else if (gm.phase === 'end' && gm.t > 90) over = true;
  return { snd, scored, over };
}
/** Milliseconds a frame lasts now (slow motion after a point). */
export const frameMs = (gm: VGame, fps = 25) => 1000 / (gm.phase === 'slow' ? 5 : fps);

// ---- online snapshots: everything the guest needs to draw a frame, as one array of small integers ----
const SND: (keyof Sounds)[] = ['pika', 'chu', 'pipikachu', 'powerhit', 'ground'];
export const SNAP_LEN = 4 + 2 * 5 + 11 + 1;
export type VSnap = number[];
/** The match as the host has it now, with the sounds of the frames since the last snapshot. */
export function snapOf(gm: VGame, snd: Sounds = {}): VSnap {
  const { p, ball: b } = gm.court;
  const bits = SND.reduce((a, k, i) => a | (snd[k] ? 1 << i : 0), 0);
  return [
    V_PHASES.indexOf(gm.phase), gm.t, gm.score[0], gm.score[1],
    ...p.flatMap(k => [k.x, k.y, k.state, k.frame, k.dive]),
    b.x, b.y, b.rot, b.punchX, b.punchY, b.punchR, b.prevX, b.prevY, b.prev2X, b.prev2Y, b.power ? 1 : 0,
    bits,
  ];
}
const okNum = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 100_000;
/** Put a host's snapshot onto the guest's copy of the match. Returns the sounds to play, or null for a bad snapshot. */
export function applySnap(gm: VGame, s: unknown): Sounds | null {
  if (!Array.isArray(s) || s.length !== SNAP_LEN || !s.every(okNum)) return null;
  const n = s as number[];
  const ph = V_PHASES[n[0]!];
  if (!ph) return null;
  gm.phase = ph; gm.t = n[1]!; gm.score = [n[2]!, n[3]!];
  let i = 4;
  for (const k of gm.court.p) { k.x = n[i++]!; k.y = n[i++]!; k.state = n[i++]!; k.frame = n[i++]!; k.dive = n[i++]!; }
  const b = gm.court.ball;
  b.x = n[i++]!; b.y = n[i++]!; b.rot = n[i++]!; b.punchX = n[i++]!; b.punchY = n[i++]!; b.punchR = n[i++]!;
  b.prevX = n[i++]!; b.prevY = n[i++]!; b.prev2X = n[i++]!; b.prev2Y = n[i++]!; b.power = n[i++] === 1;
  const bits = n[i]!;
  const snd: Sounds = {};
  SND.forEach((k, j) => { if (bits & (1 << j)) snd[k] = true; });
  return snd;
}
/** Sounds of several frames together (a snapshot may cover more than one when the host's timer runs late). */
export const mergeSounds = (a: Sounds, b: Sounds): Sounds => ({ ...a, ...Object.fromEntries(Object.entries(b).filter(([, v]) => v)) });
/** A guest's input as sent: x / y and a count of hit presses (a new count = a press, so none is lost or doubled). */
export interface NetInput { x: number; y: number; h: number }
export function readNetInput(d: unknown, lastHits: number): { input: Input; hits: number } | null {
  const v = d as NetInput | null;
  if (!v || ![-1, 0, 1].includes(v.x) || ![-1, 0, 1].includes(v.y) || !Number.isInteger(v.h) || v.h < 0) return null;
  return { input: { x: v.x as Input['x'], y: v.y as Input['y'], hit: v.h > lastHits }, hits: Math.max(lastHits, v.h) };
}
export { WIN_SCORE };
