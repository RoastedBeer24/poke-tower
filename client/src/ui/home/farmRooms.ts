// Inside the farm's buildings (마이 하우스: 축사, 버섯 재배장, 풍차): what stands in the drawn rooms and changes with the save, as the town's spots. The windows of the 마이 하우스 menu
// (「축사」, 「버섯」, 「가공」 tabs) do the same things and more; here one does them by hand. A friend's rooms are for looking only. Cells: game/farmRooms.ts.
import type { Spot, Talk } from '../screens/Town';
import { spotReact, townFx, townPop } from '../screens/Town';
import { currentSlot, toast } from '../store';
import { updateSlot } from '../save';
import { playCry, sfx } from '../audio';
import { mini } from '../miniFx';
import { askYes } from '../ask';
import { koSpecies } from '../../game/dex';
import { eul, ida, iga } from '../../game/battle/josa';
import { BARN_ROOM, CROPS, GOOD_NAME, MILL_ROOM, MUSH_ROOM, farmLevel, goodIcon, grinding, haveGood, homeOf, tick, timeText, type AnimalGood, type HomeSave, type HomeView, type RoomPal } from '../../game/home';
import { BALE_ROW, BARN_BAYS, BARN_HAY, BARN_LEDGER, BARN_TROUGHS, MILL_BINS, MILL_NOTE, MILL_SACKS, MILL_WORKS, MUSH_BUTT, MUSH_DIAL, MUSH_KEEP, MUSH_LOGS, MUSH_SPORES, MUSH_VENT, PRODUCE_PIC } from '../../game/farmRooms';
import { BARNS, FODDER_PER_WHEAT, barnLevel, barnMons, barnReady, barnSlots, feedLevel, makeFodder, produceOf } from '../../game/barn';
import { FLUSHES, KEEPERS, MIST, MUSHROOM_HOUSES, SHROOMS, SHROOM_IDS, dropLog, growthAt, humidity, keepersOf, logPic, logReady, logsIn, mist, mushLevel, mushReady, mushSlots, needMs, plantLog, seedsOf, sporeLog, type SporeId } from '../../game/mushroom';
import { brushNow, gatherNow } from '../components/BarnTab';
import { pickNow } from '../components/MushTab';
import type { Meta } from '../../game/types';

export interface FarmRoomsCtx {
  meta: Meta; /** my home brought up to now; null on a visit */ h: HomeSave | null; view: HomeView | null; owner: string; night: boolean;
  /** barn Pokemon out on the grass now (uid) */ out: Set<string>;
  openMenu: (tab: 'barn' | 'mush' | 'craft' | 'seeds') => void;
  /** the save's home brought up to now, read when a window opens */ now: () => HomeSave;
}
const STOP = { label: '그만두기', run: () => undefined };
const said = (text: string, name = ''): Talk => ({ name, text });
/** Do it to the save: says why not, or the word for it. */
const act = (f: (m: Meta) => string, done?: string) => {
  let why = '';
  updateSlot(s => { why = f(s.meta); });
  if (why) { sfx('error'); toast(why); return false; }
  sfx('confirm'); if (done) toast(done);
  return true;
};
/** A thing two and more cells wide: the picture on its first cell (moved to the middle), the same words from every cell. */
const wide = (id: string, x: number, y: number, n: number, gfx: string, talk: () => Talk, more: Partial<Spot> = {}): Spot[] => Array.from({ length: n }, (_, k) => ({
  id: k ? `${id}:${k}` : id, kind: 'npc' as const, x: x + k, y, gfx: k ? 'none' : gfx, face: 'down' as const, hint: 'check' as const, ...(k || n < 2 ? {} : { off: [(n - 1) * 8, 0] as [number, number] }), talk, ...more,
}));

export function farmRoomSpots(c: FarmRoomsCtx): Record<string, Spot[]> {
  return { [BARN_ROOM]: barn(c), [MUSH_ROOM]: mush(c), [MILL_ROOM]: mill(c) };
}

// --- 축사 ---
function barn(c: FarmRoomsCtx): Spot[] {
  const { h, view: v, night } = c, out: Spot[] = [];
  const slots = v ? BARNS[v.barn ?? 0]!.slots : barnSlots(h!), feed = v ? v.feed ?? 0 : feedLevel(h!);
  const mons: (RoomPal & { uid: string; gone?: boolean })[] = v ? (v.barnIn ?? []).map((p, i) => ({ ...p, uid: `v${i}` }))
    : barnMons(c.meta).map(m => ({ species: m.species, shiny: !!m.shiny, name: m.nickname ?? '', uid: m.uid, gone: c.out.has(m.uid), ...(h!.barnOut?.[m.uid] ? { g: h!.barnOut[m.uid]!.g } : {}) }));
  BARN_BAYS.forEach(([x, y], k) => {
    if (k >= slots) { out.push(...wide(`barnbale${k}`, x, BALE_ROW, 2, 'barn_bales', () => said(v ? '묶어 둔 짚단이 쌓여 있다.' : '묶어 둔 짚단이 쌓여 있다.\n\n축사를 늘리면 이 칸에도 포켓몬이 지낼 수 있다.'))); return; }
    const m = mons[k];
    if (!m) return;
    const name = m.name || koSpecies(m.species), id = `barnin:${m.uid}`;
    if (!m.gone) out.push({ id, kind: 'mon', x, y, species: m.species, shiny: m.shiny, face: y < 5 ? 'down' : 'up', wander: night ? 0 : 1, ...(night ? { temper: 'sleep' as const } : {}), talk: () => {
      if (night && v) return said(`${iga(name)} 새근새근 자고 있다. 깨우지 말자.`, name);
      playCry(m.species);
      const line = night ? `${iga(name)} 짚 위에서 새근새근 자고 있다.` : `${iga(name)} 짚을 깐 칸에서 편히 쉬고 있다.`;
      if (v) { spotReact(id, 0, 'hop'); return said(line, name); }
      const o = c.now().barnOut?.[m.uid];
      return { name, text: `${line}${o ? `\n\n${iga(GOOD_NAME[o.g])} 준비되어 있다.` : ''}`, choices: [
        ...(o ? [{ label: `${GOOD_NAME[o.g]} 거두기`, run: () => take(m.uid, o.g, x + 1, y) }] : []),
        { label: '쓰다듬기', run: () => { if (brushNow(m.uid)) spotReact(id, 6, 'hop'); } },
        { label: '축사 살펴보기', run: () => c.openMenu('barn') }, STOP] };
    } });
    if (m.g) {
      const good = m.g;
      out.push({ id: `barnout:${m.uid}`, kind: 'npc', x: x + 1, y, gfx: PRODUCE_PIC[good] ?? 'barn_egg', face: 'down', hint: 'check', talk: () => said(`${iga(name)} 내놓은 ${ida(GOOD_NAME[good])}.`), ...(v ? {} : { use: () => { take(m.uid, good, x + 1, y); } }) });
    }
  });
  BARN_TROUGHS.forEach(([x, y], t) => out.push(...wide(`barntrough${t}`, x, y, 4, `barn_trough_${feed}`, () => trough(c))));
  const say = () => ledger(c);
  out.push({ id: 'barnledger', kind: 'npc', x: BARN_LEDGER[0], y: BARN_LEDGER[1], gfx: 'none', hint: 'check', face: 'down', talk: say });
  BARN_HAY.forEach(([x, y], k) => out.push({ id: `barnhay${k}`, kind: 'npc', x, y, gfx: 'none', hint: 'check', face: 'down', talk: () => said('갈퀴가 꽂힌 건초 더미다. 햇볕에 잘 마른 풀 냄새가 난다.') }));
  return out;
}
function take(uid: string, g: AnimalGood, x: number, y: number) { if (gatherNow(uid)) { townPop(BARN_ROOM, x, y, goodIcon(g)); mini.sound('find', 0.7); spotReact(`barnin:${uid}`, 0, 'hop'); } }
function trough({ view: v, now, openMenu }: FarmRoomsCtx): Talk {
  if (v) return said((v.feed ?? 0) ? '사료가 담긴 여물통이다.' : '텅 빈 여물통이다.');
  const h = now(), f = h.fodder ?? 0, n = h.barnMons?.length ?? 0, w = haveGood(h, 'wheat');
  const put = (k: number) => () => { if (act(m => makeFodder(m, k), `밀 ${k}개로 사료 ${k * FODDER_PER_WHEAT}끼를 만들어 여물통에 부었어요.`)) for (const [x, y] of BARN_TROUGHS) townFx(BARN_ROOM, x + 1, y, 'sign'); };
  return { name: '여물통', text: `${f ? `사료가 ${f}끼 남아 있다.${n ? ` (약 ${Math.floor(f / n)}일)` : ''}` : '텅 비어 있다.'} 사료를 먹은 날에는 은별이나 금별 생산물이 나오기도 한다.\n\n${w ? `가진 밀: ${w}개 (밀 하나로 ${FODDER_PER_WHEAT}끼)` : '밀을 갈면 사료가 된다. 지금은 밀이 없다.'}`,
    choices: [...(w ? [{ label: `밀 1개 붓기 (${FODDER_PER_WHEAT}끼)`, run: put(1) }] : []), ...(w > 5 ? [{ label: `밀 5개 붓기 (${5 * FODDER_PER_WHEAT}끼)`, run: put(5) }] : []), ...(w > 1 ? [{ label: `밀 모두 붓기 (${w}개)`, run: put(w) }] : []),
      { label: '축사 살펴보기', run: () => openMenu('barn') }, STOP] };
}
function ledger({ view: v, now, openMenu, owner }: FarmRoomsCtx): Talk {
  if (v) return said(`${owner}의 축사 장부다.\n\n${(v.barnIn ?? []).map(p => p.name || koSpecies(p.species)).join(', ') || '아직 아무 이름도 적혀 있지 않다.'}`, '축사 장부');
  const h = now(), list = barnMons(currentSlot().meta), n = barnReady(h);
  return { name: `${BARNS[barnLevel(h)]!.name} 장부`, text: list.length ? `${list.map(m => `${m.nickname || koSpecies(m.species)} (${GOOD_NAME[produceOf(m)!]})`).join(', ')}\n\n${list.length} / ${barnSlots(h)}마리 · 거둘 생산물 ${n}개 · 사료 ${h.fodder ?? 0}끼` : `아직 아무도 살지 않는다. 생산물을 내는 포켓몬을 ${barnSlots(h)}마리까지 들일 수 있다.`,
    choices: [...(n ? [{ label: `모두 거두기 (${n})`, run: () => { gatherNow(); } }] : []), { label: '축사 살펴보기', run: () => openMenu('barn') }, STOP] };
}

// --- 버섯 재배장 ---
function mush(c: FarmRoomsCtx): Spot[] {
  const { h, view: v } = c, out: Spot[] = [], slots = v ? MUSHROOM_HOUSES[v.mush ?? 0]!.logs : mushSlots(h!), logs = v ? null : logsIn(h!);
  MUSH_LOGS.forEach(([x, y], i) => {
    if (i >= slots) { out.push(...wide(`mushrack${i}`, x, y, 2, 'mush_rack', () => said(v ? '비어 있는 받침대다.' : '비어 있는 받침대다. 재배장을 늘리면 여기에도 원목을 올릴 수 있다.'))); return; }
    const pic = v ? v.logs?.[i] ?? 'mush_log' : logPic(logs![i]!);
    out.push(...wide(`mushlog${i}`, x, y, 2, pic, () => (v ? said(pic === 'mush_log' ? '비어 있는 원목이다.' : pic.includes('_3') ? '원목에 버섯이 탐스럽게 다 자라 있다.' : '원목에서 버섯이 자라고 있다.') : log(c, i)), v || !logReady(logs![i]!) ? {} : { use: () => { pick(i); } }));
  });
  const air = () => humid(c);
  out.push({ id: 'mushbutt', kind: 'npc', x: MUSH_BUTT[0], y: MUSH_BUTT[1], gfx: 'none', hint: 'check', face: 'down', talk: air });
  out.push({ id: 'mushdial', kind: 'npc', x: MUSH_DIAL[0], y: MUSH_DIAL[1], gfx: 'none', hint: 'check', face: 'down', talk: air }, { id: 'mushvent', kind: 'npc', x: MUSH_VENT[0], y: MUSH_VENT[1], gfx: 'none', hint: 'check', face: 'down', talk: air });
  out.push({ id: 'mushspores', kind: 'npc', x: MUSH_SPORES[0], y: MUSH_SPORES[1], gfx: 'none', hint: 'check', face: 'down', talk: () => {
    if (v) return said('포자를 담은 병이 가지런히 놓여 있다.');
    const g = c.now().goods, l = (['shroomspore', 'foongspore'] as SporeId[]).filter(s => (g[s] ?? 0) > 0);
    return { name: '포자 선반', text: `${l.length ? l.map(s => `${GOOD_NAME[s]} ${g[s]}개`).join(', ') : '빈 병만 가지런히 놓여 있다.'}\n\n버섯지기가 남긴 포자를 원목에 뿌리면 다음 버섯이 금별이 된다.`, choices: [{ label: '재배장 살펴보기', run: () => c.openMenu('mush') }, STOP] };
  } });
  const keep: (RoomPal & { uid: string })[] = v ? (v.keep ?? []).map((p, i) => ({ ...p, uid: `v${i}` })) : keepersOf(c.meta).slice(0, KEEPERS).map(m => ({ species: m.species, shiny: !!m.shiny, name: m.nickname ?? '', uid: m.uid }));
  keep.forEach((m, i) => {
    const name = m.name || koSpecies(m.species), id = `mushmon:${m.uid}`, [x, y] = MUSH_KEEP[i]!;
    out.push({ id, kind: 'mon', x, y, species: m.species, shiny: m.shiny, wander: 5, talk: () => {
      playCry(m.species); spotReact(id, 9, 'hop');
      const line = `${iga(name)} 원목 사이를 돌며 버섯을 돌보고 있다.`;
      return v ? said(line, name) : { name, text: line, choices: [{ label: '재배장 살펴보기', run: () => c.openMenu('mush') }, STOP] };
    } });
  });
  return out;
}
function pick(i: number) {
  const l = logsIn(homeOf(currentSlot().meta))[i], [x, y] = MUSH_LOGS[i]!;
  if (pickNow(i) && l) { townPop(MUSH_ROOM, x, y, goodIcon(l.c)); mini.sound('find', 0.7); }
}
function log(c: FarmRoomsCtx, i: number): Talk {
  const h = c.now(), l = logsIn(h)[i], w = humidity(h), see = { label: '재배장 살펴보기', run: () => c.openMenu('mush') };
  if (!l) {
    const seeds = SHROOM_IDS.filter(s => seedsOf(h, s) > 0 && farmLevel(h.xp) >= CROPS[s].level);
    return { name: '빈 원목', text: seeds.length ? '참나무 원목에 씨앗을 심을 수 있다. 무엇을 심을까?' : '비어 있는 원목이다. 심을 수 있는 버섯 씨앗이 없다.', choices: [
      ...seeds.map(s => ({ label: `${CROPS[s].name} 심기 (${seedsOf(h, s)})`, run: () => { if (act(m => plantLog(m, i, s), `${iga(CROPS[s].name)} 자라기 시작했어요.`)) { mini.sound('pick', 0.5); townFx(MUSH_ROOM, MUSH_LOGS[i]![0], MUSH_LOGS[i]![1], 'sign'); } } })),
      ...(seeds.length ? [] : [{ label: '씨앗 사기', run: () => c.openMenu('seeds') }]), see, STOP] };
  }
  const k = growthAt(l.c, w), spores = (['shroomspore', 'foongspore'] as SporeId[]).filter(s => (h.goods[s] ?? 0) > 0);
  const say = logReady(l) ? '다 자랐다!' : k ? `다 자라기까지 약 ${timeText((needMs(l.c) - l.g) / k)}${k < 1 ? ' (습도가 조금 맞지 않아 느리다)' : ''}` : `습도가 맞지 않아 자라지 않는다. ${CROPS[l.c].name}에는 ${SHROOMS[l.c].band[0]}~${SHROOMS[l.c].band[1]}%가 알맞다.`;
  return { name: CROPS[l.c].name, text: `${say}\n\n${l.n + 1}번째 / ${FLUSHES}번 · 지금 습도 ${Math.round(w)}%${l.sp ? ' · 포자를 뿌려 두었다' : ''}`, choices: [
    ...(logReady(l) ? [{ label: '따기', run: () => pick(i) }] : []),
    ...(l.sp ? [] : spores.map(s => ({ label: `${GOOD_NAME[s]} 뿌리기 (${h.goods[s]})`, run: () => { if (act(m => sporeLog(m, i, s), '포자를 뿌렸어요. 다음 버섯은 금별이 돼요!')) townFx(MUSH_ROOM, MUSH_LOGS[i]![0], MUSH_LOGS[i]![1], 'sign'); } }))),
    { label: '걷어 내기', run: () => { void (async () => { if (await askYes('이 원목의 버섯을 걷어 낼까요? 씨앗은 돌아오지 않아요.')) act(m => { dropLog(m, i); return ''; }); })(); } }, see, STOP] };
}
function humid(c: FarmRoomsCtx): Talk {
  if (c.view) return said(`축축한 공기가 감돈다. 습도계의 바늘이 ${c.view.hum ?? 50}% 언저리를 가리키고 있다.`);
  const h = c.now(), w = humidity(h), n = mushReady(h);
  const line = SHROOM_IDS.map(s => { const g = growthAt(s, w); return `${CROPS[s].name}: ${g === 1 ? '잘 자란다' : g ? '느리게 자란다' : w < SHROOMS[s].band[0] ? '너무 건조하다' : '너무 습하다'}`; }).join('\n');
  const turn = (up: boolean) => () => { let to = 0; updateSlot(s => { to = mist(s.meta, up); }); mini.sound('splash', up ? 0.5 : 0.2); toast(`${up ? '물을 안개처럼 뿌렸다.' : '환기창을 열어 바람을 들였다.'} 습도 ${Math.round(to)}%`); };
  return { name: MUSHROOM_HOUSES[mushLevel(h)]!.name, text: `지금 습도는 ${Math.round(w)}%다.\n\n${line}`, choices: [
    ...(w < 100 ? [{ label: `분무 +${MIST}`, run: turn(true) }] : []), ...(w > 0 ? [{ label: `환기 -${MIST}`, run: turn(false) }] : []),
    ...(n ? [{ label: `버섯 모두 따기 (${n})`, run: () => { pickNow(); } }] : []), { label: '재배장 살펴보기', run: () => c.openMenu('mush') }, STOP] };
}

// --- 풍차 ---
function mill(c: FarmRoomsCtx): Spot[] {
  const { h, view: v } = c, out: Spot[] = [], on = v ? !!v.grind : grinding(h!), W = MILL_WORKS;
  const stone = (): Talk => {
    if (v) return said(on ? '맷돌이 묵직하게 돌며 밀을 빻고 있다. 고운 밀가루가 흘러내린다.' : '바람을 받아 맷돌이 천천히 돌고 있다. 지금은 빻을 밀이 없다.');
    const hh = c.now(), t = Date.now(), run = (hh.machines ?? []).filter(b => b.p === 'flour'), left = run.filter(b => b.end > t).sort((a, b) => a.end - b.end)[0], w = haveGood(hh, 'wheat');
    return { name: '맷돌', text: `${left ? `밀을 빻는 중이다. ${eul(GOOD_NAME.flour)} 거두기까지 약 ${timeText(left.end - t)}.` : '바람을 받아 맷돌이 헛돌고 있다. 밀을 넣으면 밀가루가 된다.'}\n\n가진 밀: ${w}개`, choices: [{ label: '밀 빻기', run: () => c.openMenu('craft') }, STOP] };
  };
  for (let j = 0; j < W.h; j++) for (let i = 0; i < W.w; i++) { const main = i === W.w >> 1 && j === W.h - 1; out.push({ id: main ? 'millworks' : `millworks:${i},${j}`, kind: 'npc', x: W.x + i, y: W.y + j, gfx: main ? (on ? 'mill_works' : 'mill_idle') : 'none', face: 'down', hint: 'check', talk: stone }); }
  const plain = (id: string, l: [number, number][], talk: () => Talk) => l.forEach(([x, y], k) => out.push({ id: `${id}${k}`, kind: 'npc', x, y, gfx: 'none', face: 'down', hint: 'check', talk }));
  plain('millsack', MILL_SACKS, () => said(v ? '밀이 가득 든 자루다.' : `밀을 담아 두는 자루다. 가진 밀은 ${haveGood(c.now(), 'wheat')}개다.`));
  plain('millbin', MILL_BINS, () => said(v ? '하얀 밀가루가 담긴 통이다.' : `빻은 밀가루를 담는 통이다. 가진 밀가루는 ${haveGood(c.now(), 'flour')}개다.\n\n밀가루는 가공기에서 빵으로 구울 수 있다.`));
  out.push({ id: 'millnote', kind: 'npc', x: MILL_NOTE[0], y: MILL_NOTE[1], gfx: 'none', hint: 'check', face: 'down', talk: () => said('「밀은 봄부터 가을까지. 빻은 밀가루는 빵으로, 빵은 샌드위치로.」\n\n가루투성이 쪽지가 붙어 있다.', '방앗간 쪽지') });
  return out;
}
/** Brought up to now on a copy (what a window in a room says). */
export const freshHome = (): HomeSave => { const m = structuredClone({ home: currentSlot().meta.home, storage: currentSlot().meta.storage }) as Meta; tick(m); return homeOf(m); };
