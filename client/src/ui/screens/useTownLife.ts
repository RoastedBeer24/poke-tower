// 광장의 하루 · 다우징 · 야생 출몰 (game/townLife.ts) as town spots: residents by the hour, the day's hidden items (flat,
// invisible; the follower senses them) and the wild Pokemon of this 20-minute window (talk = a 목격 도감 record).
import { hasBoss } from '../../game/legend/list';
import { useEffect, useRef, useState } from 'react';
import type { Spot, Talk } from './Town';
import { fastTravel, townFx, townFxReady, spotPos, spotReact } from './Town';
import { type WildSpot, openTiles, wetTiles, type MapJson, RESIDENTS, residentsOn, slotNow, DOWSE_MAPS, dowseSpots, dowseTaken, takeDowse, ICE_TREASURE, iceTreasureId, takeIceTreasure, lootText, wildNow, noteSighting, WILD_PLACES, wildWx, type DowseMap, type WildPlace } from '../../game/townLife';
import { today } from '../../game/tp';
import { weatherAt, seasonAt } from '../../game/home';
import { EMO } from '../../game/followerTalk';
import { koSpecies, species } from '../../game/dex';
import { clockText, DEN_AT, denCells, denNext, denNow, denWon, leftText, ZONES, type Den } from '../../game/raid/dens';
import { SECOND_RGB, TYPE_RGB } from '../scene/denLight';
import { baseOf, modeOf, raidName } from '../../game/raid/second';
import { iga, eul, ro } from '../../game/battle/josa';
import { updateSlot } from '../save';
import { currentSlot, getState } from '../store';
import { sfx, playCry } from '../audio';
import { followerSprite, loadFollowers } from '../follow';
import { canCatch, wildDone, temperNow, TEMPERS, isAlpha, alphaBeaten } from '../../game/catch';
import { startAlpha, startLegend, alphaFriends } from '../handoff';
import { exploreTune, levelUpText } from '../../game/skills';
import { mealMult, mealOn, mealType, wildShiny } from '../../game/sandwich';
import type { Meta } from '../../game/types';
import { OBSTACLE_MAPS, obstacleGfx, OBSTACLE_LINE, obstaclesOn, obstacleCleared, hiddenOut, type Obstacle , obstacleBlock} from '../../game/obstacles';
import { inSpa, SPA_MAP, SPA_WATER, SPA_EDGE, bathers, moodOf, spaEmote, spaLine } from '../../game/spa';
import { petName } from '../../game/mon';
import { NEWMAUVILLE, PLANT_FINDS, plantFindTaken, takePlantFind } from '../../game/newMauville';
import { DIVES, SEAFLOOR, SEA_FINDS, isUnderwater, landingOf, seaFindTaken, takeSeaFind } from '../../game/seaLife';
import { noteStat, statOf } from '../../game/stats';
import { mini } from '../miniFx';
import { roamersOn, isRoamId, roamerOfId, seeRoamer, roamTire } from '../../game/roam';
import { callsAt } from '../raidCalls';

const tiredNote = (meta: Meta, r: Parameters<typeof roamTire>[1]) => { const k = roamTire(meta, r); return k > 1 ? `\n\n(이전에 던진 볼로 지쳐 있다: 잡힐 확률 x${k.toFixed(2)})` : ''; };

const url = (k: string) => import.meta.env.BASE_URL + (k.includes('/') ? 'region/' : 'town/') + k + '.json';
const cache = new Map<string, [number, number][]>();
/** the water cells of each place where swimmers show themselves (townLife.ts wetTiles) */
const wetCache = new Map<string, [number, number][]>();
const LIFE_MAPS: string[] = [...WILD_PLACES];

const WILD_WHERE: Record<WildPlace, string> = {
  mauville: '광장에 놀러 왔다', 'asdal/beach': '해변에 놀러 왔다', 'asdal/underground': '발굴장에 나타났다',
  'asdal/forest': '풀숲에서 튀어나왔다', 'asdal/desert': '모래 속에서 모습을 드러냈다', 'asdal/volcano': '화산재 사이에서 나타났다',
  'asdal/swamp': '물웅덩이에서 고개를 내밀었다', 'asdal/ruins': '유적의 그늘에서 모습을 드러냈다', 'asdal/skypillar': '구름 사이에서 내려왔다', 'asdal/snowfield': '눈 더미에서 고개를 내밀었다', 'asdal/icecave': '얼음 바위 뒤에서 모습을 드러냈다',
  'asdal/island': '파도 소리와 함께 나타났다', 'asdal/moonwood': '달빛 아래 모습을 드러냈다', 'asdal/flowerhill': '꽃 사이에서 얼굴을 내밀었다',
  'asdal/seafloor': '산호 뒤에서 헤엄쳐 나왔다', 'asdal/trench': '어둠 속에서 불쑥 나타났다', 'asdal/newmauville': '기계 뒤에서 튀어나왔다',
  'asdal/crater_top': '절벽 아래 풀숲에서 나타났다', 'asdal/crater_mid': '물보라 속에서 모습을 드러냈다', 'asdal/crater_low': '수정 불빛 사이로 모습을 드러냈다',
};
/** What one reads at a den: who waits in it and how long yet, or when it opens next. */
function denTalk(z: WildPlace, open: (d: Den, code?: string) => void): Talk {
  const now = Date.now(), d = denNow(z, now), n = denNext(z, now), who = (q: Den) => `${raidName(q.sp)} ${'★'.repeat(q.stars)}${q.hard ? ' (강적)' : ''}`;
  const w = d ? null : denWon(z, now);
  if (!d) return { name: '레이드 존', text: `${w ? `빛기둥이 사그라들었다. ${iga(raidName(w.sp))} 있던 레이드는 이미 클리어되었다.` : '선돌에 새겨진 무늬가 희미하게 빛나고 있다. 지금은 조용하다.'}\n\n다음 레이드: ${clockText(n.from)} ${who(n)}` };
  playCry(d.sp);
  return { name: '레이드 존', text: `빛기둥 속에서 ${iga(raidName(d.sp))} 기다리고 있다!\n\n${who(d)}\n닫히기까지 ${leftText(d.to - now)}`, choices: [...callsAt(d.id).slice(0, 3).map(c => ({ label: `${c.name}의 레이드에 참가하기 (${c.n}/4)`, run: () => open(d, c.code) })), { label: '레이드에 도전하기', run: () => { if (denNow(z)?.id === d.id) open(d); else sfx('select'); } }, { label: '그만둔다', run: () => undefined }] };
}
/** A visitor out now (the map app, the minimap, the follower's sense). */
export type WildSeen = { id?: string; map: string; sp: string; x: number; y: number; shiny?: boolean; legend?: boolean; alpha?: boolean };
export type CatchTarget = { id: string; sp: string; shiny: boolean; place: WildPlace; w: number; alpha?: boolean; /** where on that map one stands (cells) */ at?: { x: number; y: number } | null };
export function useTownLife(say: (t: Talk) => void, openCatch: (c: CatchTarget) => void = () => undefined, here = '', openObstacle: (o: Obstacle, map: string) => void = () => undefined, openDen: (d: Den, code?: string) => void = () => undefined) {
  const [tiles, setTiles] = useState<Record<string, [number, number][]>>(() => Object.fromEntries([...cache]));
  useEffect(() => {
    for (const k of LIFE_MAPS) if (!cache.has(k)) void fetch(url(k)).then(r => r.json()).then((m: MapJson) => { cache.set(k, openTiles(m)); wetCache.set(k, wetTiles(m)); setTiles(Object.fromEntries([...cache])); }, () => undefined);
  }, []);
  const [sprites, setSprites] = useState(false);
  useEffect(() => { void loadFollowers().then(() => setSprites(true), () => undefined); }, []);
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick(n => n + 1), 30_000); return () => clearInterval(t); }, []);
  const wildRef = useRef<WildSeen[]>([]);
  // What each map showed last time, and the visitors kept on the map you are on (owner's call: nothing resets while you
  // stay; a slot only fills again once its visitor is caught / gone, with the newcomer walking in).
  const shownRef = useRef<Record<string, Map<number, WildSpot>>>({});
  const pinRef = useRef<{ map: string; by: Map<number, WildSpot> } | null>(null);
  const hiddenRef = useRef<{ map: string; x: number; y: number; id: string }[]>([]);
  const foundRef = useRef<{ map: string; x: number; y: number }[]>([]);
  const sense = useRef((at: { map: string; x: number; y: number }): number | null => {
    let best = Infinity;
    for (const h of hiddenRef.current) if (h.map === at.map) best = Math.min(best, Math.abs(h.x - at.x) + Math.abs(h.y - at.y));
    const k = mealMult(currentSlot().meta, 'dowse');   // 탐색 파워 (game/sandwich.ts): twice as far
    return best <= 2 * k ? EMO.surprise : best <= 6 * k ? EMO.curious : null;
  }).current;
  // 화산 온천: ripples round whoever is in it, a balloon now and then (the steam: Town, the map's `steam`)
  useEffect(() => {
    if (here !== SPA_MAP || getState().settings.lowFx) return;
    townFxReady(['spa_ripple']);
    let n = 0;
    const t = setInterval(() => {
      if (document.hidden || document.querySelector('.overlay')) return;
      n++;
      const bs = bathers(currentSlot().meta), b = bs[n % Math.max(1, bs.length)];
      if (!b) return;
      const at = spotPos(`spa:${b.mon.uid}`);
      if (at && moodOf(b.mon.species) !== 'feet') townFx(SPA_MAP, at.x, at.y, 'spa_ripple', 0, 0.3, { who: `spa:${b.mon.uid}` });
      if (n % 4 === 0) spotReact(`spa:${b.mon.uid}`, spaEmote(b.mon.species), moodOf(b.mon.species) === 'dizzy' ? 'spin' : 'hop');
    }, 1500);
    return () => clearInterval(t);
  }, [here]);
  /** The spots, built inside the town's world (blocked = fixed people / signs per map, the same on every device). */
  const build = (meta: Meta, fixed: (map: string) => Set<string>): Record<string, Spot[]> => {
    // the ice cave's treasure tile stays clear of finds and visitors
    const blocked = (map: string) => { const s = fixed(map); if (map in DEN_AT) for (const [x, y] of denCells(map as WildPlace, 1)) s.add(`${x},${y}`); if (map === ICE_TREASURE.map) s.add(`${ICE_TREASURE.x},${ICE_TREASURE.y}`); for (const f of SEA_FINDS) if (f.map === map) s.add(`${f.x},${f.y}`); for (const f of PLANT_FINDS) if (map === NEWMAUVILLE) s.add(`${f.x},${f.y}`); for (const d of map === SEAFLOOR ? DIVES : []) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s.add(`${d.light[0] + i},${d.light[1] + j}`); return s; };
  const day = today(), now = Date.now(), wxDay = weatherAt(), wet = wxDay === 'rain' || wxDay === 'snow';
  const slot = slotNow();
  const spots: Record<string, Spot[]> = {};
  const add = (map: string, s: Spot) => { (spots[map] ??= []).push(s); };

  // 레이드 존 (game/raid/dens.ts): the ring of stones, lit while a raid is open there
  for (const z of ZONES) {
    const [dx, dy, look] = DEN_AT[z], d = denNow(z, now), talk = (): Talk => denTalk(z, openDen);
    add(z, { id: `den:${z}`, kind: 'npc', x: dx, y: dy, gfx: 'none', prefab: `den_${look}`, flat: true, face: 'down', hint: 'none', talk, ...(d ? { den: { sp: baseOf(d.sp), form: d.sp, rgb: SECOND_RGB[modeOf(d.sp) ?? ''] ?? TYPE_RGB[species(d.sp).types[0]!] ?? TYPE_RGB.Normal!, ...(modeOf(d.sp) ? { mode: modeOf(d.sp)! } : {}), ...(d.hard ? { hard: true } : {}) } } : {}) });
    for (const [x, y] of denCells(z)) add(z, { id: `den:${z}:${x}-${y}`, kind: 'npc', x, y, gfx: 'none', face: 'down', hint: y === dy ? 'check' : 'none', talk });
  }
  // Residents (광장의 하루)
  for (const map of new Set(RESIDENTS.flatMap(r => Object.values(r.at).map(s => s!.map)))) {
    for (const st of residentsOn(map, slot, wet)) add(map, { id: st.r.id, kind: 'npc', x: st.x, y: st.y, gfx: st.r.gfx, face: st.face, wander: st.wander, talk: (): Talk => ({ name: st.r.name, text: st.line, gfx: st.r.gfx }) });
  }
  // 화산 온천 (game/spa.ts): the bathers, in the water or dipping their feet at its edge
  for (const b of bathers(meta)) {
    const mood = moodOf(b.mon.species), [x, y] = (mood === 'feet' ? SPA_EDGE : SPA_WATER)[b.slot]!;
    if (!followerSprite(b.mon.species)) continue;
    add(SPA_MAP, { id: `spa:${b.mon.uid}`, kind: 'mon', x, y, species: b.mon.species, shiny: b.mon.shiny, face: 'down', shallow: true, ...(mood === 'feet' ? {} : { habitat: 'sea' as const }), ...(mood === 'swim' ? { wander: 3, on: (cx: number, cy: number) => inSpa(cx, cy) } : {}),
      talk: (): Talk => { playCry(b.mon.species); return { name: petName(b.mon), text: spaLine(b.mon.species) }; } });
  }

  // Hidden items (다우징): from the map's open tiles minus fixed people / signs, the same on every device.
  const hidden: { map: string; x: number; y: number; id: string }[] = [];
  const found: { map: string; x: number; y: number }[] = [];
  for (const map of DOWSE_MAPS) {
    const t = tiles[map];
    if (!t) continue;
    const no = blocked(map);
    for (const d of dowseSpots(day, map as DowseMap, t.filter(([x, y]) => !no.has(`${x},${y}`)))) {
      if (dowseTaken(meta, d.id)) { found.push({ map, x: d.x, y: d.y }); continue; }
      hidden.push({ map, ...d });
      add(map, { id: `dowse:${d.id}`, kind: 'npc', x: d.x, y: d.y, gfx: 'none', flat: true, hint: 'none', talk: (): Talk => {
        let loot: ReturnType<typeof takeDowse> = null;
        updateSlot(s => { loot = takeDowse(s.meta, d.id); });
        if (!loot) return { name: '', text: '이미 누군가 파 간 자리 같다.' };
        sfx('buy');
        townFx(map, d.x, d.y, 'dig_find');
        const lv = (loot as { lvUp?: number }).lvUp;
        return { name: '', text: `발밑의 ${isUnderwater(map) ? '모래' : '흙'}${isUnderwater(map) ? '가' : '이'} 살짝 부풀어 있다… 파 보니 무언가 묻혀 있었다!\n\n${eul(lootText(loot))} 찾았다!${lv ? `\n\n${levelUpText('explorer', lv)}` : ''}` };
      } });
    }
  }
  // 얼음 동굴: the day's treasure on the deep platform, past the sliding puzzle
  if (!dowseTaken(meta, iceTreasureId(day))) add(ICE_TREASURE.map, { id: 'icedeep', kind: 'npc', x: ICE_TREASURE.x, y: ICE_TREASURE.y, gfx: 'item_ball', hint: 'check', talk: (): Talk => {
    let loot: ReturnType<typeof takeIceTreasure> = null;
    updateSlot(s => { loot = takeIceTreasure(s.meta, day); });
    if (!loot) return { name: '', text: '오늘은 이미 챙겼다. 내일 다시 오면 또 무언가가 있을 것 같다.' };
    sfx('buy');
    townFx(ICE_TREASURE.map, ICE_TREASURE.x, ICE_TREASURE.y, 'dig_find');
    const lv = (loot as { lvUp?: number }).lvUp;
    return { name: '', text: `얼음 동굴 가장 깊은 곳에서 반짝이던 것을 주웠다!\n\n${eul(lootText(loot))} 얻었다!${lv ? `\n\n${levelUpText('explorer', lv)}` : ''}` };
  } });
  // 해저: the way down from the shore, the light that leads back up, and the day's finds (game/seaLife.ts)
  for (const dv of DIVES) {
    for (const { x, y, to } of dv.edge) add(dv.map, { id: `dive:${dv.map}:${x}`, kind: 'npc', x, y, gfx: 'none', flat: true, hint: 'check', talk: (): Talk => ({ name: '', text: '이곳만 물빛이 유난히 짙다. 바닥이 보이지 않을 만큼 깊은 것 같다.' + (statOf(currentSlot().meta, 'dive') ? '' : '\n\n(물속에서도 숨은 차지 않는다. 화살표가 흐르는 해류에 들어서면 떠밀려 가고, 빛이 내려오는 곳에서 다시 올라올 수 있다.)') + '\n\n잠수할까?', choices: [
      { label: '잠수한다', run: () => {
        mini.sound('splash'); townFx(dv.map, to[0], to[1], 'sea_dive', 0, 0.6);
        updateSlot(s => noteStat(s.meta, 'dive'));
        window.setTimeout(() => fastTravel(SEAFLOOR, landingOf(dv)), 550);
      } }, { label: '그만둔다', run: () => undefined }] }) });
    const [lx, ly] = dv.light, up = dv.map === 'asdal/beach' ? '물빛 해변' : '외딴 섬';
    add(SEAFLOOR, { id: `surface:${dv.map}`, kind: 'npc', x: lx, y: ly, gfx: 'none', flat: true, hint: 'check', talk: (): Talk => ({ name: '', text: `수면에서 밝은 빛이 내려온다. 위쪽은 ${up}인 것 같다.\n\n물 위로 올라갈까?`, choices: [
      { label: `${ro(up)} 올라간다`, run: () => { mini.sound('splash'); fastTravel(dv.map, dv.shore); } }, { label: '그만둔다', run: () => undefined }] }) });
  }
  for (const f of SEA_FINDS) if (!seaFindTaken(meta, f.id, day)) add(f.map, { id: `sea:${f.id}`, kind: 'npc', x: f.x, y: f.y, gfx: 'item_ball', hint: 'check', talk: (): Talk => {
    let loot: ReturnType<typeof takeSeaFind> = null;
    updateSlot(s => { loot = takeSeaFind(s.meta, f.id, day); });
    if (!loot) return { name: '', text: '오늘은 이미 챙겼다. 내일이면 물살이 또 무언가를 실어 올 것 같다.' };
    sfx('buy');
    townFx(f.map, f.x, f.y, 'dig_find');
    const lv = (loot as { lvUp?: number }).lvUp;
    return { name: '', text: `${f.line}\n\n${eul(lootText(loot))} 얻었다!${lv ? `\n\n${levelUpText('explorer', lv)}` : ''}` };
  } });
  // 뉴보라 발전소 (game/newMauville.ts): the day's finds behind the beams
  for (const f of PLANT_FINDS) if (!plantFindTaken(meta, f.id, day)) add(NEWMAUVILLE, { id: `plant:${f.id}`, kind: 'npc', x: f.x, y: f.y, gfx: 'item_ball', hint: 'check', talk: (): Talk => {
    let loot: ReturnType<typeof takePlantFind> = null;
    updateSlot(s => { loot = takePlantFind(s.meta, f.id, day); });
    if (!loot) return { name: '', text: '오늘은 이미 챙겼다. 내일이면 또 쓸 만한 부품이 나올 것 같다.' };
    sfx('buy');
    townFx(NEWMAUVILLE, f.x, f.y, 'dig_find');
    const lv = (loot as { lvUp?: number }).lvUp;
    return { name: '', text: `${f.line}\n\n${eul(lootText(loot))} 얻었다!${lv ? `\n\n${levelUpText('explorer', lv)}` : ''}` };
  } });
  hiddenRef.current = hidden;
  foundRef.current = found;

  // 필드 장애물 (game/obstacles.ts): the day's rocks / boulders / bushes; cleared ones may have let a Pokemon out
  for (const map of Object.keys(OBSTACLE_MAPS)) {
    const t = tiles[map];
    if (!t) continue;
    const no = blocked(map);
    for (const h of [...hidden, ...found]) if (h.map === map) no.add(`${h.x},${h.y}`);   // every dowse spot of the day, dug or not: the obstacles never move
    for (const o of obstaclesOn(map, t.filter(([x, y]) => !no.has(`${x},${y}`)), day)) {
      if (!obstacleCleared(meta, o.id)) {
        add(map, { id: `obs:${o.id}`, kind: 'npc', x: o.x, y: o.y, gfx: obstacleGfx(o.kind, map, seasonAt() === 'winter'), face: 'down', hint: 'check', talk: (): Talk => { const why = obstacleBlock(meta, o.kind); return why ? { name: '', text: `${OBSTACLE_LINE[o.kind]}\n\n${why}` } : { name: '', text: OBSTACLE_LINE[o.kind], choices: [{ label: '치워 보기', run: () => openObstacle(o, map) }, { label: '그만두기', run: () => undefined }] }; } });
        continue;
      }
      const sp = hiddenOut(meta, o, map, now), id = `obsmon:${o.id}`;
      if (!sp || wildDone(meta, id) || !followerSprite(sp)) continue;
      const w = Math.floor(now / 60_000), name = koSpecies(sp), place = map as WildPlace;
      add(map, { id, kind: 'mon', x: o.x, y: o.y, species: sp, wander: 2, talk: (): Talk => {
        playCry(sp);
        return { name: '', text: `${iga(name)} 장애물 뒤에 숨어 있었다! 이쪽을 경계하며 살피고 있다.`, choices: [
          { label: '사진 찍기', run: () => { let r: ReturnType<typeof noteSighting> = { first: false, counted: false, firstShiny: false }; updateSlot(s => { r = noteSighting(s.meta, sp, w); }); sfx(r.first ? 'confirm' : 'select'); townFx(place, o.x, o.y, 'sign'); say({ name: '', text: r.first ? `찰칵! ${name}의 모습을 목격 도감에 처음으로 기록했다!` : `찰칵! ${name}의 사진을 찍었다.` }); } },
          ...(canCatch(sp) ? [{ label: '포획하기', run: () => openCatch({ id, sp, shiny: false, place, w }) }] : []),
          { label: '그냥 둔다', run: () => undefined },
        ] };
      } });
    }
  }

  // Wild Pokemon (야생 출몰)
  const tune = exploreTune(meta);
  const salt = meta.wildSalt ?? 0;
  wildRef.current = [];
  const shownNow: Record<string, Map<number, WildSpot>> = {};
  for (const place of WILD_PLACES) {
    const t = tiles[place];
    if (!t) continue;
    const no = blocked(place);
    const fresh = wildNow(place, now, wildWx(place, now), t.filter(([x, y]) => !no.has(`${x},${y}`)), wildShiny(meta, now), mealOn(meta, 'encounter', now) ? 1 : 0, mealType(meta, now), salt, (wetCache.get(place) ?? []).filter(([x, y]) => !no.has(`${x},${y}`)))
      .filter(m => followerSprite(m.sp) && !wildDone(meta, m.id));
    let list = fresh;
    if (place === here) {
      // on this map: keep every visitor already shown (from when you came in), fill only empty slots with newcomers
      const pin = pinRef.current?.map === here ? pinRef.current.by : shownRef.current[here] ?? new Map<number, WildSpot>();
      const by = new Map<number, WildSpot>();
      for (const [k, v] of pin) if (!wildDone(meta, v.id)) by.set(k, v);
      for (const f of fresh) if (!by.has(f.slot) && ![...by.values()].some(v => v.sp === f.sp)) {
        by.set(f.slot, f);
        if (pinRef.current?.map === here) window.setTimeout(() => townFx(place, f.x, f.y, f.shiny || f.legend ? 'shiny' : 'sign'), 0);   // a newcomer walks in
      }
      pinRef.current = { map: here, by };
      list = [...by.values()];
    }
    shownNow[place] = new Map(list.map(m => [m.slot, m]));
    // 배회 전설 (game/roam.ts): one of this player's roamers stopping here now
    const open = t.filter(([x, y]) => !no.has(`${x},${y}`));
    for (const r of roamersOn(meta, place, now, open.length)) {
      if (wildDone(meta, r.id)) continue;
      const [x, y] = open[r.tile]!;
      list.push({ id: r.id, sp: r.sp, x, y, shiny: r.shiny, legend: true, slot: -1 - list.length, w: r.w });
    }
    for (const m of list) {
      const w = m.w;
      const name = koSpecies(m.sp);
      const where = WILD_WHERE[place];
      // its mood (game/catch.ts TEMPERS): a sleeper stays put, a timid one keeps away, curious / fierce ones come closer
      const mood = temperNow(meta, m.id, w);
      const temper = mood === 'sleepy' ? 'sleep' as const : mood === 'timid' ? 'shy' as const : mood === 'calm' ? undefined : 'bold' as const;
      // the 우두머리 meal counts as it was when this visitor came (eating one later, or it running out, changes no one already here)
      const alpha = isAlpha(m.id, m.sp, place, tune.alpha * mealMult(meta, 'alpha', Math.min(now, w * 60_000)));
      wildRef.current.push({ id: m.id, map: place, sp: m.sp, x: m.x, y: m.y, shiny: m.shiny, legend: m.legend, alpha });
      add(place, { id: m.id, kind: 'mon', x: m.x, y: m.y, species: m.sp, shiny: m.shiny, wander: isRoamId(m.id) ? 6 : m.legend ? 1 : 3, ...(m.sea ? { habitat: 'sea' as const } : {}), ...(temper ? { temper } : {}), ...(alpha ? { big: true } : {}), talk: (): Talk => {
        playCry(m.sp);
        const look = (m.shiny ? '\n\n몸 빛깔이 보통과 다르다… 반짝반짝 빛나고 있다!' : '') + (TEMPERS[mood].line ? `\n\n${TEMPERS[mood].line}` : '');
        const roam = isRoamId(m.id);
        if (roam) updateSlot(s => seeRoamer(s.meta, roamerOfId(m.id), place));
        const boss = hasBoss(m.sp), text = roam
          ? `${iga(name)} 바람처럼 나타났다!${look}\n\n이곳저곳을 떠도는 전설의 포켓몬이다. ${boss ? (alphaBeaten(meta, m.id, w) ? '보스전에서 지쳐 숨을 고르고 있다. 지금이라면 잡을 수 있다!' : '머무는 시간은 짧지만, 도전을 받으면 끝까지 상대해 준다. 보스전에서 이겨야 잡을 수 있을 것 같다.') : `볼에서 나와도 도망치지는 않지만 머무는 시간이 짧다. 던질 때마다 조금씩 지쳐 간다.${tiredNote(meta, roamerOfId(m.id))}`}`
          : boss
          ? `${alpha ? '우두머리 ' : ''}${iga(name)} 모습을 드러냈다!${look}\n\n${alphaBeaten(meta, m.id, w) ? '보스전에서 지쳐 숨을 고르고 있다. 지금이라면 잡을 수 있다!' : '엄청난 힘이 주변을 뒤흔들고 있다. 보스전에서 이겨야 잡을 수 있을 것 같다.'}`
          : alpha
          ? `우두머리 ${iga(name)} 붉게 빛나는 눈으로 이쪽을 노려보고 있다!${look}\n\n${alphaBeaten(meta, m.id, w) ? '배틀에서 지쳐 숨을 고르고 있다. 지금이라면 잡을 수 있다!' : '배틀에서 이겨야 잡을 수 있을 것 같다.'}`
          : m.legend
          ? `전설의 포켓몬 ${iga(name)} 모습을 드러냈다!\n\n가만히 이쪽을 바라보고 있다. 곧 사라져 버릴 것 같다…${look}`
          : `야생 ${iga(name)} ${where}!${look}\n\n가만히 바라보고 있으니 이쪽을 신기한 듯 쳐다본다.`;
        return { name: '', text, choices: [
          { label: '사진 찍기', run: () => {
            let r: ReturnType<typeof noteSighting> = { first: false, counted: false, firstShiny: false };
            updateSlot(s => { r = noteSighting(s.meta, m.sp, w, undefined, m.shiny); });
            sfx(r.first || r.firstShiny ? 'confirm' : 'select');
            townFx(place, m.x, m.y, m.shiny || m.legend ? 'shiny' : 'sign');
            const extra = r.firstShiny ? ' 빛나는 모습(이로치)도 함께 기록했다!' : '';
            say({ name: '', text: `${r.first ? `찰칵! ${name}의 모습을 목격 도감에 처음으로 기록했다!${extra}` : r.counted ? `찰칵! ${name}의 사진을 한 장 더 찍었다.${extra}` : `${name}의 사진은 방금 찍었다. 잠시 뒤 다른 포켓몬이 올지도 모른다.`}${r.lvUp ? `\n\n${levelUpText('explorer', r.lvUp)}` : ''}` });
          } },
          // with a friend on this map: two each in a doubles battle against a stronger 우두머리 (and one of its herd)
          ...(alpha && !boss && !alphaBeaten(meta, m.id, w) && alphaFriends.list(place).length ? [{ label: '친구와 함께 배틀하기', run: () => {
            const t: CatchTarget = { id: m.id, sp: m.sp, shiny: m.shiny, place, w, alpha: true }, list = alphaFriends.list(place);
            if (list.length === 1) { alphaFriends.ask(list[0], t); return; }
            say({ name: '', text: '누구와 함께 맞설까?', choices: [...list.slice(0, 5).map(v => ({ label: v.name, run: () => alphaFriends.ask(v, t) })), { label: '그만둔다', run: () => undefined }] });
          } }] : []),
          ...(boss && !alphaBeaten(meta, m.id, w) ? [{ label: '도전하기 (보스전)', run: () => startLegend(m.sp, { id: m.id, sp: m.sp, shiny: m.shiny, place, w, ...(alpha ? { alpha: true } : {}) }) }]
            : alpha && !alphaBeaten(meta, m.id, w) ? [{ label: '배틀하기', run: () => startAlpha({ id: m.id, sp: m.sp, shiny: m.shiny, place, w, alpha: true }) }]
            : canCatch(m.sp, m.shiny) ? [{ label: '포획하기', run: () => openCatch({ id: m.id, sp: m.sp, shiny: m.shiny, place, w, ...(alpha ? { alpha: true } : {}) }) }] : []),
          { label: '그냥 둔다', run: () => undefined },
        ] };
      } });
    }
  }
  if (pinRef.current && pinRef.current.map !== here) pinRef.current = null;
  shownRef.current = shownNow;
  return spots;
  };
  return { build, sense, hidden: () => hiddenRef.current, found: (map: string) => foundRef.current.filter(f => f.map === map), wild: () => wildRef.current, key: `${tick}:${Object.keys(tiles).length}:${sprites}:${here}` };
}
