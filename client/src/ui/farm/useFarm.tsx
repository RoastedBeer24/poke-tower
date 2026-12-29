// 새 마이 하우스 in the town (docs/home-remake.md): the taxi, the fields, the buildings, the workers walking to their jobs, the furniture, the pond, the house, the
// buildings one can look into (rooms.ts). The farm runs by itself (game/farm/engine.ts): while one is here a COPY of it is run every few seconds for the eye, the save itself once a minute.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Spot, Talk, TownPos, Weather } from '../screens/Town';
import { fastTravel, spotBusy, spotFace, spotLoad, spotPos, spotReact, spotSend, townFx, townFxReady } from '../screens/Town';
import type { MiniFx } from '../miniFx';
import { DecorEditor } from '../home/DecorEditor';
import { currentSlot, toast, useApp } from '../store';
import { updateSlot } from '../save';
import { playCry, sfx } from '../audio';
import { loadFollowers } from '../follow';
import { actionOf } from '../keymap';
import { koSpecies } from '../../game/dex';
import { wildShiny } from '../../game/sandwich';
import { eul, iga, ida } from '../../game/battle/josa';
import {
  CROPS, DECOR, FARM, FARM_ROOMS, GRAMOPHONE, GREEN, MUSH_ROOM, HOME_MAPS, HOUSE_LEVELS, HOUSE_MAP, SEASON_KO, decorFree, decorTiles, flipDecor, homeOf, moveDecor, placeDecor, pondFish, roomSkinOf, seasonAt, seasonOfDay, dayOf, takeDecor, weatherAt,
  goodIcon, type GoodId, type DecorFits, type Placed, KEEP, keepOf } from '../../game/home';
import { SMITHIES } from '../../game/forge';
import { gardenGuests, guestGiftTaken, lurePieces, takeGuestGift } from '../../game/gardenGuests';
import { lootText, noteSighting } from '../../game/townLife';
import { canCatch, wildDone } from '../../game/catch';
import type { CatchTarget } from '../screens/useTownLife';
import PREFABS from '../../data/prefabs.json';
import { BUILDS, OUT_ZONES, PLAN, ZONES, capOf, crewMax, doorOf, linesOf, lvOf, pileAt, zoneName } from '../../game/farm/build';
import { agedGrade, eventOf, lineAt } from '../../game/farm/engine';
import { advance } from '../../game/farm/engine';
import { crewBox, envOf, farmOf, farmRanks, ownCrew, produceOf, run } from '../../game/farm/farm';
import { farmView, visitMeta, type FarmView } from '../../game/farm/friend';
import { RAID_AT, RAID_LEVEL, raidOn } from '../../game/farm/raid';
import { levelOfXp } from '../../game/farm/build';
import { api } from '../../net/api';
import { BookWrite } from '../components/HomeParts';
import { pullHands } from './farmNet';
import { countAll, lotGood } from '../../game/farm/goods';
import { lasts, round, type At, type Beat } from '../../game/farm/acts';
import { builtCells, prefabNow } from '../../game/farm/lots';
import { nextTrip } from '../../game/farm/notes';
import { goalText, seedName } from '../../game/farm/orders';
import { JOBS } from '../../game/farm/work';
import type { BuildId, FarmSave, Job, Worker, ZoneId } from '../../game/farm/types';
import type { Meta } from '../../game/types';
import { doing } from './CrewPage';
import { farmShow } from './FarmPlacer';
import { cropGfx } from './cropGfx';
import { ROOM_OF, hasRoom, roomDoors, roomSpots } from './rooms';
import { clockText, durText, type Page } from './kit';

export const FARM_LAND = { x: PLAN.spawn[0], y: PLAN.spawn[1], dir: 'up' as const };
const PLAZA_TAXI = { x: 53, y: 21 }, PLAZA_ARRIVE = { x: PLAZA_TAXI.x + 18, y: PLAZA_TAXI.y + 19, dir: 'down' as const };   // tools/pixtown/plan.mjs; the plaza is padded by 18
const HOUSE_IN = 'asdal/home_in', DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
const SEASON_ICON = { spring: '🌸', summer: '🌻', autumn: '🍁', winter: '⛄' } as const;
const EVENT_KO = { dry: '🔥 가뭄: 물이 빨리 말라요', storm: '🌪️ 폭풍 뒤: 밭갈이가 더뎌요', rich: '✨ 풍년: 하나 더 열려요' } as const;
const JOB_FX: Record<Job, [MiniFx, 'work' | 'self', number]> = {
  till: ['farm_soil', 'work', 2], sow: ['farm_leaf', 'work', 1], water: ['farm_water', 'work', 2], pick: ['farm_leaf', 'work', 1], carry: ['farm_feather', 'self', 1], fire: ['farm_fire', 'self', 2], craft: ['farm_clang', 'self', 2],
  care: ['farm_heart', 'self', 1], gather: ['dig_rock', 'work', 2], cool: ['farm_frost', 'self', 1], mix: ['farm_poison', 'self', 1], power: ['farm_spark', 'self', 2], patrol: ['farm_wisp', 'self', 1],
};
const PAGE_OF: Record<BuildId, Page> = { farm: 'store', ship: 'store', dorm: 'crew', kitchen: 'craft', mill: 'craft', barn: 'barn', mush: 'field', green: 'field', cellar: 'craft', compost: 'breed', smithy: 'build', power: 'crew' };
const INSIDE = '안에 들어가 보기';
const quiet: Talk = { name: '', text: '' };
const walks = new Map<string, Promise<{ walk: string[]; warps: { x: number; y: number }[]; signs?: { x: number; y: number }[] }>>(), known = new Map<string, string[]>();
const loadWalk = (key: string) => { if (!walks.has(key)) walks.set(key, fetch(`${import.meta.env.BASE_URL}region/${key}.json`).then(r => r.json()).then(m => { known.set(key, m.walk); return m; })); return walks.get(key)!; };

export interface FarmOpts { here: string; me: React.MutableRefObject<TownPos | null>; night: boolean; openMenu: (page: Page, at?: string) => void; openCafe: () => void; openForge: () => void; openSandwich?: () => void; openPoffin?: () => void; online: boolean; openCatch?: (c: CatchTarget) => void; lead?: string }
export function useFarm(opts: FarmOpts) {
  const { here, me, night, openMenu: openPage, online, openCafe, openForge, openSandwich, openPoffin, openCatch } = opts;
  const [visit, setVisit] = useState<{ owner: string; view: FarmView; meta: Meta } | null>(null);
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot]! : null))!, meta = visit?.meta ?? slot.meta /* at a friend's: theirs, made alive again on this device, never saved */, nowMeta = () => visit?.meta ?? currentSlot().meta, atHome = HOME_MAPS.has(here), onFarm = here === FARM, room = Object.values(ROOM_OF).some(r => r.map === here);
  const [beat, setBeat] = useState(0), [moving, setMoving] = useState<Placed | null>(null), [decorating, setDecorating] = useState(false), [writing, setWriting] = useState<string | null>(null);
  const live = useRef<{ of: Meta; act: number; f: FarmSave } | null>(null);
  useEffect(() => { void loadFollowers().catch(() => undefined); void loadWalk(FARM); }, []);
  const openMenu: typeof openPage = (p, at) => { if (visit) { toast('친구의 농장은 구경만 할 수 있어요.'); return; } openPage(p, at); };
  const visitFarm = (owner: string, view: FarmView) => { setVisit({ owner, view, meta: visitMeta(view) }); live.current = null; started.current.clear(); sent.current.clear(); pondAt.current.clear(); barnAt.current.clear(); fastTravel(FARM, FARM_LAND); toast(`${owner}님의 농장에 왔다!`); };
  const leave = () => { setVisit(null); live.current = null; started.current.clear(); sent.current.clear(); pondAt.current.clear(); barnAt.current.clear(); };
  const wasHome = useRef(false); useEffect(() => { if (visit && wasHome.current && !atHome) leave(); wasHome.current = atHome; }, [atHome, visit]); // eslint-disable-line react-hooks/exhaustive-deps
  // what friends see goes up now and then, their hands come in
  const lastUp = useRef(''); useEffect(() => {
    if (!online) return; const up = () => { const m = currentSlot()?.meta; if (!m?.home || !m.farm) return; const v = farmView(m), s = JSON.stringify(v); if (s === lastUp.current) return; lastUp.current = s; void api.homePut(v).catch(() => { lastUp.current = ''; }); };
    const a = setTimeout(() => { up(); void pullHands(); }, 4000), t = setInterval(() => { up(); void pullHands(); }, 5 * 60_000); return () => { clearTimeout(a); clearInterval(t); };
  }, [online]);
  /** The farm brought up to now on a copy (the engine is deterministic: the save gets the very same when it catches up). */
  const farmNow = (): FarmSave => {
    const f = farmOf(meta), now = Date.now(), had = live.current;
    if (!had || had.of !== meta || had.act !== (f.act ?? 0) || had.f.t < f.t || had.f.r === undefined) live.current = { of: meta, act: f.act ?? 0, f: structuredClone(f) };
    const c = live.current!.f; if (c.t < now) advance(c, now, envOf(meta, c)); return c;
  };
  // the save catches up once a minute (every 5 minutes away from home), and at once on coming here
  useEffect(() => {
    const catchUp = () => { const l0 = currentSlot().meta.farm?.log.length ?? 0, t0 = currentSlot().meta.farm?.t ?? 0; updateSlot(s => { run(s.meta); }); const f = currentSlot().meta.farm; if (!f || !atHome) return; tell(f, t0, l0); };
    if (atHome) catchUp(); const t = setInterval(catchUp, atHome ? 60_000 : 5 * 60_000); return () => clearInterval(t);
  }, [atHome]);
  // for the eye: again when the next worker is done, 3 s apart at least
  useEffect(() => {
    if (!onFarm && !room) return; let t: ReturnType<typeof setTimeout>;
    const go = () => { if (!document.hidden) setBeat(n => n + 1); const f = live.current?.f, now = Date.now(), next = f ? Math.min(...f.crew.map(w => w.k.e), now + 20_000) : now + 5000; t = setTimeout(go, Math.max(3000, next - now + 150)); };
    t = setTimeout(go, 1500); return () => clearTimeout(t);
  }, [onFarm, room]);

  const taxiTalk = (from: 'plaza' | 'farm'): Talk => ({ name: '택시 기사', gfx: 'man_2', text: from === 'plaza' ? '아머까오 택시입니다! 어디로 모실까요?' : '타워 광장으로 돌아가시겠어요?', choices: [
    from === 'plaza' ? { label: '마이 하우스', run: () => fastTravel(FARM, FARM_LAND) } : { label: '타워 광장', run: () => fastTravel('mauville', PLAZA_ARRIVE) }, ...(online ? [{ label: '친구 집', run: () => openPage('friend') }] : []), { label: '그만두기', run: () => undefined }] });
  const started = useRef(new Map<string, [number, number]>()), sent = useRef(new Map<string, string>()), goes = useRef<{ id: string; to: [number, number]; near: boolean; run: boolean }[]>([]), crewNow = useRef<{ id: string; w: Worker }[]>([]);
  const mayNow = useRef<(x: number, y: number) => boolean>(() => false), shown = useRef<FarmSave | null>(null);
  const pondAt = useRef(new Map<string, [number, number]>()), barnAt = useRef(new Map<string, [number, number]>());

  const spots = useMemo((): Record<string, Spot[]> => {
    const out: Record<string, Spot[]> = {}, h = homeOf(meta), se = seasonAt(), f = onFarm || room ? farmNow() : farmOf(meta), now = Date.now();
    const driver = (id: string, x: number, y: number, from: 'plaza' | 'farm'): Spot[] => [
      { id: `${id}d`, kind: 'npc', x, y, gfx: 'man_2', face: 'down', label: '택시', talk: () => taxiTalk(from) },
      { id: `${id}c`, kind: 'mon', x: x + 1, y, species: 'corviknight', face: 'down', still: true, talk: () => { playCry('corviknight'); return taxiTalk(from); } }];
    out.mauville = driver('taxi', PLAZA_TAXI.x, PLAZA_TAXI.y, 'plaza');
    const farm: Spot[] = driver('ftaxi', PLAN.taxi[0], PLAN.taxi[1], 'farm');
    // furniture, everywhere at home
    for (const p of h.placed) {
      const d = DECOR[p.id]; if (!d) continue; const id = `decor:${p.map}:${p.x},${p.y}`, own = p.id === KEEP ? keepOf(h, p) : undefined;
      const talk = (): Talk => ({ name: '', text: own ? `「${own.who}의 추억 액자」다. 고마운 마음이 담겨 있다.` : `${ida(d.name)}.`, choices: [
        ...(p.id === GRAMOPHONE ? [{ label: '음악 고르기', run: () => openMenu('decor', 'music') }] : []),
        { label: '옮기기', run: () => setDecorating(true) }, { label: '좌우 반전', run: () => { updateSlot(s => { flipDecor(homeOf(s.meta), p.map, p.x, p.y); }); sfx('select'); } },
        { label: '치우기', run: () => { updateSlot(s => { takeDecor(homeOf(s.meta), p.map, p.x, p.y); }); sfx('select'); } }, { label: '그대로 두기', run: () => undefined }] });
      const l = p.map === FARM ? farm : (out[p.map] ??= []);
      l.push({ id, kind: 'npc', x: p.x, y: p.y, gfx: p.id, face: 'down', hint: 'check', ...(d.flat ? { flat: true } : {}), ...(p.f ? { mirror: true } : {}), ...(p.id in PREFABS ? { prefab: p.id } : {}), talk });
      if (!d.flat) decorTiles(p).slice(1).forEach(([x, y], k) => l.push({ id: `${id}:${k}`, kind: 'npc', x, y, gfx: 'none', face: 'down', hint: 'check', talk }));
    }
    for (const k of ['asdal/home_1f', 'asdal/home_1f2']) (out[k] ??= []).push({ id: 'kitchen', kind: 'npc', x: 3, y: 1, gfx: 'none', hint: 'check', talk: () => ({ name: '', text: '부엌이다. 농사 창고의 작물로 포켓몬 카페를 열거나 요리를 할 수 있다.', choices: [
      { label: '포켓몬 카페 열기', run: () => openCafe() }, ...(openSandwich ? [{ label: '요리하기', run: () => openSandwich() }] : []), ...(openPoffin ? [{ label: '포핀 만들기', run: () => openPoffin() }] : []), { label: '그만두기', run: () => undefined }] }) });
    const lookOnly = (o: Record<string, Spot[]>, l: Spot[]) => { // a friend's: looked at, never touched
      for (const s of [...l, ...Object.entries(o).filter(([k]) => k !== 'mauville').flatMap(([, x]) => x)]) { if (s.id.startsWith('ftaxi')) continue; const t = s.talk; if (!t) continue; const book = s.id === 'mailbox' || s.id === 'board';
        s.talk = () => { const x = t(); if (!x) return x; const c = (x as Talk).choices?.filter(q => q.label === '쓰다듬기' || q.label === INSIDE); return { ...(x as Talk), choices: book ? [{ label: '방명록 쓰기', run: () => setWriting(visit!.owner) }, { label: '닫기', run: () => undefined }] : c?.length ? [...c, { label: '그만두기', run: () => undefined }] : undefined }; }; }
    };
    if (room) (out[here] ??= []).push(...roomSpots(here, { meta, f, night, wet: !!weatherAt(), cropGfx, openMenu }));
    if (!onFarm) { if (visit) lookOnly(out, farm); out[FARM] = farm; return out; }

    // ---------- the fields: seen from the paths round them, never entered ----------
    OUT_ZONES.forEach((z, k) => {
      const q = PLAN.zones[k]!, open = k < f.zones, cells = f.cells[z];
      for (let i = 0; i < 24; i++) {
        const x = q.x + (i % 6), y = q.y + Math.floor(i / 6);
        if (!open) { if ((x * 5 + y * 3 + k) % 4) farm.push({ id: `plotweed${k}:${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx: `farm_weed_${se}`, face: 'down', talk: () => quiet }); continue; }
        const c = cells?.[i]; if (!c?.s) continue;
        farm.push({ id: `plot${z}:${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx: cropGfx(c), soil: c.s === 2 ? 'wet' : 'dry', face: 'down', talk: () => quiet });
      }
      farm.push({ id: `gate${k}`, kind: 'npc', x: q.gate[0], y: q.gate[1], gfx: 'none', hint: 'check', face: 'down', talk: () => zoneTalk(z, k) });
    });
    const zoneTalk = (z: ZoneId, k: number): Talk => {
      const g = farmOf(nowMeta());
      if (k >= g.zones) { const q = ZONES[k]!; return { name: `${k + 1}구역`, text: `아직 풀이 무성한 땅이다.\n\n농사 레벨 ${q.level}부터 ${q.price.toLocaleString()} TP에 열 수 있다.`, choices: k === g.zones ? [{ label: '구역 열기', run: () => openMenu('build') }, { label: '그만두기', run: () => undefined }] : undefined }; }
      const rows = Array.from({ length: linesOf(g, z) }, (_, l) => { const L = lineAt(g.cfg, z, l); return `${l + 1}번: ${L.c.length ? `${L.c.map(s => seedName(g, s)).join(' → ')} (${goalText(L.goal)})` : '쉬는 중'}`; });
      return { name: zoneName(z), text: `문이 닫혀 있다. 농사는 일꾼 포켓몬들이 맡는다.\n\n${rows.join('\n')}`, choices: [{ label: '이 구역 설정', run: () => openMenu('field', z) }, { label: '그만두기', run: () => undefined }] };
    };
    // ---------- the buildings ----------
    for (const b of Object.keys(f.build) as BuildId[]) {
      const s = f.build[b]!, d = BUILDS[b], key = prefabNow(b, s.lv, se === 'winter', PREFABS), px = s.x + Math.floor(d.w / 2), py = s.y + d.h - 1, talk = () => buildTalk(b);
      farm.push({ id: `bld:${b}`, kind: 'npc', x: px, y: py, gfx: 'none', prefab: key, face: 'down', hint: 'none', flat: true, talk });
      for (let y = s.y; y <= py; y++) for (let x = s.x; x < s.x + d.w; x++) farm.push({ id: `bld:${b}:${x}-${y}`, kind: 'npc', x, y, gfx: 'none', hint: y === py && (d.door === null || x === s.x + d.door) ? 'check' : 'none', face: 'down', talk });
    }
    const buildTalk = (b: BuildId): Talk => {
      const g = farmNow(), d = BUILDS[b], stop = { label: '그만두기', run: () => undefined }, open = (label: string, page = PAGE_OF[b], at?: string) => ({ label, run: () => openMenu(page, at) }), go = hasRoom(g, b) ? [{ label: INSIDE, run: () => fastTravel(ROOM_OF[b]!.map, { ...ROOM_OF[b]!.at, dir: 'up' }) }] : [];
      const inside = g.crew.filter(w => w.k.b === b && w.k.m <= Date.now()).map(w => crewBox(nowMeta()).get(w.u)).filter(m => !!m).map(m => m!.nickname || koSpecies(m!.species)), at = inside.length ? `\n\n${iga(inside.join(', '))} 일하고 있다.` : '';
      switch (b) {
        case 'farm': case 'ship': return { name: d.name, text: `${countAll(g[b]).toLocaleString()} / ${capOf(g, b).toLocaleString()}개가 들어 있다.${b === 'ship' ? ` 펠리퍼는 ${nextTrip(Date.now()).name} ${clockText(nextTrip(Date.now()).at)}에 온다.` : ''}${at}`, choices: [open('창고 보기'), stop] };
        case 'smithy': return { name: SMITHIES[lvOf(g, b) - 1]?.name ?? d.name, text: `화덕에 불이 살아 있다.${at}`, choices: [{ label: '대장일 하기', run: () => openForge() }, open('대장간 늘리기'), stop] };
        case 'dorm': { const n = g.crew.filter(w => w.k.j === 'sleep' && w.k.m <= Date.now()).length; return { name: d.name, text: `일꾼들이 묵는 집이다.${n ? ` 안에서 ${n}마리가 자고 있다.` : ' 지금은 다들 나가 있다.'}`, choices: [open('일꾼 보기'), stop] }; }
        case 'cellar': { const n = g.cellar.filter(a => agedGrade(a.g, a.s, a.t, Date.now()) > a.s).length; return { name: d.name, text: `서늘한 공기에 진한 냄새가 배어 있다. ${g.cellar.length}칸이 차 있다.${n ? ` ${n}칸은 별 등급이 올랐다!` : ''}`, choices: [open('숙성고 보기'), stop] }; }
        case 'barn': return { name: d.name, text: `${g.barn.length}마리가 지내는 축사다.${at}`, choices: [...go, open('축사 보기'), stop] };
        case 'green': case 'mush': return { name: d.name, text: `${d.desc}${at}`, choices: [...go, open('라인 설정', 'field', b), stop] };
        default: return { name: d.name, text: `${d.desc}${at}`, choices: [...go, open(b === 'power' ? '일꾼 보기' : '살펴보기'), stop] };
      }
    };
    farm.push({ id: 'board', kind: 'sign', x: 26, y: 10, label: '알림판', talk: () => ({ name: '알림판', text: boardText(farmNow()), choices: [{ label: '관리 모드 열기', run: () => openMenu('home') }, { label: '닫기', run: () => undefined }] }) });
    farm.push({ id: 'mailbox', kind: 'sign', x: 36, y: 10, label: '우편함', talk: () => ({ name: '우편함', text: `${visit?.owner ?? slot.character.name}의 집\n\n${HOUSE_LEVELS[h.level]!.name}`, choices: [{ label: '집 넓히기 · 꾸미기', run: () => openMenu('decor') }, { label: '닫기', run: () => undefined }] }) });
    // ---------- the bowl, the pond ----------
    farm.push({ id: 'bowl', kind: 'npc', x: PLAN.rest.bowl[0], y: PLAN.rest.bowl[1], gfx: 'none', hint: 'check', face: 'down', talk: () => ({ name: '먹이통', text: `일꾼들이 밥을 먹는 곳이다. ${farmNow().bowl > 0 ? `${Math.floor(farmNow().bowl)}끼가 남아 있다.` : '비어 있다. 먹이가 없으면 풀을 뜯느라 천천히 기운을 되찾는다.'}`, choices: [{ label: '먹이 정하기', run: () => openMenu('store') }, { label: '그만두기', run: () => undefined }] }) });
    (visit ? visit.view.pond : pondFish(meta)).forEach((p, i) => {
      const key = `${i}:${p.species}`; let at = pondAt.current.get(key); if (!at) { at = [PLAN.pond.x + 1 + Math.floor(Math.random() * (PLAN.pond.w - 2)), PLAN.pond.y + 1 + Math.floor(Math.random() * (PLAN.pond.h - 2))]; pondAt.current.set(key, at); } const name = koSpecies(p.species);
      farm.push({ id: `pond${i}`, kind: 'mon', x: at[0], y: at[1], species: p.species, shiny: p.shiny, habitat: 'sea', mid: true, wander: 8, hint: 'check', talk: () => ({ name: '', text: `${iga(name)} 연못에서 느긋하게 헤엄치고 있다.`, choices: [{ label: '연못 포켓몬 정하기', run: () => openMenu('decor', 'pond') }, { label: '그만두기', run: () => undefined }] }) });
    });
    // ---------- the workers ----------
    const shut = builtCells(f), walk = known.get(FARM), work = PLAN.work, stand = new Set(farm.filter(s => s.id.startsWith('decor:') && !s.flat).map(s => `${s.x},${s.y}`)); stand.add(PLAN.rest.bowl.join());
    const may = (x: number, y: number) => (walk?.[y]?.[x] === '1' || work[y]?.[x] === '1') && !shut.has(`${x},${y}`) && !stand.has(`${x},${y}`), box = crewBox(meta), used = new Map<string, number>();
    goes.current = []; crewNow.current = []; mayNow.current = may; shown.current = f;
    for (const w of f.crew) {
      const m = box.get(w.u); if (!m) continue; const id = `fw:${w.u}`, k = w.k, name = m.nickname || koSpecies(m.species), field = !!k.z && k.i !== undefined && !['green', 'mush'].includes(k.z), node = k.j === 'gather', sleep = k.j === 'sleep';
      // several at one door stand side by side
      let to: [number, number] = [k.x, k.y]; if (!field && !node) { const key = to.join(), n = used.get(key) ?? 0; used.set(key, n + 1); if (n) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [2, 0], [1, 1], [-1, 1], [-2, 0], [2, 1], [0, 2], [3, 0], [-3, 0]].slice(n - 1)) if (may(to[0] + dx!, to[1] + dy!)) { to = [to[0] + dx!, to[1] + dy!]; break; } }
      let at = started.current.get(w.u); if (!at) { at = now >= k.m && may(to[0], to[1]) ? to : may(w.x, w.y) ? [w.x, w.y] : to; if (field && !may(at[0], at[1])) at = [k.x, k.y]; started.current.set(w.u, at); if (now >= k.m && !field && !node) sent.current.set(w.u, `${k.j}:${k.x},${k.y}:${k.a}`); }
      const job = `${k.j}:${k.x},${k.y}:${k.a}`; if (sent.current.get(w.u) !== job) { sent.current.set(w.u, job); goes.current.push({ id, to, near: field || node, run: k.m - k.a > 7000 }); }
      crewNow.current.push({ id, w: structuredClone(w) });
      const indoors = sleep && lvOf(f, 'dorm') > 0;
      farm.push({ id, kind: 'mon', x: at[0], y: at[1], species: m.species, shiny: !!m.shiny, on: may, ...(sleep && !indoors && now > k.m + 8000 ? { temper: 'sleep' as const } : {}), talk: () => {
        const g = farmNow(), v = g.crew.find(q => q.u === w.u) ?? w; playCry(m.species); if (v.k.j !== 'sleep') spotReact(id, 0, 'hop');
        return { name, text: v.k.j === 'sleep' ? `${iga(name)} 새근새근 자고 있다.` : `${iga(name)} 이쪽을 돌아봤다.\n\n${doing(g, v)} · 기운 ${Math.round(v.e)}`, choices: [
          { label: '쓰다듬기', run: () => { spotReact(id, 6, 'hop'); townFx(FARM, spotPos(id)?.x ?? at![0], spotPos(id)?.y ?? at![1], 'farm_heart', 0, 0.5); sfx('select'); } }, { label: '이 일꾼 설정', run: () => openMenu('crew', w.u) }, { label: '그만두기', run: () => undefined }] };
      } });
    }
    // 축사: by day, when it is dry, its Pokemon graze in front of it
    if (lvOf(f, 'barn') && !night && !weatherAt()) {
      const [dx, dy] = doorOf(f, 'barn'), lawn: [number, number][] = []; for (let y = dy + 1; y <= dy + 4; y++) for (let x = dx - 4; x <= dx + 4; x++) if (may(x, y) && walk?.[y]?.[x] === '1') lawn.push([x, y]);
      for (const b of f.barn) {
        const m = box.get(b.u); if (!m || !lawn.length) continue; const key = `${b.u}:${dx},${dy}`, keep = barnAt.current.get(key), at = keep ?? lawn[Math.floor(Math.random() * lawn.length)]!; barnAt.current.set(key, at); const name = m.nickname || koSpecies(m.species), g = produceOf(m), id = `barnmon:${b.u}`;
        farm.push({ id, kind: 'mon', x: at[0], y: at[1], species: m.species, shiny: !!m.shiny, wander: 2, talk: () => { playCry(m.species); return { name, text: `${iga(name)} 풀을 뜯으며 쉬고 있다.${g ? `\n\n날마다 ${eul(({ honey: '꿀', milk: '우유', egg: '럭키알', wool: '양털' } as Record<string, string>)[g] ?? '생산물')} 준다.` : ''}`, choices: [{ label: '쓰다듬기', run: () => { spotReact(id, 6, 'hop'); sfx('select'); } }, { label: '축사 보기', run: () => openMenu('barn') }, { label: '그만두기', run: () => undefined }] }; } });
      }
    }
    // 정원 손님 (game/gardenGuests.ts): wild guests near the 야외 가구
    const lp = visit ? [] : lurePieces(h);
    if (lp.length) {
      const full = new Set(farm.filter(s => !s.flat).map(s => `${s.x},${s.y}`)), near: [number, number][] = []; for (let y = 0; y < PLAN.h; y++) for (let x = 0; x < PLAN.w; x++) if (walk?.[y]?.[x] === '1' && may(x, y) && !full.has(`${x},${y}`) && lp.some(p => Math.abs(p.x - x) + Math.abs(p.y - y) <= 3)) near.push([x, y]);
      for (const g of gardenGuests(h, now, near, meta.wildSalt ?? 0, wildShiny(meta))) {
        if (wildDone(meta, g.id)) continue; const name = koSpecies(g.sp), id = g.id;
        farm.push({ id, kind: 'mon', x: g.x, y: g.y, species: g.sp, shiny: g.shiny, wander: night ? 0 : 3, ...(night ? { temper: 'sleep' as const } : {}), talk: (): Talk => {
          playCry(g.sp); const gift = !guestGiftTaken(currentSlot().meta, id);
          return { name: '', text: `정원에 야생 ${iga(name)} 놀러 왔다!${g.shiny ? '\n\n몸 빛깔이 보통과 다르다… 반짝반짝 빛나고 있다!' : ''}${gift ? '\n\n발치에 무언가를 놓아두었다.' : ''}`, choices: [
            ...(gift ? [{ label: '선물 받기', run: () => { let got: ReturnType<typeof takeGuestGift> = null; updateSlot(s => { got = takeGuestGift(s.meta, id); }); if (got) { sfx('confirm'); townFx(FARM, g.x, g.y, 'sign'); toast(`${name}의 선물: ${lootText(got)}`); } } }] : []),
            { label: '사진 찍기', run: () => { let r: ReturnType<typeof noteSighting> = { first: false, counted: false, firstShiny: false }; updateSlot(s => { r = noteSighting(s.meta, g.sp, g.w, undefined, g.shiny); }); sfx(r.first ? 'confirm' : 'select'); townFx(FARM, g.x, g.y, g.shiny ? 'shiny' : 'sign'); toast(r.first ? `찰칵! ${name}의 모습을 목격 도감에 처음으로 기록했다!` : r.counted ? `찰칵! ${name}의 사진을 찍었다.` : `${name}의 사진은 방금 찍었다.`); } },
            ...(openCatch && canCatch(g.sp, g.shiny) ? [{ label: '포획하기', run: () => openCatch({ id, sp: g.sp, shiny: g.shiny, place: g.place, w: g.w }) }] : []), { label: '그냥 둔다', run: () => undefined }] };
        } });
      }
    }
    if (visit) lookOnly(out, farm);
    out[FARM] = farm; return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, visit, beat, night, onFarm, room && here]);
  // off to their jobs
  useEffect(() => { for (const g of goes.current.splice(0)) spotSend(g.id, { to: { x: g.to[0], y: g.to[1] }, near: g.near, run: g.run, hold: 0 }); }, [spots]);
  useEffect(() => { started.current.clear(); sent.current.clear(); barnAt.current.clear(); if (onFarm) townFxReady(['sign', 'farm_heart', ...new Set(Object.values(JOB_FX).map(x => x[0]))]); }, [onFarm]);
  // at work (game/farm/acts.ts): walks, strokes with the job's own effect, breaths, loads carried to and fro. The engine says what and how long, this only shows it.
  useEffect(() => {
    if (!onFarm) return; const run = new Map<string, { job: string; q: Beat[]; b: Beat | null; at: number; left: number }>(), pics = new Set<string>();
    const pic = (g: string) => (g === 'coal' ? `${import.meta.env.BASE_URL}forge/ores/coal.png` : goodIcon(g as GoodId));
    const t = setInterval(() => {
      if (document.hidden) return; const now = Date.now(), tick = performance.now(), list = crewNow.current, f = shown.current; if (!f) return;
      for (const id of [...run.keys()]) if (!list.some(x => x.id === id)) { run.delete(id); spotLoad(id, null); pics.delete(id); }
      const mates = list.filter(x => x.w.k.j === 'idle').map(x => [x.id, spotPos(x.id)] as const), herd = f.barn.map(b => spotPos(`barnmon:${b.u}`)).filter(p => !!p).map(p => [p!.x, p!.y] as At);
      for (const { id, w } of list) {
        const p = spotPos(id), k = w.k; if (!p) continue; const job = `${k.j}:${k.x},${k.y}:${k.a}`; let r = run.get(id);
        if (!r || r.job !== job) { run.set(id, r = { job, q: [], b: null, at: tick + Math.random() * 500, left: 0 }); if (pics.delete(id)) spotLoad(id, null); }
        if (p.moving || spotBusy(id) || now < k.m || tick < r.at) continue;
        // the beat it is in: on its way there, then turned to the work, then stroke by stroke
        const b = r.b;
        if (b && r.left > 0) {
          r.left--; r.at = tick + (r.left ? 1050 : 650) + Math.random() * 250; spotReact(id, -1, 'poke'); if (k.j === 'idle' || k.j === 'eat' || k.j === 'sleep') continue;
          const [fx, where, times] = JOB_FX[k.j], close = where === 'work' && Math.abs(p.x - k.x) + Math.abs(p.y - k.y) <= 2, at = close ? { x: k.x, y: k.j === 'gather' ? k.y - 1 : k.y } : p;
          for (let q = 0; q < times; q++) townFx(FARM, at.x, at.y, fx, 140 + q * 380, 0.4, where === 'self' ? { back: true } : {}); continue;
        }
        if (b) { r.b = null; if (b.rest) { r.at = tick + b.rest; continue; } }
        if (!r.q.length) {
          if (!lasts(k, now)) continue; const field = !!k.z && k.i !== undefined, pile = k.z ? f.piles[k.z] : undefined, lots = pile && Object.keys(pile[(k.n ?? 0) as 0 | 1] ?? {})[0], c = field ? f.cells[k.z!]?.[k.i!] : undefined;
          const good = k.g ? lotGood(k.g) : lots ? lotGood(lots) : c?.c ? lotGood(c.c) : undefined;
          r.q = round({ k, at: [p.x, p.y], e: w.e, may: mayNow.current, rnd: Math.random, herd, good, mates: mates.filter(([q, v]) => q !== id && v).map(([, v]) => [v!.x, v!.y]), gates: PLAN.zones.slice(0, f.zones).map(z => [z.gate[0]!, z.gate[1]! + 1] as At),
            ...(field ? { pile: pileAt(f, k.z!) } : {}), ...(k.to ? { store: doorOf(f, k.to) } : {}) });
          if (!r.q.length) { r.at = tick + 2000; continue; }
        }
        const n = r.q[0]!;
        if (n.to && !(n.near ? Math.abs(p.x - n.to[0]) + Math.abs(p.y - n.to[1]) === 1 : p.x === n.to[0] && p.y === n.to[1])) { const at = n.to; delete n.to; spotSend(id, { to: { x: at[0], y: at[1] }, near: n.near, hold: 0 }); continue; }
        r.q.shift(); r.b = n; r.left = n.work ?? 0; r.at = tick + 160; if (n.face) spotFace(id, n.face[0], n.face[1]);
        if (n.load !== undefined) { spotLoad(id, n.load ? pic(n.load) : null); if (n.load) pics.add(id); else pics.delete(id); } if (n.emo !== undefined) spotReact(id, n.emo, 'hop');
      }
    }, 150);
    return () => { clearInterval(t); for (const id of pics) spotLoad(id, null); };
  }, [onFarm]);

  const alias = (key: string): string | Talk => (key === HOUSE_IN ? HOUSE_MAP[Math.min(homeOf(meta).level, HOUSE_MAP.length - 1)]! : key);
  const warpFix = (key: string) => (key === FARM ? roomDoors(farmOf(nowMeta())) : undefined);
  const hud = useMemo(() => {
    if (!onFarm) return null; const f = farmNow(), se = seasonAt(), wx = weatherAt(), ev = eventOf(dayOf(f.t)), nx = nextTrip(Date.now()), sk = farmRanks(meta), full = (['farm', 'ship'] as const).some(s => countAll(f[s]) >= capOf(f, s) * 0.95), idle = f.crew.filter(w => w.k.j === 'idle').length;
    const go = (p: Page) => () => { sfx('select'); openMenu(p); };
    if (visit) return <div className="home-hud"><span className="chip">🏡 {visit.owner}님의 농장</span><span className="chip">농사 레벨 {levelOfXp(f.xp)}</span><span className="chip">🐾 일꾼 {f.crew.length}</span><button type="button" className="chip fm-open" onClick={() => { sfx('select'); setWriting(visit.owner); }}>방명록 쓰기</button><button type="button" className="chip" onClick={() => { sfx('select'); leave(); fastTravel(FARM, FARM_LAND); }}>내 농장으로</button></div>;
    const rd = dayOf(Date.now() - RAID_AT * 3600_000), raid = raidOn(rd) && levelOfXp(f.xp) >= RAID_LEVEL && f.raid?.d !== rd;
    return <div className="home-hud">
      <button type="button" className="chip fm-open" onClick={go('home')}>🏡 관리 모드{f.crew.length ? '' : ' (일꾼을 배치하세요)'}</button>
      <span className="chip">{SEASON_ICON[se]} {SEASON_KO[se]}{wx === 'rain' ? ' · ☔ 비' : wx === 'snow' ? ' · ❄ 눈' : ''}</span>
      {ev && <span className="chip">{EVENT_KO[ev]}</span>}
      <button type="button" className="chip" onClick={go('crew')}>🐾 일꾼 {ownCrew(f).length}/{crewMax(f, sk)}{idle ? ` · 쉬는 중 ${idle}` : ''}</button>
      <button type="button" className="chip" onClick={go('store')}>📦 {nx.name} 출하 {durText(nx.at - Date.now())} 뒤</button>
      {raid && <button type="button" className="chip" onClick={go('home')}>👣 오늘 밤 서리꾼 무리</button>}
      {full && <button type="button" className="chip" onClick={go('store')}>⚠️ 창고가 가득 찼어요</button>}
    </div>;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onFarm, slot, beat, visit]);
  // Tab = the stores (관리 모드 창고 · 출하) anywhere in town; E on the home maps = 관리 모드
  useEffect(() => {
    const free = () => !document.querySelector('.overlay, .town-talk, .town-menu-wrap');
    const k = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return; const t = e.target as HTMLElement; if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA') return;
      if (e.key === 'Tab') { if (!free()) return; e.preventDefault(); sfx('select'); openPage('store'); }
      else if (atHome && free() && actionOf(e.key.toLowerCase()) === 'bag') { e.preventDefault(); sfx('select'); openMenu('home'); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [atHome]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- furniture ----------
  const tileFits = (m: Awaited<ReturnType<typeof loadWalk>>, id: string, map: string, x: number, y: number): string => {
    const d = DECOR[id]!, open = (cx: number, cy: number) => m.walk[cy]?.[cx] === '1'; if (y < 0 || x < 0 || y >= m.walk.length || x >= (m.walk[0]?.length ?? 0)) return '그 자리에는 놓을 수 없어요.';
    if (m.warps.some(w => Math.abs(w.x - x) + Math.abs(w.y - y) <= 1) || (map === FARM && (Math.abs(FARM_LAND.x - x) + Math.abs(FARM_LAND.y - y) <= 1 || (Math.abs(PLAN.taxi[0] - x) <= 1 && Math.abs(PLAN.taxi[1] - y) <= 1)))) return '드나드는 자리라서 놓을 수 없어요.';
    if ((m.signs ?? []).some(s => s.x === x && s.y === y)) return '그 자리에는 이미 무언가 있어요.';
    if (d.wall) { let wall = map !== FARM && !open(x, y); for (let cy = y - 1; wall && cy >= 0; cy--) if (open(x, cy)) wall = false; if (!wall) return '포스터는 집 안의 벽에만 붙일 수 있어요. 벽을 바라보고 놓아 주세요.'; }
    else if (!open(x, y)) return '앞이 막혀 있어서 놓을 수 없어요.';
    if (map === FARM) {
      const f = farmOf(currentSlot().meta); if (builtCells(f).has(`${x},${y}`) || (Object.keys(f.build) as BuildId[]).some(b => doorOf(f, b).join() === `${x},${y}`)) return '건물이나 건물 문 앞에는 놓을 수 없어요.';
      if (PLAN.zones.some(q => q.gate[0] === x && Math.abs(q.gate[1] + 1 - y) <= 1) || (Math.abs(PLAN.gather.gate[0] - x) <= 1 && Math.abs(PLAN.gather.gate[1] - y) <= 1)) return '일꾼이 드나드는 문 앞이에요.'; if (PLAN.rest.bowl[0] === x && PLAN.rest.bowl[1] === y) return '먹이통이 있어요.';
    }
    const p = me.current; if (p && p.map === map && p.x === x && p.y === y) return '서 있는 자리에는 놓을 수 없어요.';
    if ((spots[map] ?? []).some(s => s.x === x && s.y === y && !s.wander && !s.on && !s.id.startsWith('decor:'))) return '그 자리에는 이미 무언가 있어요.'; return '';
  };
  const decorFitter = async (map: string): Promise<DecorFits> => { const m = await loadWalk(map); return (id, x, y, others) => {
    if (!DECOR[id]) return '없는 가구예요.'; const other = new Set(others.flatMap(q => decorTiles(q).map(t => t.join())));
    for (const [tx, ty] of decorTiles({ id, x, y })) { const why = other.has(`${tx},${ty}`) ? '다른 가구와 겹쳐요.' : tileFits(m, id, map, tx, ty); if (why) return why; } return ''; }; };
  const fitsAt = async (id: string, map: string, x: number, y: number, self?: Placed) => (await decorFitter(map))(id, x, y, homeOf(currentSlot().meta).placed.filter(q => q.map === map && !(self && q.x === self.x && q.y === self.y)));
  const placeAhead = async (id: string): Promise<string> => {
    const p = me.current; if (visit) return '친구의 집에는 놓을 수 없어요.'; if (!p || !HOME_MAPS.has(p.map) || FARM_ROOMS.has(p.map) || p.map === GREEN) return '집이나 농장에서만 놓을 수 있어요.'; const [dx, dy] = DIRS[p.dir], why = await fitsAt(id, p.map, p.x + dx, p.y + dy); if (why) return why;
    let ok = false; updateSlot(s => { ok = placeDecor(homeOf(s.meta), id, p.map, p.x + dx, p.y + dy); }); return ok ? '' : '놓을 수 없어요.';
  };
  const nudge = async (p: Placed, dx: number, dy: number): Promise<string> => { const why = await fitsAt(p.id, p.map, p.x + dx, p.y + dy, p); if (why) return why; let ok = false; updateSlot(s => { ok = moveDecor(homeOf(s.meta), p.map, p.x, p.y, p.x + dx, p.y + dy); }); if (ok) setMoving({ ...p, x: p.x + dx, y: p.y + dy }); return ok ? '' : '옮길 수 없어요.'; };
  /** a click on a field's cell opens that zone's settings */
  const useTile = (map: string, x: number, y: number): Talk | void | false => { if (map !== FARM || visit) return false; const k = PLAN.zones.findIndex(q => x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h); if (k < 0 || k >= farmOf(currentSlot().meta).zones) return false; openMenu('field', `z${k}`); };
  const hoverTip = (map: string, x: number, y: number): string | null => {
    if (map !== FARM) return null; const k = PLAN.zones.findIndex(q => x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h), f = live.current?.f; if (k < 0 || !f) return null; if (k >= f.zones) return `${k + 1}구역 (아직 열지 않음)`;
    const q = PLAN.zones[k]!, i = (y - q.y) * 6 + x - q.x, c = f.cells[`z${k}` as ZoneId]?.[i], n = `${k + 1}구역 ${Math.floor(i / 6) + 1}번 라인`; if (!c?.c) return `${n}: ${c?.s ? '갈아 둔 밭' : '빈 밭'}`;
    const v = c.v ? f.vars.find(z => z.id === c.v)?.name : undefined; return `${n}: ${v ?? CROPS[c.c].name} · ${c.s === 4 ? '다 자랐어요' : c.s === 3 ? '물을 기다려요' : `${(c.st ?? 0) + 1}단계, ${durText((c.u ?? 0) - Date.now())} 뒤 다음`}`;
  };
  const weather = (key: string): Weather | null => (key === FARM ? weatherAt() : null);
  const roomSkin = (key: string) => (key.startsWith('asdal/home_') && key !== FARM ? roomSkinOf(meta.home as { skin?: { floor?: string; wall?: string } } | undefined) : null);
  const windows = <>
    {writing && <BookWrite owner={writing} onClose={() => setWriting(null)} onSend={text => { const n = writing; setWriting(null); void api.homeBook(n, text).then(() => toast('방명록을 남겼어요.')).catch((e: Error) => toast(e.message)); }} />}
    {decorating && atHome && !visit && <DecorEditor start={here} fitter={decorFitter} skin={roomSkin} extra={() => ({ ...farmShow(farmNow(), []), box: [2, 2, 66, 37], soil: fieldShow(farmNow()).soil, stand: fieldShow(farmNow()).stand })} onClose={() => setDecorating(false)} />}
  </>;
  return { spots, alias, hud, haze: (key: string) => (key === MUSH_ROOM ? 0.6 : 0), windows, decorate: atHome && !visit && !FARM_ROOMS.has(here) && here !== GREEN ? () => setDecorating(true) : null, placeAhead, nudge, moving, setMoving, weather, visiting: !!visit, visitOwner: visit?.owner, visitFarm, decorFree, warpFix, place: () => openMenu('build'), useTile,
    openBag: () => { sfx('select'); openPage('store'); }, goHome: () => { if (visit) leave(); fastTravel(FARM, FARM_LAND); }, clickTool: false, hoverTip: onFarm ? hoverTip : undefined, roomSkin };
}
/** The fields for the windows' overview. */
export function fieldShow(f: FarmSave) {
  const soil: { x: number; y: number; wet?: boolean }[] = [], stand: { gfx: string; w: number; x: number; y: number; k?: number }[] = [];
  OUT_ZONES.slice(0, f.zones).forEach((z, k) => f.cells[z]?.forEach((c, i) => { if (!c.s) return; const q = PLAN.zones[k]!, x = q.x + (i % 6), y = q.y + Math.floor(i / 6), gfx = cropGfx(c); soil.push({ x, y, wet: c.s === 2 }); if (gfx !== 'none') stand.push({ gfx, w: 16, x, y, k: 0.8 }); })); return { soil, stand };
}
const boardText = (f: FarmSave) => { const nx = nextTrip(Date.now()), day = dayOf(f.t), ev = eventOf(day), now = Date.now(), busy = new Map<string, number>(); for (const w of f.crew) if (w.k.m <= now) busy.set(w.k.j, (busy.get(w.k.j) ?? 0) + 1); return `오늘의 농장 (${SEASON_KO[seasonOfDay(day)]})${ev ? `\n${EVENT_KO[ev]}` : ''}\n펠리퍼: ${nx.name} ${clockText(nx.at)}\n${f.crew.length ? [...busy].map(([j, n]) => `${j in JOBS ? JOBS[j as Job].ko : j === 'sleep' ? '잠' : j === 'eat' ? '식사' : '쉬는 중'} ${n}마리`).join(', ') : '배치한 일꾼이 없다.'}`; };
/** What to say on coming back: only what counts since the last time. */
function tell(f: FarmSave, since: number, had: number) {
  if (!had && !f.log.length) return; const l = f.log.filter(x => x.t > since), sold = l.filter(x => x.k === 'ship').reduce((a, x) => a + (x.n ?? 0), 0), prism = l.filter(x => x.k === 'prism').length, lv = l.filter(x => x.k === 'level').pop(), full = l.some(x => x.k === 'full');
  const say = [sold ? `펠리퍼 출하 +${sold.toLocaleString()} TP` : '', prism ? `프리즘별 작물 ${prism}개` : '', lv ? `농사 레벨 ${lv.n}` : '', full ? '창고가 가득 찼어요' : ''].filter(Boolean); if (say.length) { sfx(prism || lv ? 'level' : 'confirm'); toast(`🏡 ${say.join(' · ')}`); }
}
