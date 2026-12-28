// Save size: a heavily played save, measured part by part before and after `compactSave` (ui/save.ts migrate).
// `SAVESIZE=1 npx vitest run tests/saveSize.test.ts` prints the table (docs/save-size.md).
import { describe, it, expect } from 'vitest';
import { compactSave, measureSave, HOUSE_SEEN_KEPT } from '../src/game/saveSize';
import { mergeSaves } from '../src/game/saveSync';
import { createMon } from '../src/game/mon';
import { newRun, DEFAULT_OPTIONS } from '../src/game/run';
import { Rng } from '../src/game/rng';
import { ALL_SPECIES } from '../src/game/dex';
import { TP_SOURCES, TP_LOG_DAYS } from '../src/game/tp';
import { noteUse, USE_LOG_DAYS } from '../src/game/stats';
import type { Mon, SaveSlot, RunRecord } from '../src/game/types';

const DAY = 20_800;
const NOW = DAY * 864e5 + 12 * 3600e3;

function boxMon(rng: Rng, id: string, i: number): Mon {
  const m = createMon(id, { level: 50, rng });
  return {
    ...m, learned: m.moves.map(x => x.id), rec: { from: '스카우트', at: NOW - i * 3600e3, battles: 40, wins: 25, streak: 7 },
    spBought: 66, sp: { hp: 32, atk: 32, spe: 2 }, ribbons: ['50연승', '챔피언'], friendship: 200,
    ...(i % 10 === 0 ? { faints: 0, noEvolve: false } : {}), // a climb Pokemon that joined the box
  };
}

/** A save after months of play: a full box, a big ranch, every dex, all records, and the leftovers of finished things. */
export function heavySave(): SaveSlot {
  const rng = new Rng(7);
  const pool = ALL_SPECIES.filter(id => !/mega|gmax|totem/.test(id));
  const pick = (n: number) => Array.from({ length: n }, (_, i) => pool[(i * 37) % pool.length]);
  const mons = pick(80).map((id, i) => boxMon(rng, id, i));
  const ranch = pick(200).map((id, i) => boxMon(rng, id, i + 80));
  const history: RunRecord[] = Array.from({ length: 50 }, (_, i) => ({
    id: `run${i}`, endedAt: NOW - i * 864e5, mode: 'solo', region: 'kanto', ascension: 5, stage: 7, floor: 12, won: i % 3 === 0, minutes: 80,
    battles: 60, trainers: 40, caught: 8, bp: 3000, lostTo: '사천왕 시바', party: pick(6).map(s => ({ species: s, level: 60, kos: 12 })),
  }));
  const modes = ['climb', 'tower', 'house', 'factory', 'roulette', 'luck', 'adversity', 'pwt', 'pvp', 'ghost'] as const;
  const usage = Object.fromEntries(modes.map(md => [md, Object.fromEntries(pick(150).map(s => [s, { n: 30, w: 18 }]))]));
  const srcs = Object.keys(TP_SOURCES);
  // tpLog: what a merge from an old copy can leave (it is 'newer', so trimming only happens when TP is logged).
  const tpLog = Array.from({ length: 30 }, (_, i) => ({ day: DAY - 29 + i, by: Object.fromEntries(srcs.map((s, j) => [s, j % 5 ? 1200 : 0])) }));
  const run = newRun({ ...DEFAULT_OPTIONS, ascension: 3, region: 'kanto' }, createMon('pikachu', { level: 50 }), 'solo', 3);
  run.status = 'lost';
  run.rewarded = true;
  run.party.push(...pick(5).map(s => createMon(s, { level: 60, rng })));
  run.box.push(...pick(20).map(s => createMon(s, { level: 55, rng })));
  const s: SaveSlot = {
    slot: 0, updatedAt: NOW, version: 5, character: { name: '레드', avatar: 'hero_m' },
    writes: Array.from({ length: 32 }, (_, i) => `w${i}xxxxx`),
    run,
    meta: {
      seen: pool.slice(0, 1000), caught: pool.slice(0, 600), starters: pool.slice(0, 30), eggMoves: pool.slice(0, 100), tp: 1_234_567,
      achievements: Array.from({ length: 124 }, (_, i) => `ach_${i}`), clears: 40, bestStage: 10, dexRewards: 20, history,
      storage: { capacity: 80, mons, ranch, boxes: Array.from({ length: 8 }, (_, i) => ({ name: `박스 ${i + 1}`, wall: 'forest' })) },
      usage, tpLog,
      stats: { ...Object.fromEntries(srcs.map(k => [`play:${k}`, 400])), ...Object.fromEntries(srcs.map(k => [`clear:${k}`, 0])), climbRuns: 300 },
      useLog: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [String(DAY - 19 + i), Object.fromEntries(srcs.map(k => [`play:${k}`, 3]))])),
      oddDex: Object.fromEntries(pick(200).map((sp, i) => [`a:${sp}:${i}`, { label: '불꽃몸 배바닐라', why: '얼음 타입에 불꽃 특성', species: sp, at: NOW }])),
      fishDex: Object.fromEntries(pick(40).map(sp => [sp, { n: 20, best: 150 }])),
      uniqueSeen: Array.from({ length: 300 }, (_, i) => `m:move${i}`),
      augStats: Object.fromEntries(Array.from({ length: 299 }, (_, i) => [`s${i}`, { picked: 10, cleared: 3 }])),
      facilities: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`f${i}:50`, { best: 49, silver: true, gold: true, total: 300, titles: 2 }])),
      houseSeen: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`R${String(i).padStart(4, '0')}:${1000 + i}`, 7])),
      works: { flags: ['pickaxe'], mine: { taken: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [i % 2 ? `dig_${i}` : `ore_r${i}`, NOW - i * 600e3])), veins: 500, best: 20 } },
      teamPresets: Array.from({ length: 10 }, (_, i) => ({ name: `팀 ${i}`, uids: mons.slice(i, i + 6).map(m => m.uid) })) as never,
      shinyDex: pool.slice(0, 40), dexClaims: Array.from({ length: 40 }, (_, i) => `kanto:${i}`), trades: Array.from({ length: 50 }, (_, i) => `t${i}`),
      coopPaid: Array.from({ length: 20 }, (_, i) => `c${i}`), playMs: 3_600_000 * 500,
    },
  };
  return s;
}

describe('save size', () => {
  it('measures a heavy save and compacts it (printed with SAVESIZE=1)', () => {
    const s = heavySave();
    const before = measureSave(s);
    compactSave(s, NOW, DAY);
    const after = measureSave(s);
    if (process.env.SAVESIZE) {
      const a = new Map(after.parts);
      console.log(`total ${before.total} -> ${after.total} bytes\n` + before.parts.slice(0, 30).map(([k, n]) => `${k.padEnd(22)} ${String(n).padStart(8)} -> ${String(a.get(k) ?? 0).padStart(8)}`).join('\n'));
    }
    expect(after.total).toBeLessThan(before.total);
  });

  it('keeps what it must and drops only the dead parts', () => {
    const s = compactSave(heavySave(), NOW, DAY);
    const m = s.meta;
    expect(s.run).toBeUndefined(); // ended and paid
    expect(m.tpLog!.length).toBe(TP_LOG_DAYS);
    expect(m.tpLog!.every(r => r.day > DAY - TP_LOG_DAYS && Object.values(r.by).every(v => v))).toBe(true);
    expect(Object.keys(m.useLog!).length).toBe(USE_LOG_DAYS);
    expect(Object.keys(m.houseSeen!).length).toBe(HOUSE_SEEN_KEPT);
    expect(Object.keys(m.houseSeen!)).toContain('R0299:1299'); // the latest room stays
    expect(Object.values(m.works!.mine!.taken!).every(t => NOW - t < 3600e3)).toBe(true);
    expect(Object.keys(m.stats!).every(k => !k.startsWith('clear:'))).toBe(true); // zero counters
    expect(m.stats!.climbRuns).toBe(300);
    // box Pokemon keep everything that means something
    const mon = m.storage!.mons[0];
    expect(mon).not.toHaveProperty('faints');
    expect(mon).not.toHaveProperty('noEvolve');
    expect(mon.spBought).toBe(66);
    expect(mon.rec?.wins).toBe(25);
    expect(m.storage!.mons.length).toBe(80);
    expect(m.storage!.ranch!.length).toBe(200);
    expect(m.history!.length).toBe(50);
    expect(m.tp).toBe(1_234_567);
  });

  it('keeps an active climb and a finished one not yet paid', () => {
    const s = heavySave();
    s.run!.status = 'active';
    expect(compactSave(s, NOW, DAY).run).toBeDefined();
    s.run!.status = 'won';
    s.run!.rewarded = false;
    expect(compactSave(s, NOW, DAY).run).toBeDefined();
  });

  it('a thousand Pokemon with full diaries still fit into the server\'s save', () => {
    const s = heavySave(), st = s.meta.storage!;
    const diary = Array.from({ length: 50 }, (_, i) => (i ? { d: DAY - 60 + i, k: 'streak' as const, v: `tower:${i + 3}` } : { d: DAY - 60, k: 'met' as const, v: '스카우트' }));
    st.mons = Array.from({ length: 960 }, (_, i) => ({ ...st.mons[i % 80], uid: `a${i}`, diary: i < 900 ? [...diary] : diary.slice(0, 3) }));
    expect(measureSave(s).total).toBeGreaterThan(1_500_000);
    compactSave(s, NOW, DAY);
    expect(measureSave(s).total).toBeLessThan(1_400_000);
    expect(st.mons[0].diary![0].k).toBe('met');
    expect(st.mons[0].diary!.at(-1)).toEqual(diary[49]); // the newest stay
    expect(st.mons[950].diary!.length).toBe(3); // short ones are left alone
    const json = JSON.stringify(s);
    expect(JSON.stringify(compactSave(JSON.parse(json) as SaveSlot, NOW, DAY))).toBe(json);
  });

  it('is idempotent', () => {
    const once = compactSave(heavySave(), NOW, DAY);
    const json = JSON.stringify(once);
    expect(JSON.stringify(compactSave(JSON.parse(json) as SaveSlot, NOW, DAY))).toBe(json);
  });

  it('compacted copies still merge cleanly (saveSync)', () => {
    const base = compactSave(heavySave(), NOW, DAY);
    const a = JSON.parse(JSON.stringify(base)) as SaveSlot;
    const b = JSON.parse(JSON.stringify(base)) as SaveSlot;
    a.updatedAt = NOW + 1000; b.updatedAt = NOW + 2000;
    noteUse(a.meta, 'play:slots', 2, DAY);
    noteUse(b.meta, 'play:slots', 3, DAY);
    a.meta.stats!.climbRuns++;
    const r = mergeSaves(base, compactSave(a, NOW, DAY), compactSave(b, NOW, DAY));
    expect(r.clean).toBe(true);
    expect(r.slot.meta.useLog![DAY]['play:slots']).toBe(3 + 2 + 3);
    expect(r.slot.meta.stats!.climbRuns).toBe(301);
  });
});
