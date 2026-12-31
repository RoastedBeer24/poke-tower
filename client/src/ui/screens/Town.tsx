// The lobby as a small town (Mauville City from Emerald) with its buildings. One canvas draws the
// ground, the characters (sorted by depth), then roofs and tree tops. Input: a fixed joystick and
// Switch-style XYAB on touch screens, the keyboard, a gamepad, or tapping where to walk.
import homeSkins from '../../data/homeskins.json';
import prefabMarks from '../../data/prefabs.json';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx, playCry } from '../audio';
import { iga } from '../../game/battle/josa';
import { getState, setState, toast } from '../store';
import { pressBack } from '../keys';
import { Dialogue, TownMenu, Controls, touchPad, useEditPad, focusMove, type Btn, type Talk, type MenuItem } from './TownUI';
import { followerSprite, type FollowerSprite } from '../follow';
import { heldUp, kindOf, layersOf, modelOf, monId, type Model } from '../scene/mon3d';
import { BACK as MELT, OUT, ballStep, guide, hop, move, newBody, onTrail, partner, wild, type Body, type Env, type InBall } from '../scene/monBody';
import { drawAir } from '../scene/life';
import { drawDen } from '../scene/denLight';
import { drawNight } from '../scene/nightLife';
import { AMBIENT } from '../../game/ambient';
/** Field weather the engine can draw (pokeemerald's field effects, tools/town/weather.py). */
export type Weather = 'rain' | 'fog' | 'snow' | 'sand' | 'heat' | 'aurora';
import { actionOf, keyFor, keyName, keyOf, type KeyAction } from '../keymap';
import { Sprite } from '../components/Sprite';
import { footstep } from '../footsteps';
import { skyTint, skyCss } from '../../game/daylight';
import { mini } from '../miniFx';
import { drawSeaAbove, drawSeaBelow, clearSea, seaLights } from '../seaFx';
import { fxPlaceOf, fxFoot, type FxPlace } from '../fxPlace';
import { FLOW_DIR, SEAFLOOR, TRENCH } from '../../game/seaLife';
import type { FxLayer } from '../fxKit';
import { Scene3, TILT, loadScene, sceneIsOf, sceneNow, setTilt, variantName, type SceneData } from '../scene/scene3';
import { HD_FPS, HD_LEVEL, HD_TILT, dimSky, hdSky } from '../scene/hdSky';
import { GFX_KO, findGpu, gfxLevel, lowerGfx, slowFps, tooSoon } from '../gfx';
import { FARM_MAP } from '../../game/farm/map';
import { BigMap, BIGMAP_W, BIGMAP_H } from '../components/BigMap';
import { lifeOf, keepOff, type SpotLife } from '../../game/townActs';
import { findPath, levelOf, pickSpan, spanAt as bridgeAt, spanStep as bridgeStep, underNow, type Span } from '../../game/spans';

export type { Talk, MenuItem } from './TownUI';
export { touchPad, editPad } from './TownUI';
export type Dir = 'down' | 'up' | 'left' | 'right';
/** Something you can talk to, in map coordinates (without the map's padding). */
export interface Spot {
  id: string;
  kind: 'npc' | 'sign' | 'mon';
  x: number;
  y: number;
  gfx?: string; // overworld sprite id (npc) or icon url (mon)
  face?: Dir;
  wander?: number;
  label?: string;
  talk: () => Talk;
  /** Wild Pokemon in the grass: drawn with its walking sprite, stays on grass, and touching it starts a battle. */
  species?: string;
  shiny?: boolean;
  /** Where a wild one roams (grass cells, or deep water for ones you meet surfing); big = a strong one, drawn larger. */
  habitat?: 'grass' | 'sea';
  /** it stands still on the ground, its wings folded (the taxi's Corviknight: a follower sprite's two frames are a wing beat) */
  still?: boolean;
  /** a swimmer that keeps a cell away from the banks (the farm pond: at the edge it stood out over the grass) */
  mid?: boolean;
  /** in shallow water (the hot spring): more of it stays above the waterline; without `habitat` = only its feet are in */
  shallow?: boolean;
  big?: boolean;
  /** How a wild one behaves (N11): shy ones keep away, bold ones come at you, sleeping ones stay put. */
  temper?: 'shy' | 'bold' | 'sleep';
  onTouch?: () => void;
  /** Trainers: they spot you within `sight` tiles in the way they face, walk up and call `onSight`. */
  sight?: number;
  onSight?: () => void;
  /** The icon over it when you face it: 'check' ("?": signs, items, trees, rocks), 'talk' (an A bubble), 'none'. Default by kind. */
  hint?: 'talk' | 'check' | 'none';
  /** Lies on the ground (a crop, a plot of soil): walked over, drawn under everyone. */
  flat?: boolean;
  /** Drawn mirrored left-right (마이 하우스 furniture turned with 「좌우 반전」). */
  mirror?: boolean;
  /** Tilled soil under it (마이 하우스 plots): drawn on the ground before anyone, joined to its soil neighbours. */
  soil?: 'dry' | 'wet';
  /** A building of its own drawing (tools/pixtown/prefabs: public/scenes/prefab_<key>.bin) that a tilted map stands here as the solids it is, in place of
   *  the spot's sprite: the spot is on the middle column of its lot's south row (ui/farm/useFarm.tsx). The flat town keeps the sprite. */
  prefab?: string;
  /** 레이드 존 with a raid open (ui/scene/denLight.ts): its pillar of light and the shape of whoever waits in it. */
  den?: { sp: string; form?: string; rgb: string; hard?: boolean; mode?: 'mega' | 'gmax' };
  /** Where it walks when it is sent somewhere (마이 하우스's workers: over field cells the player can't enter, through each other); such a one shuts no way. */
  on?: (x: number, y: number) => boolean;
  /** Drawn as if it stood this many tiles further south (an awning over the vendor beneath it); no shadow. */
  z?: number;
  /** Moved from its tile for the eye only (the tilted world): px east, px up (a vendor on the stall's step). */
  off?: [number, number];
  /** A: act at once (a console's window) instead of talking; return a Talk to show one anyway. */
  use?: () => Talk | void;
}
/** `home` = on the home maps, whose home it is (every home shares the same map keys: visitorHere). */
export interface Visitor { id: string; name: string; map: string; x: number; y: number; dir: Dir; look: string; home?: string; /** on a cell of a bridge with ground under it: below it or on it (undefined = their page doesn't say) */ low?: boolean }
export interface TownPos { map: string; x: number; y: number; dir: Dir; /** set only on a bridge's cells (game/spans.ts): under it, or on it */ low?: boolean }
/** Follower Pokemon: a walking sprite sheet (preferred) or a still icon. */
export interface Follower {
  icon?: string; shiny?: boolean; sheet?: FollowerSprite; species?: string; name?: string;
  /** Talking to it (HGSS, game/followerTalk.ts): its line and the emote balloon (EMOTIONS index) shown over it. */
  talk?: (byWater?: boolean) => { text: string; emotion: number };
  /** A balloon it shows on its own now and then while you walk (EMOTIONS index), or null. */
  idle?: () => number | null;
  /** It comes to the water's edge (the plaza's pond): the balloon it shows, and whether it dabbles in it. */
  water?: () => { e: number; play?: boolean };
}

interface MapData {
  /** wheels turning on what stands there: the middle (map px) of a picture strip of n frames of w x w, z px up, ms a frame */ wheels?: { pic: string; n: number; w: number; x: number; y: number; z: number; ms: number }[];
  w: number; h: number; pad: number; outdoor?: boolean; /** a dim place (a cave, a ruin): how dark it is, 0-1; its fires, lamps and crystals glow as outdoor lights do at night */ gloom?: number; /** drawn by ui/scene/scene3.ts (public/scenes): the mark of its file */ scene?: string; /** the same room drawn once a wallpaper (마이 하우스: 'w<i>' → the mark of public/scenes/<key>_w<i>.bin) */ variants?: Record<string, string>; /** how many floors lie ready to be laid over its own (region/asdal/skins/<room>_f<i>.png) */ floors?: number; /** <key>_border.png: the 2x2 blocks the game repeats round the map */ border?: boolean; spawn?: { x: number; y: number }; name?: string; grass?: string[]; /** where wild Pokemon roam when it isn't the grass (a desert's sand) */ roam?: string[]; water?: string[]; surf?: string[]; /** water by the bank that people wade into (tools/pixtown/land.mjs; never in `walk`: nothing is put there) */ shallow?: string[]; /** a bridge over ground you can walk on too: you are on it or under it by the way you came in (`low` = the cells open below, z = the ground's height there) */ spans?: Span[]; /** ice floor (Shoal Cave's): a step onto it slides on until something stops you */ ice?: string[]; /** sea currents (해저): '<' '>' '^' 'v' = where a cell carries you */ flow?: string[]; /** cells nobody wanders onto */ keep?: string[]; /** a hot spring's steam puffs: px, px, phase */ steam?: [number, number, number][]; /** under water: everyone floats */ under?: boolean; walk: string[];
  warps: { x: number; y: number; to: string; id: number; dir?: Dir }[]; signs: { x: number; y: number }[];
  /** From the tile behaviours (tools/town/doors.py): animated doors (frames in <key>_doors.png), ledges you hop down one way, PCs, escalators. */
  doors?: { x: number; y: number; i: number; slide?: boolean }[]; ledges?: [number, number, Dir][]; pcs?: [number, number][]; escalators?: [number, number][];
}
/** How long walking on into a wanderer takes before you swap places with it. */
const PUSH_MS = 450;
const BACK: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
interface Actor { /** how tall its 3D body stood in the last picture (map px over its foot line) and when that was */ tall?: { h: number; at: number }; /** (the 3D trial) its body and what kind of one it is */ bd?: Body; /** the same for one that is moved by the town, not by itself */ bs?: Body; bk?: import('../scene/monBody').Kind; /** under a bridge (map `spans`), at the end of the step being taken */ low?: boolean; /** and where that step began */ was?: boolean; x: number; y: number; fx: number; fy: number; dir: Dir; step: number; t: number; dur: number; moving: boolean; stoppedAt?: number; running?: boolean; jump?: boolean; /** sliding over ice: the standing pose, no input */ slide?: boolean; home: { x: number; y: number }; spot?: Spot; visitor?: Visitor; nextWander: number; /** what it does by itself (game/townActs.ts): null = nothing */ ld?: SpotLife | null; /** where it is in that: the stop it is at, when it goes on / glances / plays tag next, when it last looked at you, the way it faces while it stays */ lf?: { i: number; next: number; look: number; seen: number; face: Dir; tag: number } }
type Arrive = { x: number; y: number; dir: Dir; door?: boolean; low?: boolean };
const DOOR_FRAME_MS = 70;

const TILE = 16;
const WALK_MS = 200;
const RUN_MS = 110;
const SLIDE_MS = 120; // a tile of sliding over ice
const TURN_MS = 110; // a tap shorter than this only turns the player

const BASE = import.meta.env.BASE_URL + 'town/';
const DIRS: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
/** which way a body faces for a direction, and back (scene/monBody.ts) */
const HEADING: Record<Dir, number> = { down: 0, left: Math.PI / 2, up: Math.PI, right: -Math.PI / 2 }, dirOf = (h: number): Dir => (Math.abs(h) < Math.PI / 4 ? 'down' : Math.abs(h) > Math.PI * 0.75 ? 'up' : h > 0 ? 'left' : 'right');
const FRAME: Record<Dir, number> = { down: 0, up: 1, left: 2, right: 2 };
const WALK: Record<Dir, [number, number]> = { down: [3, 4], up: [5, 6], left: [7, 8], right: [7, 8] };
/** The protagonists' sheets (tools/town/hero.py): rows down/left/up/right x (stand, walk 1-2, run 1-3), 32x32 cells. */
const HERO_ROW: Record<Dir, number> = { down: 0, left: 1, up: 2, right: 3 };
/** pokeemerald map ids -> our map keys. Warps to anything else are walls (e.g. the escalator upstairs). */
export const MAP_KEY: Record<string, string> = {
  MAP_MAUVILLE_CITY: 'mauville', MAP_MAUVILLE_CITY_MART: 'mart',
  MAP_MAUVILLE_CITY_GAME_CORNER: 'corner', MAP_MAUVILLE_CITY_HOUSE1: 'house1', MAP_MAUVILLE_CITY_BIKE_SHOP: 'bikeshop',
  MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY: 'towerlobby',
};
const MAP_VALUES = new Set(Object.values(MAP_KEY));
/** Region maps (아스달) have keys like "asdal/solmoe" and live in public/region; their warps name the key itself. */
const isRegionKey = (k: string) => k.includes('/');
// 마이 하우스 floors and wallpapers (개선안 19, tools/region/homeskins.py): the room's own floor / wall colours swapped
// pixel for pixel with a real Emerald texture (data/homeskins.json says which colours and cells; the floor's shadow
// cells stay darker). Built once per room and choice, from the loaded below layer.
export interface RoomSkin { floor?: number; wall?: number }
const skinCache = new Map<string, HTMLCanvasElement>();
const rgbKey = (h: string) => parseInt(h.slice(1), 16);
export function skinnedBelow(key: string, below: HTMLImageElement, sk: RoomSkin | null | undefined): CanvasImageSource {
  const room = (homeSkins.rooms as Record<string, { w: number; floor: string[]; floorCells: number[]; shadeCells: number[]; wallTop: string[]; wallLow: string[]; topCells: number[]; lowCells: number[] }>)[key];
  if (!sk || !room || (sk.floor === undefined && sk.wall === undefined) || !below.complete || !below.naturalWidth) return below;
  const sheet = img(import.meta.env.BASE_URL + 'region/asdal/home_skins.png');
  if (!sheet.complete || !sheet.naturalWidth) return below;
  const ck = `${key}:${sk.floor ?? '-'}:${sk.wall ?? '-'}`;
  const hit = skinCache.get(ck);
  if (hit) return hit;
  const W = below.naturalWidth, H = below.naturalHeight;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!; g.drawImage(below, 0, 0);
  const d = g.getImageData(0, 0, W, H), px = d.data;
  const sc = document.createElement('canvas'); sc.width = sheet.naturalWidth; sc.height = sheet.naturalHeight;
  const sg = sc.getContext('2d')!; sg.drawImage(sheet, 0, 0);
  const tex = sg.getImageData(0, 0, sc.width, sc.height).data, TW = sc.width;
  const floor = new Set(room.floor.map(rgbKey)), top = new Set(room.wallTop.map(rgbKey)), low = new Set(room.wallLow.map(rgbKey));
  // each cell's role: 1 floor, 2 shaded floor, 3 wall (upper row), 4 wall (lower row)
  const role = new Map<number, number>();
  for (const c of room.floorCells) role.set(c, 1);
  for (const c of room.shadeCells) role.set(c, 2);
  for (const c of room.topCells) role.set(c, 3);
  for (const c of room.lowCells) role.set(c, 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, r = role.get((y >> 4) * room.w + (x >> 4));
    if (!r || !px[o + 3]) continue;
    const c = (px[o] << 16) | (px[o + 1] << 8) | px[o + 2];
    let t = -1;
    if (r <= 2 && sk.floor !== undefined && floor.has(c)) t = ((y & 15) * TW + sk.floor * 16 + (x & 15)) * 4;
    else if (r === 3 && sk.wall !== undefined && top.has(c)) t = ((16 + (y & 15)) * TW + sk.wall * 16 + (x & 15)) * 4;
    else if (r === 4 && sk.wall !== undefined && low.has(c)) t = ((32 + (y & 15)) * TW + sk.wall * 16 + (x & 15)) * 4;
    const k = r === 2 ? 0.8 : 1;
    if (t >= 0 && tex[t + 3]) { px[o] = tex[t] * k; px[o + 1] = tex[t + 1] * k; px[o + 2] = tex[t + 2] * k; }
  }
  g.putImageData(d, 0, 0);
  skinCache.set(ck, cv);
  return cv;
}
const mapUrl = (key: string) => (isRegionKey(key) ? import.meta.env.BASE_URL + 'region/' + key : BASE + key);
/** Maps drawn once per season (꽃밭 언덕's flowers): the layers come from `<key>_<season>_below.png` / `_above.png`. */
const SEASONAL_IMG = new Set(['asdal/flowerhill']);
export const layerUrl = (key: string, layer: 'below' | 'above') => mapUrl(key) + (SEASONAL_IMG.has(key) ? '_' + seasonNow() : '') + '_' + layer + '.png';
const destOf = (to: string): string | undefined => MAP_KEY[to] ?? (isRegionKey(to) || MAP_VALUES.has(to) ? to : undefined);
const isOutdoor = (key: string, m?: { outdoor?: boolean } | null) => m?.outdoor ?? key === OUTSIDE;
export const OUTSIDE = 'mauville';

/** Time of day from the real clock: the plaza is tinted for dawn, evening and night. */
export function phaseNow(): 'dawn' | 'day' | 'evening' | 'night' {
  const h = new Date().getHours();
  return h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'evening' : 'night';
}
export function useDayPhase() {
  const [p, setP] = useState(phaseNow);
  useEffect(() => { const t = setInterval(() => setP(phaseNow()), 60_000); return () => clearInterval(t); }, []);
  return p;
}

/** The sky tint over outdoor maps (game/daylight.ts), refreshed every half minute so dawn and dusk slide in. */
function useSky() {
  const [s, setS] = useState(() => skyTint());
  useEffect(() => { const t = setInterval(() => setS(skyTint()), 30_000); return () => clearInterval(t); }, []);
  return s;
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export function seasonNow(): Season {
  const m = new Date().getMonth() + 1;
  return m >= 3 && m <= 5 ? 'spring' : m <= 8 && m >= 6 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}
/** Falling petals / leaves / snow over the plaza by the real month (what shines at night: ui/scene/nightLife.ts). */
/** Season bits per map: the volcano always sheds ash (Route 113's falling ash), the desert and the top of Sky Pillar
 *  (above the clouds) have none of them. */
const SEASON_MAP: Record<string, string | null> = { 'asdal/volcano': 'ash', 'asdal/desert': null, 'asdal/skypillar': null, 'asdal/snowfield': null, 'asdal/island': null, 'asdal/crater_top': null, 'asdal/crater_mid': null, [SEAFLOOR]: null, [TRENCH]: null };
function SeasonFx({ mapKey }: { mapKey: string }) {
  const se = seasonNow();
  const kind = mapKey in SEASON_MAP ? SEASON_MAP[mapKey] : se === 'summer' ? null : se === 'spring' ? 'petal' : se === 'autumn' ? 'leaf' : 'snow';
  const bits = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ l: (i * 37 + 11) % 100, d: 6 + (i * 13) % 7, delay: -((i * 29) % 11), s: 0.6 + ((i * 7) % 5) / 6 })), []);
  if (!kind) return null;
  return <div className={'town-season ' + kind}>{bits.map((b, i) => <i key={i} style={{ left: b.l + '%', animationDuration: b.d + 's', animationDelay: b.delay + 's', transform: `scale(${b.s})` }} />)}</div>;
}

// Story scenes: people walk, talk and leave while the player watches. Queued until a town is on screen
// (a scene asked for right after a battle plays once the town is back).
export type SceneStep =
  | { who: string; walk: Dir[] }   // an NPC by id ('me' = the player) walks these steps (scripted: ignores collisions)
  | { who: string; face: Dir }
  | { say: Talk }                  // a dialogue box; the scene goes on once it is closed
  | { hide: string }               // the NPC is gone (the story flag set after the scene keeps it gone)
  | { wait: number };
const sceneQueue: { steps: SceneStep[]; done: () => void }[] = [];
let sceneKick: (() => void) | null = null;
export const playScene = (steps: SceneStep[]) => new Promise<void>(done => { sceneQueue.push({ steps, done }); sceneKick?.(); });

// Field moves (I5): the Pokemon that uses 바위깨기 / 괴력 / 파도타기 flashes across a band first, like Emerald's cut-in.
let cutinSet: ((c: { species: string; n: number } | null) => void) | null = null;
export const fieldMoveCutin = (species: string) => cutinSet?.({ species, n: Date.now() });

// Fast travel (X menu): asks the mounted town to jump to a map.
let travelTo: ((map: string, at?: Arrive, tries?: number) => void) | null = null;
/** at: exactly where to come out (the 탐사 키트 in and out of 지하대동굴); otherwise by the map's door. */
export const fastTravel = (map: string, at?: Arrive) => travelTo?.(map, at);

// Little reactions on the field (마이 하우스, ui/farm/useFarm.tsx): a Pokemon spot shows an HGSS emote balloon (EMOTIONS
// index of emote_follow.png: 0 happy, 6 love, 9 music...) and hops or spins on its tile; a picked crop's icon pops up out
// of its plot with the minigames' gold burst (ui/miniFx.ts 'win').
export type SpotMotion = 'hop' | 'spin' | 'poke';   // poke = leans into its work, that way it faces (emotion -1 = no balloon)
/** Cells nobody stops on (game/townActs.ts keepOff), by map. */
const keepCache = new Map<string, Set<string>>();
const keepSet = (map: string) => { let k = keepCache.get(map); if (!k) keepCache.set(map, k = new Set(keepOff(map))); return k; };
const CHAT_EMO = [0, 9, 8, 1, 5, 7];
const reactions = new Map<string, { e: number; motion: SpotMotion; t0: number }>();
/** When each wild visitor last noticed your partner (cries at most once a minute each). */
const wildHeard = new Map<string, number>();
// EMOTIONS indexes (game/followerTalk.ts EMO)
const EMO_SAD = 2, EMO_ANGRY = 4, EMO_SURPRISE = 7, EMO_CURIOUS = 8;
export const spotReact = (id: string, emotion: number, motion: SpotMotion) => { reactions.set(id, { e: emotion, motion, t0: performance.now() }); };
/** Sending a spot somewhere (농장 포켓몬의 일, ui/home/farmWork.ts): it walks to tile `to` (or beside it: `near`), turns to it,
 *  stays `hold` ms, and `then` tells whether it got there. It goes on under a window; ORDER_MS at most. */
export interface SpotOrder { to: { x: number; y: number }; near?: boolean; run?: boolean; hold?: number; then?: (ok: boolean) => void }
interface LiveOrder extends SpotOrder { path?: { x: number; y: number }[]; left: number; stuck: number }
const orders = new Map<string, LiveOrder>();
const ORDER_MS = 20_000;
export const spotSend = (id: string, o: SpotOrder) => { orders.get(id)?.then?.(false); orders.set(id, { ...o, left: ORDER_MS, stuck: 0 }); };
export const spotBusy = (id: string) => orders.has(id);
/** Turn a spot towards a cell (unpadded), and what it carries over its head (a picture's address; null = nothing). Only for the eye. */
let turnSpot: (id: string, x: number, y: number) => void = () => undefined;
export const spotFace = (id: string, x: number, y: number) => turnSpot(id, x, y);
const loads = new Map<string, string>();
export const spotLoad = (id: string, src: string | null) => { if (src) loads.set(id, src); else loads.delete(id); };
export const clearOrders = () => { orders.clear(); };
/** Where a spot stands now (unpadded), while its map is shown. */
let liveSpot: (id: string) => { x: number; y: number; moving: boolean } | null = () => null;
export const spotPos = (id: string) => liveSpot(id);
export interface TownFxOpts { /** instead of the effect's own place (ui/fxPlace.ts) */ place?: FxPlace; /** behind whoever stands on the tile (flames, spray round a Pokemon's own feet) */ back?: boolean; /** stays with this spot while it moves */ who?: string; /** px down from where it would be */ dy?: number; /** just the layers of this place */ only?: FxPlace }
interface Pop extends TownFxOpts { map: string; x: number; y: number; icon: string; t0: number; fx: string; k: number }
const pops: Pop[] = [];
const popFx = new Map<string, FxLayer[]>();
const loadPopFx = (name: string) => { if (!popFx.has(name)) { popFx.set(name, []); void mini.fxIndex().then(ix => { popFx.set(name, ix?.[name]?.layers ?? []); }); } };
/** An effect sheet whose light half is see-through where it is dark. The sheets keep their light on black, which vanishes when it is
 *  added onto a picture, but a drawn map (ui/scene) has nothing under its ground marks and its top canvas: there the black would stay. */
const clearGlow = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
const glowSheet = (im: HTMLImageElement, from: number): HTMLCanvasElement => {
  let c = clearGlow.get(im);
  if (!c) {
    c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; clearGlow.set(im, c);
    const h = c.height - from;
    if (h > 0) {
      const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0);
      const d = g.getImageData(0, from, c.width, h), q = d.data;
      for (let i = 0; i < q.length; i += 4) { const m = Math.max(q[i]!, q[i + 1]!, q[i + 2]!); if (!m) { q[i + 3] = 0; continue; } const k = 255 / m; q[i]! *= k; q[i + 1]! *= k; q[i + 2]! *= k; q[i + 3] = q[i + 3]! * m / 255; }
      g.putImageData(d, 0, from);
    }
  }
  return c;
};
/** Load effects before they are first needed (townFx loads one on its first use, which then shows nothing). */
export const townFxReady = (names: string[]) => { void mini.fxIndex().then(ix => { for (const n of names) { loadPopFx(n); for (const L of ix?.[n]?.layers ?? []) mini.fxImage(L.img); } }); };
/** A picked crop's icon jumps up out of tile (x, y) of `map` (unpadded) and fades. */
export const townPop = (map: string, x: number, y: number, icon: string, delay = 0) => {
  pops.push({ map, x, y, icon, t0: performance.now() + delay, fx: 'win', k: 0.4 });
  loadPopFx('win');
};
/** A minigame effect (ui/miniFx.ts: dig_pick dust, fish_bubble splash...) on tile (x, y) of `map`, no icon. Drawn under, among
 *  or over the people by what it is (ui/fxPlace.ts). */
export const townFx = (map: string, x: number, y: number, fx: string, delay = 0, scale = 0.3, opts: TownFxOpts = {}) => {
  pops.push({ map, x, y, icon: '', t0: performance.now() + delay, fx, k: scale, ...opts });
  loadPopFx(fx);
};

/** Water stirred up on tile (x, y): a splash as someone steps in off the shore, a ring and a few drops at each step after that. The sound goes by the footstep volume; no pictures in the light mode, only the ring with reduced motion. */
const wadeFx = (map: string, x: number, y: number, enter: boolean, dur: number) => {
  const s = getState().settings, on = dur * 0.6;
  if (enter) setTimeout(() => mini.sound('splash', 0.7 * (s.footsteps ?? 0.5)), on);
  if (s.lowFx) return;
  townFx(map, x, y, enter ? 'wade_in' : 'wade', on, 1, { dy: -3, ...(s.reduceMotion ? { only: 'ground' as const } : {}) });
};
/** Is there water within a step or two of padded tile (x, y)? */
const nearWater = (m: MapData, x: number, y: number) => { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (Math.abs(a) + Math.abs(b) <= 2 && m.water?.[y + b]?.[x + a] === '1') return true; return false; };

// Frame sizes of the overworld sprites (tools/town/sprites.py): most are 16 wide, a few (Registeel...) 32.
/** Half the width of a Pokemon's lower body (px): its shadow is as wide as what stands on it. */
const spans = new Map<string, number>();
function footSpan(sh: { url: string; w: number; h: number }): number {
  const got = spans.get(sh.url); if (got) return got;
  const im = img(sh.url); if (!im.complete || !im.naturalWidth) return sh.w > 32 ? 12 : 8;
  const cv = document.createElement('canvas'); cv.width = sh.w; cv.height = sh.h;
  const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0, sh.w, sh.h, 0, 0, sh.w, sh.h);
  const px = g.getImageData(0, 0, sh.w, sh.h).data; let l = sh.w, r = -1;
  for (let y = Math.floor(sh.h * 0.5); y < sh.h; y++) for (let x = 0; x < sh.w; x++) if (px[(y * sh.w + x) * 4 + 3]! > 40) { if (x < l) l = x; if (x > r) r = x; }
  const v = r < l ? 8 : Math.max(5, Math.min(16, (r - l + 1) * 0.45 + 1)); spans.set(sh.url, v); return v;
}
/** A Pokemon's body in one picture of its sheet: how tall it is and how many empty rows lie under it (px). */
const talls = new Map<string, [number, number]>();
function bodyRows(sh: { url: string; w: number; h: number }, sx: number, sy: number): [number, number] {
  const key = `${sh.url}|${sx}|${sy}`, got = talls.get(key); if (got) return got;
  const im = img(sh.url); if (!im.complete || !im.naturalWidth) return [sh.h * 0.7, 0];
  const cv = document.createElement('canvas'); cv.width = sh.w; cv.height = sh.h; const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, sx, sy, sh.w, sh.h, 0, 0, sh.w, sh.h);
  const px = g.getImageData(0, 0, sh.w, sh.h).data; let t = sh.h, b = -1; for (let i = 3; i < px.length; i += 4) if (px[i]! > 40) { const y = Math.floor(i / 4 / sh.w); if (y < t) t = y; b = y; }
  const v: [number, number] = b < t ? [sh.h * 0.7, 0] : [b - t + 1, sh.h - 1 - b]; talls.set(key, v); return v;
}
/** How far each cell of the shallows is from land, in cells (0 = land, 4 at most): the bed goes down evenly from the bank. */
const beds = new WeakMap<MapData, Float32Array>();
function bedOf(m: MapData): Float32Array {
  let d = beds.get(m); if (d) return d; d = new Float32Array(m.w * m.h).fill(4); const wet = (x: number, y: number) => m.shallow?.[y]?.[x] === '1' || (m.walk[y]?.[x] !== '1' && m.surf?.[y]?.[x] === '1');
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (!wet(x, y)) d[y * m.w + x] = 0;
  for (let i = 0; i < 4; i++) for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { let v = d[y * m.w + x]!; for (const [a, b, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4], [1, -1, 1.4], [-1, 1, 1.4], [-1, -1, 1.4]] as const) if (x + a >= 0 && x + a < m.w && y + b >= 0 && y + b < m.h) v = Math.min(v, d[(y + b) * m.w + x + a]! + c); d[y * m.w + x] = v; }
  beds.set(m, d); return d;
}
/** How deep someone at (fx, fy) stands in the water, px (0 = dry): ankles in the first cell, the chest from the third on (never the chin: their heads are half of them). */
function wadeDepth(m: MapData, fx: number, fy: number): number {
  if (!m.shallow) return 0; const x0 = Math.floor(fx), y0 = Math.floor(fy); if (![0, 1].some(b => [0, 1].some(a => m.shallow![y0 + b]?.[x0 + a] === '1'))) return 0;
  const d = bedOf(m), q = (x: number, y: number) => d[Math.max(0, Math.min(m.h - 1, y)) * m.w + Math.max(0, Math.min(m.w - 1, x))]!, u = fx - x0, v = fy - y0, k = (q(x0, y0) * (1 - u) + q(x0 + 1, y0) * u) * (1 - v) + (q(x0, y0 + 1) * (1 - u) + q(x0 + 1, y0 + 1) * u) * v;
  return k <= 0.5 ? 0 : Math.min(6, (k - 0.5) * 2.6 + 0.4);
}
let charMeta: Record<string, { w: number; h: number; frames: number; hg?: boolean; loop?: number }> = {};
void fetch(import.meta.env.BASE_URL + 'town/chars/chars.json').then(r => r.json()).then(j => { charMeta = j; }, () => undefined);

/** The box round a room's open cells (map px): where its mist hangs. */
const floors = new WeakMap<MapData, [number, number, number, number]>();
function floorBox(m: MapData): [number, number, number, number] {
  let b = floors.get(m); if (b) return b;
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  m.walk.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1') { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } }));
  floors.set(m, b = [x0 * TILE, y0 * TILE, x1 * TILE, y1 * TILE]); return b;
}
const imgCache = new Map<string, HTMLImageElement>();
/** A building's own drawing, once loaded (null until then; undefined = there is none, or it failed: the sprite is drawn). */
/** Field plants in the tilted world: their pictures were drawn for rows a whole tile apart, and the tilted ground's rows are two thirds of that, so they stand a little smaller. */
const PLANT = /^(crop|berry)_/, PLANT_K = 0.8;
// what the game puts into the farm buildings' rooms: sprites on a plain drawing, bodies (prefabs of the same name) in the HD look
const ROOM_BIT = /^(barn|mush|mill)_/;
const prefabGone = new Set<string>();
function prefabOf(key: string, hd: boolean): SceneData | null | undefined {
  const mark = (prefabMarks as Record<string, string>)[key];
  if (!mark || prefabGone.has(key)) return undefined;
  if (hd && hdKit) return hdKit.prefabHdNow(key, mark);
  const d = sceneNow('prefab/' + key);
  if (!d) void loadScene('prefab/' + key, mark).catch(() => prefabGone.add(key));
  return d;
}
function img(src: string): HTMLImageElement {
  let i = imgCache.get(src);
  if (!i) {
    i = new Image();
    i.crossOrigin = 'anonymous';
    i.src = src;
    imgCache.set(src, i);
  }
  return i;
}
if (typeof Image !== 'undefined') for (const f of ['emote_exclamation', 'emote_question', 'emote_heart', 'emote_follow', 'fx_arrow']) img(BASE + f + '.png');   // ready before the first trainer spots you / the first hint
const mapCache = new Map<string, Promise<MapData>>();
export const loadMap = (key: string) => {
  let p = mapCache.get(key);
  if (!p) {
    p = fetch(mapUrl(key) + '.json').then(r => { if (!r.ok) throw new Error('map'); return r.json(); }).then((d: MapData & { scenes?: Record<Season, string> }) => (d.scenes ? { ...d, scene: `${seasonNow()}:${d.scenes[seasonNow()]}` } : d));
    p.catch(() => mapCache.delete(key));
    mapCache.set(key, p);
    p.then(d => { if (d.scene) { void loadScene(key, d.scene).catch(() => undefined); return; } img(layerUrl(key, 'below')); img(layerUrl(key, 'above')); if (d.border) img(mapUrl(key) + '_border.png'); }, () => undefined);
  }
  return p;
};

// Field weather, drawn the way pokeemerald's field_weather_effect.c does with its sprites (tools/town/weather.py):
// raindrops fall 18 frames at (-6.5, 13) px a frame and splash; snowflakes drift down swaying; fog and sandstorm
// (sand) = 64x64 tiles scrolling over the map, fog = `drawFog`. Positions are kept on the screen, in map pixels.
type Drop = { x: number; y: number; t0: number; kind: number };
const wxState: { drops: Drop[]; flakes: Drop[] } = { drops: [], flakes: [] };
// Night lights (개선안 37): warm light spilling from every building door and the stalls' lanterns, drawn on a canvas over
// the sky tint (screen blend) so it lifts the dark instead of being darkened by it. Strength follows the sky's alpha.
// The HD look (scene/hd.ts): how finely = ui/gfx.ts (설정 「그래픽」, by itself by the device); 가벼운 모드 = the plain drawing.
let hdKit: typeof import('../scene/hd') | null = null;
const hdIn: Promise<unknown> = HD_LEVEL ? import('../scene/hd').then(m => { findGpu(); hdKit = m; }, () => undefined) : Promise.resolve();
const hdOn = () => { const s = getState().settings; return !!hdKit && gfxLevel() >= 0 && !s.lowFx; };
/** A drawn map's pictures before it is shown: the plain one, then the HD one (waited for a few seconds at most: it changes over by itself when it is late). */
export async function sceneReady(key: string, m: MapData): Promise<MapData> {
  if (!m.scene) return m;
  await Promise.all([loadScene(key, m.scene).catch(() => undefined), hdIn]);
  if (hdOn() && hdKit!.HD_MAPS.has(key)) await Promise.race([hdKit!.loadHd(key, m.scene, HD_LEVEL).catch(() => undefined), new Promise(r => setTimeout(r, 5000))]);
  return m;
}
let skyCache = { t: 0, sky: skyTint() };
const skyNow = () => { const t = performance.now(); if (t - skyCache.t > 2000) skyCache = { t, sky: skyTint() }; return skyCache.sky; };
export const nightLight = (sky: { a: number; phase: string }) => (sky.phase === 'day' ? 0 : Math.max(0, Math.min(1, (sky.a - 0.22) / 0.4)));
function drawGlow(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, rgb = '255,196,110') {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.45, `rgba(${rgb},${a * 0.45})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
// Rain on the ground (개선안 38): rings spreading on puddles across the open ground, and drips falling off the eaves over
// each door ('rings' go under the people, 'drips' over them). Deterministic per slot so nothing is stored; skipped under 움직임 줄이기 / 가벼운 모드.
function drawRainGround(g: CanvasRenderingContext2D, part: 'rings' | 'drips', map: { w: number; h: number; pad: number; walk: string[]; warps: { x: number; y: number }[] }, cx: number, cy: number, w: number, h: number) {
  const now = performance.now();
  const x0 = Math.floor(cx / TILE), y0 = Math.floor(cy / TILE), x1 = Math.ceil((cx + w) / TILE), y1 = Math.ceil((cy + h) / TILE);
  g.lineWidth = 1;
  if (part === 'rings') for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (map.walk[y]?.[x] !== '1') continue;
    const hsh = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    if (hsh % 5) continue;                         // a puddle on about one walkable tile in five
    const period = 900 + (hsh % 700), t = ((now + (hsh % 997)) % period) / period;
    const px = x * TILE + 3 + (hsh % 10), py = y * TILE + 5 + ((hsh >> 4) % 8);
    g.fillStyle = 'rgba(120,150,200,0.18)';
    g.beginPath(); g.ellipse(px, py, 5, 2.2, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = `rgba(220,235,255,${0.55 * (1 - t)})`;
    g.beginPath(); g.ellipse(px, py, 1 + t * 5, 0.5 + t * 2.2, 0, 0, Math.PI * 2); g.stroke();
  }
  else for (const d of map.warps) {
    if (d.x <= map.pad || d.y <= map.pad || d.x >= map.w - map.pad - 1 || d.y >= map.h - map.pad - 1) continue;
    for (const off of [-5, 4]) {
      const per = 700 + ((d.x * 31 + off * 7) & 255), t = ((now + d.y * 97 + off * 40) % per) / per;
      const px = d.x * TILE + 8 + off, top = (d.y - 1) * TILE + 12, py = top + t * 14;
      g.fillStyle = 'rgba(210,228,255,0.8)';
      if (t < 0.85) g.fillRect(px, py, 1, 2);
      else { g.strokeStyle = `rgba(220,235,255,${(1 - t) * 4})`; g.beginPath(); g.ellipse(px, top + 14, 2 + (t - 0.85) * 20, 1, 0, 0, Math.PI * 2); g.stroke(); }
    }
  }
}

// Fog: banks of mist drifting over the ground (one seamless sheet of soft noise in two layers), pale by day and dim blue at night, thinner round the player so that one always sees where one stands.
const FOG = [[384, 192], [640, 320]] as const, fogSheets = new Map<string, HTMLCanvasElement>();
let fogCv: HTMLCanvasElement | null = null;
/** drawn at its own size only (a sheet stretched shows its seams) */
function fogSheet(rgb: [number, number, number], q: 0 | 1) {
  const [FW, FH] = FOG[q], key = rgb.join() + q; let c = fogSheets.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = FW; c.height = FH;
  const g = c.getContext('2d')!, im = g.createImageData(FW, FH), hash = (x: number, y: number, k: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); }, ease = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number, nx: number, ny: number, k: number) => { const u = x / FW * nx, v = y / FH * ny, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j), at = (p: number, q: number) => hash(p % nx, q % ny, k); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const n = noise(x, y, 3, 4, 1 + q * 5) * 0.55 + noise(x, y, 7, 9, 2) * 0.3 + noise(x, y, 15, 19, 3) * 0.15, a = ease(Math.max(0, Math.min(1, (n - 0.34) / 0.36))), o = (y * FW + x) * 4; im.data[o] = rgb[0]; im.data[o + 1] = rgb[1]; im.data[o + 2] = rgb[2]; im.data[o + 3] = Math.round(a * 255); }
  g.putImageData(im, 0, 0); fogSheets.set(key, c); return c;
}
function drawFog(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, now: number, me: { x: number; y: number } | null) {
  const night = nightLight(skyNow()) > 0.4, rgb: [number, number, number] = night ? [126, 146, 190] : [232, 240, 244], W = Math.ceil(w), H = Math.ceil(h);
  fogCv ??= document.createElement('canvas'); if (fogCv.width !== W || fogCv.height !== H) { fogCv.width = W; fogCv.height = H; }
  const f = fogCv.getContext('2d')!; f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, W, H);
  for (const [q, vx, a] of [[0, 0.011, night ? 0.3 : 0.38], [1, -0.007, night ? 0.24 : 0.3]] as const) {
    const sheet = fogSheet(rgb, q), [tw, th] = FOG[q], ox = (((now * vx - cx) % tw) + tw) % tw - tw, oy = (((-cy + q * 90) % th) + th) % th - th; f.globalAlpha = a;
    for (let y = oy; y < H; y += th) for (let x = ox; x < W; x += tw) f.drawImage(sheet, Math.round(x), Math.round(y));
  }
  f.globalAlpha = 1;
  if (me) { const x = me.x - cx, y = me.y - cy, gr = f.createRadialGradient(x, y, 14, x, y, 92); gr.addColorStop(0, 'rgba(0,0,0,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); f.globalCompositeOperation = 'destination-out'; f.fillStyle = gr; f.fillRect(x - 92, y - 92, 184, 184); }
  g.drawImage(fogCv, Math.round(cx), Math.round(cy));
}

function drawWeather(g: CanvasRenderingContext2D, wx: Weather, cx: number, cy: number, w: number, h: number, still: boolean, me: { x: number; y: number } | null) {
  // 움직임 줄이기: only the weather's tint and a still fog / sand layer, nothing falling or blowing.
  const now = still ? 0 : performance.now(), F = 1000 / 60;
  if (wx === 'heat') {
    // 쨍쨍한 햇살 (날씨 확장): a warm tint and slow rising shimmer bands, no picture needed.
    g.fillStyle = 'rgba(255,170,60,.13)';
    g.fillRect(cx, cy, w, h);
    if (still) return;
    g.save();
    g.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) {
      const y = cy + ((h + 40) - ((now * 0.02 + i * (h / 5)) % (h + 40))) - 20;
      const gr = g.createLinearGradient(0, y - 14, 0, y + 14);
      gr.addColorStop(0, 'rgba(255,230,180,0)'); gr.addColorStop(0.5, 'rgba(255,230,180,.08)'); gr.addColorStop(1, 'rgba(255,230,180,0)');
      g.fillStyle = gr;
      g.fillRect(cx, y - 14, w, 28);
    }
    g.restore();
    return;
  }
  if (wx === 'aurora') {
    // 오로라 (설원의 맑은 밤): soft green / violet curtains swaying across the top of the screen.
    g.save();
    g.globalCompositeOperation = 'screen';
    const t = now / 4000;
    for (let i = 0; i < 3; i++) {
      const gr = g.createLinearGradient(0, cy, 0, cy + h * 0.55);
      const c = i === 1 ? '150,110,255' : '90,255,170';
      gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.35, `rgba(${c},.16)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(cx, cy);
      for (let x = 0; x <= w; x += 16) g.lineTo(cx + x, cy + h * (0.25 + 0.12 * Math.sin(x / 90 + t * (1 + i * 0.4) + i * 2)));
      g.lineTo(cx + w, cy);
      g.closePath();
      g.fill();
    }
    g.restore();
    return;
  }
  if (wx === 'fog') { drawFog(g, cx, cy, w, h, now, me); return; }
  const im = img(BASE + 'weather/' + wx + '.png');
  if (!im.complete || !im.naturalWidth) return;
  if (wx === 'rain') {
    g.fillStyle = 'rgba(24,34,64,.22)';
    g.fillRect(cx, cy, w, h);
    if (still) return;
    const n = Math.round(w * h / 2400);
    while (wxState.drops.length < n) wxState.drops.push({ x: Math.random() * (w + 120), y: Math.random() * h, t0: now - Math.random() * 18 * F, kind: 0 });
    wxState.drops.length = n;
    for (const d of wxState.drops) {
      let f = (now - d.t0) / F;
      if (f > 18 + 15) { d.x = Math.random() * (w + 120); d.y = Math.random() * h; d.t0 = now; f = 0; }
      if (f < 18) g.drawImage(im, 0, 0, 16, 32, cx + d.x + (18 - f) * 6.5 - 8, cy + d.y - (18 - f) * 13 - 32, 16, 32);
      else g.drawImage(im, 0, 32 * (1 + Math.min(4, Math.floor((f - 18) / 3))), 16, 32, cx + d.x - 8, cy + d.y - 32, 16, 32);
    }
  } else if (wx === 'snow') {
    if (still) { g.fillStyle = 'rgba(230,240,255,.12)'; g.fillRect(cx, cy, w, h); return; }
    const n = Math.round(w * h / 1800);
    while (wxState.flakes.length < n) wxState.flakes.push({ x: Math.random() * w, y: Math.random() * h, t0: Math.random() * 6.28, kind: Math.random() < 0.4 ? 0 : 1 });
    wxState.flakes.length = n;
    for (const d of wxState.flakes) {
      d.y += d.kind ? 0.45 : 0.7;
      if (d.y > h + 8) { d.y = -8; d.x = Math.random() * w; }
      const sx = Math.sin(now / 900 + d.t0) * 6;
      g.drawImage(im, d.kind * 8, 0, 8, 8, Math.round(cx + ((d.x + sx) % w + w) % w), Math.round(cy + d.y), 8, 8);
    }
  } else {
    // Sand blows hard; it stays with the ground as you walk (scrolls with the map).
    g.fillStyle = 'rgba(210,160,80,.20)'; g.fillRect(cx, cy, w, h);
    const ox = ((-now * 0.24) % 64 + 64) % 64, oy = ((now * 0.06) % 64 + 64) % 64;
    g.save();
    const x0 = Math.floor((cx - ox) / 64) * 64 + ox, y0 = Math.floor((cy - oy) / 64) * 64 + oy;
    for (let y = y0 - 64; y < cy + h; y += 64) for (let x = x0 - 64; x < cx + w; x += 64) g.drawImage(im, Math.round(x), Math.round(y));
    g.restore();
  }
}


/** Emerald's map name pop-up: the sign that drops in at the top left when you walk into a new area. */
function PlacePopup({ name, theme, onDone }: { name: string; theme: string; onDone: () => void }) {
  return (
    <div className={'town-popup' + (getState().settings.reduceMotion ? ' still' : '')} style={{ backgroundImage: `url(${BASE}popup/${theme}.png)` }} onAnimationEnd={onDone}>
      <span>{name}</span>
    </div>
  );
}

export function Town({ world, player, follower, visitors = [], follow, onMove, start, menus, visitorChoices, notice, light, sense, weather, fish, canSurf, pc, place, bike, haze, onBikeKey, onHotkey, onItem, prints, onSearch, hud, alias, warpFix, useTile, hoverTip, roomSkin, marks }: {
  world: Record<string, Spot[]>;
  player: string;
  follower?: Follower;
  /** 마이 하우스: the floor / wallpaper chosen for a room (indexes into data/homeskins.json), or null. */
  roomSkin?: (mapKey: string) => RoomSkin | null;
  visitors?: Visitor[];
  /** 함께 다니기: the visitor to walk after (TownLobby moves maps with them). */
  follow?: string | null;
  onMove?: (p: TownPos) => void;
  start?: TownPos;
  menus: { x: MenuItem[]; y: MenuItem[]; yBadge?: boolean; /** something in the X menu wants a look (badge dot) */ xBadge?: boolean };
  /** What you can do with another player you talk to (card, battle, trade...). */
  visitorChoices?: (v: Visitor) => Talk['choices'];
  /** A message to pop up (e.g. someone asks you for a battle); shown once per new object. */
  notice?: Talk | null;
  /** Dark rooms: how far you can see (in tiles) on this map, or null when it is lit. */
  light?: (mapKey: string) => number | null;
  /** Damp air over a room's floor, 0-1 (마이 하우스's 버섯 재배장: its humidity seen as mist). */
  haze?: (mapKey: string) => number;
  /** 다우징: something hidden near (x, y) (unpadded)? A balloon (EMOTIONS index: '?' far, '!' close) or null. */
  sense?: (at: { map: string; x: number; y: number }) => number | null;
  /** Field weather on this map (rain, fog, snow, sandstorm), or null. */
  weather?: (mapKey: string) => Weather | null;
  /** Facing water with nothing to talk to: fishing (what happens is up to the caller). */
  fish?: (mapKey: string, x: number, y: number) => Talk;
  /** 파도타기: may the player ride out onto deep water (map `surf` cells)? */
  canSurf?: boolean;
  /** Checking a PC (Pokémon Centers). */
  pc?: () => Talk;
  /** The area name pop-up for a map (name + Emerald frame theme), or null for none (houses, centers...). */
  place?: (mapKey: string) => { name: string; theme: string } | null;
  /** 전체 지도: today's dug-up dowsing spots on a map (unpadded tiles). */
  marks?: (mapKey: string) => { x: number; y: number }[];
  /** Riding a bike on this map (game/bike.ts; the caller decides where it may be ridden): its step time, and whether it
   *  hops over field obstacles (the Acro Bike). */
  bike?: (mapKey: string) => { ms: number; hop: boolean } | null;
  /** The bike key (keymap 'bike') was pressed outdoors. */
  onBikeKey?: () => void;
  /** 빠른 검색 (Ctrl+K) */
  onSearch?: () => void;
  /** the phone's / the trainer card's PC key (keymap 'phone' K, 'card' J) */
  onHotkey?: (a: 'phone' | 'card') => void;
  /** The registered item's key (I1): 'fish' tries the water in front, anything else the caller has done. */
  onItem?: (mapKey: string) => 'fish' | void;
  /** Footprints on the ground (발자국 추적): drawn under everyone, nothing to bump into. */
  prints?: (mapKey: string) => { x: number; y: number; dir: Dir }[];
  /** A small line over the map's top corner (다음 목표), hidden while a window or the area pop-up is up. */
  hud?: React.ReactNode;
  /** Where a warp to this key really goes (the player's house by its level), or a Talk = it is shut for now. */
  alias?: (key: string) => string | Talk;
  /** warps that move (마이 하우스's buildings): map key -> warp index -> where it is now (unpadded), null = shut */
  warpFix?: (key: string) => Record<number, [number, number] | null> | undefined;
  /** A on the tile in front (unpadded; `water` = it is water) before anything else: the farm's tools (마이 하우스).
   *  false = nothing to do there, go on as usual (talk to what stands there, fish...). */
  useTile?: (mapKey: string, x: number, y: number, water: boolean) => Talk | void | false;
  /** A note shown beside the mouse over a tile (마이 하우스: how far a crop has grown); null = nothing there. */
  hoverTip?: (mapKey: string, x: number, y: number) => string | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const worldCv = useRef<HTMLCanvasElement>(null);   // the tilted world under it (maps with a scene)
  const world3 = useRef<Scene3 | null>(null);
  useEffect(() => () => { world3.current?.destroy(); world3.current = null; }, []);
  const lightCv = useRef<HTMLCanvasElement>(null);
  const darkCv = useRef<HTMLCanvasElement | null>(null);   // the dark of a lightless place, its lights cut out
  const miniCv = useRef<HTMLCanvasElement>(null);
  const miniBase = useRef<{ map: MapData; img: HTMLCanvasElement; k: number } | null>(null);
  const [mapKey, setMapKey] = useState(start?.map ?? OUTSIDE);
  const [map, setMap] = useState<MapData | null>(null);
  const mapRef = useRef<MapData | null>(null), mapKeyRef = useRef(mapKey);
  mapRef.current = map; mapKeyRef.current = mapKey;
  const [talk, setTalk] = useState<Talk | null>(null);
  useEffect(() => { if (notice) setTalk(notice); }, [notice]);
  const [menu, setMenu] = useState<'x' | 'y' | null>(null);
  const [padEdit, setPadEdit] = useEditPad();
  const [runOn, setRunOn] = useState(false);   // the B button lit while running on a touch pad
  const [fade, setFade] = useState(false);
  const [popup, setPopup] = useState<{ name: string; theme: string; n: number } | null>(null);
  const [bigMap, setBigMap] = useState(false);
  const [cutin, setCutin] = useState<{ species: string; n: number } | null>(null);
  const [hintA, setHintA] = useState(false);   // something to talk to / check in front: the touch A button glows
  useEffect(() => { cutinSet = setCutin; return () => { cutinSet = null; }; }, []);
  useEffect(() => { if (!cutin) return; const t = setTimeout(() => setCutin(null), 1300); return () => clearTimeout(t); }, [cutin]);
  const lastPlace = useRef('');
  const ui = useRef<((b: Btn) => void) | null>(null);
  const busyUi = !!talk || !!menu;
  const busyRef = useRef(false);
  const bikeRef = useRef(bike);
  const hazeRef = useRef(haze);
  const followRef = useRef(follow);
  followRef.current = follow;
  bikeRef.current = bike;
  hazeRef.current = haze;
  const bikeKeyRef = useRef(onBikeKey);
  bikeKeyRef.current = onBikeKey;
  const hotkeyRef = useRef(onHotkey);
  hotkeyRef.current = onHotkey;
  const searchRef = useRef(onSearch), talkRef = useRef(talk);
  searchRef.current = onSearch; talkRef.current = talk;
  // The farm's handlers change every render (the item in hand, the field): read them through refs.
  const useTileRef = useRef(useTile); useTileRef.current = useTile;
  busyRef.current = busyUi;
  const spots = world[mapKey] ?? [];
  const settings = getState().settings;

  const state = useMemo(() => ({
    me: null as Actor | null,
    pet: null as Actor | null,
    npcs: [] as Actor[],
    others: new Map<string, Actor>(),
    path: [] as { x: number; y: number }[],
    afterPath: null as null | (() => void),
    keyDir: null as Dir | null,
    stick: null as { x: number; y: number } | null,
    runHeld: false,
    padRun: false,
    runToggle: false,   // touch pad, 'toggle' setting: B switched running on
    cam: { x: 0, y: 0 },
    camSnap: false,   // a new scene: the camera's height starts where the ground is
    tilted: false,   // the map shown is drawn as a tilted scene
    zoom: 3,
    arrive: (start ? { x: start.x, y: start.y, dir: start.dir, low: start.low } : null) as null | Arrive,
    busy: false,
    lastStickDir: null as Dir | null,
    stickRepeat: null as null | { at: number; n: number },
    grassFx: new Map<string, number>(),   // tall grass someone stands in -> when they stepped in
    inputDir: null as Dir | null, // direction held right now, and since when (a short tap only turns)
    inputSince: 0,
    turnedAt: -1, // inputSince of the press that turned the player (it walks only once held)
    pad: { buttons: [] as boolean[], dir: null as Dir | null, v: [0, 0] as number[], winStick: null as Dir | null },
    held: [] as Dir[],
    emote: null as null | { a: Actor; until: number },
    /** When the follower last sensed a dowse spot / a wild Pokemon last cried (throttles). */
    senseAt: 0 as number, wildCryAt: 0 as number, /** the follower was by the water at the last step / last showed what it thinks of it */ petWet: false, petWaterAt: -1e9,
    /** The follower's HGSS emote balloon (EMOTIONS index) and when it popped up. */
    petEmote: null as null | { e: number; t0: number },
    /** the partner on its way into its ball, in it, or coming out (monBody.ts ballStep), and for how long you have stood / gone no faster than a walk */
    petBall: null as InBall | null, petStill: 0, petSlow: 0,
    approach: null as null | { a: Actor; at: number; then: () => void },
    /** pushing into a wanderer: since when (PUSH_MS then passes through) */
    push: null as null | { a: Actor; t0: number; last: number; n: number },
    /** frames drawn so far (a held push goes on from frame to frame, however slow they come) */
    frames: 0,
    surfing: false,
    /** Scene camera: who the camera follows during a story scene (null = you), and where it looks now (px). */
    focus: null as Actor | null,
    camAt: null as null | { x: number; y: number },
    camGlide: false,   // gliding to a new focus (otherwise the camera snaps: warps, map changes)
    /** A door opening (you walk in), held open, or closing behind you. */
    door: null as null | { x: number; y: number; i: number; t0: number; mode: 'open' | 'held' | 'close' },
    hintShown: false,   // the A button glows for a hint (set only when that changes)
    drawnAt: 0, hiddenAt: 0, hidden: false, coveredDrawAt: 0,   // the last draw while a window covered the town (drawn 4 times a second then)
  }), [start]);

  useEffect(() => {
    let live = true;
    setMap(null);
    loadMap(mapKey).then(m => sceneReady(mapKey, m)).then(m => { if (live) setMap(m); }, () => { if (live && mapKey !== OUTSIDE) setMapKey(OUTSIDE); });
    return () => { live = false; };
  }, [mapKey]);

  // A new area's name drops in once the map is loaded (not again for the same area, e.g. back out of a house).
  useEffect(() => {
    if (!map) return;
    const p = place?.(mapKey);
    if (!p || p.name === lastPlace.current) return;
    lastPlace.current = p.name;
    setPopup({ ...p, n: Date.now() });
  }, [map, mapKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const mk = (x: number, y: number, dir: Dir = 'down', spot?: Spot): Actor => ({ x, y, fx: x, fy: y, dir, step: 0, t: 0, dur: WALK_MS, moving: false, home: { x, y }, spot, nextWander: performance.now() + 1500 + Math.random() * 3000 });

  const signAt = (x: number, y: number) => (map ? spots.find(s => s.kind === 'sign' && s.x + map.pad === x && s.y + map.pad === y) : undefined);
  /** A map's warps with the moved ones where they are now (padded, as the map's own). */
  const warpsOf = (key: string, m: MapData) => {
    const fix = warpFix?.(key);
    if (!fix) return m.warps;
    return m.warps.flatMap((w, i) => { const f = fix[i]; return f === undefined ? [w] : f === null ? [] : [{ ...w, x: f[0] + m.pad, y: f[1] + m.pad }]; });
  };
  const warpAt = (x: number, y: number) => (map ? warpsOf(mapKey, map) : undefined)?.find(w => w.x === x && w.y === y);
  const ledgeAt = (x: number, y: number) => map?.ledges?.find(l => l[0] === x && l[1] === y)?.[2];
  const doorAt = (x: number, y: number) => map?.doors?.find(d => d.x === x && d.y === y);
  const escalatorAt = (x: number, y: number) => !!map?.escalators?.some(e => e[0] === x && e[1] === y);
  /** A bridge with open ground under it (map `spans`, game/spans.ts): which one a cell belongs to, and whether a step is one you can take (null = no; else whether the actor is under it then). */
  const spanAt = (x: number, y: number) => bridgeAt(map?.spans, x, y);
  const spanStep = (a: Actor, dx: number, dy: number) => bridgeStep(map?.spans, a.x, a.y, !!a.low, dx, dy);
  /** what the others' games are told of a bridge's cell: on it or under it */
  const levelTag = (a: Actor) => (spanAt(a.x, a.y) ? { low: !!a.low } : {});
  /** the ground's height under somebody's feet (px) */
  /* (`underNow`, game/spans.ts: as it is seen; a step out from under a bridge is under it until the feet are past its edge) */
  const footZ = (S: Scene3, a: Actor) => { const X = a.fx * TILE + 8, Y = a.fy * TILE + 12; return (underNow(a) ? spanAt(Math.floor(X / TILE), Math.floor(Y / TILE))?.z : undefined) ?? S.zAt(X, Y); };
  const blocked = (x: number, y: number, self?: Actor): boolean => {
    if (!map) return true;
    if (y < 0 || x < 0 || y >= map.h || x >= map.w) return true;
    if (self?.spot?.on) return !self.spot.on(x - map.pad, y - map.pad);
    const w = warpAt(x, y);
    // Doors we know lead somewhere; any other warp (escalators, stairs to unbuilt floors) is solid.
    if (w) { if (!destOf(w.to) || self !== state.me) return true; }
    else if (map.walk[y][x] !== '1' && !(map.shallow?.[y]?.[x] === '1' && self && (self === state.me || self === state.pet)) && !(map.surf?.[y]?.[x] === '1' && ((self === state.me && state.surfing) || self?.spot?.habitat === 'sea'))) return true;
    if (map.signs.some(g => g.x === x && g.y === y) || signAt(x, y)) return true;
    if (state.npcs.some(a => a !== self && a.x === x && a.y === y && !a.spot?.flat && !a.spot?.on && !(self?.bd && a.bd))) return true;   // (two with bodies of their own step round each other: monBody.ts)
    if (self && state.me && self !== state.me && self !== state.pet && state.me.x === x && state.me.y === y) return true;
    return false;
  };

  // Place everyone when a map is entered.
  useEffect(() => {
    if (!map) return;
    state.npcs = spots.filter(s => s.kind !== 'sign').map(s => mk(s.x + map.pad, s.y + map.pad, s.face ?? 'down', s));
    clearOrders();
    clearSea();
    turnSpot = (id, x, y) => { const n = state.npcs.find(a => a.spot?.id === id); if (!n || n.moving) return; const dx = x + map.pad - n.x, dy = y + map.pad - n.y; if (dx || dy) n.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; };
    liveSpot = id => { const n = state.npcs.find(a => a.spot?.id === id); return n ? { x: n.x - map.pad, y: n.y - map.pad, moving: n.moving } : null; };
    const home = map.spawn ? { ...map.spawn, dir: 'down' as Dir } : { x: 16 + map.pad, y: 1 + map.pad, dir: 'down' as Dir };
    let a = state.arrive ?? home;
    if (a.y >= map.h || a.x >= map.w || (map.walk[a.y]?.[a.x] !== '1' && map.shallow?.[a.y]?.[a.x] !== '1' && (map.scene || map.surf?.[a.y]?.[a.x] !== '1') && !warpAt(a.x, a.y))) a = home;
    state.arrive = null;
    state.me = mk(a.x, a.y, a.dir);
    if ((a as Arrive).low && levelTag({ ...state.me, low: true }).low) state.me.low = true;
    state.surfing = !map.scene && map.surf?.[a.y]?.[a.x] === '1';   // (a drawn map's deep water is shut: a place kept from before its new layout may lie in it)
    state.door = null;
    // Out through a door: it stands open, you step out, it closes behind you.
    const dr = (a as Arrive).door ? doorAt(a.x, a.y) : undefined;
    if (dr) {
      state.door = { x: dr.x, y: dr.y, i: dr.i, t0: performance.now(), mode: 'held' };
      state.busy = true;
      setTimeout(() => {
        state.busy = false;
        const me = state.me;
        // (whoever has left the threshold already, by a taxi or a pushed key, still has the door shut behind them)
        if (me && me.x === dr.x && me.y === dr.y && !blocked(me.x, me.y + 1, me)) tryStepRef.current?.(me, 'down', false, true);
        setTimeout(() => { if (state.door) { state.door = { ...state.door, mode: 'close', t0: performance.now() }; sfx('door'); } }, WALK_MS);
      }, 320);
    }
    const back = DIRS[a.dir];
    state.petBall = null; state.pet = follower ? mk(a.x - back[0], a.y - back[1]) : null;
    if (state.pet && (blocked(state.pet.x, state.pet.y, state.pet) || warpAt(state.pet.x, state.pet.y))) { state.pet.x = a.x; state.pet.y = a.y; state.pet.fx = a.x; state.pet.fy = a.y; }
    state.path = [];
    state.others.clear();
    onMove?.({ map: mapKey, x: a.x, y: a.y, dir: a.dir, ...levelTag(state.me) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  // The splash of wading is wanted the moment it happens (a first townFx only loads its pictures).
  useEffect(() => { if (map?.shallow || (follower?.water && map?.water)) townFxReady(['wade_in', 'wade']); }, [map, !!follower]);
  // The follower can be switched on / off after the map is shown (leaving 마이 하우스 by taxi: the lobby learns the new
  // place only from onMove, a render after the map effect): it appears behind the player, or goes.
  useEffect(() => {
    const a = state.me;
    if (!map || !a) return;
    if (!follower) { state.pet = null; return; }
    if (state.pet) return;
    const back = DIRS[a.dir];
    state.petBall = null; state.pet = mk(a.x - back[0], a.y - back[1]);
    if (blocked(state.pet.x, state.pet.y, state.pet) || warpAt(state.pet.x, state.pet.y)) { state.pet.x = a.x; state.pet.y = a.y; state.pet.fx = a.x; state.pet.fy = a.y; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!follower, map]);
  useEffect(() => {
    if (!map) return;
    // People come and go with the story: keep the ones still here (where they stand), add the new ones.
    const here = spots.filter(s => s.kind !== 'sign');
    state.npcs = state.npcs.filter(a => here.some(s => s.id === a.spot?.id));
    for (const a of state.npcs) {
      const s = here.find(t => t.id === a.spot?.id);
      // a spot that was moved (a building put elsewhere, furniture) goes there at once; wanderers keep walking
      if (s && a.spot && !s.wander && (s.x !== a.spot.x || s.y !== a.spot.y) && !a.moving) {
        a.x = a.fx = a.home.x = s.x + map.pad; a.y = a.fy = a.home.y = s.y + map.pad;
      }
      if (s) a.spot = s;
    }
    for (const s of here) if (!state.npcs.some(a => a.spot?.id === s.id)) state.npcs.push(mk(s.x + map.pad, s.y + map.pad, s.face ?? 'down', s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world]);
  useEffect(() => {
    const seen = new Set<string>();
    for (const v of visitors) {
      if (v.map !== mapKey) continue;
      seen.add(v.id);
      const o = state.others.get(v.id);
      if (!o) state.others.set(v.id, { ...mk(v.x, v.y, v.dir), visitor: v, low: v.low ?? levelOf(map?.spans, undefined, v) });
      else {
        if (o.x !== v.x || o.y !== v.y) o.was = underNow(o);
        o.low = v.low ?? levelOf(map?.spans, o, v);
        o.visitor = v;
        if (o.x !== v.x || o.y !== v.y) { o.x = v.x; o.y = v.y; o.moving = true; o.t = 0; o.step++; }
        o.dir = v.dir;
      }
    }
    for (const id of [...state.others.keys()]) if (!seen.has(id)) state.others.delete(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitors, mapKey, map]);

  /** low = on to the ground under a bridge (true) or its deck (false); undefined = whichever is nearer. */
  const route = (tx: number, ty: number, adjacent: boolean, me: Actor = state.me!, low?: boolean) => findPath(map?.spans, me, { x: tx, y: ty, adjacent, low }, {
    shut: (x, y) => blocked(x, y, me),
    last: (x, y) => !!warpAt(x, y),   // doors only as the destination, never walked through on the way
    ledge: ledgeAt,   // a ledge facing this way: hopped over to the tile beyond
  });

  const open = (spot: Spot, faceTo?: Actor) => {
    const me = state.me!;
    if (faceTo) {
      const dx = faceTo.x - me.x, dy = faceTo.y - me.y;
      me.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (!faceTo.spot?.face || faceTo.spot.wander || faceTo.ld) faceTo.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
    }
    state.path = [];
    if (spot.use) { const t = spot.use(); if (t) { sfx('select'); setTalk(t); } return; }
    sfx('select');
    setTalk(spot.talk());
  };

  /** What is in front of the player (also across a shop counter, like the games). */
  const ahead = (): { spot: Spot; actor?: Actor } | null => {
    const me = state.me!;
    const [dx, dy] = DIRS[me.dir];
    const pet = state.pet;
    if (pet && !state.petBall && follower && pet.x === me.x + dx && pet.y === me.y + dy && !pet.moving) {
      const nm = follower.name ?? '';
      return { spot: { id: 'pet', kind: 'npc', x: pet.x, y: pet.y, talk: () => {
        if (follower.species) playCry(follower.species);
        const r = follower.talk?.(!!mapRef.current && nearWater(mapRef.current, pet.x, pet.y)) ?? { text: `${iga(nm)} 이쪽을 바라보고 있다.`, emotion: 1 };
        state.petEmote = { e: r.emotion, t0: performance.now() };
        return { name: nm, text: r.text };
      } }, actor: pet };
    }
    for (const k of [1, 2]) {
      const x = me.x + dx * k, y = me.y + dy * k;
      const a = state.npcs.find(n => n.x === x && n.y === y);
      if (a?.spot) return { spot: a.spot, actor: a };
      const s = signAt(x, y);
      if (s) return { spot: s };
      const v = k === 1 ? [...state.others.values()].find(o => o.x === x && o.y === y) : undefined;
      if (v) return { spot: { id: 'v', kind: 'npc', x, y, talk: () => ({ name: v.visitor!.name, text: `${iga(v.visitor!.name)} 손을 흔들고 있다!\n\n무엇을 할까?`, gfx: v.visitor!.look, choices: visitorChoices?.(v.visitor!) }) }, actor: v };
      if (k === 1 && map && map.walk[y]?.[x] === '1') break; // open floor: no reaching over it
    }
    return null;
  };

  /** The interaction hint (I-icons): what you face and could use A on, only the tile in front (or across a counter
   *  indoors, or to someone facing you over it), never wild Pokemon you would bump into. */
  type Hint = { kind: 'talk' | 'check' | 'heart' | 'exit'; x: number; y: number; tall: boolean; dir: Dir; who?: Actor };
  const hintAhead = (): Hint | null => {
    const me = state.me;
    if (!me || !map) return null;
    const [dx, dy] = DIRS[me.dir];
    const fx = me.x + dx, fy = me.y + dy;
    if (pc && map.pcs?.some(q => q[0] === fx && q[1] === fy)) return { kind: 'check', x: fx, y: fy, tall: false, dir: me.dir };
    const a = ahead();
    if (a) {
      const sp = a.spot, at = a.actor ? { x: a.actor.fx, y: a.actor.fy } : { x: sp.x + map.pad, y: sp.y + map.pad };
      const far = Math.abs(Math.round(at.x) - me.x) + Math.abs(Math.round(at.y) - me.y) > 1;
      const back: Dir = me.dir === 'up' ? 'down' : me.dir === 'down' ? 'up' : me.dir === 'left' ? 'right' : 'left';
      // Across a tile: counters indoors; outdoors only someone looking back at you (a stall), never through a wall or trees.
      if (far && isOutdoor(mapKey, map) && a.actor?.dir !== back) return null;
      if (sp.onTouch || sp.hint === 'none') return null;
      const kind = sp.id === 'pet' || sp.id.startsWith('ranch:') ? 'heart' : sp.hint ?? (sp.kind === 'sign' || sp.kind === 'mon' || sp.gfx === 'none' ? 'check' : 'talk');
      return { kind, x: at.x, y: at.y, tall: !!a.actor && sp.gfx !== 'none', dir: me.dir, who: a.actor };
    }
    const w = warpAt(fx, fy);
    if (w && destOf(w.to) && !escalatorAt(fx, fy)) return { kind: 'exit', x: fx, y: fy, tall: false, dir: me.dir };
    return null;
  };

  /** Every button press, from any input, lands here. */
  /** The registered item: fishing faces the water in front; other items are the caller's. */
  const applyItem = () => {
    if (state.busy || !state.me || state.me.moving || !map) return;
    if (onItem?.(mapKey) !== 'fish') return;
    const [dx, dy] = DIRS[state.me.dir];
    if (map.water?.[state.me.y + dy]?.[state.me.x + dx] === '1' && fish) { sfx('select'); state.path = []; setTalk(fish(mapKey, state.me.x + dx - map.pad, state.me.y + dy - map.pad)); }
    else setTalk({ name: '', text: '여기서는 낚싯대를 쓸 수 없다. 물을 바라보고 써 보자.' });
  };
  /** What the caller does with a tile (마이 하우스: a field's cell opens its zone's settings); true = it was taken. */
  const useTileAt = (x: number, y: number): boolean => {
    if (!useTileRef.current || !map) return false;
    const r = useTileRef.current(mapKey, x - map.pad, y - map.pad, map.water?.[y]?.[x] === '1');
    if (r === false) return false;
    state.path = []; if (r) setTalk(r);
    return true;
  };
  const press = (b: Btn) => {
    if (ui.current) return ui.current(b);
    if (state.busy || !state.me) return;
    if (b === 'A') {
      if (state.me.moving) return;
      // A PC right in front (the Pokémon Center's, a room's): before any sign on the same tile.
      const [fx, fy] = DIRS[state.me.dir];
      if (pc && map?.pcs?.some(q => q[0] === state.me!.x + fx && q[1] === state.me!.y + fy)) { sfx('select'); state.path = []; setTalk(pc()); return; }
      if (useTileAt(state.me.x + DIRS[state.me.dir][0], state.me.y + DIRS[state.me.dir][1])) return;
      const a = ahead();
      if (a) open(a.spot, a.actor);
      else if (map) {
        const [dx, dy] = DIRS[state.me.dir];
        const tx = state.me.x + dx, ty = state.me.y + dy;
        const water = map.water?.[ty]?.[tx] === '1';
        const deep = !state.surfing && map.surf?.[ty]?.[tx] === '1';
        if (deep && canSurf) {
          sfx('select'); state.path = [];
          setTalk({ name: '', text: '물이 깊고 푸르다.\n\n파도타기를 쓸까?', choices: [
            { label: '파도타기', run: () => { const me = state.me!; if (follower?.species) setCutin({ species: follower.species, n: Date.now() }); setTimeout(() => { state.surfing = true; sfx('confirm'); tryStepRef.current?.(me, me.dir, false, true); }, follower?.species ? 900 : 0); } },
            ...(water && fish ? [{ label: '낚시하기', run: () => setTalk(fish(mapKey, tx - map.pad, ty - map.pad)) }] : []),
            { label: '그만두기', run: () => undefined },
          ] });
        } else if (water && fish) { sfx('select'); state.path = []; setTalk(fish(mapKey, tx - map.pad, ty - map.pad)); }
        else if (deep) { sfx('select'); setTalk({ name: '', text: '물이 깊고 푸르다.\n\n포켓몬의 힘을 빌리면 건너갈 수 있을 것 같다. (물보라 배지)' }); }
      }
    }
    else if (b === 'X') { sfx('select'); setMenu('x'); }
    else if (b === 'Y') { sfx('select'); setMenu('y'); }
  };

  // Scenes: run queued story scenes one at a time once the map and its people are in place.
  const talkClosed = useRef<(() => void) | null>(null);
  const tryStepRef = useRef<((a: Actor, d: Dir, run?: boolean, force?: boolean) => boolean) | null>(null);
  useEffect(() => {
    let running = false;
    const until = (ok: () => boolean) => new Promise<void>(res => { const tick = () => (ok() ? res() : setTimeout(tick, 30)); tick(); });
    const run = async () => {
      if (running || !sceneQueue.length || !state.me || !map) return;
      running = true;
      while (sceneQueue.length) {
        const sc = sceneQueue.shift()!;
        state.busy = true;
        state.path = [];
        for (const st of sc.steps) {
          const actor = (id: string) => (id === 'me' ? state.me : state.npcs.find(a => a.spot?.id === id));
          // The camera turns to whoever acts in the scene (back to you when you move or the scene ends).
          if ('who' in st) { const f = st.who === 'me' ? null : actor(st.who) ?? state.focus; if (f !== state.focus) { state.focus = f; state.camGlide = true; } }
          if ('walk' in st) {
            for (const d of st.walk) {
              const a = actor(st.who);
              if (!a) break;
              await until(() => !a.moving);
              const [dx, dy] = DIRS[d];
              a.dir = d; a.x += dx; a.y += dy; a.moving = true; a.t = 0; a.dur = WALK_MS; a.step++;
            }
            const a = actor(st.who);
            if (a) await until(() => !a.moving);
          } else if ('face' in st) { const a = actor(st.who); if (a) a.dir = st.face; }
          else if ('say' in st) { await new Promise<void>(res => { talkClosed.current = res; setTalk(st.say); }); }
          else if ('hide' in st) { if (state.focus?.spot?.id === st.hide) { state.focus = null; state.camGlide = true; } state.npcs = state.npcs.filter(a => a.spot?.id !== st.hide); }
          else await new Promise(res => setTimeout(res, st.wait));
        }
        state.busy = false;
        if (state.focus) { state.focus = null; state.camGlide = true; }
        sc.done();
      }
      running = false;
    };
    sceneKick = () => void run();
    const t = setTimeout(run, 400);   // a scene queued before this town mounted
    return () => { clearTimeout(t); sceneKick = null; };
  }, [map]);

  /** Fast travel: fade out and appear inside the building's entrance (or on the plaza). */
  useEffect(() => {
    travelTo = (dest, at, tries = 0) => {
      if (!(MAP_VALUES.has(dest) || isRegionKey(dest))) return;
      // busy (a door's fade, a dialogue): wait for it rather than dropping the trip (a paid taxi, a friend followed)
      if (state.busy || busyRef.current) { if (tries < 40) setTimeout(() => travelTo?.(dest, at, tries + 1), 250); return; }
      state.busy = true;
      state.path = [];
      sfx('confirm');
      setFade(true);
      loadMap(dest).then(m => sceneReady(dest, m)).then(m => {
        const door = m.warps.find(w => { const d = destOf(w.to); return !!d && (d === OUTSIDE || isRegionKey(d)); });
        const stairs = m.warps.find(w => destOf(w.to)); // upstairs rooms: arrive beside the stairs
        state.arrive = at ?? (isOutdoor(dest, m) ? null : door ? (door.dir ? { x: door.x + DIRS[door.dir][0], y: door.y + DIRS[door.dir][1], dir: door.dir } : { x: door.x, y: door.y - 1, dir: 'up' }) : stairs ? { x: stairs.x + 1, y: stairs.y, dir: 'right' } : null);
        setTimeout(() => {
          if (dest === mapKey && state.me && state.arrive) { const a = state.arrive; Object.assign(state.me, { x: a.x, y: a.y, fx: a.x, fy: a.y, dir: a.dir, low: a.low || undefined }); if (state.pet) Object.assign(state.pet, { x: a.x, y: a.y, fx: a.x, fy: a.y, low: a.low || undefined }); state.arrive = null; state.door = null; }
          setMapKey(dest);
          setTimeout(() => { setFade(false); state.busy = false; }, 160);
        }, 260);
      }, () => { setFade(false); state.busy = false; });
    };
    return () => { travelTo = null; };
  });

  /** Doors: fade out, load the other map, come out at the matching warp. */
  const takeWarp = (w: MapData['warps'][number]) => {
    let dest = destOf(w.to);
    if (!dest) return;
    if (alias) {
      const r = alias(dest);
      if (typeof r !== 'string') { state.path = []; setTalk(r); return; }
      dest = r;
    }
    state.busy = true;
    state.path = [];
    sfx('confirm');
    setFade(true);
    loadMap(dest).then(m => sceneReady(dest!, m)).then(m => {
      const fix = warpFix?.(dest)?.[w.id];
      const t0 = m.warps[w.id] ?? m.warps[0];
      const t = fix ? { ...t0, x: fix[0] + m.pad, y: fix[1] + m.pad } : t0;
      // Map edges say which way you walk in; doors drop you below (outside) or above (rooms); an animated door
      // opens and you step out of it; off an escalator you step onto the floor beside it.
      const free = (x: number, y: number) => m.walk[y]?.[x] === '1' && !m.warps.some(o => o.x === x && o.y === y);
      const esc = m.escalators?.some(e => e[0] === t.x && e[1] === t.y);
      const side = esc ? (['right', 'down', 'left', 'up'] as Dir[]).find(d => free(t.x + DIRS[d][0], t.y + DIRS[d][1])) : undefined;
      state.arrive = t.dir ? { x: t.x + DIRS[t.dir][0], y: t.y + DIRS[t.dir][1], dir: t.dir }
        : side ? { x: t.x + DIRS[side][0], y: t.y + DIRS[side][1], dir: side }
          : m.doors?.some(d => d.x === t.x && d.y === t.y) && free(t.x, t.y + 1) ? { x: t.x, y: t.y, dir: 'down', door: true }
            : isOutdoor(dest, m) ? { x: t.x, y: t.y + 1, dir: 'down' } : { x: t.x, y: t.y - 1, dir: 'up' };
      setTimeout(() => {
        // A warp within the same map (지하대동굴's ladders): just move.
        if (dest === mapKey && state.me && state.arrive) { const a = state.arrive; Object.assign(state.me, { x: a.x, y: a.y, fx: a.x, fy: a.y, dir: a.dir, low: a.low || undefined }); if (state.pet) Object.assign(state.pet, { x: a.x, y: a.y, fx: a.x, fy: a.y, low: a.low || undefined }); state.arrive = null; state.door = null; }
        setMapKey(dest);
        setTimeout(() => { setFade(false); state.busy = false; }, 160);
      }, 260);
    }, () => { setFade(false); state.busy = false; });
  };

  // Keyboard: WASD / arrows walk (or move the cursor in menus), U = A, I = B, O = X menu, P = Y menu
  // (Space/Enter = A, Esc = B too), Shift = run. The mouse can click to walk / talk.
  useEffect(() => {
    const keys: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', [keyFor('up')]: 'up', [keyFor('down')]: 'down', [keyFor('left')]: 'left', [keyFor('right')]: 'right' };
    const btnKeys: Record<string, Btn> = { ' ': 'A', Enter: 'A', Escape: 'B', Backspace: 'B', [keyFor('A')]: 'A', [keyFor('B')]: 'B', [keyFor('X')]: 'X', [keyFor('Y')]: 'Y' };
    const run = keyFor('run');
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') return;
      if (document.querySelector('.overlay')) return; // a window is open over the town
      const k = keyOf(e);
      // 빠른 검색 (Ctrl+K); any other browser shortcut is the browser's own (Ctrl+R must not use the registered item)
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') { if (searchRef.current && !talkRef.current) { e.preventDefault(); setMenu(null); searchRef.current(); } return; }
      if ((e.ctrlKey || e.metaKey || e.altKey) && run !== 'Control' && run !== 'Alt') return;
      if (k === run) { state.runHeld = true; return; }
      if (k === keyFor('item') && !e.repeat && !busyRef.current && onItem) { e.preventDefault(); applyItem(); return; }
      if (k === keyFor('bike') && !e.repeat && !busyRef.current && !ui.current && mapRef.current && isOutdoor(mapKeyRef.current, mapRef.current) && bikeKeyRef.current) { e.preventDefault(); if (!state.surfing && mapRef.current.shallow?.[state.me?.y ?? -1]?.[state.me?.x ?? -1] === '1') { toast('물속에서는 자전거를 탈 수 없어요.'); return; } bikeKeyRef.current(); return; }
      if (k === keyFor('map') && !e.repeat && !busyRef.current && !ui.current && mapRef.current && isOutdoor(mapKeyRef.current, mapRef.current)) { e.preventDefault(); setBigMap(true); return; }
      const act = actionOf(k);   // the first action on this key wins: a player's own older binding of K / J stays theirs
      if ((act === 'phone' || act === 'card') && !e.repeat && !busyRef.current && !ui.current && !state.busy && hotkeyRef.current) { e.preventDefault(); hotkeyRef.current(act); return; }
      const d = keys[k];
      if (d) {
        e.preventDefault();
        if (busyRef.current) { if (!e.repeat || !state.held.includes(d)) press(d); return; }
        state.held = [...state.held.filter(x => x !== d), d];
        state.path = [];
        return;
      }
      const b = btnKeys[k];
      if (b && !e.repeat) { e.preventDefault(); press(b); }
    };
    const up = (e: KeyboardEvent) => {
      const k = keyOf(e);
      if (k === run) state.runHeld = false;
      if (keys[k]) state.held = state.held.filter(x => x !== keys[k]);
    };
    const blur = () => { state.held = []; state.runHeld = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  });

  // The tile under the mouse (hoverTip): kept while the pointer stays on one tile, re-read every second for the time left.
  const [hover, setHover] = useState<{ x: number; y: number; px: number; py: number } | null>(null);
  const [, setHoverTick] = useState(0);
  useEffect(() => { if (!hover) return; const t = setInterval(() => setHoverTick(n => n + 1), 1000); return () => clearInterval(t); }, [hover]);
  /** The tile under the pointer (padded). */
  const tileUnder = (e: React.PointerEvent<HTMLCanvasElement>): [x: number, y: number, low?: boolean] => {
    const r = e.currentTarget.getBoundingClientRect(), z = state.zoom, S = state.tilted ? world3.current : null;
    if (S && map?.spans) {   // a bridge: its deck, or the ground seen under it
      const at = (Z: number) => { const q = S.pickAt(e.clientX - r.left, e.clientY - r.top, Z); return { x: Math.floor(q.X / TILE), y: Math.floor(q.Y / TILE) }; };
      const p = pickSpan(map.spans, q => S.zAt((q.x + q.w / 2) * TILE, (q.y + 0.5) * TILE), at);
      if (p) return [p.x, p.y, p.low];
    }
    if (S) { const q = S.pick(e.clientX - r.left, e.clientY - r.top); return [Math.floor(q.X / TILE), Math.floor(q.Y / TILE)]; }
    return [Math.floor(((e.clientX - r.left) / z + state.cam.x) / TILE), Math.floor(((e.clientY - r.top) / z + state.cam.y) / TILE)];
  };
  const onHover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!hoverTip || e.pointerType !== 'mouse' || !map) { if (hover) setHover(null); return; }
    const r = e.currentTarget.getBoundingClientRect(), [hx, hy] = tileUnder(e), tx = hx - map.pad, ty = hy - map.pad;
    const px = e.clientX - r.left, py = e.clientY - r.top;
    setHover(h => (h && h.x === tx && h.y === ty && Math.abs(h.px - px) < 24 && Math.abs(h.py - py) < 24 ? h : { x: tx, y: ty, px, py }));
  };
  const tipText = hover && hoverTip && !busyUi ? hoverTip(mapKey, hover.x, hover.y) : null;

  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return; // right click = B (ui/keys.ts), not a walk
    if (!map || !state.me || busyRef.current || state.busy || settings.townTap === false) return;
    const [tx, ty, tlow] = tileUnder(e);
    const me = state.me;
    if (useTileAt(tx, ty)) return;
    const S = state.tilted ? world3.current : null, r = e.currentTarget.getBoundingClientRect(), z = state.zoom;
    const hit = (n: Actor) => { const q = S!.project(n.fx * TILE + 8, n.fy * TILE + 13, footZ(S!, n)), dx = (e.clientX - r.left) / z - q.x, dy = (e.clientY - r.top) / z - q.y; return Math.abs(dx) < 10 && dy > -26 && dy < 5; };
    const npc = S ? state.npcs.filter(n => (n.spot?.gfx !== 'none' || !!n.spot?.prefab) && !n.spot?.flat && hit(n)).sort((a, b) => b.fy - a.fy)[0] ?? state.npcs.find(n => n.x === tx && n.y === ty) : state.npcs.find(n => n.x === tx && (n.y === ty || n.y === ty + 1));
    const sign = signAt(tx, ty);
    const spot = npc?.spot ?? sign;
    if (spot) {
      const tgt = npc ?? { x: tx, y: ty };
      if (Math.abs(me.x - tgt.x) + Math.abs(me.y - tgt.y) === 1) return open(spot, npc);
      const path = route(tgt.x, tgt.y, true) ?? route(tgt.x, tgt.y + 2, false);
      if (path) {
        state.path = path;
        state.afterPath = () => {
          const a = state.me!;
          a.dir = tgt.x > a.x ? 'right' : tgt.x < a.x ? 'left' : tgt.y > a.y ? 'down' : 'up';
          open(spot, npc);
        };
      }
      return;
    }
    const path = route(tx, ty, false, me, tlow);
    if (path) { state.path = path; state.afterPath = null; }
  };

  const stickDir = (): { dir: Dir | null; run: boolean; vx?: number; vy?: number } => {
    const v = state.stick;
    if (!v) return { dir: null, run: false };
    const m = Math.hypot(v.x, v.y);
    if (m < 0.3) return { dir: null, run: false };
    const dir: Dir = Math.abs(v.x) > Math.abs(v.y) ? (v.x > 0 ? 'right' : 'left') : v.y > 0 ? 'down' : 'up';
    // four directions only: the stronger axis
    const [vx, vy] = DIRS[dir];
    // Running on a touch pad is the B button only (held, or switched on in the settings), not a full push.
    return { dir, run: false, vx, vy };
  };

  useEffect(() => {
    if (!map) return;
    const below = map.scene ? new Image() : img(layerUrl(mapKey, 'below'));
    const above = map.scene ? new Image() : img(layerUrl(mapKey, 'above'));
    let raf = 0;
    let last = performance.now();
    // the throttles live in `state` (this effect is rebuilt on every render; local lets would reset them)
    /** What a step of yours stirs up: the 다우징 sense ('?' a few tiles off, '!' right by it; the follower's balloon on the
     *  plaza, over your own head elsewhere: the phone's Rotom), and wild ones noticing you. */
    const noticeStep = (me0: Actor) => {
      if (!map || busyRef.current || state.focus) return;
      const nowT = performance.now();
      if (sense && nowT - (state.senseAt ?? 0) > 3000) {
        const e = sense({ map: mapKey, x: me0.x - map.pad, y: me0.y - map.pad });
        if (e !== null) { state.senseAt = nowT; state.petEmote = { e, t0: nowT }; return; }
      }
      // The follower comes to the water's edge (the plaza's pond): a balloon by its types; one that loves water dabbles in it.
      if (state.pet && !state.petBall && follower?.water) {
        const p = state.pet, wet = nearWater(map, p.x, p.y), came = wet && !state.petWet; state.petWet = wet;
        if (came && !state.petEmote && nowT - state.petWaterAt > 25000) {
          const r = follower.water(); state.petWaterAt = nowT; state.petEmote = { e: r.e, t0: nowT };
          const at = r.play ? Object.values(DIRS).find(([wx, wy]) => map.water?.[p.y + wy]?.[p.x + wx] === '1') : undefined;
          if (at) wadeFx(mapKey, p.x + at[0] - map.pad, p.y + at[1] - map.pad, true, 500);
        }
      }
      // 야생 반응 (owner's pick 24): a wild one a few tiles from you notices you: it cries (once a minute at most) and shows a
      // balloon by its mood (bold '!', shy '…', others '?'; sleepers sleep on); a partner beside you answers with its own.
      if (nowT - (state.wildCryAt ?? 0) <= 9000) return;
      const near = state.npcs.find(n => n.spot?.kind === 'mon' && n.spot.id.startsWith('wild:') && n.spot.temper !== 'sleep' && Math.abs(n.x - me0.x) + Math.abs(n.y - me0.y) <= 3 && nowT - (wildHeard.get(n.spot.id) ?? -1e9) > 60000);
      if (!near?.spot) return;
      const t = near.spot.temper;
      wildHeard.set(near.spot.id, nowT); state.wildCryAt = nowT;
      spotReact(near.spot.id, t === 'bold' ? EMO_SURPRISE : t === 'shy' ? EMO_SAD : EMO_CURIOUS, 'hop');
      if (near.spot.species) playCry(near.spot.species);
      if (state.pet && !state.petEmote) state.petEmote = { e: t === 'bold' ? EMO_ANGRY : EMO_CURIOUS, t0: nowT };
    };
    /** The follower takes the tile you just left (hopping a ledge too when it is two tiles off in a line). */
    const followTo = (pet: Actor, x: number, y: number, dur: number) => {
      if (pet.bd) { const T = pet.bd.trail, j = state.me && ledgeAt(state.me.x + DIRS[state.me.dir][0], state.me.y + DIRS[state.me.dir][1]); T.push({ x, y, ...(j ? { hop: true } : {}) }); if (follower?.idle && !busyRef.current && !state.focus && !state.petEmote && Math.random() < 1 / 120) { const e = follower.idle(); if (e !== null) state.petEmote = { e, t0: performance.now() }; } return; }
      const ddx = x - pet.x, ddy = y - pet.y;
      pet.dir = ddx > 0 ? 'right' : ddx < 0 ? 'left' : ddy > 0 ? 'down' : 'up';
      pet.jump = (Math.abs(ddx) === 2 && !ddy) || (Math.abs(ddy) === 2 && !ddx) ? !!ledgeAt(pet.x + ddx / 2, pet.y + ddy / 2) : false;
      pet.x = x; pet.y = y; pet.moving = true; pet.t = 0; pet.dur = pet.jump ? WALK_MS * 1.8 : dur; pet.step++;
      // Now and then it shows how it feels on its own (HGSS).
      if (follower?.idle && !busyRef.current && !state.focus && !state.petEmote && Math.random() < 1 / 120) {
        const e = follower.idle();
        if (e !== null) state.petEmote = { e, t0: performance.now() };
      }
    };
    // People's own doings (game/townActs.ts; owner's report, 2026-12: everybody but the desk clerks stood like statues): they go
    // from stop to stop with a stay at each, glance about, look at you walking by, chat with a friend, play tag. Only the
    // eye and only this screen; the walking itself is an order (spotSend's), so it waits only while you talk right beside it.
    const noStop = (x: number, y: number, n: Actor): boolean => {
      if (keepSet(mapKey).has(`${x - map.pad},${y - map.pad}`)) return true;
      if ((warpsOf(mapKey, map) ?? []).some(w => Math.abs(w.x - x) + Math.abs(w.y - y) <= 2)) return true;
      // in front of somebody who keeps a place (a clerk behind a counter is talked to from two cells away)
      return state.npcs.some(f => { if (f === n || f.spot?.kind !== 'npc' || f.spot.wander || f.ld || f.spot.flat) return false; const [fx, fy] = DIRS[f.dir]; return (f.x + fx === x && f.y + fy === y) || (f.x + fx * 2 === x && f.y + fy * 2 === y); });
    };
    const lifeStep = (n: Actor, L: SpotLife, now: number) => {
      const id = n.spot!.id, set = getState().settings, calm = !!(set.reduceMotion || set.lowFx);
      const st = (n.lf ??= { i: -1, next: now + 2500 + Math.random() * 9000, look: now + 2000 + Math.random() * 6000, seen: 0, face: n.spot!.face ?? n.dir, tag: now + 8000 + Math.random() * 8000 });
      if (orders.has(id)) return;
      const me = state.me, gap = me ? Math.abs(me.x - n.x) + Math.abs(me.y - n.y) : 99;
      const toward = (tx: number, ty: number): Dir => (Math.abs(tx - n.x) > Math.abs(ty - n.y) ? (tx > n.x ? 'right' : 'left') : ty > n.y ? 'down' : 'up');
      // you walk by: a look your way, then back to what it was doing
      if (me && me.moving && gap > 0 && gap <= 2 && now > st.seen + 9000) {
        st.seen = now; n.dir = toward(me.x, me.y);
        st.look = now + 1800 + Math.random() * 1200; st.next = Math.max(st.next, now + 1500);
        return;
      }
      const mate = L.chat ? state.npcs.find(a => a.spot?.id === L.chat) : undefined;
      if (now > st.look) {
        st.look = now + (calm ? 9000 : 3500) + Math.random() * 6000;
        if (mate && !mate.moving && !orders.has(L.chat!) && Math.abs(mate.x - n.x) + Math.abs(mate.y - n.y) === 1) {
          // side by side with its friend: they turn to each other, a balloon over one of them
          n.dir = toward(mate.x, mate.y); mate.dir = BACK[n.dir];
          spotReact(Math.random() < 0.5 ? id : L.chat!, CHAT_EMO[Math.floor(Math.random() * CHAT_EMO.length)]!, 'hop');
          st.look = now + 2600 + Math.random() * 2500;
          if (mate.lf) mate.lf.look = Math.max(mate.lf.look, now + 6000);
        } else if (L.look) {
          const ways = (L.look === true ? (Object.keys(DIRS) as Dir[]) : L.look).filter(d => d !== st.face);
          n.dir = n.spot!.wander || n.dir === st.face ? ways[Math.floor(Math.random() * ways.length)] ?? st.face : st.face;
          if (n.dir !== st.face) st.look = now + 1200 + Math.random() * 1800;   // a glance is short
        }
      }
      if (!L.stops) return;
      const stay = (j: number, ok: boolean) => { const [a, b] = L.stops![j]?.stay ?? [7, 15]; return (a + Math.random() * (b - a)) * 1000 * (calm ? 2.5 : 1) * (ok ? 1 : 0.3); };
      const send = (to: { x: number; y: number }, near: boolean, run: boolean, then: (ok: boolean) => void) => {
        st.next = now + ORDER_MS + 2000;
        orders.set(id, { to, near, run, left: ORDER_MS, stuck: 0, then: ok => { if (!ok) { st.face = n.dir; st.next = performance.now() + 2500 + Math.random() * 3000; } then(ok); if (noStop(n.x, n.y, n)) st.next = performance.now() + 900; } });
      };
      // tag: runs up to the other one, who then runs off
      if (L.tag && !calm && now > st.tag) {
        st.tag = now + 14000 + Math.random() * 12000;
        const it = state.npcs.find(a => a.spot?.id === L.tag);
        if (it && !orders.has(L.tag) && Math.abs(it.x - n.x) + Math.abs(it.y - n.y) <= 16) {
          send({ x: it.x - map.pad, y: it.y - map.pad }, true, true, ok => {
            if (!ok) return;
            st.face = n.dir; st.i = -1; st.next = performance.now() + 3500 + Math.random() * 2500;
            spotReact(id, 9, 'hop'); spotReact(L.tag!, 7, 'hop');
            if (it.lf) it.lf.next = performance.now() + 500;
          });
          return;
        }
      }
      if (now < st.next) return;
      // off to its friend for a word, now and then
      if (mate && !calm && Math.random() < 0.35 && !mate.moving && !orders.has(L.chat!) && Math.abs(mate.x - n.x) + Math.abs(mate.y - n.y) > 1) {
        send({ x: mate.x - map.pad, y: mate.y - map.pad }, true, false, ok => {
          if (!ok) return;
          st.face = n.dir; st.i = -1; st.look = 0; st.next = performance.now() + 9000 + Math.random() * 6000;
          if (mate.lf) mate.lf.next = Math.max(mate.lf.next, performance.now() + 9000);
        });
        return;
      }
      const free = L.stops.map((_, j) => j).filter(j => j !== st.i && !blocked(L.stops![j]!.x + map.pad, L.stops![j]!.y + map.pad, n) && (L.stops![j]!.x + map.pad !== n.x || L.stops![j]!.y + map.pad !== n.y));
      if (!free.length) { st.next = now + 4000; return; }
      const j = free[Math.floor(Math.random() * free.length)]!, stop = L.stops[j]!;
      send({ x: stop.x, y: stop.y }, false, !!L.run && !calm, ok => {
        st.next = performance.now() + stay(j, ok);
        if (!ok) return;
        st.i = j; st.face = stop.face ?? n.dir; n.dir = st.face;
        st.look = performance.now() + 2500 + Math.random() * 4000;
        if (stop.emo !== undefined && Math.random() < 0.6) spotReact(id, stop.emo, 'hop');
      });
    };
    const tryStep = (a: Actor, d: Dir, run = false, force = false): boolean => {
      a.dir = d;
      const [dx, dy] = DIRS[d];
      if (a === state.me && !force) {
        const tx = a.x + dx, ty = a.y + dy;
        // A ledge: hop down it (only the way it faces).
        if (ledgeAt(tx, ty) === d && !state.surfing) {
          if (blocked(tx + dx, ty + dy, a) || warpAt(tx + dx, ty + dy)) return false;
          if (state.pet) followTo(state.pet, a.x, a.y, WALK_MS * 1.8);
          a.x += dx * 2; a.y += dy * 2; a.moving = true; a.t = 0; a.dur = WALK_MS * 1.8; a.running = false; a.jump = true; a.step++;
          sfx('jump');
          onMove?.({ map: mapKey, x: a.x, y: a.y, dir: d, ...levelTag(a) });
          return true;
        }
        // A door: it slides or swings open first, then you walk in.
        const w = warpAt(tx, ty), dr = w && destOf(w.to) ? doorAt(tx, ty) : undefined;
        if (dr && !state.door) {
          state.busy = true;
          state.path = [];
          state.door = { x: tx, y: ty, i: dr.i, t0: performance.now(), mode: 'open' };
          sfx('door');
          setTimeout(() => { state.busy = false; if (state.door) state.door.mode = 'held'; tryStep(a, d, false, true); }, DOOR_FRAME_MS * 3 + 40);
          return true;
        }
        // An escalator: you ride it away (the fade starts as you step on).
        if (w && destOf(w.to) && escalatorAt(tx, ty) && !blocked(tx, ty, a)) {
          const ok = tryStep(a, d, false, true);
          if (ok) takeWarp(w);
          return ok;
        }
      }
      // 더트자전거 (game/bike.ts): a field obstacle (game/obstacles.ts) right ahead is hopped over, like a ledge both ways.
      if (a === state.me && !force && !state.surfing && bikeRef.current?.(mapKey)?.hop && state.npcs.some(n => n.x === a.x + dx && n.y === a.y + dy && n.spot?.id.startsWith('obs:'))
        && !blocked(a.x + dx * 2, a.y + dy * 2, a) && !warpAt(a.x + dx * 2, a.y + dy * 2)) {
        if (state.pet) followTo(state.pet, a.x, a.y, WALK_MS * 1.6);
        a.x += dx * 2; a.y += dy * 2; a.moving = true; a.t = 0; a.dur = WALK_MS * 1.6; a.running = true; a.jump = true; a.step++;
        sfx('jump');
        onMove?.({ map: mapKey, x: a.x, y: a.y, dir: d, ...levelTag(a) });
        return true;
      }
      // Pushing on into a wandering Pokemon or person for a moment swaps places with it (owner's call: a wanderer never blocks
      // a path; a single bump still stops, so talking to them works as before).
      if (a === state.me && !force && !state.surfing) {
        const nx = a.x + dx, ny = a.y + dy, t = performance.now();
        const w = state.npcs.find(n => n.x === nx && n.y === ny && (n.spot?.wander || n.ld) && !n.spot!.onTouch && n.spot!.habitat !== 'sea' && !n.spot!.flat && !n.moving);
        if (w) {
          const p = state.push;
          if (!p || p.a !== w || (t - p.last > 220 && state.frames - p.n > 1)) state.push = { a: w, t0: t, last: t, n: state.frames };
          else {
            p.last = t; p.n = state.frames;
            if (t - p.t0 >= PUSH_MS) {
              w.x = -999; const stuck = blocked(nx, ny, a); w.x = nx;
              if (!stuck && !warpAt(a.x, a.y)) {
                state.push = null;
                w.x = a.x; w.y = a.y; w.dir = BACK[d]; w.moving = true; w.t = 0; w.dur = WALK_MS; w.step++; w.nextWander = t + 1500;
                return tryStep(a, d, run, true);
              }
            }
          }
        } else state.push = null;
      }
      const below = map.spans ? spanStep(a, dx, dy) : false;
      if (below === null) return false;
      if (!force && blocked(a.x + dx, a.y + dy, a)) {
        // Bumping into a wild Pokemon (or one running into you) starts the battle.
        if (!state.busy && !busyRef.current) {
          const wild = a === state.me ? state.npcs.find(n => n.x === a.x + dx && n.y === a.y + dy && n.spot?.onTouch)?.spot : a.spot?.onTouch && state.me && state.me.x === a.x + dx && state.me.y === a.y + dy ? a.spot : undefined;
          if (wild?.onTouch) { state.busy = true; wild.onTouch(); setTimeout(() => { state.busy = false; }, 1200); }   // no battle (nobody can fight): don't stay frozen
        }
        return false;
      }
      const wading = map.shallow?.[a.y + dy]?.[a.x + dx] === '1' && !state.surfing;
      if (a === state.me && wading && !state.surfing && bikeRef.current?.(mapKey)) bikeKeyRef.current?.();   /* into the water: off the bike (owner's call) */
      const ride = a === state.me && !state.surfing && !wading ? bikeRef.current?.(mapKey) ?? null : null, biking = !!ride;
      const dur = ride ? ride.ms : run ? RUN_MS : WALK_MS;
      if (a === state.me && state.pet) { followTo(state.pet, a.x, a.y, dur); state.pet.low = a.low; }
      if (a === state.me) noticeStep(a);
      a.was = underNow(a); a.low = below || undefined;
      const dry = map.shallow?.[a.y]?.[a.x] !== '1';
      a.x += dx; a.y += dy; a.moving = true; a.t = 0; a.dur = dur; a.running = run || biking; a.step++;
      // Footsteps (settings.footsteps): outdoors only, by the ground under the new tile.
      if (a === state.me && isOutdoor(mapKey, map)) footstep(wading ? 'wade' : state.surfing || map.under ? 'water' : map.grass?.[a.y]?.[a.x] === '1' ? 'grass' : map.roam?.[a.y]?.[a.x] === '1' ? 'sand' : 'ground', biking ? 'bike' : run ? 'run' : 'walk');
      if (a === state.me && wading) wadeFx(mapKey, a.x - map.pad, a.y - map.pad, dry, dur);
      if (a === state.me) {
        // Back on dry land: off the Surf blob.
        if (state.surfing && map.surf?.[a.y]?.[a.x] !== '1') state.surfing = false;
        onMove?.({ map: mapKey, x: a.x, y: a.y, dir: d, ...levelTag(a) });
      }
      return true;
    };
    tryStepRef.current = tryStep;
    if (location.search.includes('e2e')) (window as unknown as { __ptTown?: unknown }).__ptTown = state;
    if (location.search.includes('e2e')) (window as unknown as { __ptFlick?: unknown }).__ptFlick = (n?: number) => (world3.current && 'probe' in world3.current ? (world3.current as import('../scene/hd').SceneHd).probe(n) : null);
    // No diagonal steps anywhere (owner's call): two directions held at once walk the facing one only,
    // like the games (the latest key, the stick's stronger axis).
    const tryStepV = (a: Actor, _vx: number, _vy: number, face: Dir, run = false) => tryStep(a, face, run);
    /** Pokemon with bodies of their own (scene/monBody.ts): each goes where it likes, and its cell is the one it happens to stand on. */
    const bodies = (now: number, dt: number) => {
      const me = state.me; if (!me) return; const S = world3.current, hd = !!S?.scene && 'hd' in S.scene, all: Body[] = [], set = getState().settings, calm = !!(set.reduceMotion || set.lowFx), eye = { x: me.fx, y: me.fy, moving: me.moving };
      const having = (a: Actor, id: string | undefined, big = 1): Model | null => { const m = hd && id ? modelOf(monId(id)) : null; if (!m) { if (a.bd) { a.bd = undefined; a.fx = a.x; a.fy = a.y; } return null; } a.bd ??= newBody(a.fx, a.fy, HEADING[a.dir], now, Math.random); a.bk ??= kindOf(m, m.k * big); all.push(a.bd); return m; };
      const guided = (n: Actor) => { const m = hd && n.spot?.species ? modelOf(monId(n.spot.species)) : null; if (!m) { n.bs = undefined; return; } n.bs ??= newBody(n.fx, n.fy, HEADING[n.dir], now, Math.random); const re = reactions.get(n.spot!.id); if (re && re.motion === 'hop' && n.bs.hopped !== re.t0) { n.bs.hopped = re.t0; if (!calm) hop(n.bs, 2); } guide(n.bs, (n.bk ??= kindOf(m, m.k)), { now, me: eye, free: () => true, others: [], rnd: Math.random, calm }, n.fx, n.fy, HEADING[n.dir], dt / 1000, n.spot!.temper === 'sleep'); };
      const wilds = state.npcs.flatMap(n => { if (n.spot?.kind !== 'mon' || !n.spot.wander || n.spot.onTouch || n.spot.flat || orders.has(n.spot.id)) { if (n.bd) { n.bd = undefined; n.fx = n.x; n.fy = n.y; } if (n.spot?.kind === 'mon') guided(n); return []; } n.bs = undefined; const m = having(n, n.spot.species, n.spot.big ? 1.5 : 1); return m ? [{ n, m }] : []; }), pm = state.pet && (!state.surfing || state.pet.bd) ? having(state.pet, follower?.species) : null, env = (free: Env['free']): Env => ({ now, me: eye, free, others: all, rnd: Math.random, calm });
      for (const { n, m } of wilds) {
        const b = n.bd!, sp = n.spot!, sea = sp.habitat === 'sea';
        if (n.moving) { /* you pushed past it: it changes places with you */ n.moving = false; b.pushed = now + 700; b.goal = { x: n.x, y: n.y, v: 3.4, near: 0.12 }; }
        const free = (x: number, y: number) => { if (x === n.x && y === n.y) return true; if (blocked(x, y, n) || warpAt(x, y)) return false; if (sea && ((!sp.on && map.surf?.[y]?.[x] !== '1') || (map.shallow && map.shallow[y]?.[x] !== '1'))) return false; return map.ice?.[y]?.[x] !== '1' && map.keep?.[y]?.[x] !== '1' && (!map.flow || map.flow[y]?.[x] === '.'); }, e = env(free);
        if (b.pushed && now < b.pushed && b.goal) { move(b, n.bk!, e, dt / 1000, true); n.fx = b.x; n.fy = b.y; continue; } b.pushed = undefined;
        const re = reactions.get(sp.id); if (re && re.motion === 'hop' && b.hopped !== re.t0) { b.hopped = re.t0; hop(b, 2); }
        wild(b, n.bk!, e, { home: n.home, range: sp.wander! + 1.5, temper: sp.temper as 'shy', held: busyRef.current && Math.hypot(n.fx - me.fx, n.fy - me.fy) < 2.6, len: q => m.anims[q]?.len ?? 1 }); move(b, n.bk!, e, dt / 1000);
        n.fx = b.x; n.fy = b.y; n.x = Math.round(b.x); n.y = Math.round(b.y); n.dir = dirOf(b.h);
      }
      const p = state.pet; if (!p || !pm) state.petBall = null;
      if (p && pm) {
        const b = p.bd!, free = (x: number, y: number) => (!blocked(x, y, p) || (onTrail(b, x, y) && !state.npcs.some(n => n.x === x && n.y === y && !n.spot?.flat))) && !warpAt(x, y), short = (x: number, y: number) => !blocked(x, y, p) && !warpAt(x, y) && !spanAt(x, y), ride = !!bikeRef.current?.(mapKey) && !state.surfing, was = state.petBall;
        state.petStill = me.moving ? 0 : state.petStill + dt; state.petSlow = me.moving && me.dur < WALK_MS * 0.9 ? 0 : state.petSlow + dt;
        const q = state.petBall = ballStep(was, b, env(free), { riding: ride, swim: state.surfing, stillMs: state.busy ? 0 : state.petStill, slowMs: state.busy ? 0 : state.petSlow }, dt / 1000);
        if (q) {   // it has lost you: into its ball, and out of it again beside you (nothing jumps from place to place)
          if (q.phase === 'out' && was?.phase !== 'out') { p.bd = Object.assign(newBody(q.x, q.y, Math.atan2(-(me.fx - q.x), me.fy - q.y), now, Math.random), { until: now + 1600, look: { x: me.fx, y: me.fy, up: 0.5 }, lookAt: now + 1500 }); if (!calm) sfx('ball'); }
          const c = p.bd!; c.t += dt / 1000; c.walk = c.run = 0; p.fx = c.x; p.fy = c.y; p.moving = false; p.x = Math.round(c.x); p.y = Math.round(c.y); all.splice(all.indexOf(b), 1);
        }
        else { const e = { ...env(free), short }, talk = !!state.focus && state.focus.spot?.id === 'pet' || busyRef.current && Math.hypot(b.x - me.fx, b.y - me.fy) < 1.6; if (state.petEmote && b.hopped !== state.petEmote.t0) { b.hopped = state.petEmote.t0; if (!me.moving && state.petEmote.e !== EMO_ANGRY && !calm) hop(b, 2); }
          for (let left = Math.min(0.5, dt / 1000); left > 0; left -= 0.05) { /* (a slow device: in small steps, or it would fall behind there) */ partner(b, p.bk!, e, { held: talk, pace: 1000 / Math.max(60, me.dur), len: q => pm.anims[q]?.len ?? 1 }); move(b, p.bk!, e, Math.min(left, 0.05)); } p.fx = b.x; p.fy = b.y; p.x = Math.round(b.x); p.y = Math.round(b.y); p.moving = false; p.dir = dirOf(b.h); } }
    };
    /** how the partner looks on its way into its ball and out of it: size and light; null = not to be seen */
    const petShow = (now: number): { k: number; light?: [number, number, number, number] } | null => {
      const q = state.petBall; if (!q) return { k: 1 }; const t = now - q.t0; if (q.phase === 'in') return null;
      if (q.phase === 'back') { if (t >= MELT.melt) return null; const u = t / MELT.melt; return { k: 1 - 0.78 * u * u, light: [1.25, 0.4, 0.36, Math.min(1, u * 2.4)] }; }
      const u = (t - OUT.toss - OUT.open * 0.4) / OUT.grow; if (u < 0) return null; const v = Math.min(1, u); return { k: 0.18 + 0.82 * (1 - (1 - v) ** 3), light: [1.2, 1.16, 1.05, Math.max(0, 1 - Math.max(0, v - 0.45) / 0.55)] };
    };
    const advance = (a: Actor, dt: number) => {
      if (!a.moving) return;
      const left = Math.max(1, a.dur - a.t);
      a.t += dt;
      const k = Math.min(1, dt / left);
      a.fx += (a.x - a.fx) * k;
      a.fy += (a.y - a.fy) * k;
      if (a.t >= a.dur) { a.moving = false; a.jump = false; a.fx = a.x; a.fy = a.y; a.stoppedAt = performance.now(); }
    };
    // Gamepad (standard mapping, Switch layout: A right, B bottom, X top, Y left).
    const pollPad = () => {
      const gp = navigator.getGamepads?.().find(Boolean);
      if (!gp) return;
      if (document.querySelector('.overlay')) {
        // A window is open over the town: the pad works the window (d-pad / stick move focus, A presses, B = Esc), not the town.
        const ax0 = gp.axes[0] ?? 0, ay0 = gp.axes[1] ?? 0;
        const stick: Dir | null = Math.hypot(ax0, ay0) > 0.5 ? (Math.abs(ax0) > Math.abs(ay0) ? (ax0 > 0 ? 'right' : 'left') : ay0 > 0 ? 'down' : 'up') : null;
        const edge = (i: number) => !!gp.buttons[i]?.pressed && !state.pad.buttons[i];
        if (edge(1)) { const top = [...document.querySelectorAll<HTMLElement>('.overlay')].filter(o => o.getClientRects().length > 0).pop(); const el = document.activeElement as HTMLElement | null; if (el && top?.contains(el)) el.click(); else focusMove('down'); }
        else if (edge(0)) pressBack();
        else for (const [i, d] of [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']] as const) if (edge(i)) focusMove(d);
        if (stick && stick !== state.pad.winStick) focusMove(stick);
        state.pad.winStick = stick;
        gp.buttons.forEach((b, i) => { state.pad.buttons[i] = !!b?.pressed; });
        state.pad.dir = null; state.pad.v = [0, 0]; state.padRun = false;
        return;
      }
      const btns: [number, Btn][] = [[1, 'A'], [0, 'B'], [3, 'X'], [2, 'Y'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
      for (const [i, b] of btns) {
        const on = !!gp.buttons[i]?.pressed;
        if (on && !state.pad.buttons[i] && (b.length === 1 || busyRef.current)) press(b);
        state.pad.buttons[i] = on;
      }
      const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
      const dpad: Dir | null = gp.buttons[12]?.pressed ? 'up' : gp.buttons[13]?.pressed ? 'down' : gp.buttons[14]?.pressed ? 'left' : gp.buttons[15]?.pressed ? 'right' : null;
      const pvx = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0) || (Math.abs(ax) > 0.4 ? Math.sign(ax) : 0);
      const pvy = (gp.buttons[13]?.pressed ? 1 : 0) - (gp.buttons[12]?.pressed ? 1 : 0) || (Math.abs(ay) > 0.4 ? Math.sign(ay) : 0);
      state.pad.v = [pvx, pvy];
      state.pad.dir = dpad ?? (Math.hypot(ax, ay) > 0.4 ? (Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : ay > 0 ? 'down' : 'up') : null);
      state.padRun = !!gp.buttons[0]?.pressed;
    };
    // A slow phone: after two slow 5-second stretches, suggest 가벼운 모드 once.
    const perf = { t0: 0, n: 0, slow: 0, h0: 0, hn: 0, hs: 0 };
    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now; state.frames++;
      if (!document.hidden) {
        if (!perf.t0) perf.t0 = now;
        perf.n++;
        if (HD_LEVEL && state.coveredDrawAt) { perf.h0 = 0; perf.hn = 0; perf.hs = 0; }   // (a window's own work is not the town's)
        else if (HD_LEVEL && hdOn()) {
          perf.hn++;
          const span = now - perf.h0, crawl = perf.h0 > 0 && span > 900 && perf.hn / (span / 1000) < 12;   // hardly moving: judged at once, not after seconds of it
          if (span > 2500 || crawl) {
            const fps = perf.hn / (span / 1000), whole = perf.h0 > 0 && span < 8000; // not a stretch the page slept through
            perf.hs = whole && slowFps(fps, gfxLevel()) ? perf.hs + 1 : 0;
            if (perf.hs >= 2) { lowerGfx(); if (crawl) lowerGfx(); perf.hs = 0; }
            if (HD_FPS && whole) document.title = `${Math.round(fps)} fps · HD ${GFX_KO[gfxLevel()] ?? '평면'}`;
            perf.h0 = now; perf.hn = 0;
          }
        }
        if (now - perf.t0 > 5000) {
          perf.slow = perf.n / ((now - perf.t0) / 1000) < 28 ? perf.slow + 1 : 0;
          perf.t0 = now; perf.n = 0;
          const st = getState().settings;
          if (perf.slow >= 2 && !st.lowFx && !st.lowFxAsked) {
            setState({ settings: { ...st, lowFxAsked: true } });
            toast('화면이 느려 보여요. 설정에서 「가벼운 모드」를 켜면 부드러워질 수 있어요.');
          }
        }
      }
      pollPad();
      const me = state.me;
      if (!me) { raf = requestAnimationFrame(frame); return; }
      const sd = stickDir();
      const md = sd.dir ?? state.pad.dir; // the menu cursor follows the touch stick or the gamepad stick
      // In menus the stick moves the cursor: once per push, then (held) repeating, faster the longer it is held.
      if (busyRef.current) {
        const padDpad = !sd.dir && [12, 13, 14, 15].some(i => state.pad.buttons[i]); // the d-pad presses by itself
        if (padDpad) { /* handled in pollPad */ }
        else if (md && md !== state.lastStickDir) { press(md); state.stickRepeat = { at: now + 380, n: 0 }; }
        else if (md && state.stickRepeat && now >= state.stickRepeat.at) {
          press(md);
          state.stickRepeat = { at: now + Math.max(90, 170 - state.stickRepeat.n * 10), n: state.stickRepeat.n + 1 };
        }
        state.lastStickDir = padDpad ? null : md;
      } else { state.lastStickDir = md; state.stickRepeat = null; } // still held when a menu opens = no jump; a fresh push moves the cursor
      // A window over the town (a corner, the phone, the big map, the bag): nobody walks, a click path is dropped.
      const winOpen = !!document.querySelector('.overlay');
      if (winOpen) { state.path = []; state.afterPath = null; }
      if (!me.moving && !busyRef.current && !state.busy && !winOpen) {
        // Movement vector: held keys (latest key decides facing), else stick, else gamepad.
        let vx = 0, vy = 0, dir: Dir | null = null;
        if (state.held.length) {
          for (const h of state.held) { const [hx, hy] = DIRS[h]; if (hx) vx = hx; if (hy) vy = hy; }
          dir = state.held[state.held.length - 1];
        } else if (sd.dir) { vx = sd.vx ?? 0; vy = sd.vy ?? 0; dir = sd.dir; }
        else if (state.pad.dir) { [vx, vy] = state.pad.v; dir = state.pad.dir; }
        if (dir && !vx && !vy) [vx, vy] = DIRS[dir];
        const run = (state.runHeld || state.padRun || state.runToggle || sd.run) && !state.surfing;
        // already walking in some direction: a new one walks on at once (no turn-in-place stop at every corner)
        const walking = !!state.inputDir && !!dir && dir !== state.inputDir;
        if (dir !== state.inputDir) { state.inputDir = dir; state.inputSince = now; }
        const firmStick = !state.held.length && !!sd.dir && Math.hypot(state.stick!.x, state.stick!.y) >= 0.6;
        // Like the games: a tap in a new direction turns on the spot; holding it walks. A firm push of the
        // touch stick walks at once (a light touch still only turns).
        if (dir && dir !== me.dir && (firmStick || walking)) { state.path = []; me.dir = dir; state.turnedAt = -1; tryStepV(me, vx, vy, dir, run); }
        else if (dir && dir !== me.dir) { state.path = []; me.dir = dir; state.turnedAt = state.inputSince; onMove?.({ map: mapKey, x: me.x, y: me.y, dir, ...levelTag(me) }); }
        else if (dir && !(state.turnedAt === state.inputSince && now - state.inputSince < TURN_MS)) { state.path = []; tryStepV(me, vx, vy, dir, run); }
        else if (!state.path.length && followRef.current && state.others.has(followRef.current)) {
          // 함께 다니기: step toward the one followed until beside them (running when far behind)
          const o = state.others.get(followRef.current)!;
          const far = Math.abs(o.x - me.x) + Math.abs(o.y - me.y);
          if (far > 1) {
            const p = route(o.x, o.y, true, me, spanAt(o.x, o.y) ? !!o.low : undefined);
            const nxt = p?.[0];
            if (nxt) tryStep(me, nxt.x > me.x ? 'right' : nxt.x < me.x ? 'left' : nxt.y > me.y ? 'down' : 'up', far > 3);
          }
        }
        else if (state.path.length) {
          const nxt = state.path[0];
          const d: Dir = nxt.x > me.x ? 'right' : nxt.x < me.x ? 'left' : nxt.y > me.y ? 'down' : 'up';
          if (tryStep(me, d)) state.path.shift();
          else { state.path = []; state.afterPath = null; } // blocked on the way: don't talk from afar
          if (!state.path.length && state.afterPath) {
            const f = state.afterPath;
            state.afterPath = null;
            setTimeout(f, WALK_MS);
          }
        }
      }
      const wasMoving = me.moving;
      advance(me, dt);
      // Ice (얼음 동굴): a step that ends on the ice slides on the same way until a rock, a wall or bare ground stops it.
      const [sdx, sdy] = DIRS[me.dir];
      const sliding = wasMoving && !me.moving && !state.busy && map.ice?.[me.y]?.[me.x] === '1' && !blocked(me.x + sdx, me.y + sdy, me) && !warpAt(me.x + sdx, me.y + sdy);
      if (sliding) {
        state.path = []; state.afterPath = null;
        tryStep(me, me.dir, false, true);
        me.dur = SLIDE_MS; me.running = false; me.slide = true;
        if (state.pet) state.pet.dur = SLIDE_MS;   // the follower keeps up on a long slide
      } else if (wasMoving && !me.moving) me.slide = false;
      // A current (해저, game/seaLife.ts ride): it carries you on, cell by cell, until still water or something in the way;
      // also when you were put down in one (a reload), but never while a window or a line of talk is open.
      const fd = !sliding && !me.moving && !state.busy && !busyRef.current ? FLOW_DIR[map.flow?.[me.y]?.[me.x] ?? '.'] : undefined;
      const carried = !!fd && !blocked(me.x + DIRS[fd][0], me.y + DIRS[fd][1], me) && !warpAt(me.x + DIRS[fd][0], me.y + DIRS[fd][1]);
      if (carried) {
        state.path = []; state.afterPath = null;
        tryStep(me, fd, false, true);
        me.dur = SLIDE_MS; me.running = false; me.slide = true;
      }
      if (!sliding && !carried && wasMoving && !me.moving && !state.busy) {
        const w = warpAt(me.x, me.y);
        if (w) takeWarp(w);
        else {
          // A trainer who can see you: "!", then they walk up to you.
          for (const n of state.npcs) {
            const sp = n.spot;
            if (!sp?.sight || !sp.onSight || n.moving) continue;
            const [dx, dy] = DIRS[n.dir];
            let seen = false;
            for (let k = 1; k <= sp.sight; k++) {
              const x = n.x + dx * k, y = n.y + dy * k;
              if (x === me.x && y === me.y) { seen = true; break; }
              if (blocked(x, y, n)) break;
            }
            if (!seen) continue;
            state.busy = true;
            state.path = [];
            state.emote = { a: n, until: now + 800 };
            state.approach = { a: n, at: now + 800, then: sp.onSight };
            sfx('select');
            break;
          }
        }
      }
      // The trainer who spotted you closes in, then the battle starts.
      if (state.approach && now >= state.approach.at && !state.approach.a.moving) {
        const { a, then } = state.approach;
        const dist = Math.abs(a.x - me.x) + Math.abs(a.y - me.y);
        if (dist > 1) { tryStep(a, a.dir); state.approach.at = now; }
        else {
          state.approach = null;
          me.dir = a.x < me.x ? 'left' : a.x > me.x ? 'right' : a.y < me.y ? 'up' : 'down';
          then();
          setTimeout(() => { if (!state.approach) state.busy = false; }, 1200);   // the battle did not start (no one can fight): free the player
        }
      }
      bodies(now, dt);
      if (state.pet && !state.pet.bd) advance(state.pet, dt);
      for (const o of state.others.values()) advance(o, dt);
      // The town goes on while you read a menu or sit at a window (owner's call 2026-12-29: it is an online place, nothing stops for you): only whoever you may be talking to
      // (within two cells, a line or a menu open) stands and waits.
      const waits = (n: Actor) => busyRef.current && Math.abs(n.x - me.x) + Math.abs(n.y - me.y) <= 2;
      for (const n of state.npcs) {
        advance(n, dt);
        const od = n.spot ? orders.get(n.spot.id) : undefined;
        if (od) {
          if (waits(n)) continue;
          od.left -= dt;
          const end = (ok: boolean) => { orders.delete(n.spot!.id); n.home = { x: n.x, y: n.y }; n.nextWander = now + (ok ? od.hold ?? 1500 : 800); od.then?.(ok); };
          if (n.moving) continue;
          const tx = od.to.x + map.pad, ty = od.to.y + map.pad;
          if (od.left <= 0 || od.stuck > 6) { end(false); continue; }
          if (!od.path) { od.path = route(tx, ty, !!od.near, n) ?? undefined; if (!od.path) { end(false); continue; } }
          const nx = od.path[0];
          if (!nx) {
            if (od.near && (tx !== n.x || ty !== n.y)) n.dir = tx > n.x ? 'right' : tx < n.x ? 'left' : ty > n.y ? 'down' : 'up';
            end(true);
            continue;
          }
          if (tryStep(n, nx.x > n.x ? 'right' : nx.x < n.x ? 'left' : nx.y > n.y ? 'down' : 'up', !!od.run)) od.path.shift();
          else { od.stuck++; od.path = undefined; }
          continue;
        }
        const L = n.ld === undefined ? (n.ld = (n.spot?.kind === 'npc' && lifeOf(mapKey, n.spot.id)) || null) : n.ld;
        if (L && !n.moving && !waits(n)) lifeStep(n, L, now);
        if (n.bd) continue;   // (it goes about by itself: bodies())
        if (n.spot?.wander && !L?.stops && !n.moving && now > n.nextWander && !waits(n) && !(n.spot.onTouch && (busyRef.current || winOpen)) && n.spot.temper !== 'sleep') {
          const me = state.me, gap = me ? Math.abs(me.x - n.x) + Math.abs(me.y - n.y) : 99;
          const reacts = (n.spot.temper === 'shy' && gap <= 3) || (n.spot.temper === 'bold' && gap <= 4);
          n.nextWander = now + (reacts ? 450 : 1800 + Math.random() * 3500);
          const ds = (Object.keys(DIRS) as Dir[]).filter(d => {
            const [dx, dy] = DIRS[d];
            if (n.spot!.onTouch) return (n.spot!.habitat === 'sea' ? map.surf : map.roam ?? map.grass)?.[n.y + dy]?.[n.x + dx] === '1' || (state.me?.x === n.x + dx && state.me?.y === n.y + dy);
            if (n.spot!.habitat === 'sea' && !n.spot!.on && map.surf?.[n.y + dy]?.[n.x + dx] !== '1') return false;   // pond fish stay in the water
            if (n.spot!.habitat === 'sea' && map.shallow && map.shallow[n.y + dy]?.[n.x + dx] !== '1') return false;   // and where there are shallows, within reach of them
            if (n.spot!.mid && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => map.surf?.[n.y + dy + j!]?.[n.x + dx + i!] !== '1')) return false;   // and off its banks
            if (n.spot!.kind === 'npc' && noStop(n.x + dx, n.y + dy, n)) return false;   // people keep off door fronts and the cells you stand on at a counter
            if (map.ice?.[n.y + dy]?.[n.x + dx] === '1') return false;   // nobody wanders onto the ice (it would change the puzzle)
            if (map.keep?.[n.y + dy]?.[n.x + dx] === '1') return false;   // nor onto a beam's cell or a button
            if (map.flow && map.flow[n.y + dy]?.[n.x + dx] !== '.') return false;   // nor into a current
            return Math.abs(n.x + dx - n.home.x) + Math.abs(n.y + dy - n.home.y) <= n.spot!.wander! && !warpAt(n.x + dx, n.y + dy);
          });
          // Shy ones step to the tile farthest from you, bold ones to the nearest (running into you starts the battle).
          const away = (d: Dir) => Math.abs(me!.x - (n.x + DIRS[d][0])) + Math.abs(me!.y - (n.y + DIRS[d][1]));
          const d = reacts && ds.length ? [...ds].sort((a, b) => (n.spot!.temper === 'shy' ? away(b) - away(a) : away(a) - away(b)))[0] : ds[Math.floor(Math.random() * ds.length)];
          if (d && (reacts || Math.random() < 0.7)) tryStep(n, d);
          else if (d) n.dir = d;
        }
      }
      // Under a window the town goes on, drawn 20 times a second; 4 times when a game with a picture of its own is on (it needs the graphics card) or the window hides nearly all of it.
      const early = tooSoon(now - state.drawnAt, hdOn() ? gfxLevel() : 0);   // a screen that asks 120 or 144 times a second gets 60 to 90: cooler, and steadier for it
      if (winOpen && now > state.hiddenAt) { state.hiddenAt = now + 500; state.hidden = !!document.querySelector('.overlay canvas') || [...document.querySelectorAll('.overlay .modal')].some(m => { const a = m.getBoundingClientRect(), b = canvas.current!.getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 0 && h > 0 && w * h > b.width * b.height * 0.85; }); }
      if (!early && (!winOpen || now - (state.coveredDrawAt ?? 0) > (state.hidden ? 250 : 48))) { state.drawnAt = now; draw(below, above); state.coveredDrawAt = winOpen ? now : 0; }
      raf = requestAnimationFrame(frame);
    };
    const tag = (g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) => {
      const w = g.measureText(text).width + 6;
      g.fillStyle = 'rgba(16,20,31,.8)';
      g.fillRect(x - w / 2, y - 6, w, 9);
      g.fillStyle = color;
      g.fillText(text, x, y + 1);
    };
    const drawPerson = (g: CanvasRenderingContext2D, a: Actor, sprite: string, x: number, y: number) => {
      if (sprite === 'none') return;   // a checkable spot drawn in the map itself (statues, sealed doors)
      // Under water (해저) the protagonists, you and other players alike, swim in diving gear (tools/town/hero_dive.py).
      if (map.under && /^hero_[mf](_ms)?$/.test(sprite)) sprite = sprite.slice(0, 6) + '_dive';
      // HGSS people (tools/town/hgss.py) come in the protagonists' 32x32 layout.
      const hg = !!charMeta[sprite]?.hg;
      const im = img(BASE + 'chars/' + (hg ? 'hg/' : '') + sprite + '.png');
      if (!im.complete || !im.naturalWidth) return;
      if (hg || sprite.startsWith('hero_')) {
        // Between two steps (the next one starts a frame later) keep the running pose instead of flashing the
        // standing frame for one frame.
        const between = !a.moving && a.running && performance.now() - (a.stoppedAt ?? 0) < 90;
        const half = a.moving && a.t / a.dur >= 0.5 ? 1 : 0;
        // Walking: step, stand, other step, stand (half a tile each, 100 ms). Running: the run frames back and
        // forth one per tile (110 ms), not every half tile, which made the legs flicker.
        // The protagonists (심향 / 금선, tools/town/hero.py) have HGSS's real run frames in the same columns.
        const col = a.slide ? 0 : between ? [3, 4, 5, 4][a.step % 4]! : !a.moving ? 0 : a.running ? [3, 4, 5, 4][a.step % 4]! : half ? 0 : 1 + a.step % 2;
        const fs = im.naturalWidth / 6;   // 32 px cells (other sizes are drawn into 32x32 too)
        g.drawImage(im, col * fs, HERO_ROW[a.dir] * fs, fs, fs, x - 8, y - 16, 32, 32);
        return;
      }
      const fh = im.naturalHeight;
      const fw = charMeta[sprite]?.w ?? 16;
      // something that plays by itself (the power plant's electric gates): `loop` ms a frame, centred on its tile
      const loop = charMeta[sprite]?.loop;
      if (loop) { g.drawImage(im, (getState().settings.reduceMotion ? 0 : Math.floor(performance.now() / loop) % charMeta[sprite]!.frames) * fw, 0, fw, fh, x + 8 - fw / 2, y + 16 - fh, fw, fh); return; }
      const mirror = !!a.spot?.mirror;   // 마이 하우스 furniture turned the other way
      if (fw > 16) {   // a big field object (a legendary): its first frame, centred on its tile
        if (mirror) { g.save(); g.translate(x * 2 + 16, 0); g.scale(-1, 1); }
        g.drawImage(im, FRAME[a.dir === 'right' ? 'left' : a.dir] * fw, 0, fw, fh, x + 8 - fw / 2, y + 16 - fh, fw, fh);
        if (mirror) g.restore();
        return;
      }
      const hasRun = im.naturalWidth >= 16 * 18;
      let f = a.moving && !a.slide ? WALK[a.dir][a.step % 2] : FRAME[a.dir];
      if (a.moving && a.running && hasRun) f += 9;
      // Field objects (berry trees, rocks, boulders, item balls, dolls): one frame, never turned or mirrored
      // (a rock's other frames are its Rock Smash crumble).
      const still = im.naturalWidth <= 16 || fh <= 16 || sprite === 'dig_sparkle';
      if (still) f = sprite === 'dig_sparkle' ? Math.floor(performance.now() / 170) % 6 : 0;   // a diggable wall's glint loops
      g.save();
      if ((a.dir === 'right' && !still) || (still && mirror)) { g.translate(x + 16, 0); g.scale(-1, 1); g.drawImage(im, f * 16, 0, 16, fh, 0, y + 16 - fh, 16, fh); }
      else g.drawImage(im, f * 16, 0, 16, fh, x, y + 16 - fh, 16, fh);
      g.restore();
    };
    const drawFollower = (g: CanvasRenderingContext2D, a: Actor, x: number, y: number) => {
      const sh = follower?.sheet;
      if (sh) {
        const im = img(sh.url);
        if (im.complete && im.naturalWidth) {
          // Standing still it keeps stepping in place, like followers in the games.
          const anim = a.moving ? a.step : Math.floor(performance.now() / 300);
          const { sx, sy, flip } = sh.frame(a.dir, anim, follower?.shiny);
          g.save();
          if (flip) { g.translate(x * 2 + 16, 0); g.scale(-1, 1); }
          g.drawImage(im, sx, sy, sh.w, sh.h, x + 8 - sh.w / 2, y + 16 - sh.h + (sh.h > 32 ? 4 : 0), sh.w, sh.h);
          g.restore();
          return;
        }
      }
      if (follower?.icon) {
        const im = img(follower.icon);
        if (!im.complete || !im.naturalWidth) return;
        const bob = a.moving ? a.step % 2 : Math.floor(performance.now() / 400) % 2;
        const k = im.naturalWidth > 80 ? 0.36 : im.naturalWidth <= 40 ? 0.85 : 0.5;   // front sprite / gen 7 party icon
        const w = im.naturalWidth * k, h = im.naturalHeight * k;
        g.save();
        if (a.dir === 'right') { g.translate(x * 2 + 16, 0); g.scale(-1, 1); }
        g.drawImage(im, x + 8 - w / 2, y + 18 - h - bob, w, h);
        g.restore();
      }
    };
    /** The tilted world of this map, once its files are in (null: an old flat map, or no WebGL here). */
    const tilted = (): Scene3 | null => {
      // a room of the house in the player's wallpaper: its own drawing, shown once it is in (the plain room meanwhile)
      const wall = map.scene ? roomSkin?.(mapKey)?.wall : undefined, wv = wall !== undefined && map.variants?.['w' + wall] ? 'w' + wall : '';
      if (wv && !sceneNow(variantName(mapKey, wv))) void loadScene(mapKey, `${wv}:${map.variants![wv]}`, variantName(mapKey, wv)).catch(() => undefined);
      const hd = hdKit && hdOn() && map.scene && hdKit.HD_MAPS.has(mapKey) && (!world3.current || world3.current instanceof hdKit.SceneHd) ? (wv && hdKit.hdNow(mapKey, `${wv}:${map.variants![wv]}`, HD_LEVEL, variantName(mapKey, wv))) || hdKit.hdNow(mapKey, map.scene, HD_LEVEL) : null;
      const d = hd ?? (map.scene ? (wv && sceneNow(variantName(mapKey, wv))) || sceneNow(mapKey) : null), cv = worldCv.current;
      if (cv) cv.style.display = d ? 'block' : 'none';
      if (!d || !cv) return null;
      try { world3.current ??= hdKit && hdOn() ? new hdKit.SceneHd(cv) : new Scene3(cv); } catch (e) { if (hdKit && !cv.getContext('webgl2')?.isContextLost()) { console.error(e); hdKit = null; } return null; }   // (this machine can't: the plain drawing from the next frame on)
      if (world3.current.lost) { if (hd && gfxLevel() > 0) lowerGfx(); world3.current = null; return null; }   // (the graphics card gave up: a lighter drawing when it is back; never off for it: phones drop it whenever the page lies in the background)
      if (world3.current.scene !== d) { world3.current.show(d); state.camSnap = true; perf.h0 = 0; perf.hn = 0; perf.hs = 0; /* (getting a new place ready is not the machine's speed) */ if (HD_LEVEL) { setTilt(hd ? HD_TILT : 42); cv.parentElement?.classList.toggle('hd', !!hd); } }
      if (hd) (world3.current as import('../scene/hd').SceneHd).quality = Math.max(0, gfxLevel());
      if (hd) { const n = new Date(), wx = weather?.(mapKey); const hr = n.getHours() + n.getMinutes() / 60; (world3.current as import('../scene/hd').SceneHd).season = ['spring', 'summer', 'autumn', 'winter'].indexOf(seasonNow()); (world3.current as import('../scene/hd').SceneHd).surf = /beach|island/.test(mapKey) ? 1 : mapKey === 'mauville' ? 0.45 : 0; (world3.current as import('../scene/hd').SceneHd).sky = dimSky(mapKey, hr) ?? hdSky(hr, { glow: mapKey === FARM_MAP ? 0.42 : 1, shafts: mapKey === 'mauville' ? 0.5 : 1.15, dull: wx === 'rain' || wx === 'snow' ? 0.7 : wx === 'fog' ? 0.3 : 0 }); }
      return world3.current;
    };
    const draw = (below: HTMLImageElement, above: HTMLImageElement) => {
      const c = canvas.current;
      const me = state.me;
      if (!c || !me) return;
      const dpr = Math.min(window.devicePixelRatio || 1, state.tilted && hdOn() && gfxLevel() < 2 ? 2 : 9);   // (a phone's three pixels a point are more than the names and signs need)
      const cw = c.clientWidth, ch = c.clientHeight;
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
      const g = c.getContext('2d')!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      const S = tilted();   // this map's tilted world, under this canvas
      state.tilted = !!S;
      if (S) g.clearRect(0, 0, c.width, c.height);
      else { g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); }
      g.imageSmoothingEnabled = false;
      const mw = map.w * TILE, mh = map.h * TILE * (S ? 0.67 : 1);
      const zoomSet = getState().settings.townZoom ?? 0;
      let z = zoomSet || Math.max(2, Math.min(4, Math.floor(cw >= 900 && getState().settings.townBig !== false ? ch / (TILE * 20) : cw / (TILE * 14)) || 2));   // the big town: about 20 rows
      // a wild place narrower than the window: closer, so no empty edge shows (the big town)
      if (!zoomSet && isOutdoor(mapKey, map) && cw >= 900) while (z < 4 && (mw * z < cw || mh * z < ch)) z++;
      // Rooms: zoom in a little so small rooms fill more of the screen.
      // (a tilted room shows its walls too: two cells of them beside the floor, about seven rows of them behind it)
      const rw = S ? (map.w + 3) * TILE : mw, rh = S ? (map.h + 7.5) * TILE * 0.67 : mh;
      if (!isOutdoor(mapKey, map) && !zoomSet) z = cw >= 900 && getState().settings.townBig !== false ? Math.max(z, Math.min(5, Math.floor(Math.min(cw / rw, ch / rh) + (S ? 0.15 : 0)))) : Math.max(z, Math.min(3, Math.max(cw / rw, ch / rh)));
      state.zoom = z;
      const viewW = cw / z, viewH = ch / z;
      // The camera follows you, or glides to whoever a story scene is about and back (snaps when close).
      const look = state.focus ?? me;
      const tx = look.fx * TILE + 8, ty = look.fy * TILE + 8;
      const at = state.camAt ?? { x: tx, y: ty };
      if (!state.camGlide || Math.hypot(tx - at.x, ty - at.y) < 2 || getState().settings.reduceMotion) { at.x = tx; at.y = ty; state.camGlide = false; } else { at.x += (tx - at.x) * 0.12; at.y += (ty - at.y) * 0.12; }
      state.camAt = at;
      if (S) {
        S.begin(at.x, at.y, z, dpr, cw, ch, !!state.camSnap, undefined, underNow(look) ? footZ(S, look) : undefined);
        state.camSnap = false;
        const o = S.project(0, 0, 0);
        state.cam.x = -o.x; state.cam.y = -o.y;   // the 2D canvas keeps px of its own: `P` puts a tile's left top there
      } else {
      state.cam.x = mw <= viewW ? (mw - viewW) / 2 : Math.max(0, Math.min(mw - viewW, at.x - viewW / 2));
      state.cam.y = mh <= viewH ? (mh - viewH) / 2 : Math.max(0, Math.min(mh - viewH, at.y - viewH / 2));
      }
      /** Where a tile (or someone at fx, fy) is on this canvas: its left top, so that its foot line is 16 px below. */
      const P = (fx: number, fy: number, lift = 0) => {
        if (!S) return { x: fx * TILE, y: fy * TILE };
        const X = fx * TILE + 8, Y = fy * TILE + 13, q = S.project(X, Y, S.zAt(X, Y - 1) + lift);
        return { x: q.x + state.cam.x - 8, y: q.y + state.cam.y - 16 };
      };
      const Pa = (a: Actor) => { const o = a.spot?.off; return P(a.fx + (o?.[0] ?? 0) / TILE, a.fy, (o?.[1] ?? 0) + (S && underNow(a) ? footZ(S, a) - S.zAt(a.fx * TILE + 8, a.fy * TILE + 12) : 0)); };
      /** How tall someone with a 3D body stands (map px over the foot line; 0 = a sprite, or not drawn just now). */
      const bodyH = (a: Actor) => (a.tall && performance.now() - a.tall.at < 600 ? a.tall.h : 0);
      const seen = S ? S.seen : { x: state.cam.x, y: state.cam.y, w: viewW, h: viewH };
      const onFloor = (paint: (q: CanvasRenderingContext2D) => void) => { if (S) S.ground(paint); else paint(g); };
      g.setTransform(dpr * z, 0, 0, dpr * z, Math.round(-state.cam.x * z * dpr), Math.round(-state.cam.y * z * dpr));
      // Round a map smaller than the screen: the game's border blocks (trees, sea) instead of empty space.
      if (!S && map.border && (mw < viewW || mh < viewH)) {
        const bi = img(mapUrl(mapKey) + '_border.png');
        const pat = bi.complete && bi.naturalWidth ? g.createPattern(bi, 'repeat') : null;
        if (pat) { g.fillStyle = pat; g.fillRect(state.cam.x - TILE, state.cam.y - TILE, viewW + TILE * 2, viewH + TILE * 2); }
      }
      if (!S && below.complete) g.drawImage(skinnedBelow(mapKey, below, roomSkin?.(mapKey)), 0, 0);
      // the player's floor in a drawn room of the house: one flat picture with the room's own shadows, laid over the plain floor
      if (S && map.floors) { const f = roomSkin?.(mapKey)?.floor; if (f !== undefined && f < map.floors) { const im = img(`${mapUrl(mapKey).replace(/([^/]+)$/, 'skins/$1')}_f${f}${'hd' in S.scene! ? '_hd' : ''}.png`); if (im.complete && im.naturalWidth) S.ground(q => q.drawImage(im, 0, 0)); } }
      // Footprints (pokeemerald's sand footprints: frame 0 up/down, frame 1 left/right).
      const fp = prints?.(mapKey);
      if (fp?.length) {
        const im = img(BASE + 'fx_footprints.png');
        if (im.complete && im.naturalWidth) onFloor(g => { for (const p of fp) {
          const px = (p.x + map.pad) * TILE, py = (p.y + map.pad) * TILE, horiz = p.dir === 'left' || p.dir === 'right';
          g.save();
          g.translate(px + 8, py + 8);
          if (p.dir === 'down') g.scale(1, -1);
          if (p.dir === 'right') g.scale(-1, 1);
          g.drawImage(im, horiz ? 16 : 0, 0, 16, 16, -8, -8, 16, 16);
          g.restore();
        } });
      }
      // A door in motion: its frame over the map (pokeemerald's door animation, rendered for this map).
      if (state.door) {
        const dd = state.door, el = performance.now() - dd.t0;
        if (S) {
          const leaf = S.scene?.head.doors?.find(q => q.x === dd.x && q.y === dd.y), k = dd.mode === 'held' ? 1 : Math.min(1, el / (DOOR_FRAME_MS * 3)), e = dd.mode === 'close' ? 1 - k : k;
          S.door = leaf ? { d: leaf, k: e } : null;
          if (dd.mode === 'close' && k >= 1) { state.door = null; S.door = null; }
        } else {
        const f = dd.mode === 'held' ? 2 : dd.mode === 'open' ? Math.min(2, Math.floor(el / DOOR_FRAME_MS)) : 2 - Math.floor(el / DOOR_FRAME_MS);
        if (f < 0) state.door = null;
        else {
          const dim = img(mapUrl(mapKey) + '_doors.png');
          if (dim.complete && dim.naturalWidth) g.drawImage(dim, f * 16, dd.i * 32, 16, 32, dd.x * TILE, (dd.y - 1) * TILE, 16, 32);
        }
        }
      } else if (S) S.door = null;
      type D = { a: Actor; kind: 'person' | 'mon' | 'pet'; sprite?: string; species?: string; shiny?: boolean };
      const all: D[] = [
        ...state.npcs.map(a => ({ a, kind: a.spot!.kind === 'mon' ? 'mon' as const : 'person' as const, sprite: a.spot!.gfx, species: a.spot!.species, shiny: a.spot!.shiny })),
        ...[...state.others.values()].map(a => ({ a, kind: 'person' as const, sprite: a.visitor!.look })),
        { a: me, kind: 'person' as const, sprite: !state.surfing && map.shallow?.[me.y]?.[me.x] !== '1' && bikeRef.current?.(mapKey) && player.startsWith('hero_') ? `${player.replace(/_ms$/, '')}_bike` : player },
        // The follower comes out from behind you after a door or warp (not drawn while on your tile, or while someone in a
        // scene walks over it).
        ...(state.pet && follower && (!state.surfing || state.petBall) && petShow(performance.now()) && (state.pet.bd ? Math.hypot(state.pet.fx - me.fx, state.pet.fy - me.fy) > 0.3 : ![me, ...state.npcs].some(a => Math.abs(state.pet!.fx - a.fx) + Math.abs(state.pet!.fy - a.fy) <= 0.6)) ? [{ a: state.pet, kind: 'pet' as const }] : []),
      ];
      all.sort((p, q) => (q.a.spot?.flat ? 1 : 0) - (p.a.spot?.flat ? 1 : 0) || p.a.fy + (p.a.spot?.z ?? 0) - q.a.fy - (q.a.spot?.z ?? 0));
      const grassFx = img(BASE + 'fx_tall_grass.png'), inGrass = new Set<string>();
      const fx = getState().settings;
      const sea = map.under ? { x: state.cam.x, y: state.cam.y, w: cw / z, h: ch / z } : null, seaFloor = S ? seen : sea;
      if (sea) onFloor(g => drawSeaBelow(g, mapKey, map.flow, seaFloor!, !!fx.reduceMotion, !!fx.lowFx));
      // Effects on tiles (townFx / townPop): each layer in its place (ui/fxPlace.ts): on the ground, among the people, over all.
      const nowP = performance.now();
      for (let k = pops.length - 1; k >= 0; k--) {
        const p = pops[k]!;
        if (p.map !== mapKey || nowP - p.t0 > (p.icon ? 900 : Math.max(1600, ...(popFx.get(p.fx) ?? []).map(L => (L.t + L.n / L.fps) * 1000)))) { pops.splice(k, 1); continue; }
        const w = p.who ? state.npcs.find(n => n.spot?.id === p.who) : undefined;
        if (w) { p.x = w.fx - map.pad; p.y = w.fy - map.pad; }
      }
      // the hot spring's own steam (Lavaridge's four frames, 16 game frames each), on the water
      if (map.steam) { const st = img(BASE + 'fx_steam.png'), f = fx.reduceMotion || fx.lowFx ? 1 : Math.floor(nowP / 267); if (st.complete && st.naturalWidth) for (const [sx, sy, ph] of map.steam) { const puff = (g: CanvasRenderingContext2D) => g.drawImage(st, ((f + ph) % 4) * 16, 0, 16, 16, sx, sy, 16, 16); if (S) S.stand([sx, sy, 16, 16], sy + 16, puff); else puff(g); } }
      const drawPop = (p: Pop, place: FxPlace) => {
        const t = nowP - p.t0;
        if (t < 0 || fx.lowFx) return;
        for (const [i, L] of (popFx.get(p.fx) ?? []).entries()) {
          if ((p.place ?? fxPlaceOf(p.fx, i)) !== place || (p.only && p.only !== place)) continue;
          const ft = t / 1000 - L.t, fr = Math.floor(ft * L.fps);
          if (ft < 0 || fr >= L.n) continue;
          const im = mini.fxImage(L.img);
          if (!im.complete || !im.naturalWidth) continue;
          const k2 = p.k * L.scale, sx = (fr % L.cols) * L.w, sy = Math.floor(fr / L.cols) * L.h;
          const over = place === 'over' ? P(p.x + map.pad, p.y + map.pad) : { x: (p.x + map.pad) * TILE, y: (p.y + map.pad) * TILE };
          // over a Pokemon with a 3D body: round its middle (a burst), or from its head up
          const on = place === 'over' && p.dy === undefined ? [...state.npcs, ...(state.pet ? [state.pet] : [])].find(a => bodyH(a) && Math.abs(a.fx - p.x - map.pad) < 0.7 && Math.abs(a.fy - p.y - map.pad) < 0.7) : undefined;
          const cx = over.x + 8, cy = on ? over.y + 16 - bodyH(on) * (L.pivot[1] < L.h * 0.6 ? 0.55 : 0.9) : over.y + fxFoot(place, L.pivot[1], L.h) + (p.dy ?? 0);
          const X = cx - L.pivot[0] * k2, Y = cy - L.pivot[1] * k2, W = L.w * k2, H = L.h * k2;
          const colour = (g: CanvasRenderingContext2D) => g.drawImage(im, sx, sy, L.w, L.h, X, Y, W, H), glow = (g: CanvasRenderingContext2D) => g.drawImage(im, sx, sy + L.rows * L.h, L.w, L.h, X, Y, W, H);
          const lit = (g: CanvasRenderingContext2D) => { g.save(); colour(g); g.globalCompositeOperation = 'lighter'; if (S) g.drawImage(glowSheet(im, L.rows * L.h), sx, sy + L.rows * L.h, L.w, L.h, X, Y, W, H); else glow(g); g.restore(); };
          if (!S || place === 'over') lit(g);
          else if (place === 'ground') S.ground(lit);
          else { const foot = over.y + 16, dy = p.back ? -4 : 3; S.stand([X, Y, W, H], foot, colour, { dy }); S.stand([X, Y, W, H], foot, glow, { dy, add: true }); }
        }
      };
      // what stands among the people: effects at their foot, and the sea's own swimmers
      const among: { d: number; draw: () => void }[] = pops.map(p => ({ d: p.y + map.pad + (p.back ? -0.02 : 0.02), draw: () => drawPop(p, 'stand') }));
      among.sort((p, q) => q.d - p.d);
      const upTo = (d: number) => { while (among.length && among[among.length - 1]!.d < d) among.pop()!.draw(); };
      const wetGround = weather?.(mapKey) === 'rain' && !fx.lowFx && !fx.reduceMotion && isOutdoor(mapKey, map);
      // Tilled soil (마이 하우스): one patch picture (tools/crops_pl.py, 3x3 pieces of 16 px) cut into 8 px quarters, each
      // chosen by its two side neighbours and the corner between them, so touching plots join into one field.
      const soilAt = new Map<number, 'dry' | 'wet'>();
      for (const a of state.npcs) if (a.spot?.soil) soilAt.set(a.y * 4096 + a.x, a.spot.soil);
      if (soilAt.size && !S?.dig(soilAt)) {
        const ims = { dry: img(BASE + 'chars/soil.png'), wet: img(BASE + 'chars/soil_wet.png') };
        const has = (x: number, y: number) => soilAt.has(y * 4096 + x);
        onFloor(g => { for (const [k, kind] of soilAt) {
          const x = k % 4096, y = Math.floor(k / 4096), im = ims[kind];
          if (!im.complete || !im.naturalWidth) continue;
          for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
            const sx = qx ? 1 : -1, sy = qy ? 1 : -1;
            const h = has(x + sx, y), v = has(x, y + sy);
            // Column / row of the 3x3 piece: 0 = left / top edge, 1 = middle, 2 = right / bottom edge.
            const col = h ? 1 : qx ? 2 : 0, row = v ? 1 : qy ? 2 : 0;
            g.drawImage(im, col * 16 + qx * 8, row * 16 + qy * 8, 8, 8, x * TILE + qx * 8, y * TILE + qy * 8, 8, 8);
          }
        } });
      }
      let targetDone = false;
      const onGround = () => {   // over the flat things (soil, mats), under whoever stands
        targetDone = true;
        if (wetGround) onFloor(g => drawRainGround(g, 'rings', { ...map, warps: [] }, seen.x, seen.y, seen.w, seen.h));
        for (const p of pops) drawPop(p, 'ground');
      };
      // wheels that turn on something of the scene (꽃밭 언덕's windmill): pictures side by side, stood before it
      if (S) for (const wh of map.wheels ?? []) { const im = img(BASE + `chars/${wh.pic}.png`); if (!im.complete || !im.naturalWidth) continue; const n = fx.reduceMotion ? 0 : Math.floor(performance.now() / wh.ms) % wh.n, bx = wh.x + map.pad * TILE - wh.w / 2, fy = wh.y + map.pad * TILE; S.stand([bx, fy - wh.w, wh.w, wh.w], fy, q => q.drawImage(im, n * wh.w, 0, wh.w, wh.w, bx, fy - wh.w, wh.w, wh.w), { lift: wh.z - wh.w / 2 }); }
      for (const d of all) {
        const sp = d.a.spot, isMe = d.a === me;
        // in the tilted world crops and the like stand up; mats and soil lie on the ground
        const lies = !!sp?.flat && !(S && /^(crop|berry)_|^farm_(weed|flower)/.test(d.sprite ?? ''));
        if (!targetDone && !sp?.flat) onGround();
        if (!sp?.flat) upTo(d.a.fy + (sp?.z ?? 0));
        const x = S ? d.a.fx * TILE + (sp?.off?.[0] ?? 0) : Math.round(d.a.fx * TILE), y0 = S ? d.a.fy * TILE : Math.round(d.a.fy * TILE);
        const swimming = sp?.habitat === 'sea' && !sp.onTouch && (!!sp.shallow || map.surf?.[d.a.y]?.[d.a.x] === '1'), dips = !!sp?.shallow && !swimming;
        // wading (map `shallow`): the feet are under water; under a bridge (map `spans`): on the ground below it
        const deep = S && (d.kind === 'person' || d.kind === 'pet') && !sp?.flat && !sp?.z && !(isMe && state.surfing) ? Math.round(wadeDepth(map, d.a.fx, d.a.fy)) : 0, wade = deep > 0;
        const span = S && underNow(d.a) ? spanAt(Math.floor((x + 8) / TILE), Math.floor((y0 + 12) / TILE)) : undefined, sunk = span && S ? S.zAt(x + 8, y0 + 12) - span.z : 0;
        const hdMap = !!S?.scene && 'hd' in S.scene, inHd = hdMap && 'quality' in S!, body = sp?.prefab ?? (hdMap && d.sprite && ROOM_BIT.test(d.sprite) ? d.sprite : undefined), pre = body ? prefabOf(body, hdMap) : undefined;
        if (!(isMe && state.surfing) && !swimming && !wade && !dips && !sunk && d.sprite !== 'none' && !sp?.flat && !sp?.z && !fx.lowFx && pre === undefined) {
          if (S) { const fs = d.kind === 'pet' ? follower?.sheet : d.kind === 'mon' && d.species ? followerSprite(d.species) : null, cw = d.kind === 'person' && !charMeta[d.sprite!]?.hg ? charMeta[d.sprite!]?.w ?? 16 : 16, rx = (fs ? footSpan(fs) : cw > 16 ? cw * 0.42 : d.kind === 'person' ? 6.5 : 8) * (sp?.big ? 1.5 : 1); S.blob(x, y0, rx, Math.max(2.4, rx * 0.4)); }
          else {
            g.fillStyle = 'rgba(0,0,0,.25)';
            g.beginPath();
            g.ellipse(x + 8, y0 + 14, sp?.big ? 10 : 6, sp?.big ? 3.5 : 2.5, 0, 0, Math.PI * 2);
            g.fill();
          }
        }
        // Tall grass (pokeemerald's field effect): parts as someone steps in, then hides their feet while they stand in it.
        // (A tilted scene's grass stands by itself: tools/pixtown.)
        if (!S && map.grass?.[d.a.y]?.[d.a.x] === '1' && !(isMe && state.surfing) && grassFx.complete && grassFx.naturalWidth) {
          const key = d.a.x + ',' + d.a.y;
          inGrass.add(key);
          if (!state.grassFx.has(key)) state.grassFx.set(key, performance.now());
        }
        // Hopping a ledge: up in an arc over the shadow.
        const y = d.a.jump && d.a.moving ? y0 - Math.round(Math.sin(Math.PI * Math.min(1, d.a.t / d.a.dur)) * 10) : y0 - (map.under && (d.kind === 'mon' || d.sprite !== 'item_ball') && !sp?.flat ? 3 + (fx.reduceMotion ? 0 : Math.round(Math.sin(performance.now() / 520 + d.a.home.x * 1.7 + d.a.home.y) * 1.4)) : 0);
        const sheet = d.kind === 'pet' ? follower?.sheet : d.kind === 'mon' && d.species ? followerSprite(d.species) : null;
        // in the HD look the body is drawn whole, that much lower, and hd.ts lets the water lie over it (Stand.wet); a swimmer lies deeper and bobs
        const bobs = fx.reduceMotion ? 0 : Math.sin(performance.now() / 620 + d.a.home.x * 1.7 + d.a.home.y) * 0.9, at0 = sheet && (swimming || dips || (inHd && wade)) ? sheet.frame(d.a.dir, 1, d.shiny) : null, rows = at0 && sheet ? bodyRows(sheet, at0.sx, at0.sy) : [0, 0] as const, under = Math.round((rows[1] + (sheet && sheet.h > 32 ? -4 : 0)) * (sp?.big ? 1.5 : 1));
        const dive = !inHd ? 0 : wade ? deep + Math.max(0, under) : swimming && sheet ? Math.max(1, Math.round(Math.max(3, Math.min(12, rows[0] * (sp?.shallow ? 0.24 : 0.38))) * (sp?.big ? 1.4 : 1) + bobs) + under) : dips ? Math.max(1, 3 + under) : 0;
        const paint = (g: CanvasRenderingContext2D) => {
        if (isMe && state.surfing) {
          // 파도타기: the player rides the Surf blob, bobbing on the waves.
          const blob = img(BASE + 'chars/surf_blob.png');
          const bob = Math.floor(performance.now() / 500) % 2;
          const f = me.dir === 'down' ? 0 : me.dir === 'up' ? 1 : 2;
          if (blob.complete && blob.naturalWidth) {
            g.save();
            if (me.dir === 'right') { g.translate(x * 2 + 16, 0); g.scale(-1, 1); }
            g.drawImage(blob, f * 32, 0, 32, 32, x - 8, y - 8 + bob, 32, 32);
            g.restore();
          }
          drawPerson(g, d.a, d.sprite!, x, y - 6 + bob);
        } else if (d.kind === 'person' || d.kind === 'pet') {
          const draw = () => (d.kind === 'person' ? drawPerson(g, d.a, d.sprite!, x, y + dive) : drawFollower(g, d.a, x, y + dive));
          if (!wade || inHd) draw();
          else { /* in up to the knees: the body sinks a little, what is under the waterline takes the water's colour, a ripple ring round the legs */ const sink = 3, line = y + 16 - Math.max(2, Math.min(6, deep)), dr = () => (d.kind === 'person' ? drawPerson(g, d.a, d.sprite!, x, y + sink) : drawFollower(g, d.a, x, y + sink)); g.save(); g.beginPath(); g.rect(x - 24, line, 64, 64); g.clip(); dr(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(96,190,210,.7)'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); g.save(); g.beginPath(); g.rect(x - 24, y - 64, 64, line - y + 64); g.clip(); dr(); g.restore(); const rp = (performance.now() / 700) % 1; g.save(); g.fillStyle = `rgba(255,255,255,${(0.85 * (1 - rp * 0.6)).toFixed(2)})`; const rw = 6 + Math.round(rp * 3); g.fillRect(x + 8 - rw, line, rw * 2, 1); g.fillRect(x + 8 - rw - 1, line + 1, 2, 1); g.fillRect(x + 8 + rw - 1, line + 1, 2, 1); g.restore(); }
        }
        else if (d.species && sheet) {
          const sh = sheet, im = img(sh.url);
          if (!im.complete || !im.naturalWidth) return;
          // A reaction (spotReact): hops on its tile, or turns round once.
          const re = sp ? reactions.get(sp.id) : undefined, rt = re ? performance.now() - re.t0 : 1e9;
          let dir = d.a.dir, ry = y;
          if (re && re.motion === 'hop' && rt < 900 && !fx.reduceMotion) ry = y - Math.round(Math.abs(Math.sin((rt / 300) * Math.PI)) * 5);
          if (re && re.motion === 'spin' && rt < 800) dir = (['down', 'left', 'up', 'right'] as Dir[])[Math.floor(rt / 100) % 4]!;
          let lean = 0; if (re && re.motion === 'poke' && rt < 420 && !fx.reduceMotion) { const q = Math.round(Math.sin((rt / 420) * Math.PI) * 4), [lx, ly] = DIRS[dir]; lean = lx * q; ry = y + ly * Math.round(q * 0.7); }
          const { sx, sy, flip } = sh.frame(dir, sp?.still ? 1 : d.a.moving ? d.a.step : Math.floor(performance.now() / 300), d.shiny);
          const k = sp?.big ? 1.5 : 1, w = sh.w * k, h = sh.h * k;
          // An 우두머리's red aura breathes BEHIND it.
          if (sp?.big) drawGlow(g, x + 8, y - 4, 30, fx.reduceMotion ? 0.4 : 0.4 + 0.22 * Math.sin(performance.now() / 420), '255,64,40');
          g.save();
          // A Pokemon swimming in a pond (마이 하우스 수족관): its lower part sinks under the waterline (no shadow, no ring).
          const swim = (swimming || dips) && !inHd;
          // The water is clear: what is under the waterline shows through it, faint (owner's call, 2026-12: only the top of the head showed).
          const line = y + (sh.h > 32 ? 24 : 20) - rows[1] * k - (dips ? 3 : Math.max(3, Math.min(12, rows[0] * (sp?.shallow ? 0.24 : 0.38)))) * k, body = () => { if (flip) { g.translate(x * 2 + 16, 0); g.scale(-1, 1); } g.drawImage(im, sx, sy, sh.w, sh.h, x + 8 - w / 2 + (flip ? -lean : lean), ry + 16 - h + (sh.h > 32 ? 4 : 0) + (swim ? 4 : 0) + dive, w, h); };
          if (swim) { g.save(); g.beginPath(); g.rect(x - 24, line, 64, 64); g.clip(); if (S) { body(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = sp?.shallow ? 'rgba(150,205,215,.62)' : 'rgba(86,170,206,.6)'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); } else { g.globalAlpha = sp?.shallow ? 0.3 : 0.42; body(); } g.restore(); g.beginPath(); g.rect(x - 24, y - 64, 64, line - y + 64); g.clip(); }
          body();
          g.restore();
          // what a worker of the farm carries on its head (spotLoad)
          const load = sp ? loads.get(sp.id) : undefined, li = load ? img(load) : null;
          if (li?.complete && li.naturalWidth) { const [tall, gapB] = bodyRows(sh, sx, sy), top = ry + 16 + (sh.h > 32 ? 4 : 0) - gapB - tall - 8; g.drawImage(li, x + 2, Math.max(top, y0 + 5 - h) - (d.a.moving ? d.a.step % 2 : 0), 12, 12); }
        } else {
          const im = img(d.sprite!);
          if (!im.complete || !im.naturalWidth) return;
          const bob = d.a.moving ? d.a.step % 2 : Math.floor(performance.now() / 400) % 2;
          const k = im.naturalWidth > 80 ? 0.36 : im.naturalWidth <= 40 ? 0.85 : 0.5;   // front sprite / gen 7 party icon
          const w = im.naturalWidth * k, h = im.naturalHeight * k;
          g.drawImage(im, x + 8 - w / 2, y + 18 - h - bob, w, h);
        }
        };
        if (!S) paint(g);
        else if (pre !== undefined) {
          // a building of its own drawing: the solids, the shadows it lays on the ground, the wheel that turns on it (nothing until its file is here)
          const lw = pre?.head.lot?.[0] ?? 1, X = (d.a.x - (pre?.head.anchor ?? Math.floor(lw / 2))) * TILE, Y = (d.a.y + 1) * TILE, flip = !!sp?.mirror;
          if (sp?.den) drawDen(S, X + (lw * TILE) / 2, Y - 28, sp.den, { low: !!fx.lowFx, still: !!fx.reduceMotion });
          if (pre && S.place(pre, X, Y, flip)) {
            const sh = pre.head.shade ?? [], wheel = pre.head.spin;
            if (sh.length) S.ground(q => { for (const [sx, sy, rx, ry, k] of sh) for (const [m, al] of [[1, 0.5], [0.86, 0.6]] as const) { q.fillStyle = `rgba(14,20,34,${((1 - k!) * al).toFixed(3)})`; q.beginPath(); q.ellipse(X + (flip ? lw * TILE - sx! : sx!), Y + sy!, rx! * m, ry! * m, 0, 0, Math.PI * 2); q.fill(); } });
            const wim = wheel ? img(BASE + `chars/${wheel.pic}.png`) : null;
            if (wheel && wim?.complete && wim.naturalWidth) { const n = fx.reduceMotion ? 0 : Math.floor(performance.now() / wheel.ms) % wheel.n, bx = X + wheel.x - wheel.w / 2, fy = Y + wheel.y + 3; S.stand([bx, fy - wheel.w, wheel.w, wheel.w], fy, q => q.drawImage(wim, n * wheel.w, 0, wheel.w, wheel.w, bx, fy - wheel.w, wheel.w, wheel.w), { lift: wheel.z - wheel.w / 2 }); }
          }
        }
        else if (d.sprite === 'none') { /* a spot that is part of the drawing */ }
        else if (lies) S.ground(paint);
        else if (sp?.flat && PLANT.test(d.sprite ?? '') && S.plant(d.sprite!, d.a.x * TILE + 8, d.a.y * TILE + 8, (d.a.x * 7 + d.a.y * 5) % 3 === 0)) { /* a crop with a body of its own */ }
        else {
          // the box the picture needs round its tile
          const cm = d.kind === 'person' ? charMeta[d.sprite!] : undefined, melt = d.kind === 'pet' ? petShow(performance.now()) : null, kb = (sp?.big ? 1.5 : 1) * (melt?.k ?? 1);
          const w = sheet ? Math.max(sheet.w * kb, sp?.big ? 60 : 0) : cm && !cm.hg && cm.w > 16 ? cm.w : 34, h = sheet ? sheet.h * kb + 8 : cm && !cm.hg ? cm.h : 34;
          // what is put on a wall cell of a drawn room (a poster) hangs on the wall's face: it stands at the wall's foot, as high as its row is far up
          let hung: { dy: number; lift: number } | null = null;
          if (!map.outdoor && sp && !isMe && map.walk[d.a.y]?.[d.a.x] !== '1') { let fy = d.a.y + 1; while (fy < map.h && map.walk[fy]?.[d.a.x] !== '1') fy++; if (fy < map.h && S.zAt(x + 8, y0 + 8) > S.zAt(x + 8, fy * TILE + 8) + 12) hung = { dy: fy * TILE + 6 - (y0 + 16), lift: (fy - 1 - d.a.y) * 22 + 10 }; }
          // a Pokemon as a body of boxes (scene/mon3d.ts): posed, turned and lit by the HD look itself; its sprite only where there is no body for it
          const beast = inHd && !hung && (d.kind === 'pet' || d.kind === 'mon') ? modelOf(monId(d.kind === 'pet' ? follower?.species : d.species)) : null;
          if (beast) {
            const b = d.a.bd ?? (d.a.bs ??= newBody(d.a.fx, d.a.fy, HEADING[d.a.dir], performance.now(), Math.random)), k = beast.k * kb, cy = y0 + 11, face = S.zAt(x + 8, cy) - sunk, re = sp ? reactions.get(sp.id) : undefined, rt = re && !fx.reduceMotion ? performance.now() - re.t0 : 1e9, floats = !!map.under, high = swimming ? 0 : heldUp(beast, b, k) + (floats ? 4 + (y0 - y) : 0), deepIn = swimming ? (beast.sw[0]! + (beast.sw[1]! - beast.sw[0]!) * 0.42) * k * 0.96 - bobs : dips ? 3 : wade ? Math.min(deep, beast.top * k * 0.6) : 0;
            S.mon({ m: beast, x: x + 8, y: cy, z: face - deepIn + b.z * 16 + (sp?.off?.[1] ?? 0), face, turn: b.h + (re?.motion === 'spin' && rt < 800 ? (rt / 800) * Math.PI * 2 : 0), layers: layersOf(beast, b, swimming || (floats && !!beast.anims.swim)), yaw: b.yaw, pitch: b.pitch, roll: b.roll, lean: b.lean + (re?.motion === 'poke' && rt < 420 ? Math.sin((rt / 420) * Math.PI) * 0.3 : 0), squash: b.squash, k, shiny: d.kind === 'pet' ? !!follower?.shiny : !!d.shiny, wet: deepIn > 0, up: high, light: melt?.light });
            { const top = S.project(x + 8, cy, face - deepIn + b.z * 16 + (sp?.off?.[1] ?? 0) + high + beast.top * k * (1 - 0.35 * b.nap)), at0 = Pa(d.a); d.a.tall = { h: at0.y + 16 - (top.y + state.cam.y), at: performance.now() }; }   // (what is shown over its head goes by this)
            const load = sp ? loads.get(sp.id) : undefined, li = load ? img(load) : null; if (li?.complete && li.naturalWidth) S.stand([x + 2, y0 + 1, 12, 12], y0 + 13, q => q.drawImage(li, x + 2, y0 + 1, 12, 12), { lift: beast.top * k * 0.88 + high });   // what a worker of the farm carries on its head
            if (sp?.big || deepIn > 0) S.stand([x + 8 - w / 2, y0 + 16 - h - 12, w, h + 12 + dive], y0 + 12, q => { if (sp?.big) drawGlow(q, x + 8, y - 4, 30, 0.45, '255,64,40'); }, { wet: dive ? { ring: (beast.wide * k) / 2 + 1, stir: d.a.moving } : undefined });
          } else S.stand([x + 8 - w / 2, y0 + 16 - h - 12, w, h + 12 + (sheet && sheet.h > 32 ? 4 : 0) + dive], y0 + 16, paint, hung ? { dy: hung.dy, lift: hung.lift } : isMe && state.door ? { me: true, dy: 2.4, lift: 2.2 } /* going in through a door: you stay before the house front to the last (your foot line passed behind it a moment before the step ended, and you were gone at once) */ : { me: isMe, lift: sunk ? (sp?.off?.[1] ?? 0) - sunk : sp?.off?.[1], k: PLANT.test(d.sprite ?? '') ? PLANT_K : undefined, wet: dive ? { ring: (sheet ? footSpan(sheet) : 6.5) * (sp?.big ? 1.5 : 1) + 1, stir: d.a.moving } : undefined });
        }
        // The grass over the feet of whoever is in it (at once, so whoever stands in front still covers it): frames 1-4 as
        // they step in (10 game frames each), then 0.
        const gk = d.a.x + ',' + d.a.y, gt = inGrass.has(gk) ? state.grassFx.get(gk) : undefined;
        if (gt !== undefined) { const el = performance.now() - gt; g.drawImage(grassFx, (el < 664 ? 1 + Math.floor(el / 166) : 0) * 16, 0, 16, 16, d.a.x * TILE, d.a.y * TILE, 16, 16); }
      }
      if (!targetDone) onGround();
      upTo(Infinity);
      for (const key of [...state.grassFx.keys()]) if (!inGrass.has(key)) state.grassFx.delete(key);
      const alive = !fx.reduceMotion && !fx.lowFx, air = weather?.(mapKey) ?? null;
      const life = S && alive && !map.under ? { key: mapKey, fair: !air || air === 'heat' || air === 'aurora', night: isOutdoor(mapKey, map) && skyNow().phase === 'night', haze: hazeRef.current?.(mapKey) ?? 0, ...(hazeRef.current?.(mapKey) ? { floor: floorBox(map) } : {}) } : null;
      if (sea && S && !fx.lowFx) for (const l of seaLights(mapKey, !!fx.reduceMotion)) S.stand(l.box, l.foot, l.paint, { add: true });   // the light where you can go up: added by the scene itself
      // the partner's ball: the light that flies back to you; the ball you throw, opening where it comes out
      const pb = state.petBall; if (S && pb && !fx.reduceMotion && !fx.lowFx) {
        const t = performance.now() - pb.t0, light = (x: number, y: number, z: number, rad: number, a: number, rgb: string) => { const px = x * TILE + 8, py = y * TILE + 11; S.stand([px - rad, py - rad * 2, rad * 2, rad * 2], py, q => drawGlow(q, px, py - rad, rad, a, rgb), { lift: z - rad, add: true }); };
        if (pb.phase === 'back' && t > MELT.melt * 0.6) for (let i = 0; i < 6; i++) { const u = (t - MELT.melt * 0.8 - i * 26) / MELT.fly; if (u < 0 || u > 1) continue; const w = u * u * (3 - 2 * u); light(pb.x + (me.fx - pb.x) * w, pb.y + (me.fy - pb.y) * w, 7 + Math.sin(w * Math.PI) * 9, 8 - i, 0.95 - i * 0.14, i ? '255,70,58' : '255,190,170'); }
        if (pb.phase === 'out') { const u = Math.min(1, t / OUT.toss), opened = t - OUT.toss, bi = img(import.meta.env.BASE_URL + 'balls/pokeball.png'), x = me.fx + (pb.x - me.fx) * u, y = me.fy + (pb.y - me.fy) * u, z = 9 * (1 - u) + 5 * u + Math.sin(u * Math.PI) * 15;
          if (opened < OUT.open + 120 && bi.complete && bi.naturalWidth) { const px = x * TILE + 8, py = y * TILE + 11, f = opened < 0 ? 0 : opened < 60 ? 1 : 2; S.stand([px - 5, py - 10, 10, 10], py, q => { q.save(); q.translate(px, py - 5); if (opened < 0) q.rotate(u * Math.PI * 4); q.drawImage(bi, 0, f * 16, 16, 16, -4.5, -4.5, 9, 9); q.restore(); }, { lift: z - 5 }); }
          if (opened > 0 && opened < 420) { const v = opened / 420; light(pb.x, pb.y, 8, 9 + v * 15, 0.95 * (1 - v), '255,244,214'); } }
      }
      if (S) S.end({ water: alive, cloud: life?.fair ? (AMBIENT[mapKey]?.cloud ?? 0) * (life.night ? 0.5 : 1) : 0, me: { x: me.fx * TILE + 8, y: me.fy * TILE + 13 } });
      else if (above.complete) g.drawImage(above, 0, 0);
      if (S && life) drawAir(g, S, state.cam, life);
      // Over the treetops too: reactions' balloons (spotReact), sparkles, picked crops popping up (townPop).
      const balloons = img(BASE + 'emote_follow.png');
      for (const a of state.npcs) {
        const re = a.spot ? reactions.get(a.spot.id) : undefined;
        if (!re) continue;
        const t = nowP - re.t0;
        if (t > 1500) { reactions.delete(a.spot!.id); continue; }
        if (re.e < 0) continue;
        const f = re.e * 2 + (t >= 500 && t < 917 ? 1 : 0), hop = t < 160 ? Math.round(Math.sin((t / 160) * Math.PI) * 3) : 0;
        const sh = a.spot!.species ? followerSprite(a.spot!.species) : null, tall = sh && sh.h > 32 ? sh.h - 32 : 0;
        if (balloons.complete && balloons.naturalWidth) g.drawImage(balloons, f * 16, 0, 16, 16, Pa(a).x, (bodyH(a) ? Pa(a).y - bodyH(a) - 2 : Pa(a).y - 30 - tall) - hop, 16, 16);
      }
      // Sleepers (farm Pokemon at night, sleeping wild visitors): a small 「z」 rises and fades over them now and then.
      g.save();
      g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.lineWidth = 2; g.strokeStyle = 'rgba(30,30,60,0.8)';
      for (const a of state.npcs) {
        if (a.spot?.temper !== 'sleep') continue;
        const sh = a.spot.species ? followerSprite(a.spot.species) : null, tall = sh && sh.h > 32 ? sh.h - 32 : 0;
        const ph = ((nowP / 1800) + (a.x * 0.37 + a.y * 0.61)) % 1;   // each sleeper on its own beat
        for (const [k, big] of [[0, false], [0.5, true]] as const) {
          const q = (ph + k) % 1;
          g.globalAlpha = q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85;
          const zx = Pa(a).x + 12 + q * 6, zy = (bodyH(a) ? Pa(a).y + 18 - bodyH(a) : Pa(a).y - 14 - tall) - q * 12;
          g.font = `bold ${big ? 9 : 7}px sans-serif`;
          g.strokeText('z', zx, zy); g.fillStyle = '#eef4ff'; g.fillText('z', zx, zy);
        }
      }
      g.restore();
      for (const p of pops) {
        drawPop(p, 'over');
        const t = nowP - p.t0, ic = p.icon && t >= 0 ? img(p.icon) : null, up = Math.sin(Math.min(1, t / 500) * Math.PI / 2) * 18;
        if (ic && ic.complete && ic.naturalWidth) {
          g.save();
          g.globalAlpha = t < 550 ? 1 : Math.max(0, 1 - (t - 550) / 350);
          const s = 16 / Math.max(ic.naturalWidth, ic.naturalHeight), w = ic.naturalWidth * s, h = ic.naturalHeight * s;
          const at = P(p.x + map.pad, p.y + map.pad); g.drawImage(ic, at.x + 8 - w / 2, at.y + 4 - h / 2 - up, w, h);
          g.restore();
        }
      }
      // A dark place (the trench): black all round, a soft circle of light around you, and a smaller one round whatever glows there (the scene's lights).
      // The dark is made on a canvas of its own and the lights are cut out of it, so their edges leave no seam.
      const r = light?.(mapKey);
      if (r && !(S && hdKit && S instanceof hdKit.SceneHd && c.parentElement?.classList.contains('hd'))) {   /* (the HD look is dark by itself: hdSky.ts `DIM`) */
        const dk = (darkCv.current ??= document.createElement('canvas'));
        if (dk.width !== c.width || dk.height !== c.height) { dk.width = c.width; dk.height = c.height; }
        const dg = dk.getContext('2d')!;
        dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, dk.width, dk.height);
        dg.fillStyle = 'rgba(0,0,0,0.94)'; dg.fillRect(0, 0, dk.width, dk.height);
        dg.setTransform(g.getTransform()); dg.globalCompositeOperation = 'destination-out';
        const hole = (cx: number, cy: number, rad: number, k: number, core = 0.55) => {
          const grad = dg.createRadialGradient(cx, cy, rad * core, cx, cy, rad);
          grad.addColorStop(0, `rgba(0,0,0,${k})`); grad.addColorStop(1, 'rgba(0,0,0,0)');
          dg.fillStyle = grad; dg.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        };
        hole(P(me.fx, me.fy).x + 8, P(me.fx, me.fy).y + 4, r * TILE, 1);
        if (S && !fx.lowFx) S.lights.forEach(([lx, ly, lz, lr, la], i) => {
          const q = S.project(lx!, ly!, lz!), px = q.x + state.cam.x, py = q.y + state.cam.y;
          if (px < state.cam.x - 80 || py < state.cam.y - 80 || px > state.cam.x + viewW + 80 || py > state.cam.y + viewH + 80) return;
          hole(px, py, lr! * (fx.reduceMotion ? 1 : 1 + 0.05 * Math.sin(performance.now() / 900 + i * 1.7)), Math.min(0.85, la! * 1.5), 0.2);
        });
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(dk, 0, 0); g.restore();
      }
      // the HD look hides the light canvas: what moves by night there is drawn here instead
      if (S && hdKit && S instanceof hdKit.SceneHd && c.parentElement?.classList.contains('hd') && isOutdoor(mapKey, map) && !map.under && !fx.lowFx) { const k = nightLight(skyNow()), wx = weather?.(mapKey); if (k > 0) drawNight(g, S, state.cam, { w: cw / z, h: ch / z }, { key: mapKey, season: seasonNow(), k, clear: !wx || wx === 'heat' || wx === 'aurora' || wx === 'fog', still: !!fx.reduceMotion, lit: wx === 'aurora', map, hd: true }); }
      if (sea && !fx.lowFx) drawSeaAbove(g, mapKey, [me, ...state.npcs.filter(n => n.spot?.kind === 'mon')].map(a => ({ x: P(a.fx, a.fy).x + 8, y: P(a.fx, a.fy).y - 12 })), sea, !!fx.reduceMotion, !S);
      // The trainer spotted you: pokeemerald's "!" icon pops up over their head (trainer_see.c).
      if (state.emote && performance.now() < state.emote.until) {
        const e = state.emote.a, t = 800 - (state.emote.until - performance.now());
        const hop = t < 160 ? Math.round(Math.sin((t / 160) * Math.PI) * 4) : 0;
        const ei = img(BASE + 'emote_exclamation.png');
        if (ei.complete && ei.naturalWidth) g.drawImage(ei, Pa(e).x, (bodyH(e) ? Pa(e).y - bodyH(e) - 2 : Pa(e).y - 30) - hop);
      }
      // The follower's mood: HGSS's balloon (two frames: 30, 25, 30 GBA frames as in pokeemerald-expansion's trainer_see.c).
      if (state.petEmote) {
        const t = performance.now() - state.petEmote.t0;
        if (t > 1500) state.petEmote = null;
        else {
          const ei = img(BASE + 'emote_follow.png'), p = state.pet && !state.petBall ? state.pet : me;
          const f = state.petEmote.e * 2 + (t >= 500 && t < 917 ? 1 : 0);
          const hop = t < 160 ? Math.round(Math.sin((t / 160) * Math.PI) * 3) : 0;
          const tall = p !== me && follower?.sheet && follower.sheet.h > 32 ? follower.sheet.h - 32 : 0;
          if (ei.complete && ei.naturalWidth) g.drawImage(ei, f * 16, 0, 16, 16, Pa(p).x, (bodyH(p) ? Pa(p).y - bodyH(p) - 2 : Pa(p).y - 30 - tall) - hop, 16, 16);
        }
      }
      // What you face and can use A on: "?" over things to check, a heart over your partner, the A button over people,
      // Emerald's warp arrow on a way out. Only while standing free (no window, no scene).
      const hint = fx.interactHint !== false && !busyRef.current && !state.busy && !me.moving && !state.focus ? hintAhead() : null;
      const glow = !!hint && hint.kind !== 'exit';
      if (glow !== state.hintShown) { state.hintShown = glow; setHintA(glow); }
      if (hint) {
        const now = performance.now(), bob = fx.reduceMotion ? 0 : Math.round(Math.sin(now / 260));
        const hp = P(hint.x, hint.y), hx = hp.x, hy = hp.y - (hint.who && bodyH(hint.who) ? Math.max(12, bodyH(hint.who)) : hint.tall ? 28 : 16) + bob;
        if (hint.kind === 'exit') {
          const ai = img(BASE + 'fx_arrow.png'), low = S && hint.dir === 'down' ? 6 : 0;   // (a tilted map's rows are narrower than the arrow: it lay over your feet)
          const f = { up: 0, left: 1, right: 2, down: 3 }[hint.dir] + (fx.reduceMotion || Math.floor(now / 533) % 2 === 0 ? 0 : 4);
          if (ai.complete && ai.naturalWidth) g.drawImage(ai, f * 16, 0, 16, 16, hx, hp.y + low, 16, 16);
        } else if (hint.kind === 'talk') {
          // The A button (on a PC, the key that does A), small, over the head.
          const touchNow = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
          const label = touchNow ? 'A' : keyName(keyFor('A'));
          g.save();
          g.globalAlpha = 0.92;
          g.fillStyle = '#d8453b'; g.strokeStyle = '#fff'; g.lineWidth = 1;
          g.beginPath(); g.arc(hx + 8, hy + 8, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#fff'; g.font = 'bold 7px Galmuri11, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(label.length > 2 ? label.slice(0, 2) : label, hx + 8, hy + 8.5);
          g.restore();
        } else {
          const ei = img(BASE + (hint.kind === 'heart' ? 'emote_heart.png' : 'emote_question.png'));
          if (ei.complete && ei.naturalWidth) { g.save(); g.globalAlpha = 0.92; g.drawImage(ei, hx, hy); g.restore(); }
        }
      }
      g.font = '6px Galmuri11, sans-serif';
      g.textAlign = 'center';
      for (const a of state.npcs) if (a.spot?.label) tag(g, a.spot.label, Pa(a).x + 8, bodyH(a) ? Pa(a).y + 12 - bodyH(a) : Pa(a).y - 18, '#ffe08a');
      for (const a of state.others.values()) tag(g, a.visitor!.name, Pa(a).x + 8, Pa(a).y - 18, '#9fffb0');
      for (const s of spots) if (s.kind === 'sign' && s.label) { const q = P(s.x + map.pad, s.y + map.pad); tag(g, s.label, q.x + 8, q.y - (S ? 16 : 2), '#9fd4ff'); }
      // Dawn / dusk / night: one soft tint over the town (the .town-tint layer, game/daylight.ts), not drawn here.
      const wx = weather?.(mapKey);
      if (wx === 'rain' && !fx.lowFx && !fx.reduceMotion && isOutdoor(mapKey, map)) drawRainGround(g, 'drips', S ? { ...map, w: 1e9, h: 1e9, pad: -1e9, warps: (map.doors ?? []).map(d => { const q = P(d.x, d.y + 0.8); return { x: q.x / TILE, y: q.y / TILE }; }) } : { ...map, warps: warpsOf(mapKey, map) }, state.cam.x, state.cam.y, viewW, viewH);
      if (wx && !fx.lowFx) drawWeather(g, wx, state.cam.x, state.cam.y, viewW, viewH, !!fx.reduceMotion, state.me && { x: Pa(state.me).x + 8, y: Pa(state.me).y + 2 });
      // 미니맵 (owner's pick 22; 설정 「미니맵」): the map's walkable ground / water, doors, wild Pokemon, you.
      const mc = miniCv.current;
      if (mc) {
        const pad = map.pad, W = map.w - pad * 2, H = map.h - pad * 2;
        if (miniBase.current?.map !== map) { // by the map itself: for a frame the key is already the next place's (it showed the place before)
          const k = Math.max(1, Math.min(3, Math.floor(150 / Math.max(W, H))));
          const img = document.createElement('canvas');
          img.width = W * k; img.height = H * k;
          const bg = img.getContext('2d')!;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const wet = map.water?.[y + pad]?.[x + pad] === '1' || map.surf?.[y + pad]?.[x + pad] === '1';
            const walk = map.walk[y + pad]?.[x + pad] === '1';
            const snowy = mapKey === 'asdal/snowfield';
            if (map.under) bg.fillStyle = !walk ? '#2b1f66' : map.flow && map.flow[y + pad]?.[x + pad] !== '.' ? '#b9b0ff' : '#7f70d8';
            else bg.fillStyle = wet ? '#3d7fc4' : walk ? (map.grass?.[y + pad]?.[x + pad] === '1' ? (snowy ? '#8fb8a8' : '#7fbf6a') : (snowy ? '#eef3fa' : '#d9cfa8')) : (snowy ? '#3f6a58' : '#2c4a33');
            bg.fillRect(x * k, y * k, k, k);
          }
          miniBase.current = { map, img, k };
        }
        const { img, k } = miniBase.current;
        if (mc.width !== img.width + 4 || mc.height !== img.height + 4) { mc.width = img.width + 4; mc.height = img.height + 4; }
        const mg = mc.getContext('2d')!;
        mg.clearRect(0, 0, mc.width, mc.height);
        mg.drawImage(img, 2, 2);
        const dot = (x: number, y: number, col: string, r = k) => { mg.fillStyle = col; mg.fillRect(2 + (x - pad) * k - (r - k) / 2, 2 + (y - pad) * k - (r - k) / 2, r, r); };
        for (const d of warpsOf(mapKey, map)) dot(d.x, d.y, '#ffd34d', k + 1);
        for (const a of state.npcs) if (a.spot?.kind === 'mon' && a.spot.id.startsWith('wild:')) dot(Math.round(a.fx), Math.round(a.fy), a.spot.big ? '#ff4040' : '#f07ad0', k + 1);
        for (const a of state.others.values()) dot(Math.round(a.fx), Math.round(a.fy), '#9fffb0', k + 1);
        if (state.me && Math.floor(performance.now() / 400) % 3) dot(Math.round(state.me.fx), Math.round(state.me.fy), '#ffffff', k + 2);
      }
      // Night lights on their own canvas over the sky tint.
      const lc = lightCv.current;
      if (lc) {
        if (lc.width !== c.width || lc.height !== c.height) { lc.width = c.width; lc.height = c.height; }
        const lg = lc.getContext('2d')!;
        lg.setTransform(1, 0, 0, 1, 0, 0);
        lg.clearRect(0, 0, lc.width, lc.height);
        const out = isOutdoor(mapKey, map), k = fx.lowFx ? 0 : light?.(mapKey) ? 0.5 : out && !map.under ? nightLight(skyNow()) : !out ? map.gloom ?? 0 : 0;   // a lightless place: what glows there always does
        if (k > 0) {
          lg.setTransform(dpr * z, 0, 0, dpr * z, Math.round(-state.cam.x * z * dpr), Math.round(-state.cam.y * z * dpr));
          const flick = fx.reduceMotion ? 1 : 0.93 + 0.07 * Math.sin(performance.now() / 170);
          if (out && !map.under) for (const d of warpsOf(mapKey, map)) {
            if (d.x <= map.pad || d.y <= map.pad || d.x >= map.w - map.pad - 1 || d.y >= map.h - map.pad - 1) continue;
            const q = P(d.x, d.y + (S ? 0.9 : 0));
            drawGlow(lg, q.x + 8, q.y + 2, 44, 0.42 * k);
            drawGlow(lg, q.x + 8, q.y + 6, 14, 0.7 * k, '255,226,160');
          }
          if (S) for (const [lx, ly, lz, lr, la, warm] of S.lights) {
            const q = S.project(lx!, ly!, lz!), px = q.x + state.cam.x, py = q.y + state.cam.y;
            if (px < state.cam.x - 60 || py < state.cam.y - 60 || px > state.cam.x + viewW + 60 || py > state.cam.y + viewH + 60) continue;
            drawGlow(lg, px, py, lr!, la! * k * flick, warm ? '255,205,120' : '150,205,255'); drawGlow(lg, px, py, lr! * 0.26, Math.min(1, la! * 1.3) * k, warm ? '255,240,200' : '230,245,255');
          }
          if (S && out && !map.under) drawNight(lg, S, state.cam, { w: viewW, h: viewH }, { key: mapKey, season: seasonNow(), k, clear: !wx || wx === 'heat' || wx === 'aurora' || wx === 'fog', still: !!fx.reduceMotion, lit: wx === 'aurora', map });
          for (const sp of spots) if (!S && sp.id.startsWith('awning:')) drawGlow(lg, (sp.x + map.pad) * TILE + 8, (sp.y + map.pad) * TILE - 18, 40, 0.5 * k * flick, '255,180,90');
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });

  // 전체 지도: the map's own layers scaled to fit, then the doors, visitors, players, dug-up dowsing spots and you.
  const bigPic = useRef<{ key: string; cv: HTMLCanvasElement } | null>(null);
  const drawBig = useCallback((cv: HTMLCanvasElement) => {
    const m = mapRef.current, key = mapKeyRef.current;
    if (!m) return;
    const pad = m.pad, W = m.w - pad * 2, H = m.h - pad * 2;
    // a tilted scene is looked at with the same tilt: rows lie closer, and what stands high reaches up
    const S = m.scene && world3.current?.scene && sceneIsOf(key, world3.current.scene) ? world3.current : null, sin = Math.sin(TILT), k = S ? sin : 1;
    const top = S ? 40 : 0;
    const s = Math.min(BIGMAP_W / (W * TILE), BIGMAP_H / (H * TILE * k + top), 2);
    const cw = Math.round(W * TILE * s), ch = Math.round((H * TILE * k + top) * s);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = s < 1;
    g.fillStyle = '#10141c'; g.fillRect(0, 0, cw, ch);
    if (S) {
      const key2 = `${m.scene}:${cw}`;
      if (bigPic.current?.key !== key2) { bigPic.current = { key: key2, cv: S.overview([pad * TILE, pad * TILE - top / sin, (pad + W) * TILE, (pad + H) * TILE], cw * 2, ch * 2) }; state.coveredDrawAt = 0; }
      g.imageSmoothingEnabled = true; g.drawImage(bigPic.current.cv, 0, 0, cw, ch);
    } else for (const layer of ['below', 'above'] as const) {
      const im = img(layerUrl(key, layer));
      if (im.complete && im.naturalWidth) g.drawImage(im, pad * TILE, pad * TILE, W * TILE, H * TILE, 0, 0, cw, ch);
    }
    if (m.flow) { g.save(); g.translate(0, top * s); g.scale(s, s * k); g.translate(-pad * TILE, -pad * TILE); drawSeaBelow(g, key, m.flow, { x: 0, y: 0, w: m.w * TILE, h: m.h * TILE }, true, true); g.restore(); }
    const u = TILE * s, at = (x: number, y: number) => [(x - pad + 0.5) * u, S ? ((y - pad + 0.5) * TILE * k + top - S.zAt((x + 0.5) * TILE, (y + 0.5) * TILE)) * s : (y - pad + 0.5) * u] as const;
    const box = (x: number, y: number, col: string, r: number) => { const [px, py] = at(x, y); g.fillStyle = '#000a'; g.fillRect(px - r - 1, py - r - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = col; g.fillRect(px - r, py - r, r * 2, r * 2); };
    const dotC = (x: number, y: number, col: string, r: number) => { const [px, py] = at(x, y); g.beginPath(); g.arc(px, py, r + 1, 0, Math.PI * 2); g.fillStyle = '#000a'; g.fill(); g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); };
    const r = Math.max(3, u * 0.32);
    for (const d of warpsOf(key, m)) box(d.x, d.y, '#ffd34d', r);
    g.font = `bold ${Math.max(10, Math.round(u * 0.8))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const f of marks?.(key) ?? []) { const [px, py] = at(f.x + pad, f.y + pad); g.fillStyle = '#000'; g.fillText('✕', px + 1, py + 1); g.fillStyle = '#c58b4a'; g.fillText('✕', px, py); }
    for (const a of state.npcs) {
      const sp = a.spot;
      if (sp?.kind !== 'mon' || !sp.id.startsWith('wild:')) continue;
      dotC(a.fx, a.fy, sp.big ? '#ff4040' : '#f07ad0', r * (sp.big ? 1.3 : 1));
      if (sp.shiny) { const [px, py] = at(a.fx, a.fy); g.fillStyle = '#000'; g.fillText('★', px + 1, py - u * 0.7 + 1); g.fillStyle = '#ffe066'; g.fillText('★', px, py - u * 0.7); }
    }
    for (const a of state.others.values()) box(a.fx, a.fy, '#9fffb0', r);
    if (state.me) { const blink = Math.floor(performance.now() / 400) % 3 !== 0; box(state.me.fx, state.me.fy, blink ? '#ffffff' : '#5aa0ff', r * 1.2); }
  }, [marks]);

  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const showPad = touchPad();
  const sky = useSky();
  const lowFx = !!getState().settings.lowFx;
  return (
    <div className={"town" + (showPad ? " with-pad" : "")}>
      <canvas ref={worldCv} className="town-world" aria-hidden="true" />
      <canvas ref={canvas} className="town-canvas" onPointerDown={onTap} onPointerMove={onHover} onPointerLeave={() => { setHover(null); }} />
      {tipText && hover && <div className="town-tip" style={{ left: hover.px + 14, top: hover.py + 14 }}>{tipText}</div>}
      {isOutdoor(mapKey, map) && !light?.(mapKey) && <div className={'town-tint sky' + (lowFx ? ' lite' : '')} data-phase={sky.phase} style={{ background: skyCss(sky, lowFx) }} />}
      {!isOutdoor(mapKey, map) && !!map?.gloom && !light?.(mapKey) && <div className={'town-tint' + (lowFx ? ' lite' : '')} style={{ background: `rgba(${lowFx ? '10,8,26' : '150,142,186'},${lowFx ? map.gloom * 0.3 : map.gloom})` }} />}
      {(isOutdoor(mapKey, map) || !!map?.gloom) && <canvas ref={lightCv} className="town-lights" aria-hidden="true" />}
      {isOutdoor(mapKey, map) && map && getState().settings.minimap !== false && !busyUi && <canvas ref={miniCv} className="town-mini" title="전체 지도 (M)" onPointerDown={e => { e.stopPropagation(); if (!ui.current) setBigMap(true); }} />}
      {isOutdoor(mapKey, map) && !weather?.(mapKey) && !getState().settings.lowFx && !getState().settings.reduceMotion && <SeasonFx mapKey={mapKey} />}
      {cutin && <div key={cutin.n} className={'field-cutin' + (getState().settings.reduceMotion ? ' still' : '')} aria-hidden="true"><Sprite species={cutin.species} size={96} /></div>}
      {bigMap && map && <BigMap title={`전체 지도 · ${place?.(mapKey)?.name ?? '야외'}`} draw={drawBig} onClose={() => setBigMap(false)} />}
      {popup && map && <PlacePopup key={popup.n} name={popup.name} theme={popup.theme} onDone={() => setPopup(null)} />}
      <div className={'town-fade' + (fade ? ' on' : '')} />
      {!map && <div className="town-loading">불러오는 중...</div>}
      {hud && map && !busyUi && !popup && <div className="town-hud">{hud}</div>}
      {!touch && !busyUi && <div className="town-keys">이동 {['up', 'left', 'down', 'right'].map(a => keyName(keyFor(a as KeyAction))).join('')} · A={keyName(keyFor('A'))} · B={keyName(keyFor('B'))} · 메뉴 {keyName(keyFor('X'))}{menus.xBadge && <i className="town-kdot" aria-label="알림" />} · 통신 {keyName(keyFor('Y'))} · 달리기 {keyName(keyFor('run'))} · 마우스 클릭</div>}
      {showPad && (
        <Controls badgeY={menus.yBadge} badgeX={menus.xBadge} hintA={hintA} editing={padEdit} onDoneEditing={() => setPadEdit(false)} running={runOn}
          onStick={v => { state.stick = v; }}
          onButton={(b, down) => {
            // B outside a window = run: held, or (setting) each press switches it on/off. In a window it is still "back".
            if (b === 'B' && !ui.current) {
              if (getState().settings.touchRun === 'toggle') { if (down) { state.runToggle = !state.runToggle; setRunOn(state.runToggle); } }
              else { state.runHeld = down; setRunOn(down); }
            } else if (b === 'B') { state.runHeld = false; setRunOn(state.runToggle); }
            if (down) press(b);
          }} />
      )}
      {menu === 'x' && <TownMenu title="메뉴" items={menus.x} onClose={() => setMenu(null)} bind={h => (ui.current = h)} />}
      {menu === 'y' && <TownMenu title="통신" items={menus.y} onClose={() => setMenu(null)} bind={h => (ui.current = h)} />}
      {talk && <Dialogue key={talk.name + talk.text} talk={talk} onClose={() => { const th = talk.then; setTalk(null); const c = talkClosed.current; talkClosed.current = null; c?.(); th?.(); }} bind={h => (ui.current = h)} />}
    </div>
  );
}
