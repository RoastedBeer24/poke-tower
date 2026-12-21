import { hasTool } from '../../game/bazaar';
import { Kbd } from '../components/Kbd';
import { actionOf } from '../keymap';
// 마이 하우스 in the town (game/home.ts): the Corviknight taxi (plaza and farm), the farm's plots, the house's furniture and
// Pokemon, 펠리퍼 택배, the seed seller; also a friend's home when visiting (read-only unless they allow help).
// TownLobby merges `spots` into its world and passes `alias` (the house door leads to the room of the house's level) and
// `hud` (the farm's seed in hand and what needs doing).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Spot, Talk, TownPos, Weather } from '../screens/Town';
import { fastTravel, spotReact, townPop } from '../screens/Town';
import { mini } from '../miniFx';
import { currentSlot, toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx, playCry } from '../audio';
import { loadFollowers } from '../follow';
import { noteStat } from '../../game/stats';
import { koSpecies } from '../../game/dex';
import { eul, iga, ida } from '../../game/battle/josa';
import {
  CROPS, CANS, DECOR, FARM, GREEN, STORES, basketCount, basketCap, basketFull, GOOD_NAME, HOES, HOME_MAPS, HOUSE_LEVELS, HOUSE_MAP, HUT, LANDS, MAX_PLOTS, harvest, homeOf, plant, plotAt, plotGfx, till,
  plotState, plotXY, petTalk, petsOf, settle, shipLeft, tick, timeLeft, timeText, water, helpersOf, farmLevel, farmSkills, goodWorth, decorFree, placeDecor,
  takeDecor, ship, homeView as viewOf, goodIcon, seasonAt, SEASON_KO, weatherAt, moveDecor, cleanView, type CropId, type GoodId, type HomeSave, type HomeView,
  type Placed, type ProductId,
} from '../../game/home';
import { Modal } from '../components/bits';
import { BookWrite } from '../components/HomeMenu';
import { tpText } from '../../game/tp';
import { SMITHIES } from '../../game/forge';
import { BUILDINGS, BUILDING_WARPS, FARM_W, buildable, doorAt, doorFront, lotCells, lotsOf, moveBuilding, picSpot, type BuildingId } from '../../game/homeLots';
import { BuildingPlacer } from './BuildingPlacer';
export { HOUSE_LEVELS };
import type { Meta } from '../../game/types';
import { api } from '../../net/api';

export type HomeTab = 'house' | 'field' | 'seeds' | 'craft' | 'ship' | 'decor' | 'pets' | 'dex' | 'visit';
/** Where you land: the farm's taxi stand, the plaza's. */
export const FARM_ARRIVE = { x: 14, y: 33, dir: 'up' as const };
export const PLAZA_TAXI = { x: 37, y: 30 }; // unpadded plaza coordinates (tools/town/plaza.py)
const PLAZA_ARRIVE = { x: PLAZA_TAXI.x + 10, y: PLAZA_TAXI.y + 11, dir: 'down' as const }; // padded (pad 10)
const HOUSE_IN = 'asdal/home_in';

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

export function useHome(opts: { here: string; me: React.MutableRefObject<TownPos | null>; night: boolean; openMenu: (tab: HomeTab) => void; openCafe: () => void; openForge: () => void; online: boolean }) {
  const { here, me, night, openMenu, openCafe, openForge, online } = opts;
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot]! : null))!;
  const meta = slot.meta;
  const [visit, setVisit] = useState<Visit | null>(null);
  const [clock, setClock] = useState(0);
  const [moving, setMoving] = useState<Placed | null>(null); // a placed piece being moved (꾸미기 tab)
  const atHome = HOME_MAPS.has(here);
  // Where the farm's buildings stand now (yours, or the friend's you visit); furniture on the farm keeps its tile.
  const [placing, setPlacing] = useState<BuildingId | null>(null);
  const lotsNow = useMemo(() => {
    const vv = visit?.view;
    if (vv) return lotsOf({ green: vv.green, store: vv.store, hives: vv.hives, lots: vv.lots } as HomeSave, vv.smithy ?? 0, farmTaken(vv.placed));
    const hh = homeOf(clone({ home: meta.home }) as Meta);
    return lotsOf(hh, meta.works?.forge?.home ?? 0, farmTaken(hh.placed));
  }, [slot, visit]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The hut's / greenhouse's door warps where those buildings stand (none = shut). */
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
      updateSlot(s => { done = tick(s.meta); });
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

  // --- actions on the farm ---
  const seedInHand = (h: HomeSave): CropId | null => {
    const s = h.seed && (h.seeds[h.seed] ?? 0) > 0 ? h.seed : (Object.keys(h.seeds) as CropId[]).find(c => (h.seeds[c] ?? 0) > 0);
    return s ?? null;
  };
  /** The plots a tool reaches from the one in front: the can's tier, in the way you face. */
  const line = (i: number, reach: number): number[] => {
    const p = me.current, out = [i];
    if (!p) return out;
    const [dx, dy] = DIRS[p.dir];
    const { x, y, map } = plotXY(i);
    for (let k = 1; k < reach; k++) { const j = plotAt(x + dx * k, y + dy * k, map); if (j < 0) break; out.push(j); }
    return out;
  };
  const choose = (h: HomeSave): Talk => {
    const owned = (Object.keys(h.seeds) as CropId[]).filter(c => (h.seeds[c] ?? 0) > 0);
    return owned.length
      ? { name: '', text: '어떤 씨앗을 심을까?', choices: [...owned.map(c => ({ label: `${CROPS[c].name} 씨앗 (${h.seeds[c]}개)`, run: () => updateSlot(s => { homeOf(s.meta).seed = c; }) })), { label: '씨앗 · 비료', run: () => openMenu('seeds') }, { label: '그만두기', run: () => undefined }] }
      : { name: '', text: '씨앗이 없다. 원예 할머니에게 사 오자.', choices: [{ label: '씨앗 · 비료', run: () => openMenu('seeds') }, { label: '그만두기', run: () => undefined }] };
  };
  const work = (i: number): Talk | void => {
    let out: Talk | void = undefined;
    let note = '';
    updateSlot(s => {
      const h = homeOf(s.meta), hp = helpersOf(s.meta), now = Date.now();
      tick(s.meta, now);
      const st = plotState(h, i, now), reach = CANS[h.can]!.reach;
      if (st === 'untilled') {
        if (!hasTool(s.meta, 'hoe')) { sfx('error'); out = { name: '', text: '풀밭이다. 괭이가 있으면 갈아서 밭으로 만들 수 있다.\n\n(괭이는 타워 광장 동쪽 노점 거리의 도구 노점에서 판다.)' }; return; }
        let n = 0;
        for (const j of line(i, HOES[h.hoe ?? 0]!.reach)) if (till(h, j, now)) n++;
        if (n) { sfx('confirm'); note = n > 1 ? `괭이로 ${n}칸을 갈았다.` : '괭이로 땅을 갈았다.'; }
        return;
      }
      if (st === 'ripe' && basketFull(h)) {
        sfx('error');
        out = { name: '', text: `바구니가 가득 찼다! (${basketCount(h).toLocaleString()} / ${basketCap(h).toLocaleString()}개)\n\n펠리퍼 택배로 보내거나, 창고를 지어(늘려) 더 담을 수 있게 하자.`, choices: [{ label: '골라서 보내기', run: () => openMenu('ship') }, { label: '창고', run: () => openMenu('house') }, { label: '그만두기', run: () => undefined }] };
        return;
      }
      if (st === 'ripe') {
        const got: Partial<Record<GoodId, number>> = {};
        let lv = false, season = false, k = 0;
        const stars = [0, 0, 0], mutants: string[] = [];
        for (const j of line(i, reach)) {
          const r = harvest(h, j, now, Math.random, farmSkills(s.meta));
          if (!r) continue;
          got[r.good] = (got[r.good] ?? 0) + r.n; stars[r.star]! += r.n; if (r.mutant) mutants.push(GOOD_NAME[r.mutant]); lv ||= r.levelUp; season ||= r.season; noteStat(s.meta, 'harvest');
          const at = plotXY(j);
          townPop(at.map, at.x, at.y, goodIcon(r.good), 90 * k++);
        }
        note = Object.entries(got).map(([g, n]) => `${GOOD_NAME[g as GoodId]} ${n}개`).join(', ') + '를 거뒀다!' + (stars[2] ? ` ★금별 ${stars[2]}개!` : '') + (stars[1] ? ` ★은별 ${stars[1]}개!` : '') + (mutants.length ? ` 변이로 ${mutants.join(', ')}도 열렸다!` : '') + (season ? ' (제철이라 하나 더!)' : '') + (lv ? ` 농사 레벨 ${farmLevel(h.xp)}!` : '') + (basketFull(h) ? ' 바구니가 가득 찼다!' : '');
        mini.sound('find', 0.8);
        if (lv) sfx('level');
      } else if (st === 'thirsty') {
        if (!hasTool(s.meta, 'can')) { sfx('error'); out = { name: '', text: '흙이 말라 있다. 물뿌리개가 있으면 물을 줄 수 있다.\n\n(물뿌리개는 타워 광장 동쪽 노점 거리의 도구 노점에서 판다.)' }; return; }
        let n = 0;
        for (const j of line(i, reach)) if (water(h, j, now, hp)) n++;
        sfx('select');
        note = n > 1 ? `${n}칸에 물을 줬다.` : '물을 줬다.';
      } else if (st === 'empty') {
        const c = seedInHand(h);
        if (!c) { out = choose(h); return; }
        let n = 0;
        for (const j of line(i, reach)) if ((h.seeds[c] ?? 0) > 0 && plant(h, j, c, now, farmSkills(s.meta))) n++;
        h.seed = c;
        sfx('confirm');
        if (n) note = `${CROPS[c].name} 씨앗을 ${n}개 심었다. (남은 씨앗 ${h.seeds[c] ?? 0}개)`;
      } else if (st === 'growing') {
        const p = h.field[i]!;
        settle(h, i, now, hp);
        note = `${iga(CROPS[p.c!].name)} 자라는 중 · 다 자라기까지 약 ${timeText(timeLeft(p, hp, now))} (${weatherAt(now) === 'rain' ? '오늘은 비가 와서 물을 안 줘도 돼요' : '목마르면 물을 주세요'})`;
      } else if (st === 'sprinkler') {
        out = { name: '', text: '연꽃몬 스프링클러다. 둘레 8칸의 밭이 늘 젖어 있다.' };
      }
    });
    if (note) toast(note);
    return out;
  };

  // --- what a visitor may do ---
  const helpAt = (i: number): Talk | void => {
    if (!visit) return;
    const v = visit.view, f = v.field[i];
    if (!f) return;
    const can = f.s === 'thirsty' && v.visit !== 'look' ? 'water' : f.s === 'ripe' && v.visit === 'harvest' ? 'harvest' : null;
    if (f.s === 'untilled' || f.s === 'locked') return;
    if (!can) return { name: '', text: f.c ? `${iga(CROPS[f.c].name)} ${f.s === 'ripe' ? '다 자랐다.' : '자라고 있다.'}${v.visit === 'look' ? '\n\n(이 집은 구경만 할 수 있다.)' : ''}` : '잘 갈아 둔 밭이다.' };
    const plots = line(i, 1);
    void api.homeHelp(visit.owner, can, plots).then(() => {
      sfx(can === 'water' ? 'select' : 'buy');
      toast(can === 'water' ? `${visit.owner}의 밭에 물을 줬다. 다음에 들어오면 반영된다.` : `${visit.owner}의 작물을 거둬 창고에 넣어 줬다.`);
      setVisit(x => x && { ...x, view: { ...x.view, field: x.view.field.map((p, j) => (plots.includes(j) ? { ...p, s: can === 'water' ? 'growing' : 'empty', gfx: can === 'water' ? p.gfx : 'berry_dirt' } : p)) } });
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
    updateSlot(s => { r = ship(s.meta, { ...homeOf(s.meta).goods }); });
    if (!r[0] && !r[1]) return;
    sfx('buy');
    toast(`펠리퍼가 날아갔다! ${tpText(r[0])}를 받았어요.${r[1] ? ` 오늘 상한을 넘은 ${tpText(r[1])}는 내일 자동으로 들어와요.` : ''}`);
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

  // --- spots ---
  const spots = useMemo((): Record<string, Spot[]> => {
    const out: Record<string, Spot[]> = {};
    const driver = (id: string, x: number, y: number, from: 'plaza' | 'farm'): Spot[] => [
      { id: `${id}d`, kind: 'npc', x, y, gfx: 'man_2', face: 'down', label: '택시', talk: () => taxiTalk(from) },
      { id: `${id}c`, kind: 'mon', x: x + 1, y, species: 'corviknight', face: 'down', talk: () => { playCry('corviknight'); return taxiTalk(from); } },
    ];
    out.mauville = driver('taxi', PLAZA_TAXI.x, PLAZA_TAXI.y, 'plaza');
    const now = Date.now();
    const v = visit?.view;
    // Your own home brought up to now (a copy) only while you are there: elsewhere nobody sees the farm.
    const h = v ? null : atHome ? homeNow(meta) : homeOf(clone({ home: meta.home }) as Meta);
    const owner = visit?.owner ?? slot.character.name;
    const farm: Spot[] = [...driver('ftaxi', 16, 32, 'farm')];
    const land = v ? v.land ?? 0 : h!.land ?? 0;
    for (let i = 0; i < MAX_PLOTS; i++) {
      const st = v ? v.field[i]?.s ?? 'locked' : plotState(h!, i, now);
      if (st === 'locked') continue;
      const { x, y, map } = plotXY(i);
      (map === FARM ? farm : (out[map] ??= [])).push({ id: `plot${i}`, kind: 'npc', x, y, flat: true, hint: 'none', gfx: v ? v.field[i]?.gfx ?? 'none' : plotGfx(h!, i, now), face: 'down', talk: () => ({ name: '', text: '' }), use: () => (v ? helpAt(i) : work(i)) });
    }
    // The farm's buildings stand where the player put them (game/homeLots.ts): a picture drawn on its spot (centred,
    // tools/home.py), every other tile of it blocked by invisible spots that talk like it. The hut's and the
    // greenhouse's doors are warps that move with them (`warpFix`); the shed's and the smithy's door is the talking spot.
    const smithy = v ? v.smithy ?? 0 : meta.works?.forge?.home ?? 0;
    const store = v ? v.store ?? 0 : h!.store ?? 0;
    const lots = lotsNow;
    const moveChoice = (id: BuildingId) => (v ? [] : [{ label: '옮기기', run: () => setPlacing(id) }]);
    const talkOf: Record<BuildingId, () => Talk> = {
      hut: () => ({ name: '', text: `포켓몬 오두막이다. 밤이면 농장의 포켓몬들이 여기서 쉰다.`, choices: v ? undefined : [...moveChoice('hut'), { label: '그만두기', run: () => undefined }] }),
      green: () => ({ name: '', text: '유리 온실이다. 안의 밭은 계절과 상관없이 늘 제철이다.', choices: v ? undefined : [...moveChoice('green'), { label: '그만두기', run: () => undefined }] }),
      shed: () => {
        if (v) return { name: '', text: `${owner}의 ${STORES[store]!.name}다.` };
        const hh = homeOf(currentSlot().meta);
        return { name: STORES[store]!.name, text: `거둔 것을 쌓아 두는 창고다.\n\n바구니 ${basketCount(hh).toLocaleString()} / ${basketCap(hh).toLocaleString()}개`, choices: [{ label: '골라서 보내기', run: () => openMenu('ship') }, { label: '창고 늘리기', run: () => openMenu('house') }, ...moveChoice('shed'), { label: '그만두기', run: () => undefined }] };
      },
      smithy: () => (v ? { name: '', text: `${owner}의 ${SMITHIES[smithy - 1]!.name}다. 화덕이 따뜻하다.` }
        : { name: SMITHIES[smithy - 1]!.name, text: '내 대장간이다. 화덕에 불이 살아 있다.', choices: [{ label: '대장일 하기', run: () => openForge() }, ...moveChoice('smithy'), { label: '그만두기', run: () => undefined }] }),
      hive0: () => hiveTalk('hive0'), hive1: () => hiveTalk('hive1'), hive2: () => hiveTalk('hive2'),
    };
    const hiveTalk = (id: BuildingId): Talk => ({ name: '', text: '양봉통이다. 벌들이 부지런히 꿀을 모으고 있다. 꿀은 하루에 한 통씩 바구니에 쌓인다.', choices: v ? undefined : [...moveChoice(id), { label: '그만두기', run: () => undefined }] });
    for (const [id, at] of Object.entries(lots) as [BuildingId, [number, number]][]) {
      const b = BUILDINGS[id], talk = talkOf[id], [px, py] = picSpot(id, at), door = doorAt(id, at);
      const warp = BUILDING_WARPS[id] !== undefined;
      const talks = !warp && door ? door : null;   // the shed / smithy door (= its picture's spot)
      farm.push({ id: `bld:${id}`, kind: 'npc', x: px, y: py, gfx: b.gfx, face: 'down', hint: talks || b.w === 1 ? 'check' : 'none', ...(talks || b.w === 1 ? {} : { flat: true }), talk });
      for (const c of lotCells(id, at)) {
        const x = c % FARM_W, y = (c - x) / FARM_W;
        if ((x === px && y === py && (talks || b.w === 1)) || (warp && door && door[0] === x && door[1] === y)) continue;
        farm.push({ id: `bld:${id}:${x}-${y}`, kind: 'npc', x, y, gfx: 'none', hint: 'none', face: 'down', talk });
      }
    }
    // The ways into the areas not opened yet: a cut tree / boulder on the path (땅 넓히기).
    LANDS.forEach((l, k) => {
      if (k <= land) return;
      for (const [x, y] of l.gate) farm.push({ id: `gate${k}-${x}-${y}`, kind: 'npc', x, y, gfx: l.gfx, face: 'down', hint: 'check', talk: () => ({
        name: '', text: `${l.gfx === 'cut_tree' ? '나무가 길을 막고 있다.' : '큰 바위가 길을 막고 있다.'} 너머에 「${l.name}」이 있다.${v ? '' : `\n\n원예 할머니에게 땅을 넓혀 달라고 하면 열린다. (농사 레벨 ${l.level} · ${tpText(l.price)})`}`,
        choices: v ? undefined : [{ label: '땅 넓히기', run: () => openMenu('field') }, { label: '그만두기', run: () => undefined }],
      }) });
    });
    if (!v) {
      farm.push({ id: 'pelipper', kind: 'mon', x: 23, y: 10, species: 'pelipper', face: 'left', talk: () => {
        playCry('pelipper');
        const hh = homeOf(currentSlot().meta);
        const worth = (Object.entries(hh.goods) as [GoodId, number][]).reduce((a, [g]) => a + goodWorth(currentSlot().meta, g), 0);
        return { name: '펠리퍼 택배', text: worth ? `거둔 것을 보내면 TP로 바꿔 준다. 바구니: ${tpText(worth)}어치.\n\n오늘 바로 받을 수 있는 TP: ${tpText(shipLeft(currentSlot().meta))} (넘는 만큼은 내일 자동으로 들어온다)` : '펠리퍼가 빈 바구니를 물고 있다. 다 자란 작물을 거둬 오면 보내 줄게!', choices: worth ? [{ label: '전부 보내기', run: () => shipAll() }, { label: '골라서 보내기', run: () => openMenu('ship') }, { label: '그만두기', run: () => undefined }] : undefined };
      } });
      farm.push({ id: 'gardener', kind: 'npc', x: 16, y: 12, gfx: 'old_woman', face: 'right', talk: () => { const hh = homeOf(currentSlot().meta); return { name: '원예 할머니', text: `어서 오렴. 풀밭은 괭이로 갈아야 씨앗을 심을 수 있단다. 밭을 보고 A를 누르면 괭이질부터 물 주기, 심기, 수확까지 알아서 하지.${hasTool(currentSlot().meta, 'hoe') && hasTool(currentSlot().meta, 'can') ? '' : '\n\n괭이와 물뿌리개가 없으면 타워 광장 동쪽의 노점 거리에 가 보렴. 도구 노점에서 판단다.'}\n\n농사 레벨 ${farmLevel(hh.xp)} · ${HOES[hh.hoe ?? 0]!.name} · ${CANS[hh.can]!.name}`, choices: [
        { label: '씨앗 · 비료', run: () => openMenu('seeds') }, { label: '땅 넓히기 · 도구', run: () => openMenu('field') }, { label: '그만두기', run: () => undefined }] }; } });
      farm.push({ id: 'mailbox', kind: 'sign', x: 9, y: 8, label: '우편함', talk: () => ({ name: '우편함', text: `${owner}의 집\n\n방명록과 방문 설정은 X 메뉴의 「마이 하우스」에서 볼 수 있다.`, choices: [{ label: '방명록 · 방문 설정', run: () => openMenu('visit') }, { label: '닫기', run: () => undefined }] }) });
    } else {
      farm.push({ id: 'mailbox', kind: 'sign', x: 9, y: 8, label: '우편함', talk: () => ({ name: '우편함', text: `${owner}의 집`, choices: [{ label: '방명록 남기기', disabled: !online, run: () => setWriting(owner) }, { label: '닫기', run: () => undefined }] }) });
    }
    // Furniture where it was put; the farm Pokemon outside by day, in 포켓몬 오두막 at night (never in the house).
    const placed = v ? v.placed : h!.placed;
    for (const p of placed) {
      const d = DECOR[p.id];
      if (!d) continue;
      (out[p.map] ??= []).push({ id: `decor:${p.map}:${p.x},${p.y}`, kind: 'npc', x: p.x, y: p.y, gfx: p.id, face: 'down', hint: 'check', ...(d.flat ? { flat: true } : {}), talk: () => (v ? { name: '', text: `${ida(d.name)}.` }
        : { name: '', text: `${ida(d.name)}.`, choices: [
          { label: '옮기기', run: () => { setMoving(p); openMenu('decor'); } },
          { label: '치우기', run: () => { updateSlot(s => { takeDecor(homeOf(s.meta), p.map, p.x, p.y); }); sfx('select'); } },
          { label: '그대로 두기', run: () => undefined }] }) });
    }
    const pets = v ? v.pets.map((p, i) => ({ uid: `v${i}`, species: p.species, shiny: p.shiny, name: p.name })) : petsOf(meta).map(m => ({ uid: m.uid, species: m.species, shiny: !!m.shiny, name: m.nickname ?? '' }));
    const petMap = night ? HUT : FARM;
    const spotsFor = petMap === FARM ? [[10, 13], [11, 22], [22, 26], [18, 29], [8, 30], [10, 3]] as const : HUT_SPOTS;
    const covered = new Set((Object.entries(lotsNow) as [BuildingId, [number, number]][]).flatMap(([id, at]) => lotCells(id, at)));
    pets.forEach((p, i) => {
      let [x, y] = spotsFor[i]! as readonly number[] as [number, number];
      if (petMap === FARM && covered.has(y * FARM_W + x)) [x, y] = freeNear(x, y, covered);
      const name = p.name || koSpecies(p.species);
      const id = `ranch:home${i}`;
      (petMap === FARM ? farm : (out[petMap] ??= [])).push({ id, kind: 'mon', x, y, species: p.species, shiny: p.shiny, wander: 2, talk: () => {
        playCry(p.species);
        if (v) { spotReact(id, 0, 'hop'); return { name, text: `${iga(name)} 즐거워 보인다.` }; }
        const play = (k: keyof typeof PLAY) => {
          const a = PLAY[k];
          let r: ReturnType<typeof petTalk> = { first: false, gift: null };
          updateSlot(s => { r = petTalk(s.meta, p.uid); });
          spotReact(id, a.emotion, a.motion);
          sfx(k === 'ball' ? 'confirm' : 'select');
          toast(a.line(name) + (r.first ? ' (친밀도가 올랐다)' : '') + (r.gift ? ` ${eul(GOOD_NAME[r.gift])} 가져왔다!` : ''));
        };
        return { name, text: `${iga(name)} 이쪽을 바라보고 있다. 무엇을 해 줄까?`, choices: [
          ...(Object.keys(PLAY) as (keyof typeof PLAY)[]).map(k => ({ label: PLAY[k].label, run: () => play(k) })),
          { label: '그만두기', run: () => undefined },
        ] };
      } });
    });
    out[FARM] = [...farm, ...(out[FARM] ?? [])];
    // The kitchen (단층집 and up): 포켓몬 카페.
    if (!v) for (const k of ['asdal/home_1f', 'asdal/home_1f2']) (out[k] ??= []).push({ id: 'kitchen', kind: 'npc', x: 3, y: 1, gfx: 'none', hint: 'check', talk: () => ({ name: '', text: '부엌이다. 밭에서 거둔 것으로 포켓몬 카페를 열거나, 가공기로 잼이나 차를 만들 수 있다.', choices: [{ label: '카페 열기', run: openCafe }, { label: '가공기', run: () => openMenu('craft') }, { label: '그만두기', run: () => undefined }] }) });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, visit, clock, night, online, atHome, lotsNow]);

  /** The house door / the old tree lead by the house's level. */
  const alias = (key: string): string | Talk => {
    const level = visit ? visit.view.level : homeOf(meta).level;
    if (key === HOUSE_IN) return HOUSE_MAP[level]!;
    if (key === 'asdal/home_base' && level < 3) return { name: '', text: '오래된 나무다. 줄기에 덩굴로 가려진 구멍이 있다.\n\n(집을 「비밀기지」까지 늘리면 들어갈 수 있다.)' };
    return key;
  };

  // The farm's HUD: the seed in hand (tap or Q to change) and what needs doing.
  const hud = useMemo(() => {
    if (here !== FARM && here !== GREEN) return null;
    if (visit) return <div className="home-hud"><span className="chip">🏡 {visit.owner}의 집 · {visit.view.visit === 'look' ? '구경만' : visit.view.visit === 'water' ? '물 주기 가능' : '물 주기 · 수확 가능'}</span>{weatherAt() === 'rain' && <span className="chip">☔ 오늘은 비</span>}</div>;
    const h = homeNow(meta), now = Date.now();
    let thirsty = 0, ripe = 0;
    for (let i = 0; i < MAX_PLOTS; i++) { const s = plotState(h, i, now); if (s === 'thirsty') thirsty++; else if (s === 'ripe') ripe++; }
    const seed = seedInHand(h);
    const basket = basketCount(h);
    const se = seasonAt(now), wx = weatherAt(now);
    return (
      <div className="home-hud">
        <span className="chip" title="제철 작물은 빨리 자라고 하나 더 열려요">{SEASON_ICON[se]} {SEASON_KO[se]}{wx === 'rain' ? ' · ☔ 오늘은 비' : wx === 'snow' ? ' · ❄ 오늘은 눈' : ''}</span>
        <button className="chip" onClick={() => cycleSeed()} title="씨앗 바꾸기 (Q)"><Kbd k="Q" />🌱 {seed ? `${CROPS[seed].name} ×${h.seeds[seed]}` : '씨앗 없음'}</button>
        {thirsty > 0 && <span className="chip">💧 목마른 밭 {thirsty}</span>}
        {ripe > 0 && <span className="chip">🧺 수확 {ripe}</span>}
        {basket > 0 && <span className={'chip' + (basketFull(h) ? ' warn' : '')} title="창고를 지으면 더 담을 수 있어요">🧺 바구니 {basket}/{basketCap(h)}</span>}
      </div>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, slot, clock, visit]);
  const cycleSeed = () => updateSlot(s => {
    const h = homeOf(s.meta);
    const owned = (Object.keys(h.seeds) as CropId[]).filter(c => (h.seeds[c] ?? 0) > 0);
    if (!owned.length) { toast('씨앗이 없어요. 원예 할머니에게 사 오세요.'); return; }
    const cur = seedInHand(h);
    h.seed = owned[(owned.indexOf(cur!) + 1) % owned.length];
    sfx('select');
  });
  useEffect(() => {
    if ((here !== FARM && here !== GREEN) || visit) return;
    const k = (e: KeyboardEvent) => { if ((e.key === 'q' || e.key === 'Q') && !e.repeat && !actionOf(e.key.toLowerCase()) && !document.querySelector('.overlay, .town-talk, .town-menu-wrap')) cycleSeed(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [here, visit]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Why a piece can't go on tile (x, y) of `map` ('' = it can): floor pieces on free walkable ground away from where
   * people arrive (warps, the tiles round them, the taxi stand), posters on a real wall indoors. */
  const fitsAt = async (id: string, map: string, x: number, y: number, self?: Placed): Promise<string> => {
    const m = await loadWalk(map), d = DECOR[id];
    if (!d) return '없는 가구예요.';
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
    if (plotAt(x, y, map) >= 0) return '밭에는 놓을 수 없어요.';
    if (map === FARM && (Object.entries(lotsNow) as [BuildingId, [number, number]][]).some(([bid, at]) => {
      const f = doorFront(bid, at);
      return lotCells(bid, at).includes(y * FARM_W + x) || (f && f[0] === x && Math.abs(f[1] - y) <= 0);
    })) return '건물이나 건물 문 앞에는 놓을 수 없어요.';
    const p = me.current;
    if (p && p.map === map && p.x === x && p.y === y) return '서 있는 자리에는 놓을 수 없어요.';
    if ((spots[map] ?? []).some(s => s.x === x && s.y === y && !s.wander && s.id !== (self ? `decor:${self.map}:${self.x},${self.y}` : ''))) return '그 자리에는 이미 무언가 있어요.';
    return '';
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
  const weather = (key: string): Weather | null => (key === FARM ? weatherAt() : null);

  const windows = <>
    {placing && lotsNow[placing] && <BuildingPlacer id={placing} lots={lotsNow} taken={farmTaken(homeOf(clone({ home: meta.home }) as Meta).placed)} onClose={() => setPlacing(null)} onDone={at => {
      const id = placing;
      let ok = false;
      updateSlot(s => { const hh = homeOf(s.meta); ok = moveBuilding(hh, s.meta.works?.forge?.home ?? 0, id, at, farmTaken(hh.placed)); });
      setPlacing(null);
      if (ok) { sfx('confirm'); toast(`${eul(BUILDINGS[id].name)} 옮겼어요.`); } else { sfx('error'); toast('그 자리에는 지을 수 없어요.'); }
    }} />}
    {visitPick && <VisitPicker names={visitPick} onPick={n => void visitFriend(n)} onClose={() => setVisitPick(null)} />}
    {writing && <BookWrite owner={writing} onClose={() => setWriting(null)} onSend={text => { setWriting(null); void api.homeBook(writing, text).then(() => toast('방명록을 남겼어요.'), e => toast((e as Error).message)); }} />}
  </>;
  return { spots, alias, hud, windows, placeAhead, nudge, moving, setMoving, weather, visiting: !!visit, decorFree, warpFix, place: (id: BuildingId) => setPlacing(id) };
}

/** Farm furniture's tiles (buildings never cover them). */
const farmTaken = (placed: Placed[]) => new Set(placed.filter(p => p.map === FARM).map(p => p.y * FARM_W + p.x));
/** The nearest open grass to (x, y) not under a building (a farm Pokemon's spot moved off one). */
function freeNear(x: number, y: number, covered: Set<number>): [number, number] {
  for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = x + dx, ny = y + dy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) === r && buildable(nx, ny) && !covered.has(ny * FARM_W + nx)) return [nx, ny];
  }
  return [x, y];
}
/** Where the farm Pokemon rest at night in 포켓몬 오두막 (open floor of public/region/asdal/home_hut, away from the door). */
const HUT_SPOTS = [[5, 5], [7, 6], [8, 4], [4, 7], [6, 4], [10, 7]] as const;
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
