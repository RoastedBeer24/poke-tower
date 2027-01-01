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
  gmax?: boolean; // can Gigantamax (완전 운빨 대전 랜덤 강화; caught in a 거다이맥스 레이드)
  upgraded?: boolean; // 완전 운빨 대전: changed form by 랜덤 강화
  teraType: string;
  gender: 'M' | 'F' | 'N';
  shiny: boolean;
  box?: number; // external box: which box it sits in (Storage.boxes), 0 if unset
  marks?: number; // box markings ●▲■♥ (bits 0-3)
  fav?: boolean; // external box: favourite (kept out of bulk release, sorted first)
  ball?: string; // the ball it was caught in (send-out effects); Poke Ball if unset
  seals?: import('./seals').Seal[]; // 볼 꾸미기: stickers on its ball (game/seals.ts)
  owner?: string; // co-op: which player owns it
  learned?: string[]; // external box: moves bought with TP, free to swap in later
  passive?: string; // unlocked passive ability (works alongside the normal one)
  noEvolve?: boolean;
  friendship?: number; // 0-255, starts at 70
  refresh?: { d: number; n: number }; // 포켓리프레: friendship gained today (game/refresh.ts, REFRESH_DAY a day)
  plan?: import('./coach').SavedPlan; // 성장 상담's saved plan (game/coach.ts), shown on the box screen
  faints?: number; // times it fainted in a climb battle (the 포모나 Starmie's evolution)
  rec?: MonRecord; // lifetime record (kept in the external box)
  spBought?: number; // external box: stat points bought with TP (Champions style, 66 at most, spread freely)
  sp?: Partial<Record<StatId, number>>; // external box: stat points per stat (0-32); evs follow them (`storage.ts` spToEv)
  trialDay?: number; // scout trial: a day's loan from the scout desk, gone the next day unless signed
  diary?: DiaryEntry[]; // 포켓몬 일기 (`game/diary.ts`): what happened to it, oldest first
  scale?: number; // 야생 포획: its size, 0-255 like Scarlet / Violet (game/catch.ts SIZE_KO)
  alpha?: boolean; // 우두머리 포켓몬으로 잡았다 (game/catch.ts isAlpha)
  wmark?: string; // 야생 포획: the 증표 it was caught with (game/catch.ts MARKS)
  evoPick?: string[]; // 야생 포획: an unevolved shiny caught as one of these final forms, the choice still open (game/catch.ts pickCatchForm)
  titleOff?: boolean; // 증표 칭호 hidden by the player (game/marks.ts markTitle)
  ribbons?: string[]; // keepsakes: badges won together, champion... // this run: never offer level-up evolution (PokeRogue style)
}

/** One line of a box Pokemon's diary (`game/diary.ts`): d = local day number (`tp.ts` today()), v = detail:
 *  met = where from, win1 = mode, streak = `${mode}:${wins}`, ribbon = its name, evo = `${from}>${to}`, home = none. */
export type DiaryKind = 'met' | 'win1' | 'streak' | 'ribbon' | 'home' | 'evo' | 'trip' | 'refresh' | 'spa';
export interface DiaryEntry { d: number; k: DiaryKind; v?: string }

/** Lifetime record of one Pokemon. */
export interface MonRecord {
  from?: string; // where it joined: "관동 스테이지 2 · 5층", "스타팅", "테라 레이드", "교환"...
  at?: number; // when it joined (ms)
  kos?: number; // Pokemon knocked out, all runs
  clears?: number; // tower clears together
  battles?: number; // facility / PvP battles fought (box Pokemon, `game/growth.ts`)
  wins?: number; // ... and won
  streak?: number; // best win streak it was part of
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
  rivalDone?: number; // 대전 모드: the stage whose rival battle has ended (its reward paid; a reload doesn't fight it again)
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
  tp: number; // TP (타워 포인트), the one currency (game/tp.ts)
  /** 게임 포인트 (game/games/gp.ts): earned in the Game Corner, spent at the prize counter / capsule machine */
  gp?: number;
  /** prize counter things kept once (card frames 'f:<id>') */
  prizes?: string[];
  /** 캡슐 머신: capsule furniture ever drawn (a repeat = a piece) and the pieces held */
  capsule?: { got: string[]; pieces: number };
  /** 포핀 (game/poffin.ts): made poffins, and the ids eaten (so a merged copy can't bring one back) */
  poffins?: import('./poffin').Poffin[];
  poffinUsed?: string[];
  /** 배회 전설 (game/roam.ts): throws made, caught, last seen */
  /** 포켓몬 퍼즐리그: rivals beaten in a row, the marathon's best score, the longest chain, the Pokemon beside the board */
  /** 메타몽 숨바꼭질 alone: the best score. */
  hide?: { best?: number };
  /** 루브도의 그림 맞히기: the best score by mode. */
  sketch?: { pick?: number; write?: number };
  /** 찌리리공 골프: fewest strokes by course, the ball played with. */
  shaft?: import('./shaft').ShaftSave;
  rhythm?: import('./games/rhythmRecords').RhythmSave;
  /** 포켓몬 카드 배틀 (games/tcg/collect.ts) */
  tcg?: import('./games/tcg/collect').TcgSave;
  golf?: { best?: Record<string, number>; ball?: number };
  legend?: Record<string, import('./legend/list').LegendRec>; // 전설 보스전: wins and best time per boss
  pleague?: { stage?: number; score?: number; chain?: number; mon?: string };
  party?: import('./games/party/records').PartySave;
  /** 포켓몬 타워 디펜스 (game/games/defense/records.ts): runs won, the highest 난이도 cleared, endings, the 도감 of 소장품 · 우연한 만남 · 우두머리 */
  td?: import('./games/defense/records').TdSave;
  raid?: import('./raid/reward').RaidSave;   // 레이드: wins, best times, a catch chance not used up
  maze?: import('./games/maze/run').MazeSave;
  /** 포켓몬 오토배틀 (game/games/auto): best round by level, clears, 작전 used, the 유대 도감, the highest level cleared */
  auto?: import('./games/auto/game').AutoSave;
  /** 자전거 (game/bike.ts): bikes owned, the one ridden */
  bike?: import('./bike').BikeSave;
  /** 볼 꾸미기 (game/seals.ts): stickers bought, arrangements kept */
  seals?: import('./seals').SealSave;
  roam?: Partial<Record<import('./roam').Roamer, import('./roam').RoamEntry>>;
  achievements: string[];
  title?: string;
  clears: number;
  bestStage: number;
  dexRewards: number; // number of dex milestone rewards claimed
  history?: RunRecord[]; // newest first, capped
  storage?: Storage; // external box
  scout?: import('./scout').ScoutState; // 스카우트 today (`game/scout.ts`)
  farm?: import('./farm/types').FarmSave; // 새 농장 (docs/home-remake.md): zones, workers, stores, settings
  home?: import('./home').HomeSave; // 마이 하우스: farm, house, furniture, house Pokemon
  tpCarry?: import('./tp').TpCarry; // TP a daily cap cut off, paid at the next reset
  tpLog?: { day: number; by: Partial<Record<import('./tp').TpSource, number>> }[]; // TP 수첩: net TP by source, last 14 days
  usage?: Partial<Record<import('./growth').StatMode, Record<string, import('./growth').Usage>>>; // species used per mode
  scoutTicket?: import('./tickets').TicketSave; // 스카우트 티켓: earned / pieces / used (game/tickets.ts)
  scoutFree?: number; // free signings used (the first SCOUT_FREE are free)
  scoutSalt?: number; // seeds this save's daily scout candidates
  wildSalt?: number; // seeds this player's own wild visitors (game/townLife.ts wildNow)
  pvp?: { wins: number; losses: number; streak?: number };
  ghost?: import('./ghost').GhostMeta; // 고스트 배틀: my ghost team (box uids), record vs ghosts, today's TP
  ranked?: import('./rank').RankState; // 랭크 배틀 ladder (locked for now, `game/rank.ts`)
  shinyDex?: string[]; // species caught shiny
  card?: { showcase: string[]; comment?: string; theme?: string; frame?: string; stickers?: string[]; lead?: string }; // trainer card: up to 6 stored Pokemon uids, background, frame (테두리), up to 3 achievement badges, 대표 포켓몬 uid
  cardThemes?: string[];
  seenHelp?: string[];
  teamPresets?: import('./presets').TeamPreset[]; // 팀 프리셋: saved external box teams, shared by every team picker (game/presets.ts) // facility guides already shown // backgrounds bought in the TP shop
  passives?: string[]; // base species whose passive ability is unlocked
  trades?: string[]; // completed trade ids (applied once)
  coopPaid?: string[]; // co-op climb ids whose end rewards were paid (once each; last 20)
  guide?: import('./guide').GuideSave; // 시작 길잡이
  expedition?: import('./expedition').ExpeditionSave; // 포켓몬 파견 원정
  spa?: import('./spa').SpaSave; // 화산 온천: who is soaking (game/spa.ts)
  dowse?: import('./townLife').DowseSave; // 다우징: today's hidden items picked up
  sightings?: Record<string, import('./townLife').SightEntry>; // 목격 도감: wild Pokemon seen in the plaza / beach
  catchBalls?: Partial<Record<import('./catch').BallId, number>>; // 야외용 볼 (game/catch.ts)
  wildTried?: import('./catch').TriedSave; // this window's catch tries (throws per visitor, the ones gone)
  itemBag?: Record<string, number>; // held items bought with TP, waiting to be given
  ascensionCleared?: number; // highest ascension level cleared (-1/undefined = none); the next one is unlocked
  dexClaims?: string[]; // dex milestone rewards already claimed ("kanto:50", "shiny:10")
  townLook?: 'm' | 'f'; // the protagonist (ui/avatars.ts heroOf)
  quiz?: { day: string; bp: number; best?: number; /** 울음소리 퀴즈's best streak */ cry?: number }; // Pokemon quiz: paid answers today (`bp` = count; pays TP), best streak
  /** The tower's side jobs: the smithy (game/forge.ts), digging (game/dig.ts), what you have been given (`flags`: pickaxe). */
  works?: { flags?: string[]; forge?: import('./forge').ForgeState; dig?: import('./dig').DigSave; mine?: import('./mine').MineSave };
  slots?: { day: string; spins: number }; // game corner: slot spins today
  games?: import('./games/common').GamesSave; // game corner games (game/games/): today's plays and net TP, 볼토리 뒤집기 level
  stocks?: Record<string, import('./market').Holding>; // 포켓 증권: shares held, TP paid for them, tick of the last buy
  market?: import('./market').MarketSave; // 포켓 증권: shorts, reserved orders, dividends, daily profit, 증권 업적
  corner?: { profit?: number; jackpots?: number; spins?: number }; // lifetime: stock profit (TP), 7-7-7s, slot spins
  houseSeen?: Record<string, number>; // 배틀하우스 rooms: wins already paid on this save
  fishDex?: Record<string, import('./games/fishing').FishEntry>; // 낚시터: catches and the biggest of each kind
  tackle?: import('./games/fishing').TackleState; // 낚시의 집: rod, bait, tackle, bosses landed today
  chef?: import('./chef').ChefSave; // 요리사 (game/chef.ts): experience and 요리 도감
  explorer?: { xp: number }; // 탐험가 경험치 (game/skills.ts)
  petFind?: import('./followerFind').FindSave; // 동행 포켓몬 줍기: when the last find was handed over
  giftOut?: Record<string, import('./gifts').GiftOut>; // 친구 선물 I sent (by id) until the server says taken / cancelled
  giftGot?: string[]; // 친구 선물 I took (ids), so one is never paid twice
  meal?: import('./sandwich').MealSave; // 샌드위치 식사 파워 (game/sandwich.ts)
  angler?: import('./games/fishing').AnglerState; // 낚시꾼 등급: experience and the skill tree
  oddDex?: Record<string, import('./facility/oddities').OddEntry>; // 기묘한 조합 도감 (완전 운빨 대전)
  uniqueSeen?: string[]; // 고유 요소 도감: keys seen in battle ('m:<move>', 'a:<ability>', 's:<species>'...; game/uniqueDex.ts)
  luckAch?: { stats: Partial<import('./facility/luckAch').LuckStats>; got: string[] }; // 완전 운빨 대전 업적 (TP only)
  facilities?: Record<string, import('./facility/facility').FacilityRecord>; // "tower:50" -> best streak, symbols
  townPos?: { map: string; x: number; y: number; dir: 'down' | 'up' | 'left' | 'right' }; // where you were in town
  augStats?: Record<string, { picked: number; cleared: number }>; // per augment key: times taken, runs cleared with it
  stats?: Record<string, number>; // lifetime counters (game/stats.ts noteStat)
  inbox?: import('./inbox').InboxItem[]; // 알림함: carried-over TP paid, achievements earned (newest INBOX_CAP, oldest first)
  mail?: string[]; // 알림함: gifts to everybody already handed over (game/inbox.ts MAIL)
  inboxRead?: number; // 알림함: old saves' last opening (ms); notices now carry their own `read`
  useLog?: Record<string, Record<string, number>>; // plays per content by local day, last 7 days (game/stats.ts noteUse; admin stats)
  skills?: import('./skills').SkillsSave; // 직업 기술 (game/skills.ts): learnt ranks per profession, v = remake version
  playMs?: number; // time played on this save (all devices; counted by ui/save.ts persistSlot)
}

export interface SaveSlot {
  slot: number;
  character: Character;
  meta: Meta;
  run?: Run;
  facility?: import('./facility/facility').FacilityState; // battle facility challenge in progress
  ghostBattle?: import('./ghost').GhostBattle; // 고스트 배틀 in progress (game/ghost.ts)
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
  townBig?: boolean; // PC: the town fills the window (default on)
  townZoom?: 0 | 2 | 3 | 4; // the town's magnification (0 / unset = by the window's width)
  minimap?: boolean; // outdoor minimap (default on)
  hd?: boolean; // 빛과 입체 그래픽 on the maps (default on; ui/scene/hd.ts)
  badges?: boolean; // notification dots / counts on the X / Y menus (default on)
  notes?: Partial<Record<import('./news').NewsKind, boolean>>; // 알림함 news by kind (game/news.ts NEWS; unset = its default)
}

/** External box: Pokemon kept between runs. */
export interface Storage {
  capacity: number;
  mons: Mon[];
  /** Boxes to sort them into (Mon.box), each with a name and an Emerald wallpaper (public/box). */
  boxes?: { name: string; wall: string }[];
  /** Wallpapers owned beyond Emerald's 16 (2026-12: Emerald's 「Friends」 set, bought with TP or from the GP prize counter). */
  walls?: string[];
  /** 목장: Pokemon sent out of the box (no limit), brought back when there is room. */
  ranch?: Mon[];
}

/** A pen stroke drawn on the map; points are fractions of the map's width / height. */
export interface MapStroke {
  c: string;
  p: [number, number][];
}
