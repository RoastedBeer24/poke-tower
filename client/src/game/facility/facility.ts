// Battle facilities: streak state, opponents per battle, bosses and rewards.
import type { Mon, Meta } from '../types';
import { addTp } from '../tp';
import { addPieces, addTickets } from '../tickets';
import { noteBattle } from '../growth';
import { Rng } from '../rng';
import { species } from '../dex';
import type { ControllerOutcome, ControllerSave } from '../battle/controller';
import { makeTeam, makeBossTeam, luckTeam } from './sets';
import { factoryTeam, dropGimmickItems, BOSS_ROUND } from './factoryPool';
import { makeDoors, advBp, rewardChoices, type AdvState, type AdvMode } from './adversity';
import { PWT_ROUNDS, pwtOpponent } from './pwt';
import { checkAchievements } from '../meta';
import { storageOf } from '../storage';
import { addRibbon } from '../mon';
import { LUCK_ROUNDS, npcOpponent, namedTrainer, augOffer, tierOf, rollFlip, luckRules, luckSize, type LuckRules } from './luck';
import { atLevel, healAll, type FacilityLevel } from './rules';
import type { AiStyle } from '../battle/ai';

export type FacilityId = 'tower' | 'house' | 'factory' | 'roulette' | 'luck' | 'adversity' | 'pwt';

export interface FacilityDef {
  id: FacilityId;
  name: string;
  desc: string;
  size: number; // Pokemon you bring (house: yours, the partner brings the same number)
  doubles: boolean;
  rental: boolean;
  bosses: number[]; // battle numbers where the Frontier Brain waits
}
export const FACILITIES: Record<FacilityId, FacilityDef> = {
  tower: { id: 'tower', name: '배틀타워', desc: '가진 포켓몬 3마리로 싱글배틀 연승에 도전한다. 7연승마다 한 세트.', size: 3, doubles: false, rental: false, bosses: [21, 49] },
  house: { id: 'house', name: '배틀하우스', desc: '가진 포켓몬 2마리와 파트너의 2마리로 멀티배틀 연승에 도전한다.', size: 2, doubles: true, rental: false, bosses: [21, 49] },
  factory: { id: 'factory', name: '배틀팩토리', desc: '대여 포켓몬 6마리 중 3마리를 골라 싸운다. 이기면 상대 포켓몬과 1마리 교환할 수 있다. 메가진화 같은 배틀 기믹과 가방은 쓸 수 없다.', size: 3, doubles: false, rental: true, bosses: [21, 42] },
  adversity: { id: 'adversity', name: '하나의 난관', desc: '가진 포켓몬 3마리로 층을 올라가는 로그라이크. 층마다 문을 골라 트레이너, 강한 트레이너(보상), 휴식 중 하나를 만난다. HP와 상태이상은 전투가 끝나도 이어지고, 10층마다 강자가 기다린다. 블랙은 모든 배틀 기믹을 쓰고, 화이트는 기믹과 패시브 없이 싸운다.', size: 3, doubles: false, rental: false, bosses: [] },
  pwt: { id: 'pwt', name: '포켓몬 월드 토너먼트', desc: '가진 포켓몬 3마리로 8명 토너먼트(8강·4강·결승)에 나간다. 상대는 시리즈 각지의 관장·사천왕·챔피언이 자신의 포켓몬으로 나온다. 우승하면 다음 토너먼트가 이어진다.', size: 3, doubles: false, rental: false, bosses: [] },
  luck: { id: 'luck', name: '완전 운빨 대전', desc: '포켓몬도 기술도 특성도 도구도 전부 무작위인 대여 포켓몬으로 32명 토너먼트를 오른다. 배울 수 없는 기술, 가질 수 없는 특성도 나온다. 패시브는 없다. 라운드마다 증강을 고르고, 이기면 상대 포켓몬과 1마리 교환하거나 기술·특성·도구·노력치·포켓몬을 새로 뽑는다.', size: 3, doubles: false, rental: true, bosses: [] },
  roulette: { id: 'roulette', name: '배틀룰렛', desc: '대여 포켓몬 3마리로 싸운다. 전투마다 룰렛을 돌려 그 전투의 규칙이 정해진다.', size: 3, doubles: false, rental: true, bosses: [21, 49] },
};

export interface Opponent {
  name: string;
  augs?: string[];
  title: string;
  sprite: string;
  sprite2?: string; // multi battles: the second trainer
  team: Mon[];
  boss?: boolean;
  skill: number;
  style?: AiStyle;
  intro?: string;
}
export interface Partner { name: string; sprite: string; style: AiStyle; team: Mon[] }

export interface FacilityState {
  id: FacilityId;
  level: FacilityLevel;
  seed: number;
  team: Mon[]; // battle copies (own Pokemon at the facility level, or rentals)
  wins: number;
  opponent: Opponent;
  partner?: Partner; // battle house
  rentalOffer?: Mon[]; // factory: the 6 to choose from at the start
  swapOffer?: Mon[]; // factory: beaten team, after a win
  roulette?: { board: string[]; result?: string; result2?: string }; // battle roulette
  augs?: string[]; // 완전 운빨 대전: augments held this tournament
  augOffer?: string[]; // ...and the pick waiting before the next round
  augRerolled?: number[];
  adv?: AdvState; // 하나의 난관
  entry?: { uids: string[]; partner: number }; // what the challenge started with (quick retry)
  luckReward?: import('./luck').LuckReward; // new move / new Pokemon after a won round
  coins?: number; // 완전 운빨 대전: 행운 코인 left this tournament
  flip?: import('./luck').Flip; // 운명의 동전 waiting to be thrown (or not) before the next round
  rules?: Partial<LuckRules>; // 완전 운빨 대전: singles or doubles (solo runs keep the other rules at their defaults)
  upgradeUsed?: boolean; // 랜덤 강화 tried this tournament
  augSwapUsed?: boolean; // 증강 교체 done this tournament
  swapAugs?: string[]; // the beaten trainer's augments, offered with the swap after a win
  save?: ControllerSave; // battle in progress
  /** A battle that has ended but whose result the screen has not applied yet (a reload applies it). */
  ended?: { o: ControllerOutcome; after: Mon[] };
  lost?: boolean; // the challenge ended in a loss (a reload shows the result, never the battle again)
  startedAt: number;
}

export interface FacilityRecord { best: number; silver?: boolean; gold?: boolean; total?: number; titles?: number; floor?: number }
export const recordKey = (id: FacilityId, level: FacilityLevel, doubles = false) => `${id}:${level}${doubles ? ':d' : ''}`;
/** The record of this run (완전 운빨 대전 keeps doubles apart). */
const recOf = (s: Pick<FacilityState, 'id' | 'level' | 'rules'>) => recordKey(s.id, s.level, !!s.rules?.doubles);

export const CLASSES: [string, string][] = [
  ['엘리트 트레이너', 'ace_trainer_m'], ['엘리트 트레이너', 'ace_trainer_f'], ['베테랑', 'veteran_m'], ['베테랑', 'veteran_f'], ['드래곤 조련사', 'dragon_tamer'],
  ['사이킥', 'psychic_m'], ['사이킥', 'psychic_f'], ['격투가', 'black_belt_m'], ['포켓몬 레인저', 'ranger_m'], ['포켓몬 레인저', 'ranger_f'],
  ['신사', 'rich_m'], ['마담', 'rich_f'], ['과학자', 'scientist_m'], ['등산가', 'hiker'], ['미니스커트', 'beauty'], ['오컬트 마니아', 'hex_maniac'],
  ['포켓몬 브리더', 'breeder_m'], ['포켓몬 브리더', 'breeder_f'], ['파일럿', 'pilot'], ['도전자', 'striker'],
];
export const NAMES = ['민준', '서연', '도현', '하은', '지호', '수빈', '태윤', '예린', '건우', '나연', '시우', '채원', '현준', '다인', '우진', '소율', '준서', '가은', '은호', '유나'];
export const STYLES: AiStyle[] = ['balanced', 'aggro', 'stall', 'setup'];

/** Frontier Brains and the Battle Chatelaines. */
interface Boss { name: string; title: string; sprite: string; silver: string[]; gold: string[]; intro: string; rematch?: string[]; again?: string }
const TYCOON: Boss = { name: '팔머', title: '타워 타이쿤', sprite: 'palmer', silver: ['rhyperior', 'milotic', 'snorlax'], gold: ['dragonite', 'heatran', 'milotic'], intro: '여기까지 온 걸 보니 진짜 실력자로군! 전력으로 상대해 주지!', rematch: ['metagross', 'garchomp', 'tyranitar'], again: '또 왔군! 지난번엔 졌지만, 이번엔 내 최강의 팀이다. 각오해라!' };
const FACTORY_HEAD: Boss = { name: '다츠라', title: '팩토리 헤드', sprite: 'thorton', silver: [], gold: [], intro: '대여 포켓몬의 힘을 끌어내는 건 지식이야. 내 분석을 넘어 봐!', again: '네 전투 데이터는 전부 분석했다. 이번엔 계산 착오 없이 간다.' };
const ARCADE_STAR: Boss = { name: '다리아', title: '룰렛 퀸', sprite: 'dahlia', silver: ['ludicolo', 'togekiss', 'blaziken'], gold: ['dusknoir', 'togekiss', 'medicham'], intro: '운도 실력이야! 이번 룰렛은 내가 같이 돌릴게!', rematch: ['gengar', 'togekiss', 'lucario'], again: '또 만났네! 오늘은 행운의 여신을 꼭 붙잡아 왔어!' };
export const CHATELAINES: Boss[] = [
  { name: '에블린', title: '배틀샤틀레느', sprite: 'evelyn', silver: ['arcanine', 'chandelure'], gold: ['volcarona', 'heatran'], intro: '배틀하우스에 어서 오세요. 오늘은 제가 상대해 드리죠.', rematch: ['volcarona', 'chandelure'], again: '다시 뵙네요. 이번에는 진심으로 상대해 드리죠.' },
  { name: '다나', title: '배틀샤틀레느', sprite: 'dana', silver: ['raichu', 'rotomwash'], gold: ['magnezone', 'jolteon'], intro: '에헤헤, 열심히 할게요! 잘 부탁드려요!', rematch: ['rotomwash', 'magnezone'], again: '또 오셨네요! 이번엔 저도 지지 않을 거예요!' },
  { name: '모르간', title: '배틀샤틀레느', sprite: 'morgan', silver: ['weavile', 'gardevoir'], gold: ['metagross', 'starmie'], intro: '…승부라면 빠지지 않아요.', rematch: ['gardevoir', 'metagross'], again: '…이번엔 안 져요.' },
  { name: '니타', title: '배틀샤틀레느', sprite: 'nita', silver: ['aegislash', 'dragonite'], gold: ['garchomp', 'hydreigon'], intro: '흥, 우리 자매를 이길 수 있을 것 같아?', rematch: ['garchomp', 'hydreigon'], again: '흥, 또 왔어? 이번엔 진짜 실력을 보여 주지!' },
];
const NPC_PARTNERS: { name: string; sprite: string; style: AiStyle }[] = [
  { name: '엘리트 트레이너 민준', sprite: 'ace_trainer_m', style: 'balanced' },
  { name: '엘리트 트레이너 서연', sprite: 'ace_trainer_f', style: 'aggro' },
  { name: '베테랑 도현', sprite: 'veteran_m', style: 'setup' },
  { name: '포켓몬 브리더 하은', sprite: 'breeder_f', style: 'stall' },
];
export const partnerChoices = NPC_PARTNERS;

/** Set number (0-based) decides how strong opponents are. */
export const setIndex = (wins: number) => Math.floor(wins / 7);
export const tierFor = (wins: number) => Math.min(3, setIndex(wins));
/** Battle number of a Frontier Brain rematch: every 28 battles after the gold one. */
export const isRematch = (def: FacilityDef, wins: number) => { const g = def.bosses[1], n = wins + 1; return !!g && n > g && (n - g) % 28 === 0; };
export const isBossBattle = (def: FacilityDef, wins: number) => def.bosses.includes(wins + 1) || isRematch(def, wins);

export { LUCK_ROUNDS };
export const isDoubles = (s: Pick<FacilityState, 'id' | 'rules'>) => s.rules?.doubles ?? FACILITIES[s.id].doubles;
export const teamSize = (s: Pick<FacilityState, 'id' | 'rules'>) => (s.id === 'luck' ? luckSize(s.rules) : FACILITIES[s.id].size);

/** The trainer you meet in battle number wins + 1. */
export function makeOpponent(s: Pick<FacilityState, 'id' | 'level' | 'seed' | 'wins' | 'team' | 'partner' | 'rules'>): Opponent {
  const def = FACILITIES[s.id];
  const rng = new Rng(s.seed * 7919 + s.wins * 104729 + 17);
  if (s.id === 'pwt') {
    const t = Math.floor(s.wins / PWT_ROUNDS.length), round = s.wins % PWT_ROUNDS.length;
    return pwtOpponent(s.seed + t * 7, round, namedTrainer(s.seed + t * 7, round), s.level);
  }
  if (s.id === 'luck') {
    // A fresh 32-entrant bracket each tournament; you meet one NPC per round.
    const t = Math.floor(s.wins / LUCK_ROUNDS.length);
    const round = s.wins % LUCK_ROUNDS.length;
    return npcOpponent(s.seed + t * 7, round, namedTrainer(s.seed + t * 7, round), s.level, 0, s.rules);
  }
  const gold = def.bosses[1] === s.wins + 1;
  const size = def.doubles ? 4 : 3;
  const skill = Math.min(4, 2 + Math.floor(setIndex(s.wins) / 2));
  if (isBossBattle(def, s.wins)) {
    if (s.id === 'house') {
      // Two of the four sisters, side by side.
      const [a, b] = rng.shuffle([...CHATELAINES]).slice(0, 2);
      if (isRematch(def, s.wins)) {
        const team = makeBossTeam(rng, [...a.rematch!, ...b.rematch!], s.level);
        return { name: `${a.name} & ${b.name}`, title: `${a.title} (재대결)`, sprite: a.sprite, team, boss: true, skill: 5, intro: `${a.again}\n\n${b.name}: ${b.again}` };
      }
      const team = makeBossTeam(rng, [...(gold ? a.gold : a.silver), ...(gold ? b.gold : b.silver)], s.level);
      return { name: `${a.name} & ${b.name}`, title: a.title, sprite: a.sprite, team, boss: true, skill: gold ? 4 : 3, intro: `${a.intro}\n\n${b.name}: ${b.intro}` };
    }
    const boss = s.id === 'tower' ? TYCOON : s.id === 'factory' ? FACTORY_HEAD : ARCADE_STAR;
    // 배틀팩토리: the Factory Head's team comes from the factory's own pool too (its strongest rounds, one special member).
    const mine = s.team.map(m => m.species), items = s.team.flatMap(m => m.item ?? []);
    if (isRematch(def, s.wins)) {
      const team = s.id === 'factory' ? factoryTeam(rng, size, BOSS_ROUND, s.level, mine, true, items) : makeBossTeam(rng, boss.rematch!, s.level);
      return { name: boss.name, title: `${boss.title} (재대결)`, sprite: boss.sprite, team, boss: true, skill: 5, intro: boss.again! };
    }
    const team = s.id === 'factory' ? factoryTeam(rng, size, gold ? BOSS_ROUND : BOSS_ROUND - 1, s.level, mine, true, items) : makeBossTeam(rng, gold ? boss.gold : boss.silver, s.level);
    return { name: boss.name, title: boss.title, sprite: boss.sprite, team, boss: true, skill: gold ? 4 : 3, intro: boss.intro };
  }
  const [title, sprite] = rng.pick(CLASSES);
  const avoid = [...s.team, ...(s.partner?.team ?? [])].map(m => m.species);
  // 배틀팩토리: its own pool and builds (factoryPool.ts), stronger grades each set of seven.
  if (s.id === 'factory') return { name: rng.pick(NAMES), title, sprite, team: factoryTeam(rng, size, setIndex(s.wins), s.level, avoid, false, s.team.flatMap(m => m.item ?? [])), skill, style: rng.pick(STYLES) };
  if (def.doubles) {
    // Multi battles: two trainers working together.
    const [t2, sp2] = rng.pick(CLASSES);
    return { name: `${rng.pick(NAMES)} & ${rng.pick(NAMES)}`, title: `${title} & ${t2}`, sprite, team: makeTeam(rng, 4, tierFor(s.wins), s.level, avoid, true), skill, style: rng.pick(STYLES), intro: sp2 };
  }
  return { name: rng.pick(NAMES), title, sprite, team: makeTeam(rng, size, tierFor(s.wins), s.level, avoid), skill, style: rng.pick(STYLES) };
}

/** TP for a win: grows with the streak; Frontier Brains pay a big bonus. */
export function winBp(def: FacilityDef, wins: number): number {
  return 120 * winPoints(def, wins); // x12 the first numbers (2026-12 economy pass: battles are the main TP source, 150-450 a minute)
}
function winPoints(def: FacilityDef, wins: number): number {
  if (def.id === 'pwt') return 4 + (wins % PWT_ROUNDS.length === 0 ? 20 + Math.min(20, (wins / PWT_ROUNDS.length) * 4) : 0);
  if (def.id === 'luck') return 3 + (wins % LUCK_ROUNDS.length === 0 ? 15 + Math.min(15, (wins / LUCK_ROUNDS.length) * 3) : 0);
  const base = 2 + Math.min(8, setIndex(wins - 1));
  const boss = def.bosses.indexOf(wins);
  return base + (boss === 0 ? 20 : boss === 1 || isRematch(def, wins - 1) ? 50 : 0);
}

/** 스카우트 티켓 for win number `wins` of a streak facility (tower, house, factory, roulette): a ticket for a Frontier
 *  Brain (and each rematch), two pieces for every 7 wins. Tournaments and 하나의 난관 are counted in winBattle. */
export function streakTickets(meta: Meta, def: FacilityDef, wins: number) {
  if (def.bosses.includes(wins) || isRematch(def, wins - 1)) addTickets(meta, 1, `${def.name} 브레인 격파`);
  if (wins % 7 === 0) addPieces(meta, 2, `${def.name} ${wins}연승`);
}

export function startFacility(id: FacilityId, level: FacilityLevel, own: Mon[], partnerIdx = 0, seed = Math.floor(Math.random() * 2 ** 30), mode: AdvMode = 'black', doubles = false): FacilityState {
  const def = FACILITIES[id];
  const rng = new Rng(seed);
  const s: FacilityState = { id, level, seed, team: own.map(m => atLevel(m, level)), wins: 0, opponent: null as unknown as Opponent, startedAt: Date.now() };
  if (id === 'luck' && doubles) s.rules = { doubles: true };
  if (def.rental) {
    s.team = [];
    s.rentalOffer = id === 'luck' ? luckTeam(rng, teamSize(s) * 2, level, true, [], !!s.rules?.doubles) : id === 'factory' ? factoryTeam(rng, 6, 0, level) : makeTeam(rng, 6, 0, level);
  }
  if (id === 'adversity') s.adv = { mode, floor: 0, doors: makeDoors(seed, 0) };
  if (id === 'luck') { s.augs = []; s.augOffer = augOffer(rng, [], tierOf(seed, 0, s.rules)); s.coins = luckRules(s.rules).coins; }
  if (id === 'house') {
    const p = NPC_PARTNERS[partnerIdx % NPC_PARTNERS.length];
    s.partner = { ...p, team: makeTeam(rng, 2, 1, level, own.map(m => m.species), true) };
  }
  s.opponent = makeOpponent(s);
  return s;
}

/** After a win: heal, count it, prepare the next opponent (and the factory swap offer). */
export function winBattle(s: FacilityState, meta: Meta): number {
  const def = FACILITIES[s.id];
  s.wins++;
  s.save = undefined;
  s.ended = undefined;
  const bp = s.adv ? advBp(s.adv.floor, s.adv.current ?? 'battle') : winBp(def, s.wins);
  addTp(meta, bp, 'facility');
  noteBattle(meta, s.id, s.team, true, s.wins);
  const rec = ((meta.facilities ??= {})[recOf(s)] ??= { best: 0 });
  rec.best = Math.max(rec.best, s.wins);
  rec.total = (rec.total ?? 0) + 1;
  const bi = def.bosses.indexOf(s.wins);
  if (bi === 0) rec.silver = true;
  if (bi === 1) rec.gold = true;
  // Tournaments: a title for each one won.
  const rounds = s.id === 'luck' ? LUCK_ROUNDS.length : s.id === 'pwt' ? PWT_ROUNDS.length : 0;
  if (rounds && s.wins % rounds === 0) rec.titles = (rec.titles ?? 0) + 1;
  if (s.adv) rec.floor = Math.max(rec.floor ?? 0, s.adv.floor + 1);
  // 스카우트 티켓: tournaments (a piece a round, a ticket for the cup), 하나의 난관 (a piece a strong trainer, a ticket every
  // 10 floors), the streak facilities (streakTickets)
  if (rounds) { addPieces(meta, 1, `${def.name} 라운드 승리`); if (s.wins % rounds === 0) addTickets(meta, 1, `${def.name} 우승`); }
  else if (s.adv) {
    if (s.adv.current === 'elite' || s.adv.current === 'boss') addPieces(meta, 1, '하나의 난관 강자');
    if ((s.adv.floor + 1) % 10 === 0) addTickets(meta, 1, `하나의 난관 ${s.adv.floor + 1}층 돌파`);
  } else streakTickets(meta, def, s.wins);
  // Ribbons for your own Pokemon (never rentals): symbols, tournament titles, every 10 floors of 하나의 난관.
  const ribbon = bi === 0 ? `${def.name} 은 상징` : bi === 1 ? `${def.name} 금 상징`
    : rounds && s.wins % rounds === 0 && s.id === 'pwt' ? '월드 토너먼트 우승'
    : s.adv && (s.adv.floor + 1) % 10 === 0 ? `하나의 난관 ${s.adv.floor + 1}층 돌파` : null;
  if (ribbon && !def.rental) for (const u of s.entry?.uids ?? []) { const m = storageOf(meta).mons.find(x => x.uid === u); if (m) addRibbon(m, ribbon); }
  checkAchievements(meta);
  if (FACILITIES[s.id].rental) s.swapOffer = s.opponent.team.map(m => atLevel(m, s.level));
  if (s.id === 'luck') s.swapAugs = s.opponent.augs ?? [];
  if (s.adv) {
    // HP carries over; the next floor's doors, and a reward after a strong trainer.
    const a = s.adv;
    if (a.current === 'elite') a.reward = rewardChoices(s.seed, a.floor);
    a.floor++;
    a.current = undefined;
    a.doors = makeDoors(s.seed, a.floor);
    s.opponent = makeOpponent(s);
    return bp;
  }
  if (s.id === 'factory') cleanFactory(s); // (a battle begun before the factory lost its gimmicks has just ended)
  healAll(s.team);
  if (s.partner) healAll(s.partner.team);
  if (s.id === 'luck') {
    if (s.wins % LUCK_ROUNDS.length === 0) {
      // Tournament won: the next one starts over with a fresh draw of rentals (no swap, no round rewards).
      s.augs = [];
      s.team = [];
      s.swapOffer = undefined;
      s.swapAugs = undefined;
      s.rentalOffer = luckTeam(new Rng(s.seed + s.wins * 1013), teamSize(s) * 2, s.level, true, [], !!s.rules?.doubles);
      s.coins = luckRules(s.rules).coins;
      s.upgradeUsed = false;
      s.augSwapUsed = false;
    }
    // Same tier as the NPCs of this round (npcOpponent uses seed + tournament * 7).
    const t = Math.floor(s.wins / LUCK_ROUNDS.length);
    s.augOffer = augOffer(new Rng(s.seed + s.wins * 61), s.augs ?? [], tierOf(s.seed + t * 7, s.wins % LUCK_ROUNDS.length, s.rules));
    s.luckReward = s.wins % LUCK_ROUNDS.length === 0 ? undefined : { i: 0 };
    s.flip = s.wins % LUCK_ROUNDS.length === 0 ? undefined : rollFlip(s.seed + s.wins * 733, s.augs ?? []);
    s.augRerolled = [];
  }
  // Factory: rentals get stronger with each set.
  s.opponent = makeOpponent(s);
  return bp;
}

/** Factory: swap one of your rentals for one from the team you just beat. */
export function swapRental(s: FacilityState, mine: number, theirs: number) {
  if (!s.swapOffer?.[theirs] || !s.team[mine]) return;
  s.team[mine] = s.swapOffer[theirs];
  s.swapOffer = undefined;
  s.swapAugs = undefined;
  undouble(s);
}
/** 배틀팩토리: the next trainer was drawn against the team before a swap (or before the rentals were picked). One who brings
 *  a species or an item now on your team is drawn again (nobody has seen them yet), or the next swap could double it. */
function undouble(s: FacilityState) {
  if (s.id !== 'factory') return;
  const kinds = new Set(s.team.map(m => species(m.species).baseSpecies)), items = new Set(s.team.map(m => m.item));
  if (s.opponent.team.some(m => kinds.has(species(m.species).baseSpecies) || (m.item && items.has(m.item)))) s.opponent = makeOpponent(s);
}
/** 배틀팩토리 has no battle gimmicks: stones and crystals held in an older streak become useful items. A battle in progress
 *  goes on as it began (facilityBattle), and its teams are seen to when it ends. */
export function cleanFactory(s: FacilityState) {
  if (s.id !== 'factory' || s.save) return;
  dropGimmickItems([s.team, s.opponent?.team, s.rentalOffer, s.swapOffer]);
}
export function pickRentals(s: FacilityState, idx: number[]) {
  if (!s.rentalOffer) return;
  s.team = idx.map(i => s.rentalOffer![i]);
  s.rentalOffer = undefined;
  undouble(s);
}

/** A lost battle, or (quit) leaving between battles: then no battle is counted as lost, only the streak recorded. */
export function loseFacility(s: FacilityState, meta: Meta, quit = false) {
  if (!quit) noteBattle(meta, s.id, s.team, false, s.wins);
  const rec = ((meta.facilities ??= {})[recOf(s)] ??= { best: 0 });
  rec.best = Math.max(rec.best, s.wins);
  // The lost battle's save goes with it: reloading must not replay the last turn.
  s.save = undefined;
  s.ended = undefined;
  s.lost = true;
}
