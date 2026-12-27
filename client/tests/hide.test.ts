import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import { HOWTO } from '../src/game/games/howto';
import { freshHide, HIDE_MAPS, hidersOf, hideRank, hideStepRoom, hideTick, HIDE_S, kindsOf, layThings, MISS_S, openGround, quiver, SEEK_S, seekerOf, SHOW_S, SOLO_BOTS, soloPay, thingAt, type Ground, type HideState } from '../src/game/games/hide';

const ground = (id: string) => JSON.parse(readFileSync(`public/region/asdal/${id}.json`, 'utf8')) as Ground;
const index = JSON.parse(readFileSync('public/town/follow/index.json', 'utf8')) as Record<string, unknown>;
describe('메타몽 숨바꼭질', () => {
  it('every map: pictures there, things on open ground, hiders look like something that is about, the same on every device', () => {
    for (const m of HIDE_MAPS) {
      for (const o of m.obj) expect(existsSync(`public/town/chars/${o}.png`), o).toBe(true);
      for (const s of m.mon) expect(index[s], s).toBeTruthy();
      const g = ground(m.id), open = openGround(g), l = layThings(m, g, 77, 6);
      expect(l.filter(o => o.bot)).toHaveLength(6); expect(l.length).toBeGreaterThan(34); expect(layThings(m, g, 77, 6)).toEqual(l);
      const about = new Set(l.filter(o => !o.bot).map(o => o.kind)); for (const k of kindsOf(m)) expect(about.has(k), k).toBe(true);
      for (const o of l) { for (const a of o.legs) expect(open.has(a.y * g.w + a.x)).toBe(true); if (!o.bot && o.kind[0] === 'o') expect(o.legs).toHaveLength(1); if (o.kind[0] === 'm') expect(o.legs.length).toBeGreaterThan(5); }
      for (let t = 0; t < SEEK_S; t += 7) { const seen = new Set<string>(); for (const o of l) { const p = o.legs.filter(x => x.t <= t).pop()!, k = `${p.x},${p.y}`; expect(seen.has(k)).toBe(false); seen.add(k); const q = thingAt(o, t); expect(Math.abs(q.x - p.x) + Math.abs(q.y - p.y)).toBeLessThanOrEqual(1); } }
      // nothing standing still ever shuts a way: the seeker can walk round all of them
      const still = new Set(l.filter(o => o.kind[0] === 'o').map(o => o.legs[0]!.y * g.w + o.legs[0]!.x)), left = openGround({ ...g, walk: g.walk.map((r, y) => [...r].map((c, x) => (still.has(y * g.w + x) ? '0' : c)).join('')) });
      expect(left.size).toBe(open.size - still.size);
    }
  });
  it('every hider quivers, decoys have no part in it', () => {
    for (const id of ['b0', 'b3', '심향']) { let n = 0, was = 0; for (let t = 0; t < SEEK_S; t += 0.1) { const q = quiver(id, 5, t); if (q && !was) n++; was = q; } expect(n).toBeGreaterThanOrEqual(8); }
    expect(quiver('b0', 5, -3)).toBe(0);
  });
  it('alone: the pay and the text agree', () => {
    expect(soloPay(0, 0)).toBe(0); expect(soloPay(5, 60)).toBe(250); expect(soloPay(SOLO_BOTS, 60)).toBe(450);
    const t = JSON.stringify(HOWTO.hide); for (const w of ['50 TP', '2.5 TP', `${HIDE_S}초`, `${SEEK_S / 60}분`, `${MISS_S}초`, '14초', '7초']) expect(t, w).toContain(w);
  });
  const here = ['a', 'b', 'c'];
  const begin = (o: Record<string, unknown> = {}) => { let s = freshHide('a', 'A'); const r = new Rng(3), rnd = () => r.next(); for (const p of ['b', 'c']) s = hideStepRoom(s, 'a', p, { t: 'hd-hello', name: p, look: 'f' }, here, 0)!; s = hideStepRoom(s, 'a', 'a', { t: 'hd-set', bots: 1, ...o }, here, 0)!; return hideStepRoom(s, 'a', 'a', { t: 'hd-start' }, here, 0, rnd)!; };
  it('friends: everybody seeks once and only players seek; finds, misses, taunts and points', () => {
    let s = begin(), now = 0; const seekers: string[] = [];
    for (let i = 0; i < 3; i++) {
      const k = seekerOf(s)!, [x, y] = hidersOf(s) as [string, string], tag = { m: s.match, r: i }; seekers.push(k);
      expect(s.phase).toBe('hide'); expect(hideStepRoom(s, 'a', k, { t: 'hd-found', ...tag, id: x }, here, now)).toBeNull();
      now = s.until; s = hideTick(s, here, now)!; expect(s.phase).toBe('seek');
      expect(hideStepRoom(s, 'a', x, { t: 'hd-found', ...tag, id: y }, here, now)).toBeNull(); // only the seeker finds
      expect(hideStepRoom(s, 'a', k, { t: 'hd-found', ...tag, id: 'd3' }, here, now)).toBeNull();
      const u = s.until; s = hideStepRoom(s, 'a', k, { t: 'hd-miss', ...tag }, here, now)!; expect(s.until).toBe(u - MISS_S * 1000);
      s = hideStepRoom(s, 'a', x, { t: 'hd-taunt', ...tag }, here, now + 1000)!; expect(hideStepRoom(s, 'a', x, { t: 'hd-taunt', ...tag }, here, now + 2000)).toBeNull();
      now += 45_000; s = hideStepRoom(s, 'a', k, { t: 'hd-found', ...tag, id: x }, here, now)!; s = hideStepRoom(s, 'a', k, { t: 'hd-found', ...tag, id: 'b0' }, here, now)!;
      expect(s.phase).toBe('seek'); now = s.until; s = hideTick(s, here, now)!; expect(s.phase).toBe('show');
      expect(s.got).toEqual({ [k]: 3, [x]: 2 + 1, [y]: Math.floor((SEEK_S - MISS_S) / 20) + 3 });
      now += SHOW_S * 1000; s = hideTick(s, here, now)!;
    }
    expect(s.phase).toBe('end'); expect(seekers.sort()).toEqual(here); expect(hideRank(s)).toHaveLength(3);
  });
  it('the seeker leaving ends the round, a hider leaving is not waited for, the last one alone ends the game', () => {
    let s = begin({ bots: 0 }); const k = seekerOf(s)!; s = hideTick(s, here, s.until)!;
    const t: HideState = hideStepRoom(s, 'a', k, { t: 'hd-bye' }, here, s.since + 5000)!; expect(t.phase).toBe('show'); expect(hideTick(t, here, t.until)!.phase).toBe('hide');
    const [x, y] = hidersOf(s) as [string, string]; s = hideStepRoom(s, 'a', k, { t: 'hd-found', m: s.match, r: 0, id: x }, here, s.since + 5000)!; expect(s.phase).toBe('seek');
    s = hideStepRoom(s, 'a', 'a', { t: 'hd-gone', who: y }, here, s.since + 9000)!; expect(s.phase === 'show' || y === 'a').toBe(true);
    s = hideStepRoom(s, 'a', x, { t: 'hd-bye' }, here, s.since + 9500)!; expect(s.phase).toBe('end');
  });
});
