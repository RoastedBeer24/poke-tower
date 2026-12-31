// 포켓몬 리듬 스테이지 (게임기): press D F J K as the notes of a song reach the line. Rules only: the charts (data/rhythm.json, made out of the music by
// tools/rhythm.py), how a press is judged, points, ranks and pay. The screen: ui/components/games/Rhythm.tsx, RhythmField.tsx; the sound: ui/rhythmAudio.ts.
import SONGS from '../../data/rhythm.json';
import type { Level, RhythmResult, Tally } from './rhythmRecords';
export * from './rhythmRecords';

export type SongId = keyof typeof SONGS;
/** What kind of music it is, in the order of the menu. */
export const SONG_KINDS = { champ: '챔피언', gym: '체육관', elite: '사천왕', rival: '트레이너', legend: '전설', evil: '악의 조직', md: '불가사의 던전', fan: '팬 창작곡' } as const;
export type SongKind = keyof typeof SONG_KINDS;
interface Row { name: string; game: string; of: string; kind: string; by?: string; bpm: number; off: number; div: number; bar: number; end: number; from?: number; loop?: number[]; charts: string[] }
export interface Song { id: SongId; name: string; /** the game it is from */ game: string; /** whose or what place's music it is */ of: string; kind: SongKind; /** who wrote it (a fan's piece) */ by?: string; /** beats a minute */ bpm: number; /** when the first beat falls, in seconds */ off: number; /** steps a beat */ div: number; /** the first beat of a bar */ bar: number; /** where it ends: it fades away over the last `FADE` seconds */ end: number; /** where in the track it begins */ from: number; /** at the second of these seconds of the track it goes on from the first */ loop?: [number, number] }
export const FADE = 3.6;
export interface Note { /** seconds */ t: number; lane: number; /** where a held one is let go (= t for a plain one) */ to: number }
export const LANES = 4, KEYS = ['d', 'f', 'j', 'k'] as const;
export const LEVEL_KO = ['쉬움', '보통', '어려움'] as const;
export const SONG_IDS = Object.keys(SONGS) as SongId[];
export const songOf = (id: string): Song | null => { const s = (SONGS as Record<string, Row>)[id]; return s ? { id: id as SongId, name: s.name, game: s.game, of: s.of, kind: s.kind as SongKind, ...(s.by ? { by: s.by } : {}), bpm: s.bpm, off: s.off, div: s.div, bar: s.bar, end: s.end, from: s.from ?? 0, ...(s.loop ? { loop: [s.loop[0]!, s.loop[1]!] as [number, number] } : {}) } : null; };
/** Where a song is from, in one line. */
export const sourceOf = (s: Song) => `${s.by ? '팬 게임 ' : s.game.startsWith('LEGENDS') ? 'Pokémon ' : s.game.startsWith('불가사의') ? '포켓몬 ' : '포켓몬스터 '}${s.game} · ${s.of}${s.by ? ` · 작곡 ${s.by}` : ''}`;
const memo = new Map<string, Note[]>();
/** The notes of a song at a level, in time order. As text: steps since the note before ('z-' = 35 more), then the lane 0-3, or a-d and how many steps it is held. */
export function chartOf(id: string, level: Level): Note[] {
  const key = `${id}:${level}`, had = memo.get(key); if (had) return had;
  const s = (SONGS as Record<string, Row>)[id]!, c = s.charts[level]!, step = 60 / s.bpm / s.div, out: Note[] = []; let k = 0;
  for (let i = 0; i < c.length;) {
    while (c[i] === 'z' && c[i + 1] === '-') { k += 35; i += 2; }
    k += parseInt(c[i]!, 36); const l = c[i + 1]!, t = s.off + k * step;
    if (l >= 'a') { out.push({ t, lane: l.charCodeAt(0) - 97, to: t + parseInt(c[i + 2]!, 36) * step }); i += 3; } else { out.push({ t, lane: Number(l), to: t }); i += 2; }
  }
  memo.set(key, out); return out;
}
/** How hard it is, 1-15: how many notes a second come over the song and in its thickest four seconds (a harder level is always a step up). */
export function hardness(id: string, level: Level): number {
  const n = chartOf(id, level); let peak = 0; for (let i = 0, j = 0; i < n.length; i++) { while (n[i]!.t - n[j]!.t > 4) j++; peak = Math.max(peak, (i - j + 1) / 4); }
  const mean = n.length / Math.max(1, n[n.length - 1]!.t - n[0]!.t); return Math.max(level ? hardness(id, (level - 1) as Level) + 1 : 1, Math.min(15, Math.round((mean * 0.55 + peak * 0.45) * 2.35 - 2.4)));
}

// ---------------- judging ----------------
export type Judge = 'perfect' | 'great' | 'good' | 'miss';
/** Seconds off that still count (either way), and what each is worth. */
export const WINDOW: Record<Exclude<Judge, 'miss'>, number> = { perfect: 0.045, great: 0.09, good: 0.135 };
export const WORTH: Record<Judge, number> = { perfect: 1, great: 0.75, good: 0.4, miss: 0 };
export const JUDGE_KO: Record<Judge, string> = { perfect: 'PERFECT', great: 'GREAT', good: 'GOOD', miss: 'MISS' };
/** Letting a held one go this much early is still right; its end counts half a note. */
export const LET_GO = 0.14, TAIL = 0.5;
/** A finger that slips off a held one may come back within this; a note gone by waits this much longer for a press the device brings late. */
export const SLIP = 0.2, LATE = 0.03;
export const judgeOf = (d: number): Judge => { const a = Math.abs(d); return a <= WINDOW.perfect ? 'perfect' : a <= WINDOW.great ? 'great' : a <= WINDOW.good ? 'good' : 'miss'; };
export interface Hit { judge: Judge; lane: number; /** seconds early (-) or late (+) */ off: number; tail?: boolean }

/** One song being played: fed with the time of the song and the presses. */
export class Play {
  readonly notes: Note[]; /** 0 = still to come, 1 = being held, 2 = done, 3 = missed, 4 = held and slipped off */ readonly state: Uint8Array; private readonly slip: Float64Array; private readonly head: (Judge | null)[];
  private from = 0; combo = 0; best = 0; got = 0; readonly tally: Tally = { perfect: 0, great: 0, good: 0, miss: 0 }; readonly full: number; /** the line's keys that are down */ down = [false, false, false, false];
  /** how early (-) or late (+) every press was, for the hint at the end */ readonly offs: number[] = [];
  constructor(notes: Note[]) { this.notes = notes; this.state = new Uint8Array(notes.length); this.slip = new Float64Array(notes.length); this.head = notes.map(() => null); this.full = notes.reduce((n, x) => n + 1 + (x.to > x.t ? TAIL : 0), 0); }
  private mark(j: Judge, k: number, i: number, off: number, tail = false): Hit { this.got += WORTH[j] * k; if (!tail) this.tally[j]++; if (j === 'miss') this.combo = 0; else if (!tail) { this.combo++; this.best = Math.max(this.best, this.combo); } return { judge: j, lane: this.notes[i]!.lane, off, ...(tail ? { tail } : {}) }; }
  press(lane: number, t: number): Hit | null {
    this.down[lane] = true; let k = -1;
    for (let i = this.from; i < this.notes.length; i++) {
      const n = this.notes[i]!; if (n.t - t > WINDOW.good) break; if (n.lane !== lane) continue;
      if (this.state[i] === 4 && t < n.to && t - this.slip[i]! <= SLIP) { this.state[i] = 1; return null; }
      if (this.state[i] !== 0 || t - n.t > WINDOW.good) continue;
      // the first one due, but one all but gone by gives way to the next when that is what was meant
      if (k < 0) { k = i; if (t - n.t <= WINDOW.great) break; } else { if (Math.abs(t - n.t) <= WINDOW.great) k = i; break; }
    }
    if (k < 0) return null;
    const n = this.notes[k]!, off = t - n.t, j = judgeOf(off); this.head[k] = j; this.state[k] = n.to > n.t ? 1 : 2; this.offs.push(off); return this.mark(j, 1, k, off);
  }
  release(lane: number, t: number): Hit | null {
    this.down[lane] = false;
    for (let i = this.from; i < this.notes.length && this.notes[i]!.t < t + 1; i++) if (this.state[i] === 1 && this.notes[i]!.lane === lane) {
      if (t < this.notes[i]!.to - LET_GO) { this.state[i] = 4; this.slip[i] = t; return null; }
      this.state[i] = 2; return this.mark(this.head[i]!, TAIL, i, 0, true);
    }
    return null;
  }
  /** What time alone does: notes gone by, held ones held to their end. */
  tick(t: number): Hit[] {
    const out: Hit[] = [];
    for (let i = this.from; i < this.notes.length; i++) {
      const n = this.notes[i]!, s = this.state[i]!; if (n.t > t) break;
      if (s === 0 && t - n.t > WINDOW.good + LATE) { this.state[i] = 3; out.push(this.mark('miss', 1, i, 0)); }
      else if (s === 4 && t - this.slip[i]! > SLIP) { this.state[i] = 3; out.push(this.mark('miss', TAIL, i, 0, true)); }
      else if (s === 1 && t >= n.to) { this.state[i] = 2; out.push(this.mark(this.head[i]!, TAIL, i, 0, true)); }
    }
    while (this.from < this.notes.length && (this.state[this.from] === 2 || this.state[this.from] === 3)) this.from++;
    return out;
  }
  get over() { return this.from >= this.notes.length; }
  /** The middle one of all presses, in ms: how early (-) or late (+) one plays as a rule (null = too few to tell). */
  get lean(): number | null { const l = [...this.offs].sort((a, b) => a - b); return l.length < 20 ? null : Math.round(l[l.length >> 1]! * 1000); }
  /** 0-1 of all there is in the song. */
  get acc() { return this.full ? this.got / this.full : 0; }
  get score() { return scoreOf(this.acc, this.best, this.notes.length); }
}
/** A million at most: nine tenths by how exact, one by the longest combo. */
export const scoreOf = (acc: number, combo: number, notes: number) => Math.round(900_000 * acc + 100_000 * (notes ? combo / notes : 0));
export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';
export const RANKS: [Rank, number][] = [['S', 0.95], ['A', 0.88], ['B', 0.78], ['C', 0.65]];
export const rankOf = (acc: number): Rank => RANKS.find(([, a]) => acc >= a)?.[0] ?? 'D';
// ---------------- pay and records ----------------
/** TP for every minute of the song, by level, times how exact it was. */
export const RHYTHM_RATE = [120, 160, 200] as const;
export const rhythmPay = (id: string, level: Level, acc: number) => { const s = songOf(id); return s ? Math.round(((s.end - s.off) / 60) * RHYTHM_RATE[level] * Math.max(0, Math.min(1, acc))) : 0; };
export const resultOf = (song: string, level: Level, p: Play): RhythmResult => ({ song, level, score: p.score, acc: p.acc, combo: p.best, tally: { ...p.tally }, notes: p.notes.length, ...(p.lean === null ? {} : { lean: p.lean }) });
