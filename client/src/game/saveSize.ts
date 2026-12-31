// Save size: what each part of a save weighs (`measureSave`, tests/saveSize.test.ts, docs/save-size.md) and the
// compaction run by ui/save.ts `migrate` on every load (`compactSave`). Compaction only drops what is no longer read
// and only ever grows; it is idempotent and runs on every copy a merge sees (base, local after load, the server's),
// so game/saveSync.ts merges compacted copies with each other.
import { trimDiaries } from './diary';
import type { SaveSlot } from './types';
import { today, TP_LOG_DAYS } from './tp';
import { trimUseLog } from './stats';
import { respawnOf } from './mine';
import { trimHeroes } from './games/maze/records';

/** Bytes of JSON per part: top-level fields, and `meta.<field>` for each meta field; sorted, biggest first. */
export function measureSave(s: SaveSlot): { total: number; parts: [string, number][] } {
  const size = (v: unknown) => (v === undefined ? 0 : new TextEncoder().encode(JSON.stringify(v)).length);
  const parts: [string, number][] = [];
  for (const [k, v] of Object.entries(s)) if (k !== 'meta') parts.push([k, size(v)]);
  for (const [k, v] of Object.entries(s.meta ?? {})) parts.push([`meta.${k}`, size(v)]);
  parts.sort((a, b) => b[1] - a[1]);
  return { total: size(s), parts };
}

/** 배틀하우스 rooms whose paid wins are remembered (one key per room played: only the latest rooms can come back). */
export const HOUSE_SEEN_KEPT = 20;
/** Box Pokemon fields left out when they hold their default value (the same as leaving them unset). */
const MON_DEFAULTS: Record<string, unknown> = { fav: false, marks: 0, box: 0, noEvolve: false, golden: false, gmax: false, upgraded: false, faints: 0 }; // not spBought: unset marks a Pokemon new to the box (storage.ts)

/** Drop what is no longer needed (idempotent). `now` / `day` for tests. */
export function compactSave(s: SaveSlot, now = Date.now(), day = today()): SaveSlot {
  const m = s.meta;
  if (!m) return s;
  // 전설 보스전: best times from before the fights were made longer are no longer read (list.ts LegendRec)
  if (m.legend) for (const r of Object.values(m.legend)) if (r && r.t !== undefined) delete r.t;
  // TP 수첩: the last TP_LOG_DAYS days only, empty sources dropped (logTp trims only when something is logged).
  if (m.tpLog) {
    m.tpLog = m.tpLog
      .filter(r => r && r.day > day - TP_LOG_DAYS && r.day <= day + 1)
      .map(r => ({ day: r.day, by: Object.fromEntries(Object.entries(r.by ?? {}).filter(([, v]) => !!v)) }))
      .filter(r => Object.keys(r.by).length)
      .sort((a, b) => a.day - b.day);
    if (!m.tpLog.length) delete m.tpLog;
  }
  trimUseLog(m, day);
  if (m.farm) { const f = m.farm; if (f.came && f.came.length > 80) f.came = f.came.slice(-80); if (f.firsts.length > 400) f.firsts = f.firsts.slice(-400); if (f.presets.length > 10) f.presets.length = 10; }
  if (m.maze?.dex) m.maze.dex = [...new Set(m.maze.dex.filter(x => typeof x === 'string' && /^[fbgurie]:[a-z0-9-]{1,30}$/.test(x)))].slice(0, 700); // 미궁 도감: only ids of its kinds, as many as there can be
  if (m.party?.mons) { const l = Object.entries(m.party.mons); if (l.length > 60) m.party.mons = Object.fromEntries(l.sort((a, b) => b[1] - a[1]).slice(0, 60)); } // 포켓몬 파티: the 60 kinds played most
  if (m.maze2?.dex) m.maze2.dex = [...new Set(m.maze2.dex.filter(x => typeof x === 'string' && /^[fbgurie]:[a-z0-9-]{1,30}$/.test(x)))].slice(0, 700); if (m.maze2) trimHeroes(m.maze2);
  if (m.maze) trimHeroes(m.maze); // 숙련 기록: a line a hero, no empty numbers
  delete (m as { dungeon?: unknown }).dungeon; // 불가사의 던전 is gone (2026-12): its record goes with it
  // 오토배틀 (2026-12 remake): the old game's records (wins and best places by 몬스터볼 / 슈퍼볼 / 하이퍼볼급) are read by nothing any more
  if (m.auto) { delete m.auto.wins; if (m.auto.best) for (const k of Object.keys(m.auto.best)) if (!/^\d+$/.test(k)) delete m.auto.best[k]; if (m.auto.best && !Object.keys(m.auto.best).length) delete m.auto.best; for (const o of [m.auto.quick?.best, m.auto.quick?.clears, m.auto.duo?.best, m.auto.duo?.clears]) if (o) for (const k of Object.keys(o)) if (!/^q?([1-9]|10)$/.test(k)) delete o[k]; }
  if (m.td) for (const k of ['normal', 'hard', 'endless', 'clears', 'top', 'best', 'team']) delete (m.td as Record<string, unknown>)[k]; // the tower defense before its 2026-12 remake kept these
  if (m.td && !Object.keys(m.td).length) delete m.td;
  if (m.shaft) { if (!m.shaft.run) delete m.shaft.run; if (m.shaft.boss) m.shaft.boss = [1, 2, 3, 4].filter(b => m.shaft!.boss!.includes(b)); }
  if (m.useLog && !Object.keys(m.useLog).length) delete m.useLog;
  // A climb that has ended and been paid (End.tsx sets `rewarded`) is only waiting for 로비로: its map, party and box go.
  if (s.run && s.run.status !== 'active' && s.run.rewarded) delete s.run;
  // Mine takes older than the spot's regrowth say nothing any more (readyAt is 0 either way).
  const taken = m.works?.mine?.taken;
  if (taken) for (const [spot, t] of Object.entries(taken)) if (!(now - t < respawnOf(spot))) delete taken[spot];
  // Pokemon diaries: all of them together within a budget (only a very large box and ranch ever reaches it).
  // 포켓몬 카드 배틀: decks thrown away leave a mark for the other device, twenty at most
  if (m.tcg && m.tcg.v !== 2) delete m.tcg;
  if (m.tcg?.decks) { const gone = Object.keys(m.tcg.decks).filter(k => !m.tcg!.decks![k]); for (const k of gone.slice(0, Math.max(0, gone.length - 20))) delete m.tcg.decks[k]; }
  trimDiaries([...(m.storage?.mons ?? []), ...(m.storage?.ranch ?? [])]);
  // 배틀하우스 rooms already paid: the latest ones (keys are kept in the order they were first written).
  if (m.houseSeen) {
    const keys = Object.keys(m.houseSeen);
    for (const k of keys.slice(0, Math.max(0, keys.length - HOUSE_SEEN_KEPT))) delete m.houseSeen[k];
  }
  // 파견 원정: collected trip ids, the latest 60 (only needed while another device may still hold the trip).
  if (m.expedition?.got && m.expedition.got.length > 60) m.expedition.got = m.expedition.got.slice(-60);
  // 화산 온천: friendship gained is only counted for the day.
  if (m.spa?.got && (m.spa.day ?? 0) < day) delete m.spa.got;
  if (m.dowse?.got && m.dowse.day !== undefined) m.dowse.got = m.dowse.got.filter(id => id.startsWith(`${m.dowse!.day}:`));
  // Counters at zero.
  if (m.stats) for (const [k, v] of Object.entries(m.stats)) if (!v) delete m.stats[k];
  // Box and ranch Pokemon: default values left unset.
  for (const list of [m.storage?.mons, m.storage?.ranch]) {
    for (const mon of list ?? []) {
      const o = mon as unknown as Record<string, unknown>;
      for (const [k, v] of Object.entries(MON_DEFAULTS)) if (o[k] === v) delete o[k];
      if (Array.isArray(o.learned) && !o.learned.length) delete o.learned;
      if (Array.isArray(o.ribbons) && !o.ribbons.length) delete o.ribbons;
      if (o.rec && typeof o.rec === 'object' && !Object.keys(o.rec).length) delete o.rec;
    }
  }
  return s;
}
