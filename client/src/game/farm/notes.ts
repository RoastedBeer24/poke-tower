// What the rest of the town says about the farm: the 오늘 화면's rows, the 알림함's news, the log in words, when Pelipper comes next, the crew's best hands for the smithy.
import type { Meta } from '../types';
import { CROPS, GOOD_NAME, dayOf, type CropId, type GoodId } from '../home';
import { addInbox, type InboxItem } from '../inbox';
import { eul, iga } from '../battle/josa';
import { koSpecies } from '../dex';
import { BUILDS, ZONES, barnMax, capOf, craftLines, crewMax, linesOf, lvOf, openZones, zoneName } from './build';
import { agedGrade, clockOf, cropOf, hourOf, lineAt } from './engine';
import { farmRanks, levelOf, ownCrew } from './farm';
import { RAID_AT, RAID_LEVEL, raidOn } from './raid';
import { countAll } from './goods';
import { TRIPS, TRIP_NAME } from './ship';
import { DAY, HOUR } from './time';
import type { FarmLog, FarmSave, Job, SeedId } from './types';
import { skillsOf } from './work';

/** When Pelipper comes next: how long from `t`, and which trip. */
export function nextTrip(t: number): { at: number; name: string } {
  const h = clockOf(t), k = TRIPS.findIndex(x => x > h), hr = hourOf(t), to = k < 0 ? TRIPS[0]! + 24 - h : TRIPS[k]! - h; return { at: (hr + to) * HOUR + new Date(t).getTimezoneOffset() * 60_000, name: TRIP_NAME[Math.max(0, k)]! };
}
/** The best step at a job among the workers (the smithy: 불 지피기 speeds the 제련로, 손재주 the tools). */
export function bestStep(meta: Meta, j: Job): number { const u = new Set((meta.farm?.crew ?? []).map(w => w.u)); let b = 0; for (const m of meta.storage?.mons ?? []) if (u.has(m.uid)) b = Math.max(b, skillsOf(m)[j]); return b; }

const seedKo = (f: FarmSave, s: string | undefined) => { const c = s ? cropOf(f, s as SeedId) : undefined; return c ? CROPS[c].name : '?'; };
/** A line of the 농장 일지. */
export function logText(f: FarmSave, l: FarmLog): string {
  switch (l.k) {
    case 'ship': return `펠리퍼가 물건 ${l.a}종을 싣고 갔다. ${l.n!.toLocaleString()} TP를 받았다.`;
    case 'buy': return `${seedKo(f, l.a)} 씨앗 ${l.n}개를 자동으로 샀다.`;
    case 'seed': return `${iga(`${seedKo(f, l.a)} 씨앗`)} 없어서 ${l.b ? zoneName(l.b as 'z0') : '라인'}이 쉬고 있다.`;
    case 'full': return `${l.a === 'ship' ? '출하' : '농사'} 창고가 가득 찼다. 거두기를 멈췄다.`;
    case 'wilt': return `${l.b === 'ship' ? '출하' : '농사'} 창고의 ${iga(GOOD_NAME[l.a as GoodId])} ${l.n}개 시들었다.`;
    case 'thief': return l.n ? `밤사이 ${iga(l.a ? koSpecies(l.a) : '서리꾼')} ${l.b ? `${GOOD_NAME[l.b as GoodId]} ` : '작물 '}${l.n}개를 가져갔다.` : `${iga(l.b ?? '순찰하던 포켓몬')} 밭에 온 ${eul(l.a ? koSpecies(l.a) : '서리꾼')} 쫓아냈다.`;
    case 'level': return `농사 레벨이 ${l.n}이 되었다!`;
    case 'prism': return `프리즘별 ${eul(CROPS[l.a as CropId]?.name ?? '작물')} 거두었다!`;
    case 'breed': return l.b === 'seed' ? `${l.a} 씨앗 ${l.n}개를 받았다.` : `새 품종 「${l.a}」의 씨앗을 받았다. (${l.b})`;
    case 'plan': return `일정에 따라 ${zoneName(l.a as 'z0')}의 설정을 바꿨다.`;
    case 'event': return l.a === 'zone' ? `${l.n}구역을 열었다!` : l.a === 'build' ? `${eul(BUILDS[l.b as 'farm']?.name ?? '건물')} 지었다.` : l.a === 'raid' ? `${l.b === 'watch' ? '순찰하던 일꾼들이 ' : ''}서리꾼 무리를 막아 냈다! 나무 ${l.n}개와 돌을 얻었다.` : l.a === 'raidlost' ? `서리꾼 무리가 다녀갔다. ${l.n ? `작물 ${l.n}칸을 잃었다.` : '다행히 잃은 것은 없다.'}` : (l.b ?? '');
    case 'order': return `상담의 지시 ${l.n}개를 실행했다.${l.a ? ` (${l.a})` : ''}`;
    case 'gift': return l.b ?? '';
    default: return l.b ?? '';
  }
}

export interface FarmRow { group: 'take' | 'now' | 'left'; id: string; icon: string; name: string; text: string; page: 'home' | 'field' | 'store' | 'crew' | 'craft' | 'build' | 'barn' | 'log'; n?: number }
const dur = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };
/** The farm in the 오늘 화면 (read off a farm already run up to now). */
export function farmRows(meta: Meta, now = Date.now()): FarmRow[] {
  const f = meta.farm, out: FarmRow[] = []; if (!f) return out; const sk = farmRanks(meta), add = (r: FarmRow) => out.push(r);
  if (!f.crew.length) { add({ group: 'left', id: 'crew', icon: '🐾', name: '농장 일꾼', text: '아직 배치한 포켓몬이 없어요', page: 'crew' }); return out; }
  const rd = dayOf(now - RAID_AT * HOUR); if (raidOn(rd) && levelOf(f) >= RAID_LEVEL && f.raid?.d !== rd) add({ group: 'now', id: 'raid', icon: '👣', name: '서리꾼 무리', text: '오늘 밤 3시에 밭을 노리고 와요. 직접 막을 수 있어요', page: 'home' });
  const free = crewMax(f, sk) - ownCrew(f).length; if (free > 0) add({ group: 'left', id: 'crew', icon: '🐾', name: '농장 일꾼', text: `${ownCrew(f).length}마리가 일하고, 자리가 ${free}칸 남았어요`, page: 'crew', n: free });
  const nx = nextTrip(now), box = countAll(f.ship); add({ group: 'now', id: 'trip', icon: '📦', name: '펠리퍼 출하', text: `${nx.name} 편까지 ${dur(nx.at - now)}${box ? ` · 실을 물건 ${box}개` : ''}`, page: 'store' });
  for (const s of ['farm', 'ship'] as const) if (countAll(f[s]) >= capOf(f, s) * 0.95) add({ group: 'left', id: `full:${s}`, icon: '⚠️', name: s === 'farm' ? '농사 창고' : '출하 창고', text: '거의 가득 찼어요', page: 'store' });
  const bare = openZones(f).reduce((a, z) => a + Array.from({ length: linesOf(f, z) }, (_, l) => l).filter(l => !lineAt(f.cfg, z, l).c.length).length, 0); if (bare) add({ group: 'left', id: 'bare', icon: '🌱', name: '빈 라인', text: `${bare}줄이 쉬고 있어요`, page: 'field', n: bare });
  const old = f.cellar.filter(a => agedGrade(a.g, a.s, a.t, now) > a.s).length; if (old) add({ group: 'take', id: 'cellar', icon: '🛢️', name: '숙성고', text: `${old}칸의 별 등급이 올랐어요`, page: 'craft', n: old });
  const idle = lvOf(f, 'kitchen') ? craftLines(f, sk) - f.cfg.craft.filter(c => c.on).length : 0; if (idle > 0) add({ group: 'left', id: 'craft', icon: '⚙️', name: '가공 라인', text: `${idle}줄이 비어 있어요`, page: 'craft', n: idle });
  if (lvOf(f, 'barn') && f.barn.length < barnMax(f)) add({ group: 'left', id: 'barn', icon: '🥚', name: '축사', text: `자리가 ${barnMax(f) - f.barn.length}칸 비어 있어요`, page: 'barn' });
  const z = ZONES[f.zones]; if (z && levelOf(f) >= z.level) add({ group: 'left', id: 'zone', icon: '🚧', name: '새 농사 구역', text: `${f.zones + 1}구역을 열 수 있어요 (${z.price.toLocaleString()} TP)`, page: 'build' });
  return out;
}

export type FarmNews = 'farmneed' | 'farmgood';
/** News of the farm for the 알림함, read off its log since `from` (the day's first of a kind). */
export function farmNews(meta: Meta, on: (k: FarmNews) => boolean, now = Date.now()): InboxItem[] {
  const f = meta.farm, out: InboxItem[] = []; if (!f) return out; const had = new Set((meta.inbox ?? []).map(i => i.id));
  const note = (key: string, icon: string, text: string, at: number) => { if (!had.has(`note:${key}`)) out.push(addInbox(meta, 'note', `${icon} ${text}`, undefined, at, key)); };
  for (const l of f.log) {
    if (l.t < now - DAY) continue; const d = Math.floor(l.t / DAY);
    if (on('farmneed') && (l.k === 'full' || l.k === 'seed')) note(`nf:${l.k}:${d}`, '🌾', `마이 하우스: ${logText(f, l)}`, l.t);
    if (on('farmgood') && (l.k === 'level' || l.k === 'prism' || (l.k === 'breed' && l.b !== 'seed'))) note(`nf:${l.k}:${l.k === 'level' ? l.n : l.t}`, '🌟', `마이 하우스: ${logText(f, l)}`, l.t);
    if (on('farmneed') && l.k === 'thief' && l.n) note(`nf:thief:${d}`, '🐾', `마이 하우스: ${logText(f, l)}`, l.t);
  }
  return out;
}
