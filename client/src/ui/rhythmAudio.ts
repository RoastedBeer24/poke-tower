// The sound of 포켓몬 리듬 스테이지: a song played through Web Audio, so that the notes can follow its own clock, and the ticks of the latency check.
// The song's time as one HEARS it = the audio clock less what the device needs to bring sound out (its own report) less the player's own setting (`latency`).
import { AUDIO_BASE, vol } from './audio';
import { FADE } from '../game/games/rhythm';

let ctx: AudioContext | null = null;
export const rhythmCtx = () => { ctx ??= new AudioContext({ latencyHint: 'interactive' }); if (ctx.state === 'suspended') void ctx.resume(); return ctx; };
const songs = new Map<string, Promise<AudioBuffer>>();
/** Seconds of silence a browser leaves before a song: Safari keeps what the mp3 coder put there (its tag says how much), the others cut it off as the charts expect. */
const lead = new WeakMap<AudioBuffer, number>();
function leadOf(u: Uint8Array, dur: number): number {
  let s = ''; for (let i = 0; i < Math.min(6000, u.length); i++) s += String.fromCharCode(u[i]!);
  const x = Math.max(s.indexOf('Xing'), s.indexOf('Info')), l = x < 0 ? -1 : s.indexOf('LAME', x) >= 0 ? s.indexOf('LAME', x) : s.indexOf('Lavc', x); if (l < 0) return 0;
  const all = (((u[x + 8]! << 24) | (u[x + 9]! << 16) | (u[x + 10]! << 8) | u[x + 11]!) * 1152) / 44100, delay = (u[l + 21]! << 4) | (u[l + 22]! >> 4);
  return Math.abs(dur - all) < 0.012 ? (delay + 529) / 44100 : 0;
}
/** Fetched and unpacked; the last two are kept. */
export function loadSong(id: string): Promise<AudioBuffer> {
  let p = songs.get(id); if (p) return p;
  p = (async () => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25_000); try { const r = await fetch(`${AUDIO_BASE}/bgm/${id}.mp3`, { signal: stop.signal }); if (!r.ok) throw new Error(String(r.status)); const raw = await r.arrayBuffer(), head = new Uint8Array(raw.slice(0, 6000)), b = await rhythmCtx().decodeAudioData(raw); lead.set(b, leadOf(head, b.duration)); return b; } finally { clearTimeout(t); } })();
  songs.set(id, p); p.catch(() => songs.delete(id)); if (songs.size > 2) songs.delete([...songs.keys()].find(k => k !== id)!); return p;
}

// ---------------- the player's own settings, kept on the device (a phone and a PC differ) ----------------
export interface RhythmSet { /** ms the sound comes later than the picture */ lat: number; /** how fast the notes come, 1-10 */ speed: number; /** ms one plays late as a rule: taken off every press, the picture stays */ adj: number; /** the four lanes' keys (KeyboardEvent.code) */ keys: string[] }
export const ADJ = 80, LANE_KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
/** What stands on a key. */
export const codeKo = (c: string) => c.replace(/^(Key|Digit)/, '').replace('Numpad', '숫자판 ').replace('Semicolon', ';').replace('Quote', "'").replace('Comma', ',').replace('Period', '.').replace('Slash', '/').replace('BracketLeft', '[').replace('BracketRight', ']');
export const LAT = 300;
export function rhythmSet(): RhythmSet { try { const s = JSON.parse(localStorage.getItem('pt:rhythm') ?? '{}') as Partial<RhythmSet>; return { lat: Math.max(-LAT, Math.min(LAT, Number(s.lat) || 0)), speed: Math.max(1, Math.min(10, Number(s.speed) || 5)), adj: Math.max(-ADJ, Math.min(ADJ, Number(s.adj) || 0)), keys: Array.isArray(s.keys) && s.keys.length === 4 && s.keys.every(k => typeof k === 'string') ? s.keys : LANE_KEYS }; } catch { return { lat: 0, speed: 5, adj: 0, keys: LANE_KEYS }; } }
export const keepRhythmSet = (p: Partial<RhythmSet>) => { try { localStorage.setItem('pt:rhythm', JSON.stringify({ ...rhythmSet(), ...p })); } catch { /* not kept */ } };

/** The track with a hair of silence behind it, where its loop is said to end after its last sound. */
const pads = new WeakMap<AudioBuffer, AudioBuffer>();
function padded(c: AudioContext, b: AudioBuffer, to: number): AudioBuffer {
  if (to <= b.duration) return b; const had = pads.get(b); if (had) return had; const l = c.createBuffer(b.numberOfChannels, Math.ceil(to * b.sampleRate) + 1, b.sampleRate); for (let i = 0; i < b.numberOfChannels; i++) l.copyToChannel(b.getChannelData(i), i); pads.set(b, l); return l;
}

/** One song being played. `time(at)` = seconds of the song at a moment of `performance.now()`. */
export class SongPlayer {
  private src: AudioBufferSourceNode | null = null; private gain: GainNode; private zero = 0; private lag = 0; private ds: number[] = []; private os: number[] = []; private lead: number; private held: number | null = null;
  constructor(private c: AudioContext, private buf: AudioBuffer, private song: { end: number; from: number; loop?: [number, number] }, private lat: number) { this.lead = lead.get(buf) ?? 0; if (song.loop) this.buf = padded(c, buf, song.loop[1] + this.lead); this.gain = c.createGain(); this.gain.connect(c.destination); this.sync(); }
  /** The audio clock moves in little jumps: against the page's clock the middle one of the last differences is steady. */
  sync() { const d = performance.now() / 1000 - this.c.currentTime; this.ds.push(d); if (this.ds.length > 40) this.ds.shift(); const s = [...this.ds].sort((a, b) => a - b); this.lag = s[Math.floor(s.length / 2)]!;
    // (what the device says of its own delay wavers too)
    const o = this.c as AudioContext & { outputLatency?: number }; this.os.push(Math.min(0.4, o.outputLatency || o.baseLatency || 0)); if (this.os.length > 40) this.os.shift(); const q = [...this.os].sort((a, b) => a - b); this.outL = q[q.length >> 1]!; }
  private outL = 0;
  /** Starts so that the song's second `from` sounds `wait` seconds from now. */
  start(wait: number, from = 0) {
    this.src?.stop(); const c = this.c, s = c.createBufferSource(), v = vol('bgm'), at = c.currentTime + Math.max(0.05, wait); s.buffer = this.buf; s.connect(this.gain); this.zero = at - from; this.held = null;
    const g = this.gain.gain, soft = from > 0 ? 0.25 : this.song.from > 0 ? 0.03 : 0; g.cancelScheduledValues(0); g.setValueAtTime(soft ? 0.0001 : v, at); if (soft) g.linearRampToValueAtTime(v, at + soft);
    const f = this.zero + this.song.end - FADE + 0.5; if (f > at + soft) { g.setValueAtTime(v, f); g.linearRampToValueAtTime(0.0001, f + FADE - 0.6); }
    // (the track's own second: past the end of its loop it is somewhere in it again)
    let p = this.song.from + from; if (this.song.loop) { const [a, z] = this.song.loop; s.loop = true; s.loopStart = a + this.lead; s.loopEnd = z + this.lead; if (p >= z) p = a + (p - a) % (z - a); }
    s.start(at, p + this.lead); this.src = s;
  }
  private get out() { return this.outL + this.lat / 1000; }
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
