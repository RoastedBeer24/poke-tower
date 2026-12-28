// Footsteps in the field: very short WebAudio noise ticks (no game in the repo has a footstep sound to borrow), shaped
// by the ground: a soft tap on earth and paving, a rustle in tall grass, a crunch on sand, a low splash now and then
// while surfing, a light plash at every step of wading. Volume: 설정 → 소리 → 발소리 (settings.footsteps, 0 = off), times the master and effect volumes.
import { getState } from './store';

export type Ground = 'ground' | 'grass' | 'sand' | 'water' | 'wade';
export type Gait = 'walk' | 'run' | 'bike';

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let last = 0;
let splash = 0;

/** The footstep volume, 0..1 (0.5 unless changed). */
export const stepVolume = () => {
  const s = getState().settings;
  return Math.max(0, Math.min(1, s.master * s.sfx * (s.footsteps ?? 0.5)));
};

export function footstep(ground: Ground, gait: Gait) {
  const v = stepVolume();
  if (v <= 0) return;
  // Surfing: no steps, a soft splash every few tiles.
  if (ground === 'water' && ++splash % 3) return;
  const nowMs = performance.now();
  if (nowMs - last < 55) return;
  last = nowMs;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') return;   // not unlocked by a tap / key yet: stay quiet rather than queue sounds
    if (!noise) {
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;   // no two steps quite alike
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const run = gait === 'run';
    // [filter, frequency, Q, peak, decay seconds]
    const shape: Record<Ground, [BiquadFilterType, number, number, number, number]> = {
      ground: ['lowpass', gait === 'bike' ? 500 : 1100, 0.7, run ? 0.16 : 0.12, run ? 0.035 : 0.05],
      grass: ['bandpass', 3200, 0.9, run ? 0.11 : 0.085, run ? 0.07 : 0.1],
      sand: ['bandpass', 1700, 0.8, run ? 0.13 : 0.1, run ? 0.05 : 0.075],
      water: ['lowpass', 700, 0.6, 0.12, 0.28],
      wade: ['bandpass', run ? 1500 : 1150, 0.7, run ? 0.17 : 0.12, run ? 0.13 : 0.18],
    };
    const [type, freq, q, peak, decay] = shape[ground];
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (ground === 'water' || ground === 'wade') f.frequency.exponentialRampToValueAtTime(ground === 'wade' ? 420 : 180, t + decay);
    f.Q.value = q;
    const amp = peak * v * (gait === 'bike' ? 0.5 : 1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + (ground === 'water' ? 0.03 : ground === 'wade' ? 0.012 : 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t, Math.random() * 0.2);
    src.stop(t + decay + 0.02);
  } catch {
    /* audio unavailable */
  }
}

/** Browsers allow audio only after a tap or key press: resume our context on the first one. */
if (typeof window !== 'undefined') {
  const wake = () => { if (ctx?.state === 'suspended') void ctx.resume(); };
  window.addEventListener('pointerdown', wake, { capture: true });
  window.addEventListener('keydown', wake, { capture: true });
}
