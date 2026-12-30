// How finely the maps (scene/hd.ts TIERS) and the fights are drawn: 설정 「그래픽」 = 자동 or one of the steps. By itself: a first guess from the kind of device and its graphics card, then a step down where frames come slowly
// (Town.tsx counts them), kept for three days. The choice belongs to the device (localStorage `pt:gfx:set`), never to the save: a phone and a PC share one save.
import { getState } from './store';
import { HD_Q } from './scene/hdSky';

/** -1 = the plain drawing, 0 낮음, 1 보통, 2 높음, 3 최고 */
export const GFX_KO = ['낮음', '보통', '높음', '최고'] as const;
const SET = 'pt:gfx:set', KEY = 'pt:gfx', KEPT = 3 * 86400e3;
const kept = (): number | null => { try { const [q, t] = (localStorage.getItem(KEY) ?? '').split(':').map(Number); if (t && Date.now() - t < KEPT) return Math.max(-1, Math.min(3, q!)); } catch { /* no storage */ } return null; };
/** the first guess: `gpu` = the graphics card's name ('' = not told) */
export function guessGfx(gpu: string, touch: boolean, cores = 8, memory = 8): number {
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return -1;   // no graphics card behind WebGL: the HD look would take seconds a frame
  if (touch) {
    const a = /adreno[^0-9]*(\d)(\d)\d/i.exec(gpu);
    if (a) return +a[1]! >= 7 || (+a[1]! === 6 && +a[2]! >= 5) ? 1 : 0;
    if (/mali-(t|4|g3|g5|g61|g68)|powervr|videocore/i.test(gpu)) return 0;
    return cores <= 4 || memory <= 3 ? 0 : 1;
  }
  if (/rtx|gtx (10[78]|16[56]|9[78])|radeon (rx [5-9]\d{3}|pro [wv]?\d{4})|arc\W+[ab][57]\d|apple m\d+ (pro|max|ultra)/i.test(gpu)) return 3;   // (a small or an old card is a card too, but not one for everything)
  if (/geforce (gt |mx|\d{3}m?\b)|quadro (k|nvs)/i.test(gpu)) return 1;
  return cores <= 4 && memory <= 4 ? 1 : 2;
}
let guess = 2, auto = HD_Q ?? 2, soft = false;
const start = () => HD_Q ?? (soft ? -1 : kept() ?? guess);
/** once, before the first map: ask the graphics card its name */
export function findGpu() {
  let name = '';
  try { const gl = document.createElement('canvas').getContext('webgl2'); if (gl) { const x = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); } } catch { /* can't tell */ }
  const nav = typeof navigator === 'undefined' ? {} : navigator as { hardwareConcurrency?: number; deviceMemory?: number };
  guess = guessGfx(name, typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, nav.hardwareConcurrency, nav.deviceMemory); soft = guess < 0; if (soft) guess = 0; auto = start();
}
export type GfxSet = 'auto' | -1 | 0 | 1 | 2 | 3;
let set: GfxSet | null = (() => { try { const v = localStorage.getItem(SET); return v === null ? null : v === 'auto' ? 'auto' : (Math.max(-1, Math.min(3, Number(v) || 0)) as GfxSet); } catch { return null; } })();
/** what the player chose here (before the choice existed: 「빛과 입체 그래픽」 off = the plain drawing) */
export const gfxSet = (): GfxSet => set ?? (getState().settings.hd === false ? -1 : 'auto');
/** 설정 「그래픽」 */
export function setGfx(v: GfxSet) { set = v; try { localStorage.setItem(SET, String(v)); if (v === 'auto') { localStorage.removeItem(KEY); localStorage.removeItem(FKEY); } } catch { /* no storage */ } if (v === 'auto') { auto = HD_Q ?? guess; fight = null; } }
/** the step to draw with now */
export const gfxLevel = (): number => { if (HD_Q !== null) return HD_Q; const v = gfxSet(); return v === 'auto' ? auto : v; };
/** what 자동 has come to */
export const gfxAuto = () => auto;
/** Too soon for another picture? A screen that asks 120, 144 or 240 times a second gets 60 to 90 (the lighter steps 60 at most): nobody sees the rest in a game of pixels, but the card, the fan and the battery do. 최고 chosen by hand = every time. */
export const tooSoon = (since: number, level = gfxLevel()) => since < (level < 2 ? 14 : gfxSet() === 3 ? 0 : 9.5);
/** A stretch of frames is slow for this step (a step down after two of them). */
export const slowFps = (fps: number, level: number) => fps < (level >= 2 ? 48 : level === 1 ? 40 : 24);

// ---- the fights drawn flat (전설 보스전, 레이드, 시공의 미궁, 타워 디펜스, 오토배틀): the same choice, but 자동 counts for itself, a slow map says nothing about them and the other way round
const FKEY = 'pt:gfx:fight'; let fight: number | null = null;
export const fightLevel = (): number => { const v = gfxSet(); if (HD_Q !== null) return Math.max(0, HD_Q); if (v !== 'auto') return Math.max(0, v); if (fight === null) { let k: number | null = null; try { const [q, t] = (localStorage.getItem(FKEY) ?? '').split(':').map(Number); if (t && Date.now() - t < KEPT) k = Math.max(0, Math.min(3, q!)); } catch { /* no storage */ } fight = k ?? Math.max(soft ? 1 : 0, guess); } return fight; };
/** what a fight's picture asks of a step: `low` = fewer sparks and softer light, `half` = the effects drawn anew every other picture (people and Pokemon every time) */
export const fightLook = (lowFx?: boolean) => { const q = fightLevel(); return { low: !!lowFx || q < 1, half: q < 2 }; };
/** Counts a fight's frames: `beat(now)` = is it time for a picture? Under a step's least speed for two stretches 자동 goes a step down; `on` is told of every change (also one made in the pause window). */
export function pacer(on: () => void) {
  let at = 0, t0 = 0, n = 0, bad = 0, was = fightLevel();
  return { beat(now: number) {
    const lv = fightLevel(); if (lv !== was) { was = lv; bad = 0; t0 = now; n = 0; on(); } if (tooSoon(now - at, lv)) return false; if (now - at > 400) { t0 = now; n = 0; } at = now; n++; const span = now - t0;
    if (span > 2500) { bad = slowFps((n / span) * 1000, Math.max(1, fightLevel())) ? bad + 1 : 0; t0 = now; n = 0; if (bad >= 2 && gfxSet() === 'auto' && fightLevel() > 0) { bad = 0; fight = fightLevel() - 1; try { localStorage.setItem(FKEY, `${fight}:${Date.now()}`); } catch { /* no storage */ } } }
    return true;
  } };
}
/** too slow: a step lighter (only 자동 does so; what the player chose stays) */
export function lowerGfx() { if (HD_Q !== null || gfxSet() !== 'auto' || auto < 0) return; auto--; try { localStorage.setItem(KEY, `${auto}:${Date.now()}`); } catch { /* no storage */ } }
