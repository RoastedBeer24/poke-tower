import { cryUrl } from '../game/dex';
import { getState } from './store';

const vol = (kind: 'sfx' | 'bgm') => {
  const s = getState().settings;
  return Math.max(0, Math.min(1, s.master * s[kind]));
};

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Short synthesized blips for UI feedback. */
export function sfx(kind: 'select' | 'confirm' | 'hit' | 'super' | 'weak' | 'faint' | 'heal' | 'ball' | 'catch' | 'level' | 'error') {
  const v = vol('sfx');
  const a = v > 0 ? audio() : null;
  if (!a) return;
  const seq: Record<string, [number, number, OscillatorType][]> = {
    select: [[880, 0.04, 'square']],
    confirm: [[660, 0.05, 'square'], [990, 0.07, 'square']],
    hit: [[180, 0.08, 'sawtooth'], [120, 0.08, 'sawtooth']],
    super: [[220, 0.06, 'sawtooth'], [160, 0.06, 'sawtooth'], [110, 0.1, 'sawtooth']],
    weak: [[140, 0.08, 'triangle']],
    faint: [[440, 0.1, 'square'], [330, 0.1, 'square'], [220, 0.2, 'square']],
    heal: [[523, 0.08, 'sine'], [659, 0.08, 'sine'], [784, 0.12, 'sine']],
    ball: [[300, 0.05, 'square'], [600, 0.05, 'square']],
    catch: [[523, 0.1, 'square'], [659, 0.1, 'square'], [784, 0.1, 'square'], [1046, 0.25, 'square']],
    level: [[587, 0.08, 'square'], [784, 0.08, 'square'], [988, 0.16, 'square']],
    error: [[200, 0.12, 'square']],
  };
  let t = a.currentTime;
  for (const [f, d, type] of seq[kind]) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(v * 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + d);
    t += d;
  }
}

export function playCry(species: string) {
  const v = vol('sfx');
  if (v <= 0) return;
  try {
    const el = new Audio(cryUrl(species));
    el.volume = v * 0.5;
    void el.play().catch(() => undefined);
  } catch {
    /* audio unavailable */
  }
}
