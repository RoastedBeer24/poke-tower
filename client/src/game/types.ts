export type StatId = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type Stats = Record<StatId, number>;
export const STAT_IDS: StatId[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

export interface MoveSlot {
  id: string;
  pp: number;
}

export interface Mon {
  uid: string;
  species: string; // Showdown species id (forme included)
  nickname?: string;
  level: number;
  exp: number;
  nature: string;
  ability: string; // ability id
  item?: string; // held item id
  moves: MoveSlot[];
  evs: Stats;
  hp: number; // current HP; 0 = fainted
  status?: string; // brn | par | slp | frz | psn | tox
  golden?: boolean; // 완전 운빨 대전: a 황금 뽑기 (a restricted legendary drawn by luck)
  gmax?: boolean; // can Gigantamax (완전 운빨 대전 랜덤 강화)
  upgraded?: boolean; // 완전 운빨 대전: changed form by 랜덤 강화
  teraType: string;
  gender: 'M' | 'F' | 'N';
  shiny: boolean;
  box?: number; // external box: which box it sits in (Storage.boxes), 0 if unset
  marks?: number; // box markings ●▲■♥ (bits 0-3)
  fav?: boolean; // external box: favourite (kept out of bulk release, sorted first)
  ball?: string; // the ball it was caught in (send-out effects); Poke Ball if unset
  owner?: string; // co-op: which player owns it
  learned?: string[]; // external box: moves bought with BP, free to swap in later
  passive?: string; // unlocked passive ability (works alongside the normal one)
  noEvolve?: boolean;
  friendship?: number; // 0-255, starts at 70
  rec?: MonRecord; // lifetime record (kept in the external box)
  evBought?: number; // external box: effort values bought with BP (spread freely up to this total)
  cond?: import('./contest').Cond; // 콘테스트 conditions from Pokéblocks
  ribbons?: string[]; // keepsakes: badges won together, champion, raid... // this run: never offer level-up evolution (PokeRogue style)
}

/** Lifetime record of one Pokemon. */
export interface MonRecord {
  from?: string; // where it joined: "관동 스테이지 2 · 5층", "스타팅", "테라 레이드", "교환"...
  at?: number; // when it joined (ms)
  kos?: number; // Pokemon knocked out, all runs
  clears?: number; // tower clears together
}

export type Gimmick = 'mega' | 'z' | 'dmax' | 'tera';

export interface RunOptions {
  ascension: number;
  region: RegionId | 'random';
  gimmicks: Record<Gimmick, boolean>;
  faint: 'revive' | 'permadeath';
  exp: 'all' | 'participants';
  shinyRate?: number; // base shiny chance for this run (1%, 2% after clearing ascension 20)
  augments?: boolean; // Augment Climb mode
  ancient?: boolean; // 탑의 고대 층: two more stages after the champion (game/ancient.ts; 아스달 chapter 4 done)
}

export type RegionId = 'kanto' | 'johto' | 'hoenn' | 'sinnoh' | 'unova' | 'kalos' | 'alola' | 'galar' | 'paldea';

export type NodeType = 'battle' | 'elite' | 'event' | 'shop' | 'center' | 'trade' | 'boss';

export interface MapNode {
  id: string;
  row: number; // 0..19 (floor - 1)
  col: number; // 0..6
  type: NodeType;
  biome: string;
  next: string[];
  trainer?: boolean; // battle nodes: trainer (true) or wild (false)
  mid?: boolean; // mid-stage boss (an elite node on floor 11)
}

export interface StageMap {
  nodes: Record<string, MapNode>;
  rows: string[][];
}

export interface RunStats {
  battles: number;
  caught: number;
  trainers: number;
  startedAt: number;
  kos?: Record<string, number>; // knockouts per mon uid
  dmg?: Record<string, number>; // damage dealt per mon uid, in % of the targets' max HP
  dmgHp?: Record<string, number>; // damage dealt per mon uid, in HP
  bigHit?: { uid: string; species: string; move: string; pct: number; foe: string; stage: number }; // hardest hit of the run
  lostTo?: string; // who ended the run
}

/** A finished run, kept in the history screen. */
export interface RunRecord {
  id: string;
  endedAt: number;
  mode: Run['mode'];
  region: RegionId;
  ascension: number;
  stage: number;
  floor: number;
  won: boolean;
  minutes: number;
  battles: number;
  trainers: number;
  caught: number;
  bp: number;
  lostTo?: string;
  party: { species: string; level: number; shiny?: boolean; kos: number; nickname?: string }[];
}

export interface Run {
  id: string;
  mode: 'solo' | 'coop' | 'versus';
  rng: number;
  options: RunOptions;
  region: RegionId;
  leaderOrder: number[]; // indexes into region leaders, length 8
  stage: number; // 1..10
  map: StageMap;
  pos: string | null; // current node id (null = before first floor)
  visited: string[];
  party: Mon[];
  box: Mon[];
  bag: Record<string, number>;
  money: number;
  status: 'active' | 'won' | 'lost';
  stats: RunStats;
  pending?: PendingNode; // node entered but not resolved (resume after reload)
  rewarded?: boolean; // meta rewards granted after the run ended
  drawing?: { stage: number; strokes: MapStroke[] }; // player's notes on the current map
  aug?: import('./augments/run').RunAugments; // Augment Climb state
}

export interface PendingNode {
  nodeId: string;
  kind: NodeType;
  data?: unknown;
  /** Its battle is over and paid (exp, prize): a reload goes on with the steps after it, not the battle again. */
  after?: import('./run').AfterSteps;
}

export interface Character {
  name: string;
  avatar: string;
}

/** Last settings used for a starter; restored the next time it is picked. */
export interface StarterPref {
  nature: string;
  ability: string;
  moves: string[];
  tera: string;
  evs: Stats;
}

export interface Meta {
  seen: string[]; // base species ids
  caught: string[];
  starters: string[]; // unlocked starter species ids (base forms)
  starterPrefs?: Record<string, StarterPref>;
  eggMoves: string[]; // species ids with all egg moves unlocked
  bp: number; // meta currency
  achievements: string[];
  title?: string;
  clears: number;
  bestStage: number;
  dexRewards: number; // number of dex milestone rewards claimed
  history?: RunRecord[]; // newest first, capped
  storage?: Storage; // external box
  pvp?: { wins: number; losses: number };
  shinyDex?: string[]; // species caught shiny
  card?: { showcase: string[]; comment?: string; theme?: string }; // trainer card: up to 6 stored Pokemon uids, background
  cardThemes?: string[];
  seenHelp?: string[];
  teamPresets?: import('./presets').TeamPreset[]; // 팀 프리셋: saved external box teams, shared by every team picker (game/presets.ts) // facility guides already shown // backgrounds bought in the BP shop
  passives?: string[]; // base species whose passive ability is unlocked
  raids?: string[]; // raid boss ids already beaten (newest first)
  raidGen?: Record<string, { gen: number; at: number }>; // raid board slot -> next generation and when it appears
  trades?: string[]; // completed trade ids (applied once)
  itemBag?: Record<string, number>; // held items bought with BP, waiting to be given
  ascensionCleared?: number; // highest ascension level cleared (-1/undefined = none); the next one is unlocked
  dexClaims?: string[]; // dex milestone rewards already claimed ("kanto:50", "shiny:10")
  townLook?: 'm' | 'f' | 'brendan' | 'may'; // the protagonist (ui/avatars.ts heroOf); brendan/may = old saves
  quiz?: { day: string; bp: number; best?: number }; // 아스달 Pokemon quiz: paid answers today (`bp` = count; pays 원), best streak
  walk?: { day: string; gained: number }; // plaza walks with the follower: friendship gained today
  petDay?: string; // last day the follower was talked to (friendship +2 once a day)
  pet?: import('./followerTalk').PetSave; // talking to the follower: talks today (friendship cap), day of the last found item
  asdal?: { woke?: boolean; starter?: string; balls?: number; money?: number; bag?: Record<string, number>; flags?: string[]; badges?: string[]; berryDay?: Record<string, number>; oreDay?: Record<string, number>; forge?: import('./forge').ForgeState; dig?: import('./dig').DigSave; daycare?: import('./daycare').DayCare; eggs?: import('./daycare').Egg[]; blocks?: import('./contest').Block[]; base?: import('./base').BaseSave; contest?: Partial<Record<import('./contest').Cat, number>>; ugReturn?: { map: string; x: number; y: number; dir: 'up' | 'down' | 'left' | 'right' }; center?: { map: string; x: number; y: number; dir: 'up' | 'down' | 'left' | 'right' }; safari?: { balls: number; steps: number }; chain?: { species: string; n: number }; riding?: boolean; registered?: 'bike' | 'rod' | 'kit'; fishRec?: Record<string, import('./fishRecord').FishRec>; museum?: string[]; starNight?: number; cargo?: Record<string, number>; race?: Partial<Record<import('./race').CourseId, number>>; garden?: Record<string, import('./garden').Plot>; meal?: import('./sandwich').Meal; ranch?: import('./ranch').Ranch; radio?: import('./radio').Channel }; // 아스달 story: woke up after the dream, partner from 시더 박사
  slots?: { day: string; spins: number }; // game corner: slot spins today
  stocks?: Record<string, import('./market').Holding>; // 포켓 증권: shares held, 원 paid for them, tick of the last buy
  market?: import('./market').MarketSave; // 포켓 증권: shorts, reserved orders, dividends, daily profit, 증권 업적
  corner?: { profit?: number; jackpots?: number; spins?: number }; // lifetime: stock profit (원), 7-7-7s, slot spins // 포켓 증권: shares held and 원 paid for them
  houseSeen?: Record<string, number>; // 배틀하우스 rooms: wins already paid on this save
  oddDex?: Record<string, import('./facility/oddities').OddEntry>; // 기묘한 조합 도감 (완전 운빨 대전)
  luckAch?: { stats: Partial<import('./facility/luckAch').LuckStats>; got: string[] }; // 완전 운빨 대전 업적 (BP only)
  facilities?: Record<string, import('./facility/facility').FacilityRecord>; // "tower:50" -> best streak, symbols
  boxEv?: number; // box Pokemon given evBought from the effort values they had (once)
  boxLegal?: number; // box moves checked against the learnsets (storage.ts keepLegalMoves)
  townPos?: { map: string; x: number; y: number; dir: 'down' | 'up' | 'left' | 'right' }; // where you were in town
  augStats?: Record<string, { picked: number; cleared: number }>; // per augment key: times taken, runs cleared with it
  playMs?: number; // time played on this save (all devices; counted by ui/save.ts persistSlot)
}

export interface SaveSlot {
  slot: number;
  character: Character;
  meta: Meta;
  run?: Run;
  facility?: import('./facility/facility').FacilityState; // battle facility challenge in progress
  luckRoom?: { code: string; mine: unknown; kind?: 'luck' | 'pwt' }; // 완전 운빨 대전 room: this player's rentals, augments, swaps
  updatedAt: number;
  version?: number; // save format version (see SAVE_VERSION in ui/save.ts)
  writes?: string[]; // cloud sync: ids of the uploads this copy descends from, newest first (ui/save.ts push)
}

export type BattleSpeed = 1 | 1.25 | 1.5 | 2 | 4;
export interface Settings {
  master: number;
  bgm: number;
  sfx: number;
  scale: number;
  textSpeed: 'slow' | 'normal' | 'fast' | 'instant';
  battleAnim: boolean;
  showEffectiveness?: boolean; // show ×2 / ×0.5 on move buttons
  showDamage?: boolean; // show estimated damage and hits to KO on move buttons
  damageNumbers?: boolean; // battle: a short hitstop and the damage floating over the target (default on)
  bagFav?: string[]; // battle bag: starred items, listed first
  battleSpeed?: BattleSpeed;
  battleBgm?: string; // old single choice for every battle: only the starting value of each content below
  battleBgms?: Record<string, string>; // per content (audio.ts BGM_CONTENTS): '' = automatic, '*fav' = a random favourite, else a track
  bgmFavs?: string[]; // favourite tracks (battle music picker)
  allyWarn?: boolean; // doubles: ask before a damaging move hits the partner (default on) // multiplies every battle delay and animation
  hpSpeed?: 'slow' | 'normal' | 'fast' | 'instant'; // how fast HP bars drain
  townPad?: 'auto' | 'on' | 'off'; // on-screen joystick and XYAB (touch screens only; 'on' = 'auto')
  townStickAt?: { x: number; y: number }; // joystick centre, as a fraction of the viewport (dragged)
  townBtnAt?: { x: number; y: number }; // XYAB centre, same
  townTap?: boolean; // tap the map to walk there
  touchRun?: 'hold' | 'toggle'; // touch pad: run while B is held (default) or B switches running on/off
  tutorial?: boolean; // first-time tips
  showSynergy?: boolean; // party weakness / coverage panel
  colorblind?: boolean; // colour-safe HP bars and badges with symbols
  highContrast?: boolean;
  reduceMotion?: boolean; // no pulsing, weather or shake animations
  lowFx?: boolean; // 가벼운 모드: no field weather, shadows or seasonal particles (slow phones)
  keys?: Partial<Record<import('../ui/keymap').KeyAction, string>>; // PC key bindings changed in 설정
  lowFxAsked?: boolean; // the town already suggested 가벼운 모드 once
  fontScale?: number; // 0.85 - 1.4
  vibration?: boolean; // haptic feedback on phones (default on)
  manualText?: boolean; // battle text waits for a tap
  leftHanded?: boolean; // battle command panel on the left
  // Town conveniences (field HUD, dialogue, sounds, badges):
  showGoal?: boolean; // 다음 목표 line in the town HUD (default on)
  interactHint?: boolean; // a small icon over what you face and can check / talk to (default on)
  talkAuto?: boolean; // field dialogue turns its pages by itself (default off)
  footsteps?: number; // footstep volume 0..1 (default 0.5; 0 = off)
  badges?: boolean; // notification dots / counts on the X / Y menus (default on)
}

/** External box: Pokemon kept between runs. */
export interface Storage {
  capacity: number;
  mons: Mon[];
  /** Boxes to sort them into (Mon.box), each with a name and an Emerald wallpaper (public/box). */
  boxes?: { name: string; wall: string }[];
}

/** A pen stroke drawn on the map; points are fractions of the map's width / height. */
export interface MapStroke {
  c: string;
  p: [number, number][];
}
