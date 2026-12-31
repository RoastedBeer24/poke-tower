// 레이드 존 (game/raid/dens.ts) and what a raid is worth (game/raid/reward.ts).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DEN_AT, denById, denCells, denGround, denKinds, denNow, denOf, densNow, denShiny, denZones, epochOf, nextDenOf, OPEN, PERIOD, ZONES } from '../src/game/raid/dens';
import { RAID_KINDS, starsOf } from '../src/game/raid/stars';
import { forgetCleared, isCleared, noteCleared } from '../src/game/raid/cleared';
import { denWon } from '../src/game/raid/dens';
import { isOpen, startBlock, freshRaid } from '../src/game/raid/room';
import { BALL_RATE, claimOf, payOf, raidChance, raidWins, settleRaid, throwRaid, type RaidClaim } from '../src/game/raid/reward';
import { baseOf, GMAX_RAIDS, MEGA_RAIDS, modeOf, raidName, SECOND_KINDS, stoneOf } from '../src/game/raid/second';
import { raidBoss } from '../src/game/raid/bosses';
import { evolveOptions } from '../src/game/storage';
import { cleanMon } from '../src/game/validMon';
import { HOWTO } from '../src/game/games/howto';
import { DYNA_ATK, DYNA_SHELL, DYNA_T } from '../src/game/raid/fight';
import { STONE_RATE, STONE_TP } from '../src/game/raid/reward';
import { GMAX_SHARE, MEGA_SHARE } from '../src/game/raid/dens';
import type { Deed } from '../src/game/raid/score';
import SPOTS from '../src/data/spots.json';
import PREFABS from '../src/data/prefabs.json';
import GROUNDS from '../src/data/raidplaces.json';
import type { Meta } from '../src/game/types';
type J = { w: number; h: number; pad?: number; walk: string[]; keep?: string[]; ice?: string[]; flow?: string[]; grass?: string[]; warps: { x: number; y: number }[]; signs?: { x: number; y: number }[]; spawn?: { x: number; y: number } };
const load = (z: string) => JSON.parse(readFileSync(`public/${z.includes('/') ? 'region' : 'town'}/${z}.json`, 'utf8')) as J;
const newMeta = () => ({ tp: 0, storage: { mons: [], capacity: 30 } }) as unknown as Meta;
const deed = (score = 60, luck = 1, balls = 10): Deed => ({ score, luck, balls, dmg: 0.25, shell: 0.25, helped: 1, dodges: 3, downs: 0, stood: 1, parts: [] });

describe('레이드 존', () => {
  it('each stands on open ground, off the ways, and cuts nothing off', () => {
    for (const z of ZONES) {
      const m = load(z), p = m.pad ?? 0, ok = (x: number, y: number) => m.walk[y + p]?.[x + p] === '1', lot = denCells(z), key = (x: number, y: number) => `${x},${y}`, shut = new Set(lot.map(([x, y]) => key(x, y)));
      expect(lot.length).toBe(20);
      for (const [x, y] of lot) { expect(ok(x, y), `${z} ${x},${y}`).toBe(true); expect(m.keep?.[y + p]?.[x + p] ?? '0', `${z} keep`).not.toBe('1'); expect(m.ice?.[y + p]?.[x + p] ?? '0', `${z} ice`).not.toBe('1'); expect(m.grass?.[y + p]?.[x + p] ?? '0', `${z} grass`).not.toBe('1'); }
      const [dx, dy, look] = DEN_AT[z]; expect(ok(dx, dy + 1), `${z} front`).toBe(true); expect(PREFABS).toHaveProperty(`den_${look}`);
      for (const w of [...m.warps, ...(m.signs ?? [])]) expect(shut.has(key(w.x - p, w.y - p)) || shut.has(key(w.x, w.y)) && !p, `${z} on a door or a sign`).toBe(false);
      for (const v of Object.values((SPOTS as Record<string, Record<string, unknown>>)[z] ?? {})) if (Array.isArray(v) && typeof v[0] === 'number') expect(shut.has(key(v[0], v[1] as number)), `${z} on a named spot`).toBe(false);
      const reg = (JSON.parse(readFileSync('public/region/asdal/index.json', 'utf8')) as Record<string, { npcs: { x: number; y: number; id?: string }[]; signs: { x: number; y: number }[] }>)[z];
      for (const q of [...(reg?.npcs ?? []), ...(reg?.signs ?? [])]) expect(shut.has(key(q.x, q.y)) || (q.x === dx && q.y === dy + 1), `${z} on ${JSON.stringify(q).slice(0, 80)}`).toBe(false);
      // whatever could be reached from before the den still can
      const flood = (no: Set<string>) => { const seen = new Set([key(dx, dy + 1)]), st: [number, number][] = [[dx, dy + 1]]; while (st.length) { const [x, y] = st.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const k = key(x + a, y + b); if (!seen.has(k) && !no.has(k) && ok(x + a, y + b)) { seen.add(k); st.push([x + a, y + b]); } } } return seen; };
      const before = flood(new Set()), after = flood(shut); expect(before.size - after.size, `${z} cut off`).toBe(20);
    }
  });
  it('half of them are open at any time, each for a quarter of an hour, and everybody sees the same', () => {
    const t = Date.UTC(2026, 11, 30, 3, 7); expect(densNow(t).length).toBe(ZONES.length / 2); expect(OPEN * 2).toBe(PERIOD);
    for (const z of ZONES) { const d = denOf(z, epochOf(z, t)); expect(denById(d.id)).toEqual(d); expect(denOf(z, d.epoch)).toEqual(d); expect(d.to - d.from).toBe(OPEN); const now = denNow(z, t); if (now) { expect(now.from).toBeLessThanOrEqual(t); expect(now.to).toBeGreaterThan(t); } expect(d.stars).toBe(starsOf(d.sp)); if (d.stars >= 5) expect(d.hard).toBe(true); }
    expect(denById('asdal/home_farm:3')).toBeNull(); expect(denById('nonsense')).toBeNull();
  });
  it('every kind has a place and a ground to fight on, and comes within a month', () => {
    for (const sp of RAID_KINDS) { expect(denZones(sp).length, sp).toBeGreaterThan(0); for (const z of denZones(sp)) expect(GROUNDS, `${sp} ${z}`).toHaveProperty(denGround(sp, z)); }
    for (const z of ZONES) expect([...denKinds(z).keys()].length, z).toBeGreaterThan(2);
    for (const sp of ['koraidon', 'furret', 'dragonite']) expect(nextDenOf(sp, Date.UTC(2026, 11, 30), 40), sp).not.toBeNull();
  });
  it('a shiny is decided for the host and the opening', () => {
    let n = 0; for (let i = 0; i < 40000; i++) if (denShiny(`mauville:${i}`, 7, 1)) n++; expect(n / 40000).toBeGreaterThan(1 / 300); expect(n / 40000).toBeLessThan(1 / 140);
    expect(denShiny('mauville:5', 7, 1)).toBe(denShiny('mauville:5', 7, 1));
  });
});
describe('레이드 보상과 포획', () => {
  const den = { id: 'asdal/forest:100', sp: 'dragonite', stars: 5 as const, hard: true, zone: 'asdal/forest' as const };
  it('six balls thrown by an average player hold one 50 / 40 / 30 / 20 / 10 times in a hundred', () => {
    for (const [s, want] of [[3, 0.5], [4, 0.4], [5, 0.3], [6, 0.2], [7, 0.1]] as const) expect(1 - (1 - BALL_RATE[s]) ** 6).toBeCloseTo(want, 1);
  });
  it('the share of the damage only ever helps, and the first shiny is sure', () => {
    const c: RaidClaim = { id: 'x', sp: 'furret', stars: 3, place: 'mauville', balls: 6, left: 6, luck: 1, at: 0 };
    expect(raidChance({ ...c, luck: 2 }, 'nice', false)).toBeCloseTo(raidChance(c, 'nice', false) * 2); expect(raidChance(c, 'miss', true)).toBe(0); expect(raidChance({ ...c, sure: true }, 'hit', false)).toBe(1);
  });
  it('a win pays once and leaves a catch chance in the save; the balls run out', () => {
    const m = newMeta(), p = settleRaid(m, den, { win: true, t: 151.23, deed: deed(), shiny: false, friends: 0, key: '1' }, 1e12);
    expect(p.tp).toBeGreaterThan(500); expect(m.tp).toBe(p.tp); expect(raidWins(m)).toBe(1); expect(m.raid!.won!.dragonite).toEqual({ n: 1, t: 151.2 }); expect(claimOf(m)!.left).toBe(10);
    for (let i = 0; i < 9; i++) expect(throwRaid(m, 'hit', false, 0.999)!.kind).toBe('broke');
    expect(throwRaid(m, 'miss', false, 0)!.kind).toBe('out'); expect(claimOf(m)).toBeNull(); expect(throwRaid(m, 'hit', false, 0)).toBeNull();
  });
  it('a catch goes to the box as its own Pokemon', () => {
    const m = newMeta(); settleRaid(m, den, { win: true, t: 100, deed: deed(), shiny: true, friends: 2, key: '2' }, 1e12); expect(claimOf(m)!.sure).toBe(true);
    const r = throwRaid(m, 'hit', false, 0.99)!; expect(r.kind).toBe('caught'); expect(m.storage!.mons).toHaveLength(1); expect(m.storage!.mons[0]!.shiny).toBe(true); expect(m.storage!.mons[0]!.rec!.from).toBe('레이드 포획'); expect(m.sightings!.dragonite!.c).toBe(1);
    settleRaid(m, den, { win: true, t: 90, deed: deed(), shiny: true, friends: 0, key: '3' }, 1e12); expect(claimOf(m)!.sure).toBeUndefined(); expect(m.raid!.won!.dragonite).toEqual({ n: 2, t: 90 });
  });
  it('a lost one pays a part of it and no catch', () => {
    const m = newMeta(), p = settleRaid(m, den, { win: false, t: 480, deed: deed(), shiny: false, friends: 0, key: '4' }); expect(p.claim).toBeNull(); expect(p.tp).toBeLessThan(payOf(den, true, deed(), '4').tp * 0.35); expect(p.tp).toBeGreaterThan(0); expect(raidWins(m)).toBe(0);
  });
  it('a den somebody has won is gone for everybody until it opens next', () => {
    forgetCleared(); const now = 1_790_000_000_000, d = densNow(now)[0]!; expect(isOpen(d.id, now)).toBe(true);
    expect(noteCleared([d.id])).toBe(true); expect(noteCleared([d.id])).toBe(false);
    expect(denNow(d.zone, now)).toBeNull(); expect(denWon(d.zone, now)).toEqual(d); expect(densNow(now).some(q => q.id === d.id)).toBe(false); expect(isOpen(d.id, now)).toBe(false);
    expect(startBlock({ ...freshRaid('a', 'A', d.id) }, 'a', ['a'], now)).toBe('이미 클리어된 레이드예요.');
    const next = denOf(d.zone, d.epoch + 1); expect(denNow(d.zone, next.from + 1)).toEqual(next); expect(nextDenOf(d.sp, now)?.id).not.toBe(d.id); forgetCleared();
    // a win notes it by itself (and keeps it in the save for one who plays offline), a loss doesn't
    const m = newMeta(); settleRaid(m, d, { win: false, t: 480, deed: deed(), shiny: false, friends: 0, key: 'x' }, now); expect(isCleared(d.id)).toBe(false);
    settleRaid(m, d, { win: true, t: 100, deed: deed(), shiny: false, friends: 0, key: 'y' }, now); expect(isCleared(d.id)).toBe(true); expect(m.raid!.gone).toEqual([d.id]); forgetCleared();
  });
});
describe('메가 레이드 · 거다이맥스 레이드', () => {
  const den = { id: 'asdal/forest:100', sp: 'dragonite', stars: 5 as const, hard: true, zone: 'asdal/forest' as const };
  it('about six openings in a hundred are each, always strong ones of five stars and up', () => {
    let n = 0, me = 0, gi = 0; for (const z of ZONES) for (let e = 100000; e < 101000; e++) { const d = denOf(z, e), m = modeOf(d.sp); n++; if (m === 'mega') me++; if (m === 'gmax') gi++; if (m) { expect(d.stars).toBeGreaterThanOrEqual(5); expect(d.hard).toBe(true); expect(GROUNDS).toHaveProperty(denGround(d.sp, z)); } }
    expect(MEGA_SHARE).toBe(0.06); expect(GMAX_SHARE).toBe(0.06); expect(me / n).toBeGreaterThan(0.045); expect(me / n).toBeLessThan(0.075); expect(gi / n).toBeGreaterThan(0.045); expect(gi / n).toBeLessThan(0.075);
  });
  it('every one of them has a name, a place, its attacks and (a Mega) its stone', () => {
    for (const k of SECOND_KINDS) { expect(raidName(k), k).toMatch(/^(메가|원시|거다이맥스 )[가-힣]/); expect(raidBoss(k)!.acts.length, k).toBeGreaterThan(4); expect(starsOf(k), k).toBe(modeOf(k) === 'mega' ? Math.max(5, starsOf(baseOf(k))) : 5); expect(ZONES.some(z => denZones(baseOf(k)).includes(z)) || modeOf(k) !== null, k).toBe(true); }
    for (const k of MEGA_RAIDS) if (k === 'rayquazamega') expect(stoneOf(k)).toBeNull(); else expect(stoneOf(k), k).toBeTruthy(); for (const k of GMAX_RAIDS) expect(stoneOf(k), k).toBeNull(); expect(raidName('charizardmegax')).toBe('메가리자몽X'); expect(raidName('groudonprimal')).toBe('원시그란돈'); expect(raidName('absolmegaz')).toBe('메가앱솔Z'); expect(raidName('charizardgmax')).toBe('거다이맥스 리자몽');
  });
  it('the stone: fifteen in a hundred, TP for one more', () => {
    const d = { ...den, sp: 'charizardmegax' }, won = (m: Meta, luck: number, key: string) => settleRaid(m, d, { win: true, t: 100, deed: deed(), shiny: false, friends: 0, key }, 1e12, luck), m = newMeta();
    expect(won(m, STONE_RATE + 0.001, 'a').stone).toBeUndefined(); expect(won(m, STONE_RATE - 0.001, 'b').stone).toEqual({ id: 'charizarditex', had: false }); expect(m.itemBag!.charizarditex).toBe(1);
    const tp = m.tp!, p = won(m, 0, 'c'); expect(p.stone).toEqual({ id: 'charizarditex', had: true }); expect(m.itemBag!.charizarditex).toBe(1); expect(m.tp! - tp).toBe(p.tp + STONE_TP);
    expect(settleRaid(newMeta(), d, { win: false, t: 480, deed: deed(), shiny: false, friends: 0, key: 'd' }, 1e12, 0).stone).toBeUndefined(); expect(claimOf(m)!.sp).toBe('charizard'); forgetCleared();
  });
  it('one caught after a giant raid can Gigantamax, and stays what it is', () => {
    const m = newMeta(); settleRaid(m, { ...den, sp: 'eeveegmax' }, { win: true, t: 100, deed: deed(), shiny: true, friends: 0, key: 'g' }, 1e12); expect(throwRaid(m, 'hit', false, 0.99)!.kind).toBe('caught');
    const e = m.storage!.mons[0]!; expect(e.species).toBe('eevee'); expect(e.gmax).toBe(true); expect(evolveOptions(e)).toHaveLength(0); expect(cleanMon(e)?.gmax).toBe(true); expect(cleanMon({ ...e, species: 'furret', gmax: true })?.gmax).toBeFalsy(); forgetCleared();
  });
  it('the words say the same numbers', () => { const t = JSON.stringify(HOWTO.raid); for (const w of [`${STONE_RATE * 100}%`, STONE_TP.toLocaleString('en-US') + ' TP', `${DYNA_T}초`, `${DYNA_ATK}배`, `${DYNA_SHELL}배`]) expect(t, w).toContain(w); });
});
