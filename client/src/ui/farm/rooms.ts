// Inside four of the farm's buildings (온실, 축사, 버섯 재배장, 풍차): what stands in the drawn rooms and changes with the farm, as the town's spots. One looks, pats and opens the settings here;
// the work is the workers' own, as in the fields. Cells: tools/pixtown/rooms/home_green.mjs, home_barn.mjs, home_mush.mjs, home_mill.mjs (tests/farmRoomsIn.test.ts holds both together).
import type { Spot, Talk } from '../screens/Town';
import { spotReact } from '../screens/Town';
import { playCry, sfx } from '../audio';
import { koSpecies } from '../../game/dex';
import { iga } from '../../game/battle/josa';
import { BARN_ROOM, CROPS, GOOD_NAME, GREEN, MILL_ROOM, MUSH_ROOM } from '../../game/home';
import { barnMax, doorOf, linesOf, lvOf } from '../../game/farm/build';
import { crewBox, produceOf } from '../../game/farm/farm';
import { countGood } from '../../game/farm/goods';
import type { BuildId, Cell, FarmSave, Worker } from '../../game/farm/types';
import type { Meta } from '../../game/types';
import type { Page } from './kit';
import { doing } from './CrewPage';

/** Which building has a room, where one comes in, and which of the farm's doors its way out is (the rooms' warps ask for the farm's warp of this number). */
export const ROOM_OF: Partial<Record<BuildId, { map: string; at: { x: number; y: number }; out: number }>> = {
  green: { map: GREEN, at: { x: 2, y: 7 }, out: 3 }, barn: { map: BARN_ROOM, at: { x: 6, y: 8 }, out: 4 }, mush: { map: MUSH_ROOM, at: { x: 6, y: 7 }, out: 5 }, mill: { map: MILL_ROOM, at: { x: 5, y: 7 }, out: 6 },
};
/** The farm's cells those ways out lead to: the door itself (one comes out on the cell below it). */
export const roomDoors = (f: FarmSave): Record<number, [number, number]> => Object.fromEntries((Object.keys(ROOM_OF) as BuildId[]).filter(b => f.build[b]).map(b => { const [x, y] = doorOf(f, b); return [ROOM_OF[b]!.out, [x, y - 1]]; }));

/** 온실: the bed's six by four cells. */
export const GREEN_AT = { x: 4, y: 4 };
/** 축사: a bay's Pokemon; the bales of a bay not built yet stand on row 8. Two troughs of four cells. */
export const BAYS: [number, number][] = [[0, 3], [3, 3], [9, 3], [12, 3], [0, 7], [3, 7], [9, 7], [12, 7]], BALE_ROW = 8, TROUGHS: [number, number][] = [[1, 5], [9, 5]];
/** 버섯 재배장: a log takes two cells and shows half a line (three cells of it). */
export const LOGS: [number, number][] = [[1, 2], [4, 2], [8, 2], [11, 2], [1, 5], [4, 5], [8, 5], [11, 5]];
/** 풍차: the works' block, their picture on the middle of its front row. */
export const WORKS = { x: 3, y: 2, w: 5, h: 3 }, SACKS: [number, number][] = [[0, 2], [1, 2], [0, 3], [0, 5]], BINS: [number, number][] = [[8, 2], [9, 2]];

/** What a log shows: the crop of its fullest cell, in three steps. */
export const logPic = (cells: (Cell | undefined)[]): string => {
  const best = cells.filter(c => c?.c && c.s >= 2).sort((a, b) => (b!.s === 4 ? 9 : b!.st ?? 0) - (a!.s === 4 ? 9 : a!.st ?? 0))[0];
  return best ? `mush_${best.c}_${best.s === 4 ? 3 : Math.min(2, (best.st ?? 0) + 1)}` : 'mush_log';
};
export interface RoomCtx { meta: Meta; f: FarmSave; night: boolean; wet: boolean; cropGfx: (c: Cell) => string; openMenu: (p: Page, at?: string) => void }
const STOP = { label: '그만두기', run: () => undefined };
const wide = (id: string, x: number, y: number, n: number, gfx: string, talk: () => Talk): Spot[] => Array.from({ length: n }, (_, k) => ({ id: k ? `${id}:${k}` : id, kind: 'npc' as const, x: x + k, y, gfx: k ? 'none' : gfx, face: 'down' as const, hint: 'check' as const, ...(k || n < 2 ? {} : { off: [(n - 1) * 8, 0] as [number, number] }), talk }));
const thing = (id: string, x: number, y: number, talk: () => Talk): Spot => ({ id, kind: 'npc', x, y, gfx: 'none', face: 'down', hint: 'check', talk });

export function roomSpots(key: string, c: RoomCtx): Spot[] {
  const { meta, f, openMenu } = c, out: Spot[] = [], box = crewBox(meta), now = Date.now(), line = (b: 'green' | 'mush') => ({ label: '라인 설정', run: () => openMenu('field', b) });
  /** who works in here now, on the cell `at` says */
  const crew = (b: BuildId, at: (w: Worker) => [number, number] | null) => { const used = new Set<string>(); for (const w of f.crew) {
    const m = box.get(w.u), p = m && now >= w.k.m && (w.k.z === b || w.k.b === b) ? at(w) : null; if (!m || !p) continue; while (used.has(p.join())) p[0]++; used.add(p.join());
    const id = `rw:${w.u}`, name = m.nickname || koSpecies(m.species);
    out.push({ id, kind: 'mon', x: p[0], y: p[1], species: m.species, shiny: !!m.shiny, talk: () => { playCry(m.species); spotReact(id, 0, 'hop'); return { name, text: `${iga(name)} 부지런히 일하고 있다.\n\n${doing(f, w)} · 기운 ${Math.round(w.e)}`, choices: [{ label: '쓰다듬기', run: () => { spotReact(id, 6, 'hop'); sfx('select'); } }, { label: '이 일꾼 설정', run: () => openMenu('crew', w.u) }, STOP] }; } });
  } };
  if (key === GREEN) {
    for (let i = 0; i < linesOf(f, 'green') * 6; i++) {
      const q = f.cells.green?.[i], x = GREEN_AT.x + (i % 6), y = GREEN_AT.y + Math.floor(i / 6); if (!q?.s) continue;
      out.push({ id: `gplot${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx: c.cropGfx(q), soil: q.s === 2 ? 'wet' : 'dry', face: 'down', talk: () => ({ name: '', text: '' }) });
    }
    crew('green', w => (w.k.i === undefined ? null : [GREEN_AT.x + (w.k.i % 6), GREEN_AT.y + Math.floor(w.k.i / 6)]));
    out.push(thing('greentank', 7, 3, () => ({ name: '빗물 통', text: '유리 지붕에서 모은 빗물이 담겨 있다. 일꾼들이 여기서 물을 길어 간다.', choices: [line('green'), STOP] })));
  } else if (key === BARN_ROOM) {
    const slots = barnMax(f), graze = !c.night && !c.wet, days = f.barn.length ? Math.floor(f.fodder / f.barn.length) : 0;
    BAYS.forEach(([x, y], k) => {
      if (k >= slots) { out.push(...wide(`barnbale${k}`, x, BALE_ROW, 2, 'barn_bales', () => ({ name: '', text: '묶어 둔 짚단이 쌓여 있다.\n\n축사를 늘리면 이 칸에도 포켓몬이 지낼 수 있다.' }))); return; }
      const m = f.barn[k] && box.get(f.barn[k]!.u); if (!m) return; const name = m.nickname || koSpecies(m.species), id = `barnin:${m.uid}`, g = produceOf(m);
      if (graze) { out.push(thing(`barnbay${k}`, x, y, () => ({ name: '', text: `${name}의 칸이다. 지금은 밖에서 풀을 뜯고 있다.` }))); return; }
      out.push({ id, kind: 'mon', x, y, species: m.species, shiny: !!m.shiny, face: y < 5 ? 'down' : 'up', wander: c.night ? 0 : 1, ...(c.night ? { temper: 'sleep' as const } : {}), talk: () => {
        playCry(m.species); return { name, text: `${iga(name)} ${c.night ? '짚 위에서 새근새근 자고 있다.' : '짚을 깐 칸에서 편히 쉬고 있다.'}${g ? `\n\n날마다 주는 것: ${GOOD_NAME[g]}` : ''}`, choices: [{ label: '쓰다듬기', run: () => { spotReact(id, 6, 'hop'); sfx('select'); } }, STOP] }; } });
    });
    const feed = f.fodder <= 0 ? 0 : days < 3 ? 1 : 2;
    TROUGHS.forEach(([x, y], t) => out.push(...wide(`barntrough${t}`, x, y, 4, `barn_trough_${feed}`, () => ({ name: '여물통', text: feed ? `사료가 ${Math.floor(f.fodder)}끼 남아 있다.${f.barn.length ? ` (약 ${days}일)` : ''}` : '텅 비어 있다. 사료를 먹은 날에는 은별이나 금별 생산물이 나오기도 한다.', choices: [{ label: '축사 보기', run: () => openMenu('barn') }, STOP] }))));
    out.push(thing('barnledger', 7, 1, () => ({ name: '축사 장부', text: f.barn.length ? `${f.barn.map(b => box.get(b.u)).filter(m => !!m).map(m => { const g = produceOf(m!); return `${m!.nickname || koSpecies(m!.species)}${g ? ` (${GOOD_NAME[g]})` : ''}`; }).join(', ')}\n\n${f.barn.length} / ${slots}마리` : '아직 아무 이름도 적혀 있지 않다.', choices: [{ label: '축사 보기', run: () => openMenu('barn') }, STOP] })));
    crew('barn', w => [BAYS[w.k.n ?? 0]?.[0] === 0 ? 1 : (BAYS[w.k.n ?? 0]?.[0] ?? 6) + 1, (w.k.n ?? 0) < 4 ? 4 : 6]);
  } else if (key === MUSH_ROOM) {
    const lines = linesOf(f, 'mush');
    LOGS.forEach(([x, y], i) => {
      const l = i >> 1, from = l * 6 + (i & 1) * 3, cells = f.cells.mush?.slice(from, from + 3) ?? [], pic = l < lines ? logPic(cells) : 'mush_rack', ripe = cells.filter(q => q?.s === 4).length, kinds = [...new Set(cells.flatMap(q => (q?.c ? [CROPS[q.c].name] : [])))];
      out.push(...wide(`mushlog${i}`, x, y, 2, pic, () => (l < lines ? { name: `버섯 라인 ${l + 1}번`, text: kinds.length ? `${kinds.join(', ')}. ${ripe ? '다 자란 버섯이 있다! 일꾼이 곧 따러 온다.' : '원목에서 버섯이 자라고 있다.'}` : '비어 있는 원목이다. 라인에 버섯 씨앗을 정해 두면 일꾼이 심는다.', choices: [line('mush'), STOP] } : { name: '', text: '비어 있는 받침대다. 재배장을 늘리면 여기에도 원목을 올릴 수 있다.' })));
    });
    crew('mush', w => { if (w.k.i === undefined) return null; const q = LOGS[Math.floor(w.k.i / 6) * 2 + (w.k.i % 6 > 2 ? 1 : 0)]; return q ? [q[0], q[1] + 1] : null; });
    out.push(thing('mushbutt', 0, 2, () => ({ name: '', text: '물통에 분무기가 걸려 있다. 버섯은 물이 천천히 말라서 손이 덜 간다.' })), thing('mushspores', 13, 2, () => ({ name: '', text: '포자를 담은 병이 가지런히 놓여 있다.' })));
  } else if (key === MILL_ROOM) {
    const on = f.craft.some(q => q?.p === 'flour'), stone = (): Talk => ({ name: '맷돌', text: `${on ? '맷돌이 묵직하게 돌며 밀을 빻고 있다. 고운 밀가루가 흘러내린다.' : '바람을 받아 맷돌이 천천히 헛돌고 있다. 가공 라인에 밀가루를 정해 두면 밀을 빻는다.'}\n\n농사 창고의 밀: ${countGood(f.farm, 'wheat')}개`, choices: [{ label: '가공 라인 보기', run: () => openMenu('craft') }, STOP] });
    for (let j = 0; j < WORKS.h; j++) for (let i = 0; i < WORKS.w; i++) { const main = i === WORKS.w >> 1 && j === WORKS.h - 1; out.push({ id: main ? 'millworks' : `millworks:${i},${j}`, kind: 'npc', x: WORKS.x + i, y: WORKS.y + j, gfx: main ? (on ? 'mill_works' : 'mill_idle') : 'none', face: 'down', hint: 'check', talk: stone }); }
    SACKS.forEach(([x, y], k) => out.push(thing(`millsack${k}`, x, y, () => ({ name: '', text: `밀을 담아 두는 자루다. 농사 창고에 밀이 ${countGood(f.farm, 'wheat')}개 있다.` }))));
    BINS.forEach(([x, y], k) => out.push(thing(`millbin${k}`, x, y, () => ({ name: '', text: `빻은 밀가루를 담는 통이다. 농사 창고에 밀가루가 ${countGood(f.farm, 'flour')}개 있다.\n\n밀가루는 가공소에서 빵으로 구울 수 있다.` }))));
    crew('mill', () => [2, 5]);
  }
  return out;
}
/** Whether a building stands (a friend's or an old save's room is shut otherwise). */
export const hasRoom = (f: FarmSave, b: BuildId) => !!ROOM_OF[b] && lvOf(f, b) > 0;
