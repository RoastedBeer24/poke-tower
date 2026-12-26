// 포켓몬 퍼즐리그's own little sounds: each panel of a clear pops a note higher than the one before, higher still along a chain
// (the original's way), made with Web Audio; the rest are the game's shared sounds.
import { vol } from './audio';


let ctx: AudioContext | null = null;
function tone(freq: number, sec: number, gain: number, type: OscillatorType, to = freq) {
  const v = vol('sfx') * gain;
  if (v <= 0) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + sec);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + sec);
  } catch { /* audio unavailable */ }
}
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
export const plPop = (n: number, chain: number) => { const k = Math.min(SCALE.length - 1, n) , f = 440 * 2 ** ((SCALE[k]! + Math.min(6, chain - 1) * 3) / 12); tone(f, 0.11, 0.22, 'triangle', f * 1.02); };
export const plSwap = () => tone(520, 0.045, 0.1, 'square', 700);
export const plLand = () => tone(170, 0.06, 0.1, 'triangle', 90);
export const plThud = (n: number) => tone(110, 0.22, 0.3 + Math.min(0.2, n * 0.01), 'triangle', 42);
export const plBeep = (go = false) => tone(go ? 880 : 520, go ? 0.3 : 0.12, 0.2, 'square');
export const plAlarm = () => tone(740, 0.16, 0.12, 'square', 560);
