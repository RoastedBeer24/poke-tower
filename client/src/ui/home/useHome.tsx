import { hasTool } from '../../game/bazaar';
import { actionOf } from '../keymap';
// 마이 하우스 in the town (game/home.ts): the Corviknight taxi (plaza and farm), the farm's plots, the house's furniture and
// Pokemon, 펠리퍼 택배, the seed seller; also a friend's home when visiting (read-only unless they allow help).
// TownLobby merges `spots` into its world and passes `alias` (the house door leads to the room of the house's level) and
// `hud` (the farm's seed in hand and what needs doing).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Spot, Talk, TownPos, Weather } from '../screens/Town';
import { fastTravel, spotReact, townFx, townFxReady, townPop, spotSend, spotBusy, spotPos } from '../screens/Town';
import { BagWindow, HOT_KEYS, Hotbar } from './Hotbar';
import { mini } from '../miniFx';
import { DecorEditor } from './DecorEditor';
import { currentSlot, toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx, playCry } from '../audio';
import { loadFollowers } from '../follow';
import { noteStat, noteUse } from '../../game/stats';
import { koSpecies } from '../../game/dex';
import { wildShiny } from '../../game/sandwich';
import { eun, eul, iga, ida } from '../../game/battle/josa';
import {
  type DecorFits, CROPS, CANS, DECOR, FARM, FARM_ROOMS, GREEN, BARN_ROOM, MUSH_ROOM, STORES, basketCount, basketCap, GOOD_NAME, HOES, HOME_MAPS, HOUSE_LEVELS, HOUSE_MAP, LANDS, harvest, HOTBAR, itemName, type PetTalk, BAG_TOOLS, ensureTools, itemKind, bagOf, bagCount, plotLand, greenPlot, waterOf, canCap, canEngrave, uproot, untill, fertilize, FERTS, placeSprinklerAt, plotIds, type FertId, homeOf, plant, plotAt, plotGfx, plotSoil, plotTip, till,
  plotState, plotXY, petTalk, petsOf, pondFish, settle, tick, timeLeft, timeText, water, helpersOf, farmLevel, farmSkills, decorFree, placeDecor,
  GRAMOPHONE, takeDecor, shedGoods, shipWorth, heldItem, goodId, ship, homeView as viewOf, goodIcon, seasonAt, SEASON_KO, weatherAt, farmWeather, rareCrop, moveDecor, decorTiles, cleanView, type CropId, type GoodId, type HomeSave, type HomeView,
  type Placed, type ProductId, flipDecor, roomSkinOf,
  weedsOn, weedAt, bloomAt, bloomLand, cutAt, FARM_W as FARM_COLS, FARM_H as FARM_ROWS,
  AGEABLE, CASKS, agingOf, agedStar, agedNext, fillCask, emptyCask, haveGood, GOOD_NAME as GOOD_KO, type GoodId as HomeGood,
} from '../../game/home';
import { Modal } from '../components/bits';
import { BookWrite } from '../components/HomeMenu';
import { tpText } from '../../game/tp';
import { SMITHIES, ORES } from '../../game/forge';
import farmGround from '../../data/farmground.json';
import PREFABS from '../../data/prefabs.json';
import { BUILDINGS, BUILDING_WARPS, FARM_H, FARM_W, reservedTile, doorAt, doorFront, lotCells, lotsOf, moveBuilding, picSpot, type BuildingId } from '../../game/homeLots';
import { BuildingPlacer } from './BuildingPlacer';
import { thiefCheck, thiefOdds, thiefHere, chaseThief, thiefId, type ThiefSave } from '../../game/thief';
import { gardenGuests, guestGiftTaken, lurePieces, takeGuestGift } from '../../game/gardenGuests';
import { lootText, noteSighting } from '../../game/townLife';
import { canCatch, wildDone } from '../../game/catch';
import type { CatchTarget } from '../screens/useTownLife';
import { BARNS, barnLevel, barnMons, barnReady, barnSlots } from '../../game/barn';
import { MUSHROOM_HOUSES, humidity, mushLevel, mushReady } from '../../game/mushroom';
import { pickNow } from '../components/MushTab';
import { barnLine, brushNow, gatherNow } from '../components/BarnTab';
import { farmRoomSpots, freshHome } from './farmRooms';
import { useFarmWork, type FarmScene, type Worker } from './farmWork';
import { addBond, asksNow, askFor, askText, areRivals, bestOf, bowlFull, checkAsks, comfortOf, grantedText, isResting, keepOf, KEEP, BOWL, liked, likesOf, NAP_PIECES, sameFamily, stageOf, stateOf, STATE_KO, toysOn, type Granted, type PetState } from '../../game/farmLife';
import { logsOf, logText } from '../../game/farmLog';
import { awayText } from '../components/FarmPets';
export { HOUSE_LEVELS };
import type { Meta, Mon } from '../../game/types';
import { api } from '../../net/api';

export type HomeTab = 'house' | 'field' | 'seeds' | 'craft' | 'ship' | 'decor' | 'pets' | 'barn' | 'mush' | 'line' | 'log' | 'dex' | 'visit' | 'music';
/** Where you land: the farm's taxi stand, the plaza's. */
export const FARM_ARRIVE = { x: 14, y: 33, dir: 'up' as const };
export const PLAZA_TAXI = { x: 53, y: 21 }; // unpadded plaza coordinates (tools/pixtown/plan.mjs)
const PLAZA_ARRIVE = { x: PLAZA_TAXI.x + 18, y: PLAZA_TAXI.y + 19, dir: 'down' as const }; // padded (pad 18)
const HOUSE_IN = 'asdal/home_in';
/** The farm house's door (home.py: farm warp 0) and the columns of its front wall (the eaves on a rainy night). */
const HOUSE_DOOR: [number, number] = [7, 8];
const HOUSE_EAVE: [number, number] = [4, 10];

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
/** The home as it is now (growth brought up to date on a copy: drawing never writes the save). */
function homeNow(meta: Meta): HomeSave {
  const m = clone({ home: meta.home, storage: meta.storage }) as Meta;
  tick(m);
  return homeOf(m);
}
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
const SEASON_ICON = { spring: '🌸', summer: '🌻', autumn: '🍁', winter: '⛄' } as const;
/** What happens when you play with a house Pokemon: its line, the HGSS balloon (Town EMOTIONS: 6 love, 9 music, 0 happy) and how it moves. */
const PLAY = {
  pet: { label: '쓰다듬기', emotion: 6, motion: 'hop', line: (n: string) => `${iga(n)} 기분 좋은 듯 눈을 가늘게 떴다.` },
  ball: { label: '공 던지기', emotion: 9, motion: 'spin', line: (n: string) => `공을 던졌다! ${iga(n)} 신나게 쫓아가 물고 돌아왔다.` },
  treat: { label: '간식 주기', emotion: 0, motion: 'hop', line: (n: string) => `${iga(n)} 간식을 맛있게 먹었다.` },
} as const;

interface Visit { owner: string; view: HomeView }

/** Friends you can visit (online). */
async function friendList(): Promise<string[]> {
  try { return (await api.friends()).friends.filter(f => f.status === 'friend').map(f => f.username); } catch { return []; }
}

export function useHome(opts: { here: string; me: React.MutableRefObject<TownPos | null>; night: boolean; openMenu: (tab: HomeTab) => void; openCafe: () => void; openForge: () => void; openSandwich?: () => void; openPoffin?: () => void; online: boolean; openCatch?: (c: CatchTarget) => void; /** the uid of the Pokemon walking behind you */ lead?: string }) {
  const { here, me, night, openMenu, openCafe, openForge, openSandwich, openPoffin, online, openCatch } = opts;
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot]! : null))!;
  const meta = slot.meta;
  const [visit, setVisit] = useState<Visit | null>(null);
  const [clock, setClock] = useState(0);
  const [moving, setMoving] = useState<Placed | null>(null); // a placed piece being moved (꾸미기 tab)
  const atHome = HOME_MAPS.has(here);
  // Where the farm's buildings stand now (yours, or the friend's you visit); furniture on the farm keeps its tile.
  const [decorating, setDecorating] = useState(false);
  const [placing, setPlacing] = useState<BuildingId | null>(null);
  const [farmBall, setFarmBall] = useState<{ x: number; y: number } | null>(null);   // a ball thrown on the farm, until one fetches it
  const movesRef = useRef<{ id: string; to: [number, number] }[]>([]);                // farm Pokemon off to where the hour takes them
  const barnAt = useRef(new Map<string, [number, number]>());
  const pondAt = useRef(new Map<string, [number, number]>());
  const petAt = useRef(new Map<string, { at: [number, number]; st: PetState; to: [number, number] }>());   // where each farm Pokemon started this visit
  const lotsNow = useMemo(() => {
    const vv = visit?.view;
    if (vv) return lotsOf({ green: vv.green, store: vv.store, hives: vv.hives, casks: vv.casks, mill: vv.mill, barn: vv.barn, mush: vv.mush, lots: vv.lots } as HomeSave, vv.smithy ?? 0, farmTaken(vv.placed));
    const hh = homeOf(clone({ home: meta.home }) as Meta);
    return lotsOf(hh, meta.works?.forge?.home ?? 0, farmTaken(hh.placed));
  }, [slot, visit]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Where a building can't be moved to: furniture and the field (tilled soil, sprinklers). */
  const buildTaken = (hh: HomeSave) => {
    const t = farmTaken(hh.placed);
    for (const i of [...plotIds(hh).filter(j => hh.field[j]?.t), ...hh.sprinklers]) { const p = plotXY(i); if (p.map === FARM) t.add(p.y * FARM_W + p.x); }
    return t;
  };
  /** The door warps of the greenhouse, the barn, the mushroom house and the mill where those buildings stand (none = shut). */
  const warpFix = (key: string): Record<number, [number, number] | null> | undefined => {
    if (key !== FARM) return undefined;
    const out: Record<number, [number, number] | null> = {};
    for (const [id, w] of Object.entries(BUILDING_WARPS) as [BuildingId, number][]) { const at = lotsNow[id]; out[w] = at ? doorAt(id, at) : null; }
    return out;
  };
  // The taxi's Corviknight, 펠리퍼 and the house Pokemon walk as follower sprites.
  useEffect(() => { void loadFollowers().catch(() => undefined); }, []);
  // While at home: the plots grow (redrawn every 20 s) and the save catches up every minute (pets' watering).
  useEffect(() => {
    if (!atHome) return;
    const catchUp = () => {
      let done: Partial<Record<ProductId, number>> = {};
      let th: ThiefSave | null = null;
      const h0 = currentSlot().meta.home, since = h0?.petTick ?? Date.now();
      updateSlot(s => { done = tick(s.meta); th = thiefCheck(s.meta); });
      const t = th as ThiefSave | null, log = logsOf(homeOf(currentSlot().meta), since);
      if (t?.i !== undefined) toast(`🌙 밤사이 ${iga(koSpecies(t.sp!))} ${eul(GOOD_NAME[t.good as GoodId] ?? '작물')} 한 칸 서리해 갔어요!`);
      if (t?.by) { const e = log.find(x => x.k === 'chase'); const b = t.by; toast(`🛡 ${logText(e ?? { id: '', t: b.at, k: 'chase', sp: b.sp, g: b.good, who: b.who, v: b.how }, g => GOOD_NAME[g as GoodId] ?? g)}`); }
      // Back after an hour or more: what they did meanwhile, in a line (the 농장 일지 has it all).
      const away = Date.now() - since > 60 * 60_000 ? awayText(log.filter(e => e.k !== 'chase')) : '';
      if (away) toast(`📒 자리를 비운 동안: ${away}`);
      const list = Object.entries(done).map(([g, n]) => `${GOOD_NAME[g as GoodId]} ${n}개`);
      if (list.length) { sfx('level'); toast(`가공기 완성: ${list.join(', ')} (바구니에 들어갔어요)`); }
    };
    if (!visit) catchUp();
    const a = setInterval(() => setClock(n => n + 1), 20_000);
    const b = setInterval(() => { if (!visit) catchUp(); }, 60_000);
    return () => { clearInterval(a); clearInterval(b); };
  }, [atHome, visit]);
  // Leaving the home maps ends a visit.
  useEffect(() => { if (!atHome && visit) setVisit(null); }, [atHome]); // eslint-disable-line react-hooks/exhaustive-deps
  // Online: your home is uploaded for visitors when it changes, at most every 30 s (a throttle: changes keep coming
  // while you farm, and each one must not push the upload back), and friends' help comes in.
  const lastUp = useRef(''), lastAt = useRef(0), upTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!online || !meta.home || upTimer.current) return;
    upTimer.current = setTimeout(() => {
      upTimer.current = null;
      lastAt.current = Date.now();
      const s = currentSlot();
      if (!s?.meta.home) return;
      const v = JSON.stringify(viewOf(s.meta));
      if (v === lastUp.current) return;
      lastUp.current = v;
      void api.homePut(JSON.parse(v) as HomeView).catch(() => { lastUp.current = ''; });
    }, Math.max(1000, lastAt.current + 30_000 - Date.now()));
  }, [online, slot]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (upTimer.current) clearTimeout(upTimer.current); upTimer.current = null; }, [online]);
  useEffect(() => {
    if (!online) return;
    const pull = () => void import('./homeNet').then(m => m.pullHelp());
    pull();
    const t = setInterval(pull, 5 * 60_000);
    return () => clearInterval(t);
  }, [online]);

  // --- the bag in hand (Stardew Valley style): the hotbar's slot, used on the tile in front ---
  const [bagOpen, setBagOpen] = useState(false);
  const h0 = homeOf(clone({ home: meta.home }) as Meta);
  const sel = Math.min(HOTBAR - 1, Math.max(0, h0.sel ?? 0));
  const select = (k: number) => updateSlot(s => { homeOf(s.meta).sel = k; });
  const toggleWide = () => { updateSlot(s => { const hh = homeOf(s.meta); hh.wide = !hh.wide; }); sfx('select'); };
  // Owned tools are always in the bag (bought at the bazaar: works.flags).
  const toolKey = BAG_TOOLS.filter(t => hasTool(meta, t)).join();
  useEffect(() => {
    if (!atHome || visit) return;
    let moved: string[] = [];
    updateSlot(s => { moved = ensureTools(homeOf(s.meta), BAG_TOOLS.filter(t => hasTool(s.meta, t))); });
    if (moved.length) toast(`가방이 가득 차서 ${eul(moved.join(', '))} 창고로 옮겼어요.`);
  }, [atHome, visit, toolKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Tiles where nothing may be tilled / put: buildings and their door fronts, furniture, the farm's people and gates. */
  const blockedOn = (map: string, h: HomeSave): Set<number> => {
    const out = new Set<number>();
    if (map !== FARM) { for (const p of h.placed) if (p.map === map) for (const [x, y] of decorTiles(p)) out.add(plotAt(x, y, map)); return out; }
    for (const [id, at] of Object.entries(lotsNow) as [BuildingId, [number, number]][]) {
      for (const c of lotCells(id, at)) out.add(c);
      const f = doorFront(id, at);
      if (f) out.add(f[1] * FARM_W + f[0]);
    }
    for (const t of farmTaken(h.placed)) out.add(t);
    for (const sp of spots[FARM] ?? []) if (!sp.id.startsWith('plot') && !sp.wander) out.add(sp.y * FARM_W + sp.x);
    for (let y = 0; y < 40; y++) for (let x = 0; x < FARM_W; x++) if (reservedTile(x, y)) out.add(y * FARM_W + x);
    out.add(FARM_ARRIVE.y * FARM_W + FARM_ARRIVE.x);
    return out;
  };
  const FIELD_MAPS = new Set([FARM, GREEN]);
  /** The tiles from (x, y) on in the way you face: `reach` of them (wide) or the one. */
  const lineFrom = (map: string, x: number, y: number, reach: number): number[] => {
    const p = me.current, out: number[] = [];
    if (!p) return out;
    const [dx, dy] = DIRS[p.dir];
    for (let k = 0; k < reach; k++) { const j = plotAt(x + dx * k, y + dy * k, map); if (j < 0) break; out.push(j); }
    return out;
  };
  const reachOf = (h: HomeSave, id: string | undefined) => {
    if (!h.wide) return 1;
    return id === 'tool:hoe' ? HOES[h.hoe ?? 0]!.reach : CANS[h.can]!.reach;
  };
  /** What the item in hand does at plot i (the target frame's colour; work() does it). */
  const canUse = (h: HomeSave, id: string | undefined, i: number, now: number, blocked: Set<number>): boolean => {
    const st = plotState(h, i, now), it = id ? itemKind(id) : null;
    if (st === 'ripe') return true;
    if (!it) return false;
    switch (it.kind) {
      case 'tool': return it.key === 'sickle' ? weedAt(h, i) || bloomAt(h, i) : it.key === 'hoe' ? st === 'untilled' && !blocked.has(i) && !weedAt(h, i) : it.key === 'can' ? st === 'thirsty' : st === 'empty' || st === 'sprinkler' || st === 'growing' || st === 'thirsty';
      case 'seed': return st === 'empty';
      case 'fert': return st === 'empty' && !h.field[i]?.f;
      case 'spr': return (st === 'empty' || (st === 'untilled' && !blocked.has(i)));
      default: return false;
    }
  };
  /** A on the tile in front (Town `useTile`). false = not the farm's business: Town talks / fishes as usual. */
  const useTile = (map: string, x: number, y: number, isWater: boolean): Talk | void | false => {
    if (!HOME_MAPS.has(map)) return false;
    // Whoever / whatever stands there (people, buildings, furniture, Pokemon) is talked to first.
    if ((spots[map] ?? []).some(sp => sp.x === x && sp.y === y && !sp.id.startsWith('plot'))) return false;
    if (visit) { const i = plotAt(x, y, map); return FIELD_MAPS.has(map) && i >= 0 && visit.view.field.some(f => f.i === i) ? helpAt(i) : false; }
    const cur = bagOf(homeOf(clone({ home: currentSlot().meta.home }) as Meta))[sel];
    const id = cur?.id, it = id ? itemKind(id) : null;
    if (it?.kind === 'decor') { void placeHere(it.key, map, x, y); return; }
    if (!FIELD_MAPS.has(map)) return false;
    if (isWater) {
      if (id === 'tool:can') { refill(); return; }
      return false;
    }
    const i = plotAt(x, y, map);
    if (i < 0) return false;
    return work(i, id, it?.kind === 'tool' || it?.kind === 'seed' || it?.kind === 'fert' || it?.kind === 'spr');
  };
  const refill = () => {
    updateSlot(s => { const hh = homeOf(s.meta); hh.water = canCap(hh, s.meta); });
    mini.sound('splash', 0.7);
    const p = me.current;
    if (p) { const [dx, dy] = DIRS[p.dir]; townFx(p.map, p.x + dx, p.y + dy, 'fish_bubble'); }
    toast('물뿌리개에 물을 가득 채웠다.');
  };
  /** Use the item in hand on plot i (and the line after it when 넓게 쓰기 is on). `holding` = something meant for the
   *  ground is in hand (a tool, seeds, fertilizer, a sprinkler): grass in front then says why nothing happens. */
  const work = (i: number, id: string | undefined, holding: boolean): Talk | void | false => {
    let out: Talk | void | false = undefined;
    let note = '';
    const fx: [number, string][] = [];
    updateSlot(s => {
      const h = homeOf(s.meta), hp = helpersOf(s.meta), now = Date.now(), sk = farmSkills(s.meta);
      tick(s.meta, now);
      const st = plotState(h, i, now), it = id ? itemKind(id) : null, here = plotXY(i).map;
      const blocked = blockedOn(here, h);
      // A ripe crop is picked by hand whatever is in hand (Stardew).
      if (st === 'ripe') {
        const got: Partial<Record<GoodId, number>> = {};
        let lv = false, season = false, k = 0, full = false;
        const stars = [0, 0, 0], mutants: string[] = [];
        for (const j of lineFrom(here, plotXY(i).x, plotXY(i).y, reachOf(h, id))) {
          if (plotState(h, j, now) !== 'ripe') continue;
          const r = harvest(h, j, now, Math.random, sk);
          if (!r) { full = true; break; }
          got[r.good] = (got[r.good] ?? 0) + r.n; stars[r.star]! += r.n; if (r.mutant) mutants.push(GOOD_NAME[r.mutant]); lv ||= r.levelUp; season ||= r.season; noteStat(s.meta, 'harvest');
          const at = plotXY(j);
          townPop(at.map, at.x, at.y, goodIcon(r.good), 90 * k++);
        }
        if (!Object.keys(got).length) {
          sfx('error');
          out = { name: '', text: '가방이 가득 찼다! 작물은 그대로 밭에 남아 있다.\n\n가방의 물건을 창고에 넣거나 펠리퍼 택배로 보내자.', choices: [{ label: '가방 · 창고', run: () => setBagOpen(true) }, { label: '그만두기', run: () => undefined }] };
          return;
        }
        note = Object.entries(got).map(([g, n]) => `${GOOD_NAME[g as GoodId]} ${n}개`).join(', ') + '를 거뒀다!' + (stars[2] ? ` ★금별 ${stars[2]}개!` : '') + (stars[1] ? ` ★은별 ${stars[1]}개!` : '') + (mutants.length ? ` 변이로 ${mutants.join(', ')}도 열렸다!` : '') + (season ? ' (제철!)' : '') + (lv ? ` 농사 레벨 ${farmLevel(h.xp)}!` : '') + (full ? ' 가방이 가득 찼다!' : '');
        mini.sound('find', 0.8);
        if (lv) sfx('level');
        return;
      }
      if (it?.kind === 'tool' && it.key === 'sickle') {
        let w = 0, b = 0, lv = farmLevel(h.xp);
        for (const j of lineFrom(here, plotXY(i).x, plotXY(i).y, h.wide ? 3 : 1)) {
          if (blocked.has(j)) continue;
          const r = cutAt(h, j);
          if (r) { r === 'weed' ? w++ : b++; fx.push([j, 'dig_pick']); }
        }
        if (w || b) {
          mini.sound('pick', 0.5);
          note = eul([w ? `잡초 ${w}포기` : '', b ? `꽃 ${b}칸` : ''].filter(Boolean).join('와 ')) + ' 베었다.' + (b ? ' 이제 괭이로 갈 수 있다.' : '') + (farmLevel(h.xp) > lv ? ` 농사 레벨 ${farmLevel(h.xp)}!` : '');
          if (farmLevel(h.xp) > lv) sfx('level');
        } else if (st === 'untilled' || st === 'locked') { out = false; }
        else note = '여기에는 벨 것이 없다.';
        return;
      }
      if (st === 'locked') {
        if (!holding) { out = false; return; }
        if (plotLand(i) > (h.land ?? 0)) { sfx('error'); toast('아직 열지 않은 땅이다. 원예 할머니에게 땅을 넓혀 달라고 하자.'); return; }
        if (greenPlot(i) && plotLand(i) < 0) { out = false; return; }
        out = false;
        return;
      }
      const line = (reach: number) => lineFrom(here, plotXY(i).x, plotXY(i).y, reach);
      if (!it) {
        if (st === 'untilled') { out = false; return; }
        if (st === 'growing' || st === 'thirsty') {
          const p = h.field[i]!;
          settle(h, i, now, hp);
          note = `${iga(CROPS[p.c!].name)} 자라는 중 · 다 자라기까지 약 ${timeText(timeLeft(p, hp, now, greenPlot(i)))}${st === 'thirsty' ? ' · 흙이 말랐다! 물뿌리개로 물을 주자' : ''}`;
        } else if (st === 'empty') note = '갈아 둔 밭이다. 핫바에서 씨앗을 골라 심자.';
        else if (st === 'sprinkler') note = '연꽃몬 스프링클러다. 둘레 8칸의 밭이 늘 젖어 있다. (곡괭이로 거둘 수 있다)';
        return;
      }
      switch (it.kind) {
        case 'tool':
          if (it.key === 'hoe') {
            if (st !== 'untilled') { note = st === 'empty' ? '이미 갈아 둔 밭이다.' : ''; return; }
            if (weedAt(h, i)) { sfx('error'); note = hasTool(currentSlot().meta, 'sickle') ? '잡초가 우거져 있다. 낫으로 먼저 베자.' : '잡초가 우거져 있다. 잡초가 없는 풀밭을 갈거나, 도구 노점에서 낫을 사 오자.'; return; }
            for (const j of line(reachOf(h, id))) if (weedAt(h, j)) blocked.add(j);
            let n = 0;
            for (const j of line(reachOf(h, id))) if (till(h, j, now, blocked)) { n++; const at = plotXY(j); fx.push([j, 'dig_pick']); void at; }
            if (n) mini.sound('pick', 0.6); else { sfx('error'); note = blocked.has(i) ? '여기는 갈 수 없다.' : ''; }
          } else if (it.key === 'can') {
            if (st !== 'thirsty') { note = st === 'growing' ? '흙이 아직 촉촉하다.' : st === 'empty' ? '씨앗을 심은 뒤에 물을 주자.' : ''; return; }
            const free = greenPlot(i); // the greenhouse has its own tap
            if (!free && waterOf(h, s.meta) <= 0) { sfx('error'); note = '물뿌리개가 비었다! 농장의 연못을 바라보고 A를 눌러 물을 채우자.'; return; }
            let n = 0;
            for (const j of line(reachOf(h, id))) {
              if (!free && waterOf(h, s.meta) <= 0) break;
              // 단비 각인: now and then a watering costs no water
              if (water(h, j, now, hp)) { n++; fx.push([j, 'fish_bubble']); if (!free && !(canEngrave(s.meta) === 'c_rain' && Math.random() < 0.2)) h.water = waterOf(h, s.meta) - 1; }
            }
            if (n) mini.sound('splash', 0.45);
            if (!free && waterOf(h, s.meta) <= 0) note = '물뿌리개가 비었다. 연못에서 채우자.';
          } else if (it.key === 'pickaxe') {
            if (st === 'growing' || st === 'thirsty') {
              const c = h.field[i]!.c!;
              out = { name: '', text: `${eul(CROPS[c].name)} 뽑아 버릴까? 씨앗은 돌아오지 않는다.`, choices: [
                { label: '뽑기', run: () => { updateSlot(x => { uproot(x.meta, i); }); sfx('select'); } },
                { label: '그만두기', run: () => undefined }] };
              return;
            }
            const r = untill(h, i, now);
            if (r === 'spr') { sfx('select'); note = '스프링클러를 거둬 가방에 넣었다.'; }
            else if (r === 'grass') { mini.sound('rock', 0.5); fx.push([i, 'dig_rock']); }
            else if (st === 'untilled') { out = false; return; }
          }
          return;
        case 'seed': {
          const c = it.key as CropId;
          if (st !== 'empty') { note = st === 'untilled' ? '괭이로 먼저 땅을 갈자.' : ''; if (st === 'untilled') sfx('error'); return; }
          let n = 0;
          for (const j of line(reachOf(h, id))) if (plant(h, j, c, now, sk, Math.random, sel)) n++;
          if (n) { sfx('confirm'); note = `${CROPS[c].name} ${CROPS[c].berry ? '열매' : '씨앗'}을 ${n}개 심었다. (가방에 ${bagCount(h, id!)}개)`; }
          return;
        }
        case 'fert': {
          if (st !== 'empty') { note = st === 'untilled' ? '괭이로 먼저 땅을 갈자.' : '비료는 씨앗을 심기 전의 빈 밭에 뿌린다.'; return; }
          let n = 0;
          for (const j of line(reachOf(h, id))) if (fertilize(h, j, it.key as FertId, now, sel)) n++;
          if (n) { sfx('confirm'); note = `${FERTS[it.key as FertId].name}를 ${n}칸에 뿌렸다. 이제 씨앗을 심자.`; } else note = '이미 비료를 뿌린 밭이다.';
          return;
        }
        case 'spr': {
          if (blocked.has(i)) { sfx('error'); note = '여기에는 놓을 수 없다.'; return; }
          const why = placeSprinklerAt(s.meta, i, now, sel);
          if (why) { sfx('error'); note = why; } else { sfx('confirm'); note = '연꽃몬 스프링클러를 놓았다. 둘레 8칸이 늘 젖어 있다.'; }
          return;
        }
        default:
          if (st === 'untilled') { out = false; return; }
          note = st === 'empty' ? '갈아 둔 밭이다.' : '';
      }
    });
    for (const [j, name] of fx) { const at = plotXY(j); townFx(at.map, at.x, at.y, name); }
    if (note) toast(note);
    return out;
  };

  // --- what a visitor may do ---
  const helpAt = (i: number): Talk | void => {
    if (!visit) return;
    const v = visit.view, f = v.field.find(x => x.i === i);
    if (!f) return;
    const can = f.s === 'thirsty' && v.visit !== 'look' ? 'water' : f.s === 'ripe' && v.visit === 'harvest' ? 'harvest' : null;
    if (!can) return { name: '', text: f.c ? `${iga(CROPS[f.c].name)} ${f.s === 'ripe' ? '다 자랐다.' : '자라고 있다.'}${v.visit === 'look' ? '\n\n(이 집은 구경만 할 수 있다.)' : ''}` : '잘 갈아 둔 밭이다.' };
    const plots = [i];
    void api.homeHelp(visit.owner, can, plots).then(() => {
      sfx(can === 'water' ? 'select' : 'buy');
      toast(can === 'water' ? `${visit.owner}의 밭에 물을 줬다. 다음에 들어오면 반영된다.` : `${visit.owner}의 작물을 거둬 창고에 넣어 줬다.`);
      setVisit(x => x && { ...x, view: { ...x.view, field: x.view.field.map(p => (plots.includes(p.i) ? { ...p, s: can === 'water' ? 'growing' : 'empty', gfx: can === 'water' ? p.gfx : 'none' } : p)) } });
    }, e => toast((e as Error).message));
  };

  // --- taxi ---
  const taxiTalk = (from: 'plaza' | 'farm'): Talk => ({
    name: '택시 기사', gfx: 'man_2',
    text: from === 'plaza' ? '아머까오 택시입니다! 어디로 모실까요?' : '타워 광장으로 돌아가시겠어요?',
    choices: [
      ...(from === 'plaza' ? [{ label: '마이 하우스', run: () => { setVisit(null); fastTravel(FARM, FARM_ARRIVE); } }] : [{ label: '타워 광장', run: () => { setVisit(null); fastTravel('mauville', PLAZA_ARRIVE); } }]),
      ...(visit && from === 'farm' ? [{ label: '마이 하우스', run: () => { setVisit(null); fastTravel(FARM, FARM_ARRIVE); } }] : []),
      { label: '친구 집', disabled: !online, run: () => void goVisit() },
      { label: '그만두기', run: () => undefined },
    ],
  });
  const [visitPick, setVisitPick] = useState<string[] | null>(null);
  const [writing, setWriting] = useState<string | null>(null);
  const shipAll = () => {
    let r: [number, number] = [0, 0];
    updateSlot(s => { r = ship(s.meta, shedGoods(homeOf(s.meta))); });
    if (!r[0] && !r[1]) return;
    sfx('buy');
    toast(`펠리퍼가 날아갔다! ${tpText(r[0])}를 받았어요.`);
  };
  const goVisit = async () => {
    const list = await friendList();
    if (!list.length) { toast('방문할 수 있는 친구가 없어요. Y 메뉴의 「친구」에서 친구를 맺어 보세요.'); return; }
    setVisitPick(list);
  };
  const visitFriend = async (owner: string) => {
    setVisitPick(null);
    try {
      const r = await api.homeGet(owner);
      const view = cleanView(r.view); // whatever the server holds: drawn only once it is sane
      if (!view) { toast(`${owner}의 집은 아직 지어지지 않았어요.`); return; }
      setVisit({ owner, view });
      fastTravel(FARM, FARM_ARRIVE);
      toast(`${owner}의 집에 왔다! ${view.visit === 'look' ? '구경만 할 수 있다.' : view.visit === 'water' ? '밭에 물을 줄 수 있다.' : '물 주기와 수확을 도울 수 있다.'}`);
    } catch (e) { toast((e as Error).message); }
  };

  // --- the farm Pokemon at work (what there is to do is noted while the spots are made) ---
  const sceneRef = useRef<FarmScene | null>(null), crewRef = useRef<Worker[]>([]);
  // --- spots ---
  const spots = useMemo((): Record<string, Spot[]> => {
    const out: Record<string, Spot[]> = {};
    const driver = (id: string, x: number, y: number, from: 'plaza' | 'farm'): Spot[] => [
      { id: `${id}d`, kind: 'npc', x, y, gfx: 'man_2', face: 'down', label: '택시', talk: () => taxiTalk(from) },
      { id: `${id}c`, kind: 'mon', x: x + 1, y, species: 'corviknight', face: 'down', still: true, talk: () => { playCry('corviknight'); return taxiTalk(from); } },
    ];
    out.mauville = driver('taxi', PLAZA_TAXI.x, PLAZA_TAXI.y, 'plaza');
    const now = Date.now();
    const v = visit?.view;
    // Your own home brought up to now (a copy) only while you are there: elsewhere nobody sees the farm.
    const h = v ? null : atHome ? homeNow(meta) : homeOf(clone({ home: meta.home }) as Meta);
    const owner = visit?.owner ?? slot.character.name;
    const farm: Spot[] = [...driver('ftaxi', 16, 32, 'farm')];
    const land = v ? v.land ?? 0 : h!.land ?? 0;
    // A friend's uploaded view: old ones name the berry patch for bare soil; the soil is wet while it grows.
    const plotSpots: { i: number; gfx: string; soil?: 'dry' | 'wet' }[] = v
      ? v.field.map(f => ({ i: f.i, gfx: f.gfx === 'berry_dirt' ? 'none' : f.gfx, soil: f.s === 'growing' ? 'wet' as const : 'dry' as const }))
      : [...plotIds(h!), ...h!.sprinklers].filter((i, k, a) => a.indexOf(i) === k).flatMap(i => {
        const st = plotState(h!, i, now);
        return st === 'locked' || st === 'untilled' ? [] : [{ i, gfx: plotGfx(h!, i, now), soil: plotSoil(h!, i, now) }];
      });
    for (const { i, gfx, soil } of plotSpots) {
      const { x, y, map } = plotXY(i);
      (map === FARM ? farm : (out[map] ??= [])).push({ id: `plot${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx, ...(soil ? { soil } : {}), face: 'down', talk: () => ({ name: '', text: '' }), use: () => undefined });
    }
    // The farm's buildings stand where the player put them (game/homeLots.ts): a picture drawn on its spot (centred,
    // tools/home.py), every other tile of it blocked by invisible spots that talk like it. The
    // greenhouse's, the barn's, the mushroom house's and the mill's doors are warps that move with them (`warpFix`); the shed's and the smithy's door is the talking spot.
    const smithy = v ? v.smithy ?? 0 : meta.works?.forge?.home ?? 0;
    const store = v ? v.store ?? 0 : h!.store ?? 0;
    const lots = lotsNow;
    const moveChoice = (id: BuildingId) => (v ? [] : [{ label: '옮기기', run: () => setPlacing(id) }]);
    const talkOf: Record<BuildingId, () => Talk> = {
      green: () => ({ name: '', text: '유리 온실이다. 안의 밭은 계절과 상관없이 늘 제철이다.', choices: v ? undefined : [...moveChoice('green'), { label: '그만두기', run: () => undefined }] }),
      shed: () => {
        if (v) return { name: '', text: `${owner}의 ${STORES[store]!.name}다.` };
        const hh = homeOf(currentSlot().meta);
        return { name: STORES[store]!.name, text: `거둔 것을 쌓아 두는 창고다.\n\n바구니 ${basketCount(hh).toLocaleString()} / ${basketCap(hh).toLocaleString()}개`, choices: [{ label: '골라서 보내기', run: () => openMenu('ship') }, { label: '창고 늘리기', run: () => openMenu('house') }, ...moveChoice('shed'), { label: '그만두기', run: () => undefined }] };
      },
      smithy: () => (v ? { name: '', text: `${owner}의 ${SMITHIES[smithy - 1]!.name}다. 화덕이 따뜻하다.` }
        : { name: SMITHIES[smithy - 1]!.name, text: '내 대장간이다. 화덕에 불이 살아 있다.', choices: [{ label: '대장일 하기', run: () => openForge() }, ...moveChoice('smithy'), { label: '그만두기', run: () => undefined }] }),
      hive0: () => hiveTalk('hive0'), hive1: () => hiveTalk('hive1'), hive2: () => hiveTalk('hive2'),
      cask0: () => caskTalk(0), cask1: () => caskTalk(1), cask2: () => caskTalk(2),
      mill: () => (v ? { name: '', text: '풍차다. 날개가 바람을 받아 천천히 돌고 있다.' }
        : { name: '풍차', text: '풍차다. 밀을 넣으면 맷돌이 돌아 밀가루가 된다. 밀가루는 가공기에서 빵으로 구울 수 있다.', choices: [{ label: '밀 빻기', run: () => openMenu('craft') }, ...moveChoice('mill'), { label: '그만두기', run: () => undefined }] }),
      mush: () => {
        if (v) return { name: '', text: `${owner}의 버섯 재배장이다. 안은 어둡고 축축하다.` };
        const hh = homeNow(currentSlot().meta), n = mushReady(hh);
        return { name: MUSHROOM_HOUSES[mushLevel(hh)]!.name, text: `햇빛이 들지 않는 버섯 재배장이다. 습도는 ${Math.round(humidity(hh))}%다.${n ? `\n\n다 자란 버섯이 원목 ${n}개에 달려 있다.` : ''}`, choices: [
          ...(n ? [{ label: `모두 따기 (${n})`, run: () => { if (pickNow() && lotsNow.mush) townFx(FARM, lotsNow.mush[0] + 1, lotsNow.mush[1] + 4, 'sign'); } }] : []),
          { label: '재배장 살펴보기', run: () => openMenu('mush') }, ...moveChoice('mush'), { label: '그만두기', run: () => undefined }] };
      },
      barn: () => {
        if (v) return { name: '', text: `${owner}의 축사다. 안에서 포켓몬들이 뒹구는 소리가 난다.` };
        const hh = homeNow(currentSlot().meta), n = barnReady(hh), who = hh.barnMons?.length ?? 0;
        return { name: BARNS[barnLevel(hh)]!.name, text: `${who ? `포켓몬 ${who}마리가 지내는 축사다.` : '텅 빈 축사다. 생산물을 내는 포켓몬을 들일 수 있다.'}${n ? `\n\n거둘 생산물이 ${n}개 있다.` : ''}`, choices: [
          ...(n ? [{ label: `모두 거두기 (${n})`, run: () => { if (gatherNow() && lotsNow.barn) townFx(FARM, lotsNow.barn[0] + 1, lotsNow.barn[1] + 4, 'sign'); } }] : []),
          { label: '축사 살펴보기', run: () => openMenu('barn') }, ...moveChoice('barn'), { label: '그만두기', run: () => undefined }] };
      },
    };
    // 숙성통: empty = put in a processed good (CASKS.hold at most); full = how far it has aged, take it out any time.
    const STAR_KO = ['보통', '은별 ★', '금별 ★★'];
    const caskTalk = (i: number): Talk => {
      if (v) return { name: '', text: '나무 숙성통이다. 안에서 무언가 익어 가는 냄새가 난다.' };
      const hh = homeOf(currentSlot().meta), a = agingOf(hh)[i], now = Date.now();
      const stop = { label: '그만두기', run: () => undefined };
      if (a) {
        const st = agedStar(a, now), left = agedNext(a, now);
        return { name: '숙성통', text: `${GOOD_KO[a.g]} ${a.n}개가 익어 가고 있다. 지금: ${STAR_KO[st]}${left > 0 ? `\n다음 단계까지 약 ${left >= 1 ? `${Math.ceil(left)}일` : `${Math.max(1, Math.ceil(left * 24))}시간`}` : '\n더 익지 않는다. 꺼낼 때다!'}`,
          choices: [{ label: '꺼내기', run: () => {
            let got: ReturnType<typeof emptyCask> = null;
            updateSlot(s => { got = emptyCask(homeOf(s.meta), i, Date.now()); if (got) noteUse(s.meta, 'cask'); });
            const g = got as ReturnType<typeof emptyCask>;
            if (g) { sfx(g[2] ? 'level' : 'confirm'); toast(`${GOOD_KO[g[0]]} ${g[1]}개를 꺼냈어요 (${STAR_KO[g[2]]}). 창고에 들어갔어요.`); }
          } }, ...moveChoice(`cask${i}` as BuildingId), stop] };
      }
      const can = (Object.keys(AGEABLE) as HomeGood[]).filter(g => heldItem(hh, goodId(g)) > 0);
      return { name: '숙성통', text: can.length ? `비어 있는 숙성통이다. 무엇을 넣을까? (${CASKS.hold}개까지)` : `비어 있는 숙성통이다. 가공기에서 만든 치즈·잼·주스·절임 같은 것을 넣으면 날이 갈수록 맛이 깊어진다.`,
        choices: [...can.slice(0, 6).map(g => ({ label: `${GOOD_KO[g]} 넣기 (${Math.min(CASKS.hold, heldItem(hh, goodId(g)))}개)`, run: () => {
          let why = '';
          updateSlot(s => { why = fillCask(homeOf(s.meta), i, g, CASKS.hold, Date.now()); });
          if (why) { sfx('error'); toast(why); } else { sfx('confirm'); toast(`${eul(GOOD_KO[g])} 숙성통에 넣었어요. ${AGEABLE[g]![0]}일 뒤 은별, ${AGEABLE[g]![1]}일 뒤 금별이 돼요.`); }
        } })), ...moveChoice(`cask${i}` as BuildingId), stop] };
    };
    const hiveTalk = (id: BuildingId): Talk => ({ name: '', text: '양봉통이다. 벌들이 부지런히 꿀을 모으고 있다. 꿀은 하루에 한 통씩 바구니에 쌓인다.', choices: v ? undefined : [...moveChoice(id), { label: '그만두기', run: () => undefined }] });
    for (const [id, at] of Object.entries(lots) as [BuildingId, [number, number]][]) {
      const b = BUILDINGS[id], talk = talkOf[id], [px, py] = picSpot(id, at), door = doorAt(id, at);
      const warp = BUILDING_WARPS[id] !== undefined;
      const talks = !warp && door ? door : null;   // the shed / smithy door (= its picture's spot)
      farm.push({ id: `bld:${id}`, kind: 'npc', x: px, y: py, gfx: b.gfx, prefab: b.gfx, face: 'down', hint: (talks && door![0] === px) || b.w === 1 ? 'check' : 'none', ...(talks || b.w === 1 ? {} : { flat: true }), talk });
      for (const c of lotCells(id, at)) {
        const x = c % FARM_W, y = (c - x) / FARM_W;
        if ((x === px && y === py && (talks || b.w === 1)) || (warp && door && door[0] === x && door[1] === y)) continue;
        farm.push({ id: `bld:${id}:${x}-${y}`, kind: 'npc', x, y, gfx: 'none', hint: talks && door![0] === x && door![1] === y ? 'check' : 'none', face: 'down', talk });
      }
    }
    // The ways into the areas not opened yet: a cut tree / boulder on the path (땅 넓히기).
    LANDS.forEach((l, k) => {
      if (k <= land) return;
      for (const [x, y] of l.gate) farm.push({ id: `gate${k}-${x}-${y}`, kind: 'npc', x, y, gfx: l.gfx, face: 'down', hint: 'check', talk: () => ({
        name: '', text: `${l.gfx === 'fallen_log' ? '쓰러진 통나무가 길을 막고 있다.' : '큰 바위가 길을 막고 있다.'} 너머에 「${l.name}」이 있다.${v ? '' : `\n\n원예 할머니에게 땅을 넓혀 달라고 하면 열린다. (농사 레벨 ${l.level} · ${tpText(l.price)})`}`,
        choices: v ? undefined : [{ label: '땅 넓히기', run: () => openMenu('field') }, { label: '그만두기', run: () => undefined }],
      }) });
    });
    if (!v) {
      farm.push({ id: 'pelipper', kind: 'mon', x: 23, y: 10, species: 'pelipper', face: 'left', talk: () => {
        playCry('pelipper');
        const hh = homeOf(currentSlot().meta);
        const worth = shipWorth(currentSlot().meta, shedGoods(hh));
        return { name: '펠리퍼 택배', text: worth ? `거둔 것을 보내면 TP로 바꿔 준다. 바구니: ${tpText(worth)}어치.` : '펠리퍼가 빈 바구니를 물고 있다. 다 자란 작물을 거둬 오면 보내 줄게!', choices: worth ? [{ label: '전부 보내기', run: () => shipAll() }, { label: '골라서 보내기', run: () => openMenu('ship') }, { label: '그만두기', run: () => undefined }] : undefined };
      } });
      farm.push({ id: 'gardener', kind: 'npc', x: 16, y: 12, gfx: 'old_woman', face: 'right', talk: () => { const hh = homeOf(currentSlot().meta); return { name: '원예 할머니', text: `어서 오렴. 풀밭은 괭이로 갈아야 씨앗을 심을 수 있단다. 밭을 보고 A를 누르면 괭이질부터 물 주기, 심기, 수확까지 알아서 하지.${hasTool(currentSlot().meta, 'hoe') && hasTool(currentSlot().meta, 'can') ? '\n\n풀밭에 잡초가 돋거나 꽃이 자리를 차지하면 낫으로 베렴.' : '\n\n괭이와 물뿌리개, 낫이 없으면 타워 광장 동쪽의 노점 거리에 가 보렴. 도구 노점에서 판단다.'}\n\n농사 레벨 ${farmLevel(hh.xp)} · ${HOES[hh.hoe ?? 0]!.name} · ${CANS[hh.can]!.name}`, choices: [
        { label: '씨앗 · 비료', run: () => openMenu('seeds') }, { label: '땅 넓히기 · 도구', run: () => openMenu('field') }, { label: '그만두기', run: () => undefined }] }; } });
      farm.push({ id: 'mailbox', kind: 'sign', x: 9, y: 8, label: '우편함', talk: () => ({ name: '우편함', text: `${owner}의 집\n\n방명록과 방문 설정은 X 메뉴의 「마이 하우스」에서 볼 수 있다.`, choices: [{ label: '방명록 · 방문 설정', run: () => openMenu('visit') }, { label: '닫기', run: () => undefined }] }) });
    } else {
      farm.push({ id: 'mailbox', kind: 'sign', x: 9, y: 8, label: '우편함', talk: () => ({ name: '우편함', text: `${owner}의 집`, choices: [{ label: '방명록 남기기', disabled: !online, run: () => setWriting(owner) }, { label: '닫기', run: () => undefined }] }) });
    }
    // Furniture where it was put; the farm Pokemon always out on the farm, wandering (never in a building, owner's call).
    const placed = v ? v.placed : h!.placed;
    for (const p of placed) {
      const d = DECOR[p.id];
      if (!d) continue;
      const id = `decor:${p.map}:${p.x},${p.y}`, own = v ? undefined : p.id === KEEP ? keepOf(h!, p) : undefined;
      const text = p.id === KEEP ? (own ? `「${own.who}의 추억 액자」다. 고마운 마음이 담겨 있다.` : '포켓몬이 선물한 추억 액자다.') : `${ida(d.name)}.${!v && p.id === BOWL && p.map === FARM ? (bowlFull(h!) ? '\n\n오늘 몫이 가득 차 있다.' : '\n\n비어 있다. 작물을 채우면 농장 포켓몬이 하루 동안 더 힘을 낸다.') : ''}`;
      const talk = (): Talk => (v ? { name: '', text } : { name: '', text, choices: [
        ...(p.id === BOWL && p.map === FARM && !bowlFull(homeOf(currentSlot().meta)) ? [{ label: '먹이통 채우기', run: () => openMenu('pets') }] : []),
        ...(p.id === GRAMOPHONE ? [{ label: '음악 고르기', run: () => openMenu('music') }] : []),
        { label: '옮기기', run: () => { setMoving(p); openMenu('decor'); } },
        { label: '좌우 반전', run: () => { updateSlot(s => { flipDecor(homeOf(s.meta), p.map, p.x, p.y); }); sfx('select'); } },
        { label: '치우기', run: () => { updateSlot(s => { takeDecor(homeOf(s.meta), p.map, p.x, p.y); }); sfx('select'); } },
        { label: '그대로 두기', run: () => undefined }] });
      const l = (out[p.map] ??= []);
      l.push({ id, kind: 'npc', x: p.x, y: p.y, gfx: p.id, face: 'down', hint: 'check', ...(d.flat ? { flat: true } : {}), ...(p.f ? { mirror: true } : {}), ...(p.id in PREFABS ? { prefab: p.id } : {}), talk });
      // A big piece stands on more than its own tile.
      if (!d.flat) decorTiles(p).slice(1).forEach(([x, y], k) => l.push({ id: `${id}:${k}`, kind: 'npc', x, y, gfx: 'none', face: 'down', hint: 'check', talk }));
    }
    if (farmBall) farm.push({ id: 'farmball', kind: 'npc', x: farmBall.x, y: farmBall.y, gfx: 'decor_g_ball', face: 'down', flat: true, hint: 'none', talk: () => ({ name: '', text: '' }) });
    const pets = v ? v.pets.map((p, i) => ({ uid: `v${i}`, species: p.species, shiny: p.shiny, name: p.name, ability: '', mon: null as Mon | null })) : petsOf(meta).map(m => ({ uid: m.uid, species: m.species, shiny: !!m.shiny, name: m.nickname ?? '', ability: m.ability, mon: m as Mon | null }));
    // Each farm Pokemon starts on a random open tile of the opened land (owner's call: no fixed places), kept for the
    // visit so a redraw doesn't move it, and roams far from there.
    const covered = new Set((Object.entries(lotsNow) as [BuildingId, [number, number]][]).flatMap(([id, at]) => lotCells(id, at)));
    for (const sp of farm) if (!sp.flat) covered.add(sp.y * FARM_W + sp.x);
    for (const sp of plotSpots) { const q = plotXY(sp.i); if (q.map === FARM) covered.add(q.y * FARM_W + q.x); }
    const open = (x: number, y: number) => petGround(x, y, land) && !covered.has(y * FARM_W + x);
    // 잠자리 (owner's pick 8): at night they come home and sleep near the house; on a rain / snow night under the eaves
    // (the row just below the house or a building). Kept apart from their daytime spots, so morning scatters them again.
    const wxNow = v ? weatherAt() : farmWeather(h!), wet = wxNow !== null;
    const doorKeep = new Set([HOUSE_DOOR[1] * FARM_W + HOUSE_DOOR[0], (HOUSE_DOOR[1] + 1) * FARM_W + HOUSE_DOOR[0], ...(Object.entries(lotsNow) as [BuildingId, [number, number]][]).flatMap(([id, at]) => { const f = doorFront(id, at); return f ? [f[1] * FARM_W + f[0]] : []; })]);
    const bedOk = (x: number, y: number) => open(x, y) && !doorKeep.has(y * FARM_W + x);
    const beds = (): [number, number][] => {
      const out2: [number, number][] = [];
      if (wet) {
        for (let x = HOUSE_EAVE[0]; x <= HOUSE_EAVE[1]; x++) out2.push([x, HOUSE_DOOR[1] + 1]);
        for (const [id, at] of Object.entries(lotsNow) as [BuildingId, [number, number]][]) { const b = BUILDINGS[id]; if (b.w > 1) for (let x = at[0]; x < at[0] + b.w; x++) out2.push([x, at[1] + b.h]); }
      }
      const eaves = out2.filter(([x, y]) => bedOk(x, y));
      if (eaves.length >= pets.length) return eaves;
      const near: [number, number][] = [];
      for (let y = 0; y < FARM_H; y++) for (let x = 0; x < FARM_W; x++) if (bedOk(x, y) && Math.abs(x - HOUSE_DOOR[0]) + Math.abs(y - HOUSE_DOOR[1] - 2) <= 4) near.push([x, y]);
      return [...eaves, ...near];
    };
    // 하루 일과 (game/farmLife.ts stateOf): where each one is by what it is up to; in the middle of a visit it walks there.
    const around = (cx: number, cy: number, r: number) => { const l: [number, number][] = []; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (bedOk(x, y) && Math.abs(x - cx) + Math.abs(y - cy) <= r) l.push([x, y]); return l; };
    const piece = (id: string) => placed.find(p => p.map === FARM && p.id === id);
    const placeFor = (st: PetState): [number, number][] => {
      if (st === 'sleep' || st === 'shelter') return beds();
      if (st === 'nap') return NAP_PIECES({ placed } as HomeSave).flatMap(p => (DECOR[p.id]!.foot ? around(p.x, p.y + 1, 1) : around(p.x, p.y, 1)));
      if (st === 'meal') { const b = piece(BOWL); return b ? around(b.x, b.y + 1, 2) : around(HOUSE_DOOR[0], HOUSE_DOOR[1] + 3, 3); }
      if (st === 'gather') { const f = piece('decor_g_campfire'); return f ? around(f.x, f.y, 2) : around(HOUSE_DOOR[0], HOUSE_DOOR[1] + 4, 3); }
      return [];
    };
    const stay = new Map<string, [number, number]>();   // where each one is going to be (uid)
    const crew: Worker[] = [];
    movesRef.current = [];
    pets.forEach((p, i) => {
      const st = stateOf(p, now, wxNow), asleep = isResting(st), idle = asleep || st === 'meal' || st === 'gather' || st === 'shelter';
      const key = `${v ? visit!.owner : ''}:${p.uid}`, had = petAt.current.get(key), id = `ranch:home${i}`;
      const pick = (): [number, number] => {
        let all = placeFor(st).filter(([x, y]) => open(x, y));
        const pal = asleep && p.mon ? bestOf(h!, p.mon, petsOf(meta))?.with : undefined, by = pal ? stay.get(pal.uid) : undefined;
        if (by) { const near = around(by[0], by[1], 1).filter(([x, y]) => open(x, y)); if (near.length) all = near; }   // 단짝 sleep side by side
        if (!all.length) for (let y = 0; y < FARM_H; y++) for (let x = 0; x < FARM_W; x++) if (open(x, y)) all.push([x, y]);
        return all[Math.floor(Math.random() * all.length)] ?? [16, 30];
      };
      let at: [number, number];
      if (!had) { at = pick(); petAt.current.set(key, { at, st, to: at }); stay.set(p.uid, at); }
      else {
        at = had.at;
        if (had.st !== st) { had.st = st; const to = idle ? pick() : null; had.to = to ?? had.to; if (to) { movesRef.current.push({ id, to }); covered.add(to[1] * FARM_W + to[0]); } }
        else if (!open(had.at[0], had.at[1]) && !open(had.to[0], had.to[1])) { at = had.at = had.to = pick(); }
        stay.set(p.uid, had.to);
      }
      const [x, y] = at;
      covered.add(y * FARM_W + x);
      const name = p.name || koSpecies(p.species);
      const others = pets.map((o, k) => ({ o, id: `ranch:home${k}` })).filter(x => x.o.uid !== p.uid), pal = p.mon ? bestOf(h!, p.mon, petsOf(meta)) : null;
      crew.push({
        id, species: p.species, asleep, state: st, wish: !!p.mon && !!askFor(h!, p.uid, now),
        parent: others.find(x => sameFamily(x.o.species, p.species) && stageOf(x.o.species) > stageOf(p.species))?.id,
        buddy: pal ? others.find(x => x.o.uid === pal.with.uid)?.id : undefined, rival: others.find(x => areRivals(x.o.species, p.species))?.id,
      });
      farm.push({ id, kind: 'mon', x, y, species: p.species, shiny: p.shiny, wander: idle ? 0 : 10, ...(asleep ? { temper: 'sleep' as const } : {}), talk: () => {
        if (asleep && v) return { name, text: `${iga(name)} 새근새근 자고 있다. 깨우지 말자.` };
        playCry(p.species);
        if (v) { spotReact(id, 0, 'hop'); return { name, text: `${iga(name)} 즐거워 보인다. (${STATE_KO[st]})` }; }
        const play = (k: keyof typeof PLAY) => {
          const a = PLAY[k];
          let r: PetTalk = { first: false, gift: null }, got: Granted[] = [];
          const chase = k === 'ball' ? throwBall(id, crewRef.current) : [];
          updateSlot(s => {
            r = petTalk(s.meta, p.uid, Math.random, k);
            const hh = homeOf(s.meta), all = petsOf(s.meta), self = all.find(m => m.uid === p.uid);
            if (k === 'ball') { got = checkAsks(s.meta, { k: 'ball', uid: p.uid }); if (r.first && self) for (const c of chase) { const o = pets[Number(c.slice('ranch:home'.length))], m = o && all.find(x => x.uid === o.uid); if (m) addBond(hh, self, m, 1, Date.now()); } }
          });
          spotReact(id, a.emotion, a.motion);
          showGranted(got, id);
          sfx(k === 'ball' ? 'confirm' : 'select');
          toast(a.line(name) + (r.first ? ' (친밀도가 올랐다)' : '') + (r.gift ? ` ${eul(`${GOOD_NAME[r.gift]}${(r.n ?? 1) > 1 ? ` ${r.n}개` : ''}`)} 가져왔다!` : '') + (r.ore ? ` 땅을 파서 ${ORES[r.ore.k as keyof typeof ORES]?.name ?? r.ore.k} ${r.ore.n}개를 찾아왔다!` : '') + (r.find ? ` 킁킁거리더니 ${itemName(r.find.id)} ${r.find.n}개를 주워 왔다!` : ''));
        };
        const h1 = homeOf(currentSlot().meta), wish = askFor(h1, p.uid), m1 = p.mon!;
        const lack = !wish && comfortOf(h1, m1) < 3 ? likesOf(m1).find(l => !liked(h1, l)) : undefined;
        const line = st === 'nap' ? `${iga(name)} 낮잠을 자다가 눈을 떴다.` : asleep ? `${iga(name)} ${wet ? '처마 밑에서 ' : '집 앞에서 '}꾸벅꾸벅 졸다가 눈을 떴다.`
          : st === 'meal' ? `${iga(name)} 아침을 먹고 있다.` : st === 'gather' ? `${iga(name)} 친구들과 모여 쉬고 있다.` : st === 'shelter' ? `${iga(name)} 처마 밑에서 비를 피하고 있다.` : st === 'play' ? `${iga(name)} 신나게 뛰어놀고 있다.` : `${iga(name)} 이쪽을 바라보고 있다.`;
        const more = wish ? `\n\n${askText(currentSlot().meta, wish)}.` : lack ? `\n\n${lack.want}.` : '';
        const give = wish?.k === 'crop' && haveGood(h1, wish.a as GoodId) > 0 ? wish.a as GoodId : null;
        return { name, text: `${line}${more}${more ? '' : ' 무엇을 해 줄까?'}`, choices: [
          ...(give ? [{ label: `${GOOD_NAME[give]} 건네기`, run: () => { let got: Granted[] = []; updateSlot(s => { got = checkAsks(s.meta, { k: 'crop', uid: p.uid }); }); spotReact(id, 6, 'hop'); showGranted(got, id); } }] : []),
          ...(Object.keys(PLAY) as (keyof typeof PLAY)[]).map(k => ({ label: PLAY[k].label, run: () => play(k) })),
          { label: '그만두기', run: () => undefined },
        ] };
      } });
    });
    // What the farm Pokemon can work on now (ui/home/farmWork.ts).
    {
      const crops: { x: number; y: number }[] = [], dry: typeof crops = [], ripe: typeof crops = [], rare: typeof crops = [], soil: typeof crops = [];
      const add = (i: number, c: CropId | undefined, st: string) => {
        const { x, y, map } = plotXY(i);
        if (map !== FARM) return;
        const at = { x, y };
        if (st !== 'sprinkler') soil.push(at);
        if (st === 'thirsty') dry.push(at);
        if (st === 'ripe') ripe.push(at); else if (c) crops.push(at);
        if (c && rareCrop(c)) rare.push(at);
      };
      if (v) for (const f of v.field) add(f.i, f.c, f.s); else for (const i of plotIds(h!)) if (h!.field[i]?.t) add(i, h!.field[i]!.c, plotState(h!, i, now));
      const front = (id: BuildingId) => { const at = lotsNow[id], f = at ? doorFront(id, at) : null; return f ? { x: f[0], y: f[1] } : undefined; };
      const at = (id: BuildingId) => { const p = lotsNow[id]; return p ? [{ x: p[0], y: p[1] }] : []; };
      sceneRef.current = {
        map: FARM, crops, dry, ripe, rare, soil, weeds: h ? weedsOn(h).filter(i => !covered.has(i)).map(i => { const q = plotXY(i); return { x: q.x, y: q.y }; }) : [],
        house: { x: HOUSE_DOOR[0] + 1, y: HOUSE_DOOR[1] + 2 }, shed: front('shed'), smithy: front('smithy'), casks: [...at('cask0'), ...at('cask1'), ...at('cask2')], hives: [...at('hive0'), ...at('hive1'), ...at('hive2')], post: { x: 23, y: 10 },
        ground: () => { for (let k = 0; k < 40; k++) { const x = 3 + Math.floor(Math.random() * 40), y = 8 + Math.floor(Math.random() * 28); if (open(x, y)) return { x, y }; } return null; },
        night, wet: wxNow === 'rain', toys: toysOn(placed),
      };
      crewRef.current = crew;
    }
    // 낫: flower cells cut back to grass, and today's weeds (not where a building, a person or furniture stands)
    if (h) {
      const se = seasonAt(), taken = new Set(farm.map(sp => sp.y * FARM_W + sp.x));
      for (const t of farmTaken(h.placed)) taken.add(t);
      for (const i of h.mown ?? []) { const { x, y } = plotXY(i); farm.push({ id: `plotmown${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx: 'none', ground: 'farm_grass', face: 'down', talk: () => ({ name: '', text: '' }), use: () => undefined }); }
      // the farm's flowers (every land's, bought or not): things of their own on the drawn farm, gone once cut
      for (let i = 0; i < FARM_COLS * FARM_ROWS; i++) if (bloomLand(i) >= 0 && !h.mown?.includes(i) && !taken.has(i)) { const { x, y } = plotXY(i); farm.push({ id: `plotflower${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx: `farm_flower${(x * 7 + y * 3) % 4}_${se}`, face: 'down', talk: () => ({ name: '', text: '' }), use: () => undefined }); }
      for (const i of weedsOn(h)) {
        if (taken.has(i)) continue;
        const { x, y } = plotXY(i);
        farm.push({ id: `plotweed${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx: 'farm_weed_' + se, face: 'down', talk: () => ({ name: '', text: '' }), use: () => undefined });
      }
    }
    // 축사 (game/barn.ts): by day, when it is dry, its Pokemon graze in front of it; the rest of the time they are inside (farmRooms.ts).
    const grazing = new Set<string>();
    if (h && lotsNow.barn && !wet && !night) {
      const [bx, by] = lotsNow.barn, f = doorFront('barn', lotsNow.barn)!, lawn = around(f[0], f[1] + 2, 3).filter(([x, y]) => y > by + 3 && open(x, y));
      for (const m of barnMons(meta)) {
        const key = `barn:${m.uid}:${bx}:${by}`, keep = barnAt.current.get(key), at = keep && open(keep[0], keep[1]) ? keep : lawn.filter(([x, y]) => open(x, y))[Math.floor(Math.random() * lawn.length)] ?? lawn.find(([x, y]) => open(x, y));
        if (!at) continue;
        barnAt.current.set(key, at);
        grazing.add(m.uid);
        covered.add(at[1] * FARM_W + at[0]);
        const name = m.nickname || koSpecies(m.species), id = `barnmon:${m.uid}`, o = h.barnOut?.[m.uid];
        farm.push({ id, kind: 'mon', x: at[0], y: at[1], species: m.species, shiny: !!m.shiny, wander: 2, talk: () => {
          playCry(m.species);
          return { name, text: `${barnLine(name)}${o ? `\n\n${iga(GOOD_NAME[o.g])} 준비되어 있다.` : ''}`, choices: [
            ...(o ? [{ label: `${GOOD_NAME[o.g]} 거두기`, run: () => { if (gatherNow(m.uid)) spotReact(id, 0, 'hop'); } }] : []),
            { label: '쓰다듬기', run: () => { brushNow(m.uid); spotReact(id, 6, 'hop'); } },
            { label: '축사 살펴보기', run: () => openMenu('barn') }, { label: '그만두기', run: () => undefined }] };
        } });
      }
    }
    // 수족관 연못: fish from the 낚시 도감 swimming in the farm pond (home.py PLAN's pond: x 4-9, y 23-27; Town keeps
    // a 'sea' spot on the map's surf cells). A friend's visit shows the friend's pond.
    (v ? v.pond ?? [] : pondFish(meta)).forEach((p, i) => {
      const key = `${v ? visit!.owner : ''}:pond${i}:${p.species}`;
      let at = pondAt.current.get(key);
      if (!at) { at = [5 + Math.floor(Math.random() * 4), 24 + Math.floor(Math.random() * 3)]; pondAt.current.set(key, at); }
      const name = koSpecies(p.species);
      farm.push({ id: `pond${i}`, kind: 'mon', x: at[0], y: at[1], species: p.species, shiny: p.shiny, habitat: 'sea', mid: true, wander: 8, hint: 'check',
        talk: () => ({ name: '', text: `${iga(name)} 연못에서 느긋하게 헤엄치고 있다.${v ? '' : '\n\n(연못에 풀어 둘 포켓몬은 X 메뉴 「마이 하우스」의 포켓몬 탭에서 고를 수 있다.)'}` }) });
    });
    // 정원 손님 (owner's pick 1): wild guests drawn by the 야외 가구 on your own farm (game/gardenGuests.ts), on open tiles
    // within 3 of a lure piece; photographed, caught like outdoor visitors (as one of the place they came from), a gift once.
    if (!v && atHome) {
      const h0 = homeOf(meta), lp = lurePieces(h0);
      const near: [number, number][] = [];
      if (lp.length) for (let y = 0; y < FARM_H; y++) for (let x = 0; x < FARM_W; x++) if (open(x, y) && lp.some(p => Math.abs(p.x - x) + Math.abs(p.y - y) <= 3)) near.push([x, y]);
      for (const gst of gardenGuests(h0, Date.now(), near, meta.wildSalt ?? 0, wildShiny(meta))) {
        if (wildDone(meta, gst.id)) continue;
        const name = koSpecies(gst.sp), id = gst.id;
        farm.push({ id, kind: 'mon', x: gst.x, y: gst.y, species: gst.sp, shiny: gst.shiny, wander: night ? 0 : 3, ...(night ? { temper: 'sleep' as const } : {}), talk: (): Talk => {
          playCry(gst.sp);
          const m0 = currentSlot().meta, gift = !guestGiftTaken(m0, id);
          return { name: '', text: `정원에 야생 ${iga(name)} 놀러 왔다!${gst.shiny ? '\n\n몸 빛깔이 보통과 다르다… 반짝반짝 빛나고 있다!' : ''}${gift ? '\n\n발치에 무언가를 놓아두었다.' : ''}`, choices: [
            ...(gift ? [{ label: '선물 받기', run: () => {
              let got: ReturnType<typeof takeGuestGift> = null;
              updateSlot(s => { got = takeGuestGift(s.meta, id); });
              if (got) { sfx('confirm'); townFx(FARM, gst.x, gst.y, 'sign'); toast(`${name}의 선물: ${lootText(got)}`); }
            } }] : []),
            { label: '사진 찍기', run: () => {
              let r: ReturnType<typeof noteSighting> = { first: false, counted: false, firstShiny: false };
              updateSlot(s => { r = noteSighting(s.meta, gst.sp, gst.w, undefined, gst.shiny); });
              sfx(r.first ? 'confirm' : 'select'); townFx(FARM, gst.x, gst.y, gst.shiny ? 'shiny' : 'sign');
              toast(r.first ? `찰칵! ${name}의 모습을 목격 도감에 처음으로 기록했다!` : r.counted ? `찰칵! ${name}의 사진을 찍었다.` : `${name}의 사진은 방금 찍었다.`);
            } },
            ...(openCatch && canCatch(gst.sp, gst.shiny) ? [{ label: '포획하기', run: () => openCatch({ id, sp: gst.sp, shiny: gst.shiny, place: gst.place, w: gst.w }) }] : []),
            { label: '그냥 둔다', run: () => undefined },
          ] };
        } });
      }
    }
    // 밭 서리꾼 (game/thief.ts): a thief that came in the night waits beside the field until 10 o'clock.
    const th = !v && atHome ? thiefHere(homeOf(meta)) : null;
    if (th?.sp && !wildDone(meta, thiefId(th))) {
      const name = koSpecies(th.sp), good = GOOD_NAME[th.good as GoodId] ?? '작물', tsp = th.sp;
      farm.push({ id: thiefId(th), kind: 'mon', x: th.x, y: Math.min(FARM_H - 1, th.y + 1), species: tsp, wander: 2, temper: 'shy', talk: (): Talk => {
        playCry(tsp);
        return { name: '', text: `밤사이 밭에서 ${eul(good)} 서리해 간 야생 ${iga(name)} 아직 밭 옆에서 우물우물 먹고 있다!`, choices: [
          { label: '쫓아내기', run: () => { let got: string | null = null; updateSlot(s => { got = chaseThief(s.meta); }); sfx('select'); townFx(FARM, th.x, th.y, 'sign'); toast(got ? `${iga(name)} 허둥지둥 도망치면서 ${eul(good)} 하나 떨어뜨렸다!` : `${iga(name)} 도망쳤다.`); } },
          ...(openCatch ? [{ label: '포획하기', run: () => openCatch({ id: thiefId(th), sp: tsp, shiny: false, place: 'mauville' as const, w: th.d * 1440 }) }] : []),
          { label: '그냥 둔다', run: () => undefined },
        ] };
      } });
    }
    out[FARM] = [...farm, ...(out[FARM] ?? [])];
    // Inside the barn, the mushroom house and the mill.
    Object.assign(out, farmRoomSpots({ meta, h, view: v ?? null, owner, night, out: grazing, openMenu, now: freshHome }));
    // The kitchen (단층집 and up): 포켓몬 카페.
    if (!v) for (const k of ['asdal/home_1f', 'asdal/home_1f2']) (out[k] ??= []).push({ id: 'kitchen', kind: 'npc', x: 3, y: 1, gfx: 'none', hint: 'check', talk: () => ({ name: '', text: '부엌이다. 밭에서 거둔 것으로 포켓몬 카페를 열거나, 요리를 하거나 가공기로 잼이나 차를 만들 수 있다.', choices: [{ label: '카페 열기', run: openCafe }, ...(openSandwich ? [{ label: '요리하기', run: openSandwich }] : []), ...(openPoffin ? [{ label: '포핀 만들기', run: openPoffin }] : []), { label: '가공기', run: () => openMenu('craft') }, { label: '그만두기', run: () => undefined }] }) });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, visit, clock, night, online, atHome, lotsNow]);

  useFarmWork(here === FARM, crewRef.current, () => sceneRef.current);
  useEffect(() => { for (const m of movesRef.current.splice(0)) spotSend(m.id, { to: { x: m.to[0], y: m.to[1] }, near: false, hold: 0 }); }, [spots]);
  useEffect(() => { if (here !== FARM) { petAt.current.clear(); barnAt.current.clear(); setFarmBall(null); } else townFxReady(['sign']); }, [here]);
  /** A thrown ball: every free farm Pokemon runs after it (the one it was thrown for first); returns the others' spot ids. */
  function throwBall(id: string, crew: Worker[]): string[] {
    const p = me.current, s = sceneRef.current;
    if (!p || p.map !== FARM || !s) return [];
    let to: { x: number; y: number } | null = null;
    for (let k = 0; k < 60 && !to; k++) { const g = s.ground(); if (g && Math.abs(g.x - p.x) + Math.abs(g.y - p.y) <= 7 && Math.abs(g.x - p.x) + Math.abs(g.y - p.y) >= 3) to = g; }
    if (!to) return [];
    const t = to, run = [id, ...crew.filter(w => w.id !== id && !w.asleep && (w.state === 'work' || w.state === 'play') && !spotBusy(w.id) && spotPos(w.id)).map(w => w.id).slice(0, 3)];
    setFarmBall(t);
    let got = false;
    for (const w of run) spotSend(w, { to: t, near: true, run: true, hold: 1600, then: ok => {
      if (ok) { spotReact(w, got ? 1 : 9, got ? 'hop' : 'spin'); if (!got) townFx(FARM, t.x, t.y, 'farm_fairy', 0, 0.44); got = true; }
      setFarmBall(null);
    } });
    setTimeout(() => setFarmBall(null), 9000);
    return run.slice(1);
  }
  /** Wishes granted: say so, with hearts over the one it was for. */
  function showGranted(list: Granted[], id?: string) {
    for (const g of list) {
      sfx('level'); toast(`💞 ${grantedText(g)}`);
      const p = id ? spotPos(id) : null;
      if (p) townFx(FARM, p.x, p.y, 'farm_heart', 0, 0.5);
    }
  }
  // Wishes that need no talk: a piece now on the farm, a friend moved in, an outing with the one that walks behind you.
  const leadUid = opts.lead;
  useEffect(() => {
    const h = currentSlot()?.meta.home;
    if (!h?.asks || visit) return;
    const open = asksNow(h).filter(a => !a.done && h.pets.includes(a.uid));
    const out = open.find(a => a.k === 'outing' && a.a === here && a.uid === leadUid);
    if (!out && !open.some(a => (a.k === 'decor' ? h.placed.some(p => p.map === FARM && p.id === a.a) : a.k === 'friend' && h.pets.includes(a.a!)))) return;
    let got: Granted[] = [];
    updateSlot(s => { got = checkAsks(s.meta, out ? { k: 'outing', uid: out.uid, a: here } : undefined); });
    showGranted(got);
  }, [meta.home, here, leadUid, visit]); // eslint-disable-line react-hooks/exhaustive-deps


  /** The house door leads by the house's level. */
  const alias = (key: string): string | Talk => {
    const level = visit ? visit.view.level : homeOf(meta).level;
    if (key === HOUSE_IN) return HOUSE_MAP[Math.min(level, HOUSE_MAP.length - 1)]!;
    return key;
  };

  // The farm's HUD: the seed in hand (tap or Q to change) and what needs doing.
  const hud = useMemo(() => {
    if (here !== FARM && here !== GREEN && !FARM_ROOMS.has(here)) return null;
    if (visit) return <div className="home-hud"><span className="chip">🏡 {visit.owner}의 집 · {visit.view.visit === 'look' ? '구경만' : visit.view.visit === 'water' ? '물 주기 가능' : '물 주기 · 수확 가능'}</span>{weatherAt() === 'rain' && <span className="chip">☔ 오늘은 비</span>}</div>;
    const h = homeNow(meta), now = Date.now();
    if (FARM_ROOMS.has(here)) return here === BARN_ROOM ? (
      <div className="home-hud"><span className="chip">🐄 {h.barnMons?.length ?? 0} / {barnSlots(h)}마리</span><span className="chip">🌾 사료 {h.fodder ?? 0}끼</span>{barnReady(h) > 0 && <span className="chip">🥛 거둘 것 {barnReady(h)}</span>}</div>
    ) : here === MUSH_ROOM ? (
      <div className="home-hud"><span className="chip">💧 습도 {Math.round(humidity(h))}%</span>{mushReady(h) > 0 && <span className="chip">🍄 딸 버섯 {mushReady(h)}</span>}</div>
    ) : null;
    let thirsty = 0, ripe = 0;
    for (const i of plotIds(h)) { const s = plotState(h, i, now); if (s === 'thirsty') thirsty++; else if (s === 'ripe') ripe++; }
    const se = seasonAt(now), wx = farmWeather(h, now), news = logsOf(h, h.logSeen ?? 0).length;
    return (
      <div className="home-hud">
        <span className="chip" title="제철 작물은 빨리 자라고 가끔 하나 더 열려요">{SEASON_ICON[se]} {SEASON_KO[se]}{wx === 'rain' ? ' · ☔ 오늘은 비' : wx === 'snow' ? ' · ❄ 오늘은 눈' : ''}</span>
        {(() => { const o = thiefOdds(meta); return ripe > 0 || o.why ? <span className="chip" title="밤에 익은 작물이 있으면 야생 포켓몬이 한 칸 서리해 갈 수 있어요. 악 · 격투 타입이나 강한 농장 포켓몬, 불면 · 의기양양 특성이 있으면 줄고, 위협 · 날카로운눈 · 통찰 · 프레셔 · 플라워베일 · 리프가드 · 프렌드가드 특성이나 허수아비가 있으면 오지 않아요.">{o.why ? `🛡 서리꾼 막음 (${o.why})` : `🌙 서리꾼 ${Math.round(o.p * 100)}%`}</span> : null; })()}
        {thirsty > 0 && <span className="chip">💧 목마른 밭 {thirsty}</span>}
        {ripe > 0 && <span className="chip">🧺 수확 {ripe}</span>}
        {mushReady(h) > 0 && <button type="button" className="chip" title="버섯 재배장에 딸 버섯이 있어요" onClick={() => { sfx('select'); openMenu('mush'); }}>🍄 버섯 {mushReady(h)}</button>}
        {barnReady(h) > 0 && <button type="button" className="chip" title="축사에 거둘 생산물이 있어요" onClick={() => { sfx('select'); openMenu('barn'); }}>🥛 축사 {barnReady(h)}</button>}
        {!!(h.pets.length || h.log?.length) && <button type="button" className="chip" onClick={() => { sfx('select'); openMenu('log'); }}>📒 농장 일지{news ? ` ${news}` : ''}</button>}
      </div>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, slot, clock, visit]);
  // Tab = the bag (가방 · 창고) anywhere in town (owner's call, 2026-12); Tab again closes it. E stays at home.
  useEffect(() => {
    if (visit) return;
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA') return;
      if (bagOpen) {
        if (document.querySelectorAll('.overlay').length > 1) return;   // something over the bag (a confirm, help)
        e.preventDefault(); setBagOpen(false); return;
      }
      if (!free()) return;
      e.preventDefault(); sfx('select'); setBagOpen(true);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [visit, bagOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // The hotbar's keys while at home with nothing open: 1-0 - = pick a slot, the wheel turns through them, Q 넓게 쓰기,
  // E the bag. Number keys are taken before keys.ts's numbered lists (there are none in the open town).
  const free = () => !document.querySelector('.overlay, .town-talk, .town-menu-wrap');
  useEffect(() => {
    if (!atHome || visit) return;
    const k = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || !free()) return;
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA') return;
      const n = HOT_KEYS.indexOf(e.key);
      if (n >= 0) { e.preventDefault(); select(n); return; }
      const key = e.key.toLowerCase();
      const act = actionOf(key);
      if (act === 'wide') { e.preventDefault(); toggleWide(); }
      else if (act === 'bag') { e.preventDefault(); sfx('select'); setBagOpen(true); }
    };
    let last = 0;
    const wheel = (e: WheelEvent) => {
      if (!free() || (e.target as HTMLElement)?.closest?.('.modal, .hotbar')) return;
      const now = performance.now();
      if (now - last < 90) return;
      last = now;
      const cur = homeOf(currentSlot().meta).sel ?? 0;
      select((cur + (e.deltaY > 0 ? 1 : HOTBAR - 1)) % HOTBAR);
    };
    addEventListener('keydown', k);
    addEventListener('wheel', wheel, { passive: true });
    return () => { removeEventListener('keydown', k); removeEventListener('wheel', wheel); };
  }, [atHome, visit]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The frame on the ground (Town `target`): the tiles the item in hand would work. */
  const snap = useMemo(() => (atHome && !visit ? homeNow(meta) : null), [slot, clock, atHome, visit]); // eslint-disable-line react-hooks/exhaustive-deps
  const blockedSnap = useMemo(() => (snap ? { [FARM]: blockedOn(FARM, snap), [GREEN]: blockedOn(GREEN, snap) } : null), [snap, lotsNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const hoverTip = (map: string, x: number, y: number): string | null => {
    if (!snap || !FIELD_MAPS.has(map)) return null;
    const i = plotAt(x, y, map);
    return i < 0 ? null : plotTip(snap, i, Date.now(), helpersOf(meta), !!farmSkills(meta).appraise);
  };
  const target = (map: string, x: number, y: number): { tiles: [number, number][]; ok: boolean } | null => {
    if (!snap || !blockedSnap || !FIELD_MAPS.has(map)) return null;
    const i = plotAt(x, y, map);
    if (i < 0) return null;
    const id = bagOf(snap)[sel]?.id, it = id ? itemKind(id) : null, st = plotState(snap, i, Date.now());
    if (!it && st !== 'ripe') return null;
    if (it && (it.kind === 'good' || it.kind === 'decor' || it.kind === 'forge') && st !== 'ripe') return null;
    if (st === 'locked' && it?.kind !== 'tool') return null;
    const now = Date.now(), b = blockedSnap[map as typeof FARM] ?? new Set<number>();
    const line = st === 'ripe' || (it && it.kind !== 'spr' && !(it.kind === 'tool' && it.key === 'pickaxe')) ? lineFrom(map, x, y, reachOf(snap, id)) : [i];
    const ok = canUse(snap, id, i, now, b);
    // A red frame only where the thing in hand is meant for that ground (no frame for a can over plain grass).
    if (!ok && (st === 'untilled' || st === 'locked') && !(it?.kind === 'tool' && it.key === 'hoe') && it?.kind !== 'spr') return null;
    return { tiles: (ok ? line.filter(j => canUse(snap, id, j, now, b)) : [i]).map(j => { const p = plotXY(j); return [p.x, p.y] as [number, number]; }), ok };
  };

  /** Why a piece can't go on tile (x, y) of `map` ('' = it can): floor pieces on free walkable ground away from where
   * people arrive (warps, the tiles round them, the taxi stand), posters on a real wall indoors. */
  const fitsAt = async (id: string, map: string, x: number, y: number, self?: Placed): Promise<string> =>
    (await decorFitter(map))(id, x, y, homeOf(currentSlot().meta).placed.filter(q => q.map === map && !(self && q.x === self.x && q.y === self.y)));
  /** The same check against any set of other pieces, without waiting (마우스 꾸미기). */
  const decorFitter = async (map: string): Promise<DecorFits> => {
    const m = await loadWalk(map);
    return (id, x, y, others) => {
      if (!DECOR[id]) return '없는 가구예요.';
      const other = new Set(others.flatMap(q => decorTiles(q).map(t => t.join())));
      for (const [tx, ty] of decorTiles({ id, x, y })) {
        const why = other.has(`${tx},${ty}`) ? '다른 가구와 겹쳐요.' : tileFits(m, id, map, tx, ty);
        if (why) return DECOR[id]!.foot ? `${why} (${eun(DECOR[id]!.name)} 여러 칸을 차지해요)` : why;
      }
      return '';
    };
  };
  const tileFits = (m: Awaited<ReturnType<typeof loadWalk>>, id: string, map: string, x: number, y: number): string => {
    const d = DECOR[id]!;
    if (FARM_ROOMS.has(map)) return '축사, 버섯 재배장, 풍차 안에는 가구를 놓을 수 없어요.';
    if (visit) return '친구 집의 가구는 옮길 수 없어요.';
    const open = (cx: number, cy: number) => m.walk[cy]?.[cx] === '1';
    if (y < 0 || x < 0 || y >= m.walk.length || x >= (m.walk[0]?.length ?? 0)) return '그 자리에는 놓을 수 없어요.';
    if (m.warps.some(w => Math.abs(w.x - x) + Math.abs(w.y - y) <= 1) || (map === FARM && Math.abs(FARM_ARRIVE.x - x) + Math.abs(FARM_ARRIVE.y - y) <= 1)) return '드나드는 자리라서 놓을 수 없어요.';
    if ((m.signs ?? []).some(s => s.x === x && s.y === y)) return '그 자리에는 이미 무언가 있어요.';
    if (d.wall) {
      // A wall: blocked all the way up to the top of the map (tables and beds have open floor above them).
      let wall = map !== FARM && !open(x, y);
      for (let cy = y - 1; wall && cy >= 0; cy--) if (open(x, cy)) wall = false;
      if (!wall) return '포스터는 집 안의 벽에만 붙일 수 있어요. 벽을 바라보고 놓아 주세요.';
    } else if (!open(x, y)) return '앞이 막혀 있어서 놓을 수 없어요.';
    { const hh = homeOf(currentSlot().meta), j = plotAt(x, y, map); if (j >= 0 && (hh.field[j]?.t || hh.sprinklers.includes(j))) return '밭에는 놓을 수 없어요.'; }
    if (map === FARM && (Object.entries(lotsNow) as [BuildingId, [number, number]][]).some(([bid, at]) => {
      const f = doorFront(bid, at);
      return lotCells(bid, at).includes(y * FARM_W + x) || (f && f[0] === x && Math.abs(f[1] - y) <= 0);
    })) return '건물이나 건물 문 앞에는 놓을 수 없어요.';
    const p = me.current;
    if (p && p.map === map && p.x === x && p.y === y) return '서 있는 자리에는 놓을 수 없어요.';
    if ((spots[map] ?? []).some(s => s.x === x && s.y === y && !s.wander && !s.id.startsWith('decor:') && !s.id.startsWith('plotweed'))) return '그 자리에는 이미 무언가 있어요.';
    return '';
  };
  /** Furniture from the hotbar onto tile (x, y) of `map` (A facing it). */
  const placeHere = async (id: string, map: string, x: number, y: number) => {
    const why = await fitsAt(id, map, x, y);
    if (why) { sfx('error'); toast(why); return; }
    let ok = false;
    updateSlot(s => { ok = placeDecor(homeOf(s.meta), id, map, x, y); });
    if (ok) sfx('confirm'); else { sfx('error'); toast('놓을 수 없어요.'); }
  };
  /** Put furniture on the tile in front of you (from the 꾸미기 tab). */
  const placeAhead = async (id: string): Promise<string> => {
    const p = me.current;
    if (!p || !HOME_MAPS.has(p.map) || visit) return '집이나 농장에서만 놓을 수 있어요.';
    const [dx, dy] = DIRS[p.dir];
    const x = p.x + dx, y = p.y + dy;
    const why = await fitsAt(id, p.map, x, y);
    if (why) return why;
    let ok = false;
    updateSlot(s => { ok = placeDecor(homeOf(s.meta), id, p.map, x, y); });
    return ok ? '' : '놓을 수 없어요.';
  };
  /** Move a placed piece one tile (the 꾸미기 tab's arrows). */
  const nudge = async (p: Placed, dx: number, dy: number): Promise<string> => {
    if (visit) return '친구 집에서는 내 가구를 옮길 수 없어요.';
    const why = await fitsAt(p.id, p.map, p.x + dx, p.y + dy, p);
    if (why) return why;
    let ok = false;
    updateSlot(s => { ok = moveDecor(homeOf(s.meta), p.map, p.x, p.y, p.x + dx, p.y + dy); });
    if (ok) setMoving({ ...p, x: p.x + dx, y: p.y + dy });
    return ok ? '' : '옮길 수 없어요.';
  };
  /** Field weather over the farm (rain / snow days, the same on every device). */
  const weather = (key: string): Weather | null => (key === FARM ? (visit ? weatherAt() : farmWeather(meta.home as HomeSave | undefined)) : null);

  // 바닥 · 벽지 in the house rooms (yours; a friend's house shows its own floors).
  const roomSkin = (key: string) => (!visit && key.startsWith('asdal/home_') && key !== FARM && key !== GREEN && !FARM_ROOMS.has(key) ? roomSkinOf(meta.home as { skin?: { floor?: string; wall?: string } } | undefined) : null);
  const windows = <>
    {decorating && atHome && !visit && !FARM_ROOMS.has(here) && <DecorEditor start={here} fitter={decorFitter} lots={lotsNow} skin={roomSkin} onClose={() => setDecorating(false)} />}
    {placing && lotsNow[placing] && <BuildingPlacer id={placing} lots={lotsNow} taken={buildTaken(homeOf(clone({ home: meta.home }) as Meta))} onClose={() => setPlacing(null)} onDone={at => {
      const id = placing;
      let ok = false;
      updateSlot(s => { const hh = homeOf(s.meta); ok = moveBuilding(hh, s.meta.works?.forge?.home ?? 0, id, at, buildTaken(hh)); });
      setPlacing(null);
      if (ok) { sfx('confirm'); toast(`${eul(BUILDINGS[id].name)} 옮겼어요.`); } else { sfx('error'); toast('그 자리에는 지을 수 없어요.'); }
    }} />}
    {atHome && !visit && <Hotbar sel={sel} onSelect={k => { select(k); sfx('select'); }} wide={!!h0.wide} onWide={toggleWide} onOpen={() => { sfx('select'); setBagOpen(true); }} />}
    {bagOpen && <BagWindow atHome={atHome} onClose={() => setBagOpen(false)} />}
    {visitPick && <VisitPicker names={visitPick} onPick={n => void visitFriend(n)} onClose={() => setVisitPick(null)} />}
    {writing && <BookWrite owner={writing} onClose={() => setWriting(null)} onSend={text => { setWriting(null); void api.homeBook(writing, text).then(() => toast('방명록을 남겼어요.'), e => toast((e as Error).message)); }} />}
  </>;
  /** The mushroom house's damp as mist over its floor (0-1; Town `haze`). */
  const hum = here === MUSH_ROOM ? (visit ? visit.view.hum ?? 50 : humidity(snap ?? homeOf(clone({ home: meta.home }) as Meta))) : 0;
  const haze = (key: string) => (key === MUSH_ROOM ? Math.max(0, Math.min(1, (hum - 15) / 75)) : 0);
  return { spots, alias, hud, haze, windows, /** 마우스 꾸미기 (null where it can't open) */ decorate: atHome && !visit && !FARM_ROOMS.has(here) ? () => setDecorating(true) : null, placeAhead, nudge, moving, setMoving, weather, visiting: !!visit, visitOwner: visit?.owner, decorFree, warpFix, place: (id: BuildingId) => setPlacing(id), useTile, target, openBag: () => setBagOpen(true), /** the taxi home (a friend's farm you were visiting becomes yours again) */ goHome: () => { setVisit(null); fastTravel(FARM, FARM_ARRIVE); }, clickTool: atHome && !visit, hoverTip, roomSkin };
}

/** Farm furniture's tiles (buildings never cover them). */
const farmTaken = (placed: Placed[]) => new Set(placed.filter(p => p.map === FARM).flatMap(p => decorTiles(p).map(([x, y]) => y * FARM_W + x)));
/** Ground a farm Pokemon may start on: grass or path of the front yard or of land already opened (farmground.json). */
function petGround(x: number, y: number, land: number) {
  const g = farmGround as { rows: string[]; till: string[] };
  const c = g.rows[y]?.[x], t = g.till[y]?.[x];
  if (c !== 'b' && c !== '.') return false;
  if (reservedTile(x, y)) return false;
  return t === undefined || t === '-' ? x < 26 : Number(t) <= land;   // the lands behind the woods are x >= 28
}
const walkCache = new Map<string, Promise<{ walk: string[]; warps: { x: number; y: number }[]; signs?: { x: number; y: number }[] }>>();
function loadWalk(key: string) {
  if (!walkCache.has(key)) walkCache.set(key, fetch(`${import.meta.env.BASE_URL}region/${key}.json`).then(r => r.json()));
  return walkCache.get(key)!;
}

function VisitPicker({ names, onPick, onClose }: { names: string[]; onPick: (n: string) => void; onClose: () => void }) {
  return (
    <Modal title="친구 집 방문" onClose={onClose}>
      <div className="col" data-numkeys style={{ gap: 6, minWidth: 240 }}>
        <span className="muted" style={{ fontSize: 12 }}>친구가 허락한 만큼만 도울 수 있어요. 기본은 구경만이에요.</span>
        {names.map(n => <button key={n} className="btn" onClick={() => onPick(n)}>{n}의 집</button>)}
      </div>
    </Modal>
  );
}
