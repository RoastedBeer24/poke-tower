// 새 농장의 저장 꼴 (`meta.farm`, docs/home-remake.md). `cfg` = what the player (or 상담) decided; everything else = what the farm is at the moment `t`, up to which engine.ts has run it.
import type { CropId, FertId, GoodId, ProductId } from '../home';

/** The thirteen kinds of farm work. */
export type Job = 'till' | 'sow' | 'water' | 'pick' | 'carry' | 'fire' | 'craft' | 'care' | 'gather' | 'cool' | 'mix' | 'power' | 'patrol';
/** Zones z0-z7 outdoors, the greenhouse and the mushroom house (24 cells each: 4 lines of 6). */
export type ZoneId = 'z0' | 'z1' | 'z2' | 'z3' | 'z4' | 'z5' | 'z6' | 'z7' | 'green' | 'mush';
export type BuildId = 'farm' | 'ship' | 'dorm' | 'kitchen' | 'mill' | 'barn' | 'mush' | 'green' | 'cellar' | 'compost' | 'smithy' | 'power';
/** ordinary, 은별, 금별, 프리즘별 */
export type Grade = 0 | 1 | 2 | 3;
/** a good of one grade: `leek`, `leek+2` */
export type LotKey = string;
/** what is sown: a crop, or one of the player's varieties (`v:<id>`) */
export type SeedId = CropId | `v:${string}`;

export interface Cell {
  /** 0 not dug, 1 dug, 2 growing, 3 dry (waits for water), 4 ripe */
  s: 0 | 1 | 2 | 3 | 4;
  c?: CropId;
  /** its variety */
  v?: string;
  /** growth stage 0-2 */
  st?: 0 | 1 | 2;
  /** when this stage ends (s 2) / since when it waits (s 3, 4) */
  u?: number;
  f?: FertId;
  /** picked before (regrowing crops: the next round takes `regrow` hours in one stage) */
  r?: 1;
}
/** [born (the store's clock, ms), how many] oldest first */
export type Lot = [number, number];
export interface Store { /** freshness clock: runs slower while the store is cooled */ clock: number; /** cooled until */ cool: number; lots: Partial<Record<LotKey, Lot[]>> }

export interface Task {
  j: Job | 'eat' | 'sleep' | 'idle';
  z?: ZoneId; i?: number;
  b?: BuildId;
  /** gather: the node; craft: the line; care: the barn place; sleep: 0 */
  n?: number;
  /** carry: what and how many, and where to */
  g?: LotKey; q?: number; to?: 'farm' | 'ship';
  /** where it is done */
  x: number; y: number;
  /** left, arrived, done */
  a: number; m: number; e: number;
  /** why it was chosen (1 told, 2 its own line or building, 3 a line that comes first, 4 urgent, 5 near) */
  w?: 1 | 2 | 3 | 4 | 5;
}
export interface Worker { u: string; /** energy 0-100 */ e: number; x: number; y: number; k: Task }

export type Goal = { k: 'none' } | { k: 'stock' | 'total'; n: number };
/** 라인 하나의 설정. */
export interface Line {
  /** grown in this order; empty = rests */
  c: SeedId[];
  /** one crop for good, in turn (each planting the next), or whatever is in season out of the list */
  m: 'fixed' | 'turn' | 'season';
  goal: Goal;
  /** when the goal is reached */
  at: 'next' | 'keep' | 'rest';
  /** when its seeds run out */
  no: 'buy' | 'alt' | 'rest'; alt?: SeedId;
  /** when its season is over: after picking, grow on, turn it over at once */
  off: 'swap' | 'keep' | 'now';
  f: 'none' | FertId | 'dear';
  pri: 0 | 1 | 2;
  /** only these Pokemon work here / these never do */
  only?: string[]; not?: string[];
  pick: 'ripe' | 'batch' | 'hand';
  to: 'farm' | 'ship';
}
export interface CraftLine { p: ProductId; from?: GoodId; goal: Goal; to: 'farm' | 'ship'; on: boolean; only?: string[] }
/** 출하 규칙: what of a good goes to the shipping store. */
export interface ShipRule { keep: number; m: 'over' | 'price' | 'never'; /** `price`: only at this share of its usual price and up */ min: number; /** which grades are sold (0-3) */ s: [boolean, boolean, boolean, boolean] }
export interface BuyRule { at: number; to: number }
/** A Pokemon's own settings. */
export interface CrewCfg { /** jobs in the order it likes them (the rest after) */ order?: Job[]; off?: Job[]; z?: ZoneId[]; b?: BuildId[]; /** its hours: by nature, by day, by night */ shift?: 'auto' | 'day' | 'night' }
export type When =
  | { k: 'stock'; g: GoodId; op: '<' | '>'; n: number }
  | { k: 'price'; g: GoodId; op: '<' | '>'; n: number }
  | { k: 'weather'; w: 'rain' | 'snow' | 'clear' }
  | { k: 'full'; s: 'farm' | 'ship'; n: number }
  | { k: 'energy'; n: number }
  | { k: 'season'; s: 'spring' | 'summer' | 'autumn' | 'winter' }
  | { k: 'hour'; a: number; b: number };
export type Then =
  | { k: 'line'; z: ZoneId; l: number[]; c: SeedId }
  | { k: 'rest'; z: ZoneId; l: number[] }
  | { k: 'job'; j: Job; on: boolean }
  | { k: 'boost'; j: Job }
  | { k: 'ship'; g: GoodId | 'cheap'; keep: number }
  | { k: 'craft'; n: number; on: boolean };
/** 조건 규칙: while `if` holds, `do` is so (over the settings below it; the first rule in the list wins). */
export interface Rule { id: string; on: boolean; if: When; do: Then }
/** 일정: from day `d` (a local day number) on, these lines get `set`. */
export interface Plan { id: string; d: number; z: ZoneId; l: number[]; set: Partial<Line> }
export interface FarmCfg {
  lines: Partial<Record<ZoneId, Line[]>>;
  craft: CraftLine[];
  ship: Partial<Record<GoodId, ShipRule>>;
  /** goods with no rule of their own */
  shipAll: ShipRule;
  buy: Partial<Record<CropId, BuyRule>>;
  /** TP a day the farm may spend on seeds and fertilizer by itself (0 = never) */
  budget: number;
  rules: Rule[];
  plans: Plan[];
  crew: Partial<Record<string, CrewCfg>>;
  /** what goes into the bowl: crops, cheapest first when empty */
  food: GoodId[];
  /** most of one good the farm store takes (0 = no limit) */
  cap: Partial<Record<GoodId, number>>;
}
export interface Preset { id: string; name: string; at: number; cfg: FarmCfg }

/** 품종: small lasting effects in tenths of a percent, gathered over generations (breed.ts). */
export type Trait = 'speed' | 'yield' | 'star' | 'dry' | 'season' | 'seed' | 'xp';
export interface Variety { id: string; c: CropId; name: string; gen: number; fx: Partial<Record<Trait, number>>; from?: string; at: number }

/** One Pelipper trip: what went and what it paid. */
export interface Trip { id: string; t: number; tp: number; rows: [LotKey, number, number][] }
export interface DayStat { d: number; tp: number; spent: number; got: Partial<Record<GoodId, number>>; /** minutes worked by uid */ min: Partial<Record<string, number>>; wilt: number }
export type LogKind = 'pick' | 'made' | 'ship' | 'rule' | 'plan' | 'buy' | 'full' | 'seed' | 'wilt' | 'thief' | 'level' | 'event' | 'prism' | 'breed' | 'order' | 'gift';
export interface FarmLog { t: number; k: LogKind; a?: string; b?: string; n?: number }
export interface BarnMon { u: string; /** the day its last produce came */ d: number }

export interface FarmSave {
  v: 1;
  /** run up to here */
  t: number;
  /** the state of its random numbers */
  r: number;
  xp: number;
  /** open zones (1-8) */
  zones: number;
  cells: Partial<Record<ZoneId, Cell[]>>;
  /** picked and not yet carried in: zone -> [to farm, to ship] */
  piles: Partial<Record<ZoneId, [Partial<Record<LotKey, number>>, Partial<Record<LotKey, number>>]>>;
  build: Partial<Record<BuildId, { lv: number; x: number; y: number }>>;
  farm: Store; ship: Store;
  seeds: Partial<Record<SeedId, number>>;
  fert: Partial<Record<FertId, number>>;
  wood: number; stone: number;
  /** crops gone stale: for the compost */
  wilt: number;
  /** food in the bowl */
  bowl: number;
  crew: Worker[];
  barn: BarnMon[]; fodder: number;
  /** each craft line's batch: work left (ms), its input's grade */
  craft: ({ p: ProductId; left: number; s: Grade } | null)[];
  /** goods ageing in the cellar */
  cellar: { g: GoodId; n: number; s: Grade; t: number }[];
  /** when each tree / rock can be worked again */
  nodes: number[];
  /** power until */
  power: number;
  /** patrol hours of the night so far */
  guard: number;
  vars: Variety[];
  /** 서리꾼 무리 (raid.ts): the last one dealt with, by its day */
  raid?: { d: number; won: boolean };
  /** 일손 보내기 (friend.ts): mine away at a friend's farm; friends' at mine, workers for a day */
  lent?: { u: string; to: string; t: number; end: number; c: CropId[] } | null;
  guests?: { u: string; from: string; end: number; sp: string; shiny: boolean; name: string; ab: string; mv: string[] }[];
  /** a prism crop or a variety's crops being turned into seeds: work left */
  breed: { v?: string; c: CropId; left: number; k: 'prism' | 'seed' } | null;
  /** how much a good's price is down from much selling (0-1) */
  press: Partial<Record<GoodId, number>>;
  /** picked by each line towards a `total` goal: `z0:1` -> n */
  done: Record<string, number>;
  /** where a line stands in its list of crops */
  turn: Record<string, number>;
  /** told to do now: pick / turn over these */
  now: { z: ZoneId; l: number; k: 'pick' | 'clear' }[];
  cfg: FarmCfg;
  presets: Preset[];
  /** spent by itself today */
  auto: { d: number; tp: number };
  trips: Trip[]; days: DayStat[]; log: FarmLog[];
  /** ever shipped / picked / made (the 출하 도감, first-time experience) */
  shipped: Partial<Record<GoodId, number>>; firsts: string[];
  /** 출하 도감: kinds up to which its gifts were sent */
  dex?: number;
  /** the TP the farm gave and took, for a merge that drops this copy (saveSync) */
  book: { id: string; tp: number }[];
  /** when the player last changed something (a merge keeps the copy played on last) */
  act?: number;
  /** what came in from elsewhere (gifts, finds, shops), for the same merge */
  came?: { id: string; k: string; n: number }[];
  /** the rules that held at the last hour */
  on: string[];
  /** the last hour that was worked out (rules, spoiling, prices) */
  hour: number;
}
