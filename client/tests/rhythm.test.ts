import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { CLEAR, chartOf, FADE, SONG_KINDS, sourceOf, hardness, KEYS, LANES, noteRhythm, Play, rankOf, resultOf, RHYTHM_RATE, rhythmPay, clearedSongs, SONG_IDS, songOf, threeWays, WINDOW, type Level } from '../src/game/games/rhythm';
import { cleanResult, freshRhythm, GRACE_MS, LEAD_MS, LOAD_MS, rhythmRank, rhythmStep, rhythmTick, validRhythm, type RhythmState } from '../src/game/games/rhythmRoom';
import { HOWTO } from '../src/game/games/howto';

const LV: Level[] = [0, 1, 2];
/** Tracks whose loop comes in off the beat: the notes end before it. */
const SHIFTED = new Set(['battle_skull_grunt']);
/** Plays a chart with every press `off` seconds away; `skip` = notes left out. */
function run(id: string, lv: Level, off = 0, skip = (_: number) => false) {
  const p = new Play(chartOf(id, lv)), ev: [number, () => void][] = []; p.notes.forEach((n, i) => { if (skip(i)) return; ev.push([n.t + off, () => p.press(n.lane, n.t + off)]); const up = n.to > n.t ? n.to : n.t + Math.max(off, 0) + 0.03; ev.push([up + (n.to > n.t ? 0 : 0), () => p.release(n.lane, up)]); });
  ev.sort((a, b) => a[0] - b[0]); for (const [t, f] of ev) { p.tick(t); f(); } p.tick(songOf(id)!.end + 5); return p;
}
describe('포켓몬 리듬 스테이지', () => {
  it('eighty songs with three levels each, playable by two hands', () => {
    expect(SONG_IDS).toHaveLength(80); expect(new Set(SONG_IDS.map(s => songOf(s)!.name)).size).toBe(80);
    for (const id of SONG_IDS) { const s = songOf(id)!; let was = 0; for (const lv of LV) {
      const c = chartOf(id, lv), len = s.end - s.off; expect(c.length, id).toBeGreaterThan(was); was = c.length; expect(c[0]!.t, id).toBeGreaterThan(0.3); expect(Math.max(...c.map(n => n.to)), id).toBeLessThanOrEqual(s.end + 0.01);
      const byLane = [0, 0, 0, 0].map(() => -9); let prev = -9;
      for (const n of c) { expect(n.lane).toBeGreaterThanOrEqual(0); expect(n.lane).toBeLessThan(LANES); expect(n.t, `${id} ${lv} goes on in order`).toBeGreaterThanOrEqual(prev); expect(n.t - byLane[n.lane]!, `${id} ${lv} ${n.t}: the same key twice at once`).toBeGreaterThan(0.09); byLane[n.lane] = n.to; prev = n.t; }
      for (const n of c) expect(c.filter(q => Math.abs(q.t - n.t) < 0.02).length, `${id} ${lv}: three at once`).toBeLessThanOrEqual(2);
      expect(c.length / len, `${id} ${lv} notes a second`).toBeLessThan([2.4, 4.4, 7.5][lv]!);
    } expect(hardness(id, 0)).toBeLessThan(hardness(id, 1)); expect(hardness(id, 1)).toBeLessThan(hardness(id, 2)); }
  });
  it('every song says whose music it is, and is heard to its end', () => {
    for (const id of SONG_IDS) { const s = songOf(id)!; expect(s.game.length && s.of.length, id).toBeGreaterThan(0); expect(SONG_KINDS[s.kind], id).toBeTruthy(); expect(!!s.by, `${id}: fan pieces name who wrote them`).toBe(s.kind === 'fan'); expect(sourceOf(s)).toContain(s.of); expect(s.end, id).toBeGreaterThan(80);
      if (s.loop) { expect(s.loop[1] - s.loop[0], id).toBeGreaterThan(15); expect(s.end, `${id}: once through before it fades`).toBeGreaterThan(s.loop[1] - 1); const b = (s.loop[1] - s.loop[0]) * s.bpm / 60; if (!SHIFTED.has(id)) expect(Math.abs(b - Math.round(b)) * 60 / s.bpm, `${id}: the loop is on the beat`).toBeLessThan(0.004); }
      for (const lv of LV) { const c = chartOf(id, lv), z = c[c.length - 1]!; expect(c.filter(n => Math.abs(n.t - z.t) < 0.01).length, `${id} ends with both hands`).toBe(2); expect(z.t, id).toBeCloseTo(s.end - FADE, 0); } }
  });
  it('exact play is a million points, a little late is GREAT, and what is left out is a MISS', () => {
    for (const id of SONG_IDS) for (const lv of LV) { const p = run(id, lv); expect(p.tally.miss, `${id} ${lv}`).toBe(0); expect(p.score, `${id} ${lv}`).toBe(1_000_000); expect(p.over).toBe(true); expect(rankOf(p.acc)).toBe('S'); }
    const id = SONG_IDS[0]!, none = run(id, 1, 0, () => true); expect(none.score).toBe(0); expect(none.tally.miss).toBe(none.notes.length);
    const late = run(id, 0, 0.07); expect(late.tally.great).toBeGreaterThan(late.notes.length * 0.9); const third = run(id, 1, 0, i => i % 3 === 0); expect(third.acc).toBeCloseTo(1 - Math.ceil(third.notes.length / 3) / third.notes.length, 1);
  });
  it('pressing wildly gains nothing: a note counts once and the wrong lane not at all', () => {
    const p = new Play(chartOf(SONG_IDS[0]!, 0)), n = p.notes.find(q => q.to === q.t)!; p.tick(n.t); expect(p.press((n.lane + 1) % 4, n.t)).toBeFalsy(); expect(p.press(n.lane, n.t)?.judge).toBe('perfect'); p.release(n.lane, n.t + 0.01); expect(p.press(n.lane, n.t + 0.02)).toBeFalsy(); expect(p.tally.perfect).toBe(1);
  });
  it('a press takes the note that was meant, a slipped finger may come back, and the habit is told', () => {
    const n = (t: number, lane = 0, to = t) => ({ t, lane, to });
    const p = new Play([n(1), n(1.17)]); expect(p.press(0, 1.08)!.off).toBeCloseTo(0.08); p.release(0, 1.1); expect(p.press(0, 1.2)!.off).toBeCloseTo(0.03);   // a little late: still the first one
    const q = new Play([n(1), n(1.17)]); expect(q.press(0, 1.13)!.off).toBeCloseTo(-0.04); expect(q.tick(1.2).map(h => h.judge)).toEqual(['miss']);   // the first one left out: the second is played as it should
    const h = new Play([n(1, 2, 3)]); h.press(2, 1); expect(h.release(2, 1.5)).toBeNull(); h.tick(1.6); expect(h.press(2, 1.65)).toBeNull(); expect(h.tick(3.01)[0]!.judge).toBe('perfect'); expect(h.tally.miss).toBe(0); expect(h.over).toBe(true);
    const g = new Play([n(1, 2, 3)]); g.press(2, 1); g.release(2, 1.5); expect(g.tick(1.71)[0]!.judge).toBe('miss'); expect(g.press(2, 1.8)).toBeNull(); expect(g.over).toBe(true);
    expect(run(SONG_IDS[0]!, 1, 0.022).lean).toBe(22); expect(resultOf(SONG_IDS[0]!, 1, run(SONG_IDS[0]!, 1, -0.03)).lean).toBe(-30); expect(p.lean).toBeNull();
  });
  it('TP goes by length, level and accuracy; the records keep the best', () => {
    const id = SONG_IDS[0]!; expect(rhythmPay(id, 2, 1)).toBeGreaterThan(rhythmPay(id, 0, 1)); expect(rhythmPay(id, 1, 0.5)).toBeCloseTo(rhythmPay(id, 1, 1) / 2, -1); expect(rhythmPay(id, 1, 0)).toBe(0);
    for (const s of SONG_IDS) for (const lv of LV) { const mins = (songOf(s)!.end - songOf(s)!.off) / 60; expect(rhythmPay(s, lv, 1) / mins).toBeCloseTo(RHYTHM_RATE[lv]!, -1); }
    const m = {}; expect(noteRhythm(m, resultOf(id, 0, run(id, 0)))).toBe(true); expect(noteRhythm(m, resultOf(id, 0, run(id, 0, 0.07)))).toBe(false); expect(clearedSongs(m)).toBe(1); expect(clearedSongs(m, 2)).toBe(0); expect(threeWays(m)).toBe(0); for (const lv of LV) noteRhythm(m, resultOf(id, lv, run(id, lv))); expect(threeWays(m)).toBe(1);
  });
  it('the explanation says the same numbers', () => {
    const t = JSON.stringify(HOWTO.rhythm); for (const r of RHYTHM_RATE) expect(t).toContain(String(r)); for (const w of Object.values(WINDOW)) expect(t).toContain(String(w)); expect(t).toContain(`${CLEAR * 100}%`); for (const k of KEYS) expect(t).toContain(k.toUpperCase());
    expect(existsSync('src/data/rhythm.json')).toBe(true);
  });
  it('a room: everybody loads, plays at once, and the most points win', () => {
    let s: RhythmState = freshRhythm('a', 'A'); const go = (from: string, d: Record<string, unknown> & { t: string }, now = 0) => { const r = rhythmStep(s, 'a', from, d, ['a', 'b', 'c'], now); if (r) s = r; return !!r; };
    go('b', { t: 'ry-hello', name: 'B', mon: { sp: 'pikachu', shiny: true } }); go('c', { t: 'ry-hello', name: 'C', mon: { sp: '<img>' } }); expect(s.players).toEqual(['a', 'b', 'c']); expect(s.mons.b).toEqual({ sp: 'pikachu', shiny: true }); expect(s.mons.c).toBeUndefined();
    expect(go('b', { t: 'ry-song', id: SONG_IDS[3] })).toBe(false); expect(go('a', { t: 'ry-song', id: SONG_IDS[3] })).toBe(true); go('b', { t: 'ry-level', n: 2 }); expect(go('b', { t: 'ry-start' })).toBe(false); go('a', { t: 'ry-start' }, 1000); expect(s.phase).toBe('load'); const m = s.match;
    go('a', { t: 'ry-ready', m }, 1500); go('b', { t: 'ry-ready', m }, 1600); expect(s.phase).toBe('load'); go('c', { t: 'ry-ready', m }, 2000); expect(s.phase).toBe('play'); expect(s.at).toBe(2000 + LEAD_MS); expect(validRhythm(JSON.parse(JSON.stringify(s)))).toBe(true);
    const id = SONG_IDS[3]!, r = resultOf(id, 1, run(id, 1)), r2 = resultOf(id, 2, run(id, 2, 0.07)); expect(go('b', { t: 'ry-done', m, r })).toBe(false); // not b's level
    go('a', { t: 'ry-done', m, r }); go('b', { t: 'ry-done', m, r: r2 }); expect(s.phase).toBe('play'); go('a', { t: 'ry-gone', who: 'c' }); expect(s.phase).toBe('end'); expect(rhythmRank(s).map(q => q.p)).toEqual(['a', 'b']); expect(cleanResult({ ...r, score: 9e9 }, id, 1)).toBeNull();
  });
  it('a room never waits for ever', () => {
    let s = rhythmStep(freshRhythm('a', 'A'), 'a', 'b', { t: 'ry-hello', name: 'B' }, ['a', 'b'], 0)!; s = rhythmStep(s, 'a', 'a', { t: 'ry-start' }, ['a', 'b'], 0)!; expect(rhythmTick(s, [], LOAD_MS - 1)).toBeNull(); s = rhythmTick(s, [], LOAD_MS)!; expect(s.phase).toBe('play'); s = rhythmTick(s, [], s.at + songOf(s.song)!.end * 1000 + GRACE_MS)!; expect(s.phase).toBe('end');
  });
});
