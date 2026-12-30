// The sound of 포켓몬 리듬 스테이지: a song played through Web Audio, so that the notes can follow its own clock, and the ticks of the latency check.
// The song's time as one HEARS it = the audio clock less what the device needs to bring sound out (its own report) less the player's own setting (`latency`).
import { AUDIO_BASE, vol } from './audio';

let ctx: AudioContext | null = null;
export const rhythmCtx = () => { ctx ??= new AudioContext({ latencyHint: 'interactive' }); if (ctx.state === 'suspended') void ctx.resume(); return ctx; };
const songs = new Map<string, Promise<AudioBuffer>>();
/** Fetched and unpacked; the last three are kept. */
export function loadSong(id: string): Promise<AudioBuffer> {
  let p = songs.get(id); if (p) return p;
  p = (async () => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25_000); try { const r = await fetch(`${AUDIO_BASE}/bgm/${id}.mp3`, { signal: stop.signal }); if (!r.ok) throw new Error(String(r.status)); return await rhythmCtx().decodeAudioData(await r.arrayBuffer()); } finally { clearTimeout(t); } })();
  songs.set(id, p); p.catch(() => songs.delete(id)); if (songs.size > 3) songs.delete([...songs.keys()].find(k => k !== id)!); return p;
}

// ---------------- the player's own settings, kept on the device (a phone and a PC differ) ----------------
export interface RhythmSet { /** ms the sound comes later than the picture */ lat: number; /** how fast the notes come, 1-10 */ speed: number }
export const LAT = 300;
export function rhythmSet(): RhythmSet { try { const s = JSON.parse(localStorage.getItem('pt:rhythm') ?? '{}') as Partial<RhythmSet>; return { lat: Math.max(-LAT, Math.min(LAT, Number(s.lat) || 0)), speed: Math.max(1, Math.min(10, Number(s.speed) || 5)) }; } catch { return { lat: 0, speed: 5 }; } }
export const keepRhythmSet = (p: Partial<RhythmSet>) => { try { localStorage.setItem('pt:rhythm', JSON.stringify({ ...rhythmSet(), ...p })); } catch { /* not kept */ } };

/** One song being played. `time(at)` = seconds of the song at a moment of `performance.now()`. */
export class SongPlayer {
  private src: AudioBufferSourceNode | null = null; private gain: GainNode; private zero = 0; private lag = 0; private ds: number[] = []; private held: number | null = null;
  constructor(private c: AudioContext, private buf: AudioBuffer, private end: number, private full: boolean, private lat: number) { this.gain = c.createGain(); this.gain.connect(c.destination); this.sync(); }
  /** The audio clock moves in little jumps: against the page's clock the middle one of the last differences is steady. */
  sync() { const d = performance.now() / 1000 - this.c.currentTime; this.ds.push(d); if (this.ds.length > 40) this.ds.shift(); const s = [...this.ds].sort((a, b) => a - b); this.lag = s[Math.floor(s.length / 2)]!; }
  /** Starts so that the song's second `from` sounds `wait` seconds from now. */
  start(wait: number, from = 0) {
    this.src?.stop(); const c = this.c, s = c.createBufferSource(), v = vol('bgm'), at = c.currentTime + Math.max(0.05, wait); s.buffer = this.buf; s.connect(this.gain); this.zero = at - from; this.held = null;
    const g = this.gain.gain; g.cancelScheduledValues(0); g.setValueAtTime(from > 0 ? 0.0001 : v, at); if (from > 0) g.linearRampToValueAtTime(v, at + 0.25);
    if (!this.full) { const f = this.zero + this.end - 1.6; if (f > at + 0.3) { g.setValueAtTime(v, f); g.linearRampToValueAtTime(0.0001, f + 1.5); } }
    s.start(at, from); this.src = s;
  }
  private get out() { const c = this.c as AudioContext & { outputLatency?: number }; return Math.min(0.4, (c.outputLatency || c.baseLatency || 0)) + this.lat / 1000; }
  time(at = performance.now()) { return this.held ?? at / 1000 - this.lag - this.zero - this.out; }
  pause() { if (this.held !== null) return; this.held = this.time(); try { this.src?.stop(); } catch { /* over already */ } this.src = null; }
  get paused() { return this.held !== null; }
  /** Goes on a little before where it stopped, after `wait` seconds of silence. */
  resume(wait: number, back = 1.2) { const t = Math.max(0, (this.held ?? 0) + this.out - back); if ((this.held ?? 0) < 0) this.start(wait, 0); else this.start(wait, t); }
  stop() { try { this.src?.stop(); } catch { /* over already */ } this.src = null; this.gain.disconnect(); }
}
/** A short tick at a moment of the audio clock (the latency check, the count before a song). */
export function tickAt(c: AudioContext, at: number, high = false) { const o = c.createOscillator(), g = c.createGain(), v = Math.max(0.15, vol('sfx')) * 0.35; o.frequency.value = high ? 1760 : 1174; o.type = 'triangle'; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07); o.connect(g).connect(c.destination); o.start(at); o.stop(at + 0.08); }
let noise: AudioBuffer | null = null;
/** The clap of a note hit. */
export function clap(j: 'perfect' | 'great' | 'good') {
  const v = vol('sfx') * (j === 'perfect' ? 0.2 : j === 'great' ? 0.15 : 0.1); if (v <= 0 || !ctx) return; const c = ctx;
  if (!noise) { noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = j === 'perfect' ? 2600 : 1800; f.Q.value = 0.8; g.gain.value = v; s.connect(f).connect(g).connect(c.destination); s.start();
}
