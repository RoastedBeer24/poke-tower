// The owner's new moves (신기술 구상안, reviewed in chat): 35 moves with learners chosen by each Pokemon's lore, not by
// usefulness. custom.ts merges these into the simulator data (moves, Korean names / texts, level-up and machine moves).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dex } from '@pkmn/sim';

const M = Dex.data.Moves as any;
const base = (num: number, name: string, type: string, category: 'Physical' | 'Special' | 'Status', basePower: number, accuracy: number | true, pp: number, rest: any = {}) => ({
  num, name, type, category, basePower, accuracy, pp, priority: 0, target: 'normal', secondary: null,
  flags: category === 'Status' ? { metronome: 1 } : { protect: 1, mirror: 1, metronome: 1 }, ...rest,
});
const hit = { protect: 1, mirror: 1, metronome: 1 };
const touch = { contact: 1, ...hit };

// ---------- 타임리콜 ----------
/** One remembered state of a Pokemon (taken at every turn's end; `n` = which stint on the field it belongs to). */
export interface TimeShot { n: number; hp: number; mh: number; st: string; b: Record<string, number>; c: 0 | 1 }
const STATUS_PEN: Record<string, number> = { tox: 40, brn: 35, slp: 35, frz: 35, par: 30, psn: 30 };
/** 건강 점수: HP% (100) + 8 per stat stage - the status - 15 for confusion. HP as a share of the max HP of that moment
 *  (Dynamax changes it). */
export const healthScore = (s: Pick<TimeShot, 'hp' | 'mh' | 'st' | 'b' | 'c'>) =>
  (s.hp / s.mh) * 100 + Object.values(s.b).reduce((a, x) => a + x, 0) * 8 - (STATUS_PEN[s.st] ?? 0) - (s.c ? 15 : 0);
export const timeShot = (p: any): TimeShot => ({ n: p.previouslySwitchedIn, hp: p.hp, mh: p.maxhp, st: p.status || '', b: { ...p.boosts }, c: p.volatiles['confusion'] ? 1 : 0 });
/** The healthiest of the last 3 turns' states that beats now (the latest of equals), or null. */
export function timeRecallBest(p: any): TimeShot | null {
  const now = healthScore(timeShot(p));
  let best: TimeShot | null = null, bestScore = now;
  for (const s of (p.m.timeLog ?? []) as TimeShot[]) {
    if (s.n !== p.previouslySwitchedIn || !s.hp || !s.mh) continue;
    const sc = healthScore(s);
    if (sc > bestScore || (best && sc === bestScore)) { best = s; bestScore = sc; }
  }
  return best;
}
/** Called at every turn's end (custom.ts patches Battle#endTurn): sides with a 타임리콜 user keep 3 states per active Pokemon. */
export function noteTimeShots(battle: any) {
  for (const side of battle.sides) {
    if (!side.pokemon.some((p: any) => p.baseMoveSlots.some((m: any) => m.id === 'timerecall'))) continue;
    for (const p of side.active) {
      if (!p || p.fainted) continue;
      p.m.timeLog = [...((p.m.timeLog ?? []) as TimeShot[]).filter(s => s.n === p.previouslySwitchedIn), timeShot(p)].slice(-3);
    }
  }
}
/** 잡아뜯기: the item this Pokemon holds was torn and does nothing for the rest of the battle. */
export const rippedItem = (p: any) => !!p.item && p.m?.ripped === p.item;

export const NEW_MOVES: Record<string, any> = {
  bugsstruggle: base(10010, "Bug's Struggle", 'Bug', 'Physical', 40, 100, 30, { priority: 1, flags: touch, contestType: 'Cool' }),
  itsen: base(10011, 'Itsen', 'Electric', 'Physical', 60, 95, 5, { priority: 2, flags: touch, contestType: 'Cool' }),
  thunderreverb: base(10012, 'Thunder Reverb', 'Electric', 'Special', 80, true, 10, {
    target: 'allAdjacent', flags: { ...hit, sound: 1, bypasssub: 1 }, secondary: { chance: 40, status: 'par' }, contestType: 'Tough' }),
  purifybubble: base(10013, 'Purify Bubble', 'Water', 'Special', 80, 95, 15, {
    tracksTarget: true,
    onHit(this: any, target: any) {
      if (target.getTypes().join() === 'Water' || !target.setType('Water')) return;
      this.add('-start', target, 'typechange', 'Water');
    },
    contestType: 'Beautiful' }),
  waveslice: base(10014, 'Wave Slice', 'Water', 'Special', 90, 100, 10, { overrideDefensiveStat: 'def', flags: { ...touch, slicing: 1 }, contestType: 'Beautiful' }),
  insightstrike: base(10015, 'Insight Strike', 'Psychic', 'Special', 70, 100, 5, { priority: 1, onTry: M.suckerpunch.onTry, contestType: 'Clever' }),
  aeroturn: base(10016, 'Aero Turn', 'Fighting', 'Physical', 70, 100, 20, { selfSwitch: true, flags: touch, contestType: 'Cute' }),
  freezegrowl: base(10017, 'Freeze Growl', 'Ice', 'Special', 55, 100, 10, {
    target: 'allAdjacentFoes', flags: { ...hit, sound: 1, bypasssub: 1 }, secondary: { chance: 100, boosts: { spe: -1 } }, contestType: 'Tough' }),
  strangelamp: base(10018, 'Strange Lamp', 'Fire', 'Status', 0, 90, 5, {
    priority: -1, flags: { protect: 1, reflectable: 1, mirror: 1, metronome: 1 },
    onHit(this: any, target: any, source: any, move: any) {
      const burned = target.trySetStatus('brn', source, move);
      const confused = target.addVolatile('confusion', source, move);
      if (!burned && !confused) return false;
    },
    contestType: 'Clever' }),
  icedance: base(10019, 'Ice Dance', 'Ice', 'Special', 80, 100, 10, {
    flags: { ...hit, dance: 1 }, secondary: { chance: 50, self: { boosts: { spa: 1 } } }, contestType: 'Beautiful' }),
  jetwing: base(10020, 'Jet Wing', 'Bug', 'Physical', 150, 95, 5, { flags: { ...touch, recharge: 1 }, self: { volatileStatus: 'mustrecharge' }, contestType: 'Tough' }),
  kingsword: base(10021, 'King Sword', 'Steel', 'Physical', 70, 100, 15, { critRatio: 2, flags: { ...touch, slicing: 1 }, contestType: 'Cool' }),
  flashbang: base(10022, 'Flash Bang', 'Electric', 'Status', 0, 85, 5, {
    flags: { protect: 1, reflectable: 1, mirror: 1, bullet: 1, metronome: 1 }, boosts: { spe: -1 }, volatileStatus: 'confusion', contestType: 'Clever' }),
  stormdive: base(10023, 'Storm Dive', 'Flying', 'Physical', 100, 95, 10, {
    flags: touch, hasCrashDamage: true,
    onMoveFail(this: any, _t: any, source: any) { this.damage(source.baseMaxhp / 2, source, source, this.dex.conditions.get('Storm Dive')); },
    contestType: 'Cool' }),
  stealthflying: base(10024, 'Stealth Flying', 'Flying', 'Physical', 70, 100, 15, { flags: touch, self: { boosts: { evasion: 1 } }, contestType: 'Cool' }),
  crimsonlotus: base(10025, 'Crimson Lotus', 'Fire', 'Special', 150, 90, 5, {
    flags: { ...hit, recharge: 1 },
    // Hyper Beam's recharge, unless the target went down.
    onAfterMoveSecondarySelf(this: any, source: any, target: any) { if (target && !target.fainted && target.hp > 0) source.addVolatile('mustrecharge'); },
    contestType: 'Beautiful' }),
  psychojump: base(10026, 'Psycho Jump', 'Psychic', 'Special', 70, 100, 15, { selfSwitch: true, contestType: 'Clever' }),
  // 큐어레인: Pollen Puff's rule in Water. A partner's Water Absorb / Storm Drain / Dry Skin does not swallow the heal.
  curerain: { ...M.pollenpuff, num: 10027, name: 'Cure Rain', type: 'Water', basePower: 75, flags: { protect: 1, mirror: 1, allyanim: 1, metronome: 1 },
    onModifyMove(move: any, source: any, target: any) { if (target && target !== source && source.isAlly(target)) move.ignoreAbility = true; },
    contestType: 'Beautiful' },
  thunderarrow: base(10028, 'Thunder Arrow', 'Electric', 'Special', 25, 100, 20, { multihit: [2, 5], contestType: 'Cool' }),
  psychout: base(10029, 'Psych Out', 'Psychic', 'Special', 55, 95, 15, {
    target: 'allAdjacentFoes', flags: { ...hit, sound: 1, bypasssub: 1 }, secondary: { chance: 100, boosts: { atk: -1 } }, contestType: 'Clever' }),
  nightveil: base(10030, 'Night Veil', 'Dark', 'Status', 0, true, 5, {
    target: 'all', flags: { mirror: 1, metronome: 1 },
    onHitField(this: any, _t: any, source: any, move: any) {
      const rooms = ['wonderroom', 'magicroom'].filter(r => !this.field.pseudoWeather[r]);
      if (!rooms.length) return false;
      for (const r of rooms) this.field.addPseudoWeather(r, source, move);
    },
    contestType: 'Clever' }),
  verdantstorm: base(10031, 'Verdant Storm', 'Grass', 'Special', 110, 70, 10, {
    flags: { ...hit, wind: 1 }, secondary: { chance: 30, volatileStatus: 'confusion' },
    onModifyMove(move: any, _p: any, target: any) { if (['sunnyday', 'desolateland'].includes(target?.effectiveWeather())) move.accuracy = true; },
    contestType: 'Beautiful' }),
  // 폴라스피어: Focus Punch's rule (focus at the turn's start, strike last, fails if hit first).
  polarspear: base(10032, 'Polar Spear', 'Ice', 'Physical', 120, 95, 5, {
    priority: -3, flags: { ...M.focuspunch.flags, contact: 1, punch: 0 }, // a spear, not a punch
    priorityChargeCallback(pokemon: any) { pokemon.addVolatile('polarspear'); },
    beforeMoveCallback(this: any, pokemon: any) {
      if (pokemon.volatiles['polarspear']?.lostFocus) {
        this.add('cant', pokemon, 'Polar Spear', 'Polar Spear');
        return true;
      }
    },
    condition: {
      duration: 1,
      onStart(this: any, pokemon: any) { this.add('-singleturn', pokemon, 'move: Polar Spear'); },
      onHit(this: any, _p: any, _s: any, move: any) { if (move.category !== 'Status') this.effectState.lostFocus = true; },
      onTryAddVolatile(status: any) { if (status.id === 'flinch') return null; },
    },
    secondary: { chance: 50, status: 'frz' }, contestType: 'Tough' }),
  mysticreturn: base(10033, 'Mystic Return', 'Fairy', 'Special', 60, 100, 20, { selfSwitch: true, contestType: 'Cute' }),
  piercedrill: base(10034, 'Pierce Drill', 'Steel', 'Physical', 85, 95, 10, { ignoreDefensive: true, ignoreEvasion: true, flags: touch, contestType: 'Tough' }),
  suddeneater: base(10035, 'Sudden Eater', 'Steel', 'Physical', 80, 95, 10, {
    priority: 2, flags: { ...touch, bite: 1 }, drain: [1, 2], onTry: M.firstimpression.onTry, contestType: 'Tough' }),
  timerecall: base(10036, 'Time Recall', 'Psychic', 'Status', 0, true, 1, {
    priority: -1, target: 'adjacentAllyOrSelf', flags: { heal: 1 }, noPPBoosts: true,
    onHit(this: any, target: any, source: any, move: any) {
      const s = timeRecallBest(target);
      if (!s) return false;
      this.add('-activate', target, 'move: Time Recall');
      const hp = Math.min(target.maxhp, Math.max(1, Math.round((s.hp / s.mh) * target.maxhp)));
      if (hp !== target.hp) {
        target.sethp(hp);
        this.add('-sethp', target, target.getHealth, '[silent]');
      }
      if (s.st !== target.status) {
        if (target.status) target.cureStatus();
        if (s.st) target.setStatus(s.st, source, move, true);
      }
      // 무아 (Mega Bronzong) keeps everyone's stats still: these are set directly, so ask here.
      const still = this.getAllActive().some((p: any) => p.hasAbility('selflessness'));
      if (!still) for (const [k, v] of Object.entries(s.b)) {
        const d = v - target.boosts[k];
        if (!d) continue;
        target.boosts[k] = v;
        this.add(d > 0 ? '-boost' : '-unboost', target, k, Math.abs(d));
      }
      if (s.c && !target.volatiles['confusion']) target.addVolatile('confusion', source, move);
      else if (!s.c && target.volatiles['confusion']) target.removeVolatile('confusion');
    },
    contestType: 'Clever' }),
  frostsword: base(10037, 'Frost Sword', 'Ice', 'Physical', 70, 100, 15, { critRatio: 2, flags: { ...touch, slicing: 1 }, contestType: 'Beautiful' }),
  terrorgas: base(10038, 'Terror Gas', 'Ghost', 'Status', 0, 55, 5, {
    target: 'allAdjacentFoes', flags: { protect: 1, reflectable: 1, mirror: 1, metronome: 1 }, volatileStatus: 'flinch', contestType: 'Tough' }),
  throwshuriken: base(10039, 'Throw Shuriken', 'Dark', 'Physical', 15, 95, 10, { priority: 1, multihit: [2, 5], contestType: 'Cool' }),
  hottoxic: base(10040, 'Hot Toxic', 'Fire', 'Special', 60, 90, 5, {
    onBasePower(this: any, _bp: number, _s: any, target: any) { if (target.status === 'psn' || target.status === 'tox') return this.chainModify(1.5); },
    secondary: { chance: 50, status: 'tox' }, contestType: 'Tough' }),
  forestrap: base(10041, 'Forestrap', 'Grass', 'Physical', 35, 90, 10, {
    volatileStatus: 'partiallytrapped',
    onHit(this: any, target: any) {
      if (!target.hasType('Grass') && target.addType('Grass')) this.add('-start', target, 'typeadd', 'Grass', '[from] move: Forestrap');
    },
    contestType: 'Clever' }),
  // 잡아뜯기: Knock Off's power rule, but the item stays held and does nothing for the rest of the battle (custom.ts ignoringItem).
  ripoff: base(10042, 'Rip Off', 'Steel', 'Physical', 65, 90, 20, {
    flags: touch,
    onBasePower(this: any, _bp: number, _s: any, target: any, move: any) {
      const item = target.getItem();
      if (!item.id || rippedItem(target) || !this.singleEvent('TakeItem', item, target.itemState, target, target, move, item)) return;
      return this.chainModify(1.5);
    },
    onAfterHit(this: any, target: any, source: any, move: any) {
      const item = target.getItem();
      // As Knock Off: the item's own rule (Mega Stones, Z-Crystals...) and the holder's (Sticky Hold) both stop it.
      if (!item.id || rippedItem(target) || !target.hp) return;
      if (!this.singleEvent('TakeItem', item, target.itemState, target, source, move, item) || !this.runEvent('TakeItem', target, source, move, item)) return;
      target.m.ripped = item.id;
      this.add('-enditem', target, item.name, '[from] move: Rip Off', `[of] ${source}`);
    },
    contestType: 'Tough' }),
  // 스텔스틸: G-Max Steelsurge's hazard (Defog, Rapid Spin, Court Change... already know it).
  stealsteel: base(10043, 'Stealsteel', 'Steel', 'Status', 0, true, 20, {
    target: 'foeSide', flags: { reflectable: 1, mustpressure: 1, metronome: 1 }, sideCondition: 'gmaxsteelsurge', contestType: 'Cool' }),
  // 드래곤팽 (owner's design, 2026-12): a plain biting move (not "Dragon Fang": that is the held item), Strong Jaw's Dragon STAB for Mega Whiscash.
  dragonchomp: base(10045, 'Dragon Chomp', 'Dragon', 'Physical', 85, 100, 10, { flags: { ...touch, bite: 1 }, contestType: 'Tough' }),
  magicalmelody: base(10044, 'Magical Melody', 'Fairy', 'Status', 0, true, 20, {
    target: 'self', flags: { snatch: 1, sound: 1, metronome: 1 }, boosts: { spa: 1, spe: 1 }, contestType: 'Beautiful' }),
};
// 스톰다이브's crash names its own move in the log.
export const STORM_DIVE_CRASH = 'Storm Dive';

export const NEW_MOVE_KO: Record<string, string> = {
  bugsstruggle: '벌레의발악', itsen: '일섬', thunderreverb: '천둥의울림', purifybubble: '정화의물방울', waveslice: '파도가르기',
  insightstrike: '통찰의일격', aeroturn: '에어로턴', freezegrowl: '차가운울음', strangelamp: '괴상한등불', icedance: '빙설의춤',
  jetwing: '제트윙', kingsword: '왕의검', flashbang: '섬광탄', stormdive: '스톰다이브', stealthflying: '은밀비행',
  crimsonlotus: '홍련의불꽃', psychojump: '사이코점프', curerain: '큐어레인', thunderarrow: '썬더애로', psychout: '사이코아웃',
  nightveil: '밤의장막', verdantstorm: '신록의폭풍', polarspear: '폴라스피어', mysticreturn: '미스틱리턴', piercedrill: '관통드릴',
  suddeneater: '서든이터', timerecall: '타임리콜', frostsword: '서리의검', terrorgas: '공포가스', throwshuriken: '기습수리검',
  hottoxic: '고열맹독', forestrap: '포레스트랩', ripoff: '잡아뜯기', stealsteel: '스텔스틸', magicalmelody: '매지컬멜로디', dragonchomp: '드래곤팽',
};
export const NEW_MOVE_DESC: Record<string, string> = {
  bugsstruggle: '순간적으로 재빨리 달려들어 공격한다. 반드시 선제공격할 수 있다.',
  itsen: '전기로 몸을 자극해 눈에 보이지 않는 속도로 돌진한다. 반드시 선제공격할 수 있다.',
  thunderreverb: '대지를 뒤흔드는 천둥 같은 울음소리로 주변의 모두를 공격한다. 반드시 맞으며, 40% 확률로 마비시킨다.',
  purifybubble: '맑은 물방울로 선택한 상대를 공격한다. 끌어모으는 기술이나 특성을 무시하며, 상대를 물타입으로 만든다.',
  waveslice: '물살을 두른 뿔이나 칼날로 베어 공격한다. 상대의 특수방어 대신 방어로 피해를 계산한다.',
  insightstrike: '상대의 의도를 꿰뚫어 먼저 공격한다. 상대가 공격 기술을 쓰려는 것이 아니면 실패한다.',
  aeroturn: '경쾌한 몸놀림으로 공격한 뒤 굉장한 스피드로 돌아와 교대 포켓몬과 교체한다.',
  freezegrowl: '오싹한 울음소리로 상대 모두를 공격한다. 상대의 스피드를 떨어뜨린다.',
  strangelamp: '으스스한 불꽃의 등불로 상대를 비춘다. 화상과 혼란 상태로 만들지만, 나중에 쓰게 된다.',
  icedance: '냉기를 두른 날개를 치며 춤추듯 공격한다. 50% 확률로 자신의 특수공격이 오른다.',
  jetwing: '가진 힘을 모두 써서 날아들며 돌격한다. 다음 턴은 움직일 수 없다.',
  kingsword: '왕의 검에 힘을 실어 베어낸다. 급소에 맞을 확률이 높다.',
  flashbang: '강한 빛을 터뜨리는 구체를 쏜다. 상대의 스피드를 떨어뜨리고 혼란시킨다. 땅타입에게도 통한다.',
  stormdive: '몸에 폭풍을 두르고 상대를 덮친다. 빗나가면 자신이 최대 HP의 절반만큼 피해를 입는다.',
  stealthflying: '소리 없이 재빠르게 날아 공격한다. 자신의 회피율이 오른다.',
  crimsonlotus: '홍련의 불꽃으로 상대를 태운다. 상대를 쓰러뜨리지 못하면 다음 턴은 움직일 수 없다.',
  psychojump: '사이코파워로 공격해 틈을 만든 뒤 교대 포켓몬과 교체한다.',
  curerain: '상대에게는 압축한 물줄기를 쏘고, 같은 편은 부드러운 빗방울로 감싸 HP를 절반 회복시킨다.',
  thunderarrow: '고압 전기 화살을 2~5번 연속으로 쏜다.',
  psychout: '염력으로 만든 고주파로 상대 모두를 공격한다. 상대의 공격을 떨어뜨린다.',
  nightveil: '밤의 장막을 드리워 원더룸과 매직룸을 함께 펼친다. 5턴 동안 방어와 특수방어가 바뀌고 도구가 효과를 잃는다.',
  verdantstorm: '날카로운 풀잎이 섞인 폭풍을 일으킨다. 30% 확률로 혼란시키며, 쾌청일 때는 반드시 맞는다.',
  polarspear: '정신을 집중해 혹한의 창을 만들어 찌른다. 그 전에 공격을 받으면 실패한다. 50% 확률로 얼린다.',
  mysticreturn: '신비한 힘으로 상대의 눈을 가리며 공격하고, 교대 포켓몬과 교체한다.',
  piercedrill: '드릴처럼 몸을 회전시켜 파고든다. 상대의 능력 변화를 무시하고 공격한다.',
  suddeneater: '예상 못 한 순간 달려들어 물어뜯고, 준 피해의 절반만큼 HP를 회복한다. 나오자마자 쓰지 않으면 실패한다.',
  timerecall: '대상의 몸의 시간을 되돌린다. 최근 3턴 중 가장 건강했던 때의 HP·상태이상·능력 변화로 돌아간다.',
  frostsword: '서리를 머금은 검으로 베어낸다. 급소에 맞을 확률이 높다.',
  terrorgas: '매서운 기운의 가스를 퍼뜨려 상대 모두를 풀죽게 한다.',
  throwshuriken: '숨겨 둔 수리검을 2~5번 연속으로 던진다. 반드시 선제공격할 수 있다.',
  hottoxic: '고열의 맹독을 내뿜는다. 50% 확률로 맹독 상태로 만들며, 상대가 독 상태면 위력이 1.5배가 된다.',
  forestrap: '솟아난 줄기로 상대를 4~5턴 동안 붙잡는다. 붙잡힌 상대는 풀타입이 추가된다.',
  ripoff: '상대의 도구를 잡아뜯어 배틀이 끝날 때까지 쓸 수 없게 한다. 도구를 가진 상대에게는 위력이 1.5배가 된다.',
  stealsteel: '상대 주위에 무수한 강철 조각을 띄운다. 교체되어 나온 상대는 강철타입 상성에 따른 피해를 입는다.',
  dragonchomp: '용의 힘이 깃든 날카로운 이빨로 물어뜯어 공격한다.',
  magicalmelody: '신비로운 멜로디로 정신을 가다듬어 자신의 특수공격과 스피드를 올린다.',
};

// ---------- who learns them (lore, owner-reviewed) ----------
const fam = (...ids: string[]) => ids;
const BUGS = fam('weedle', 'kakuna', 'beedrill', 'ledyba', 'ledian', 'spinarak', 'ariados', 'wurmple', 'silcoon', 'beautifly', 'cascoon', 'dustox',
  'surskit', 'masquerain', 'nincada', 'ninjask', 'shedinja', 'kricketot', 'kricketune', 'sewaddle', 'swadloon', 'leavanny', 'venipede', 'whirlipede',
  'scolipede', 'dwebble', 'crustle', 'karrablast', 'escavalier', 'joltik', 'galvantula', 'durant', 'genesect', 'grubbin', 'charjabug', 'vikavolt',
  'nymble', 'lokix', 'rellor', 'rabsca');
/** [level, ids] per move: the learners for whom the move is part of who they are. */
const LEVEL: Record<string, [number, string[]][]> = {
  bugsstruggle: [[8, BUGS]],
  itsen: [[1, ['regieleki', 'zeraora']]],
  thunderreverb: [[42, ['raikou']]],
  purifybubble: [[40, ['suicune', 'tapufini']]],
  waveslice: [[36, ['keldeo', 'goldeen', 'seaking']]],
  insightstrike: [[35, ['espeon', 'gallade', 'natu', 'xatu']]],
  aeroturn: [[30, ['hitmontop']]],
  freezegrowl: [[30, ['froslass']]],
  strangelamp: [[36, ['litwick', 'lampent', 'chandelure']]],
  icedance: [[40, ['snom', 'frosmoth']]],
  jetwing: [[45, ['yanma', 'yanmega', 'ninjask']]],
  kingsword: [[40, ['zacian', 'pawniard', 'bisharp', 'kingambit', 'honedge', 'doublade', 'aegislash']]],
  flashbang: [[33, ['chinchou', 'lanturn', 'mareep', 'flaaffy', 'ampharos']]],
  stormdive: [[50, ['lugia']]],
  stealthflying: [[35, ['zubat', 'golbat', 'crobat']]],
  crimsonlotus: [[50, ['houndour', 'houndoom']]],
  psychojump: [[30, ['spoink', 'grumpig']]],
  curerain: [[35, ['alomomola']]],
  thunderarrow: [[35, ['jolteon']]],
  psychout: [[30, ['bronzor', 'bronzong', 'chingling', 'chimecho']]],
  nightveil: [[50, ['darkrai']]],
  verdantstorm: [[40, ['seedot', 'nuzleaf', 'shiftry', 'cottonee', 'whimsicott']]],
  polarspear: [[40, ['glaceon']]],
  mysticreturn: [[30, ['sylveon']]],
  piercedrill: [[36, ['drilbur', 'excadrill']]],
  suddeneater: [[30, ['mawile']]],
  timerecall: [[60, ['celebi', 'dialga']]],
  frostsword: [[40, ['chienpao', 'frigibax', 'arctibax', 'baxcalibur']]],
  terrorgas: [[30, ['gastly', 'haunter', 'gengar']]],
  throwshuriken: [[30, ['froakie', 'frogadier', 'greninja']]],
  hottoxic: [[35, ['salandit', 'salazzle']]],
  forestrap: [[30, ['phantump', 'trevenant']]],
  ripoff: [[30, ['krabby', 'kingler', 'corphish', 'crawdaunt']]],
  stealsteel: [[40, ['cufant', 'copperajah']]],
  // Dragons that fight with their teeth and jaws (owner-reviewed, docs/mega-ideas.md).
  dragonchomp: [[42, ['whiscash', 'bagon', 'shelgon', 'salamence', 'axew', 'fraxure', 'haxorus', 'deino', 'zweilous', 'hydreigon', 'tyrunt', 'tyrantrum',
    'frigibax', 'arctibax', 'baxcalibur']]],
  magicalmelody: [[30, ['meloetta', 'igglybuff', 'jigglypuff', 'wigglytuff']]],
};
/** Machine learners (any other learnable move: bought once for 2,500 TP). */
const MACHINE: Record<string, string[]> = {
  itsen: ['electrike', 'manectric', 'wattrel', 'kilowattrel', 'raikou', 'jolteon'],
  thunderreverb: ['shinx', 'luxio', 'luxray', 'toxel', 'toxtricity', 'toxtricitylowkey', 'zapdos', 'thundurus'],
  purifybubble: ['lapras', 'vaporeon', 'feebas', 'milotic', 'manaphy', 'phione', 'alomomola', 'popplio', 'brionne', 'primarina'],
  waveslice: ['piplup', 'prinplup', 'empoleon', 'oshawott', 'dewott', 'samurott', 'samurotthisui', 'kabuto', 'kabutops'],
  insightstrike: ['abra', 'kadabra', 'alakazam', 'mewtwo', 'ralts', 'kirlia', 'gardevoir', 'beldum', 'metang', 'metagross', 'purrloin', 'liepard',
    'zorua', 'zoroark', 'zoruahisui', 'zoroarkhisui', 'deoxys', 'gothita', 'gothorita', 'gothitelle', 'elgyem', 'beheeyem', 'fennekin', 'braixen',
    'delphox', 'inkay', 'malamar', 'oranguru', 'riolu', 'lucario'],
  aeroturn: ['buneary', 'lopunny', 'lilliganthisui', 'meloetta', 'hawlucha', 'decidueyehisui', 'passimian'],
  freezegrowl: ['hoothoot', 'noctowl', 'chatot', 'rowlet', 'dartrix', 'pumpkaboo', 'gourgeist', 'phantump', 'trevenant'],
  strangelamp: ['fennekin', 'braixen', 'delphox', 'marowakalola', 'typhlosionhisui', 'pumpkaboo', 'gourgeist'],
  icedance: ['articuno'],
  jetwing: ['weedle', 'kakuna', 'beedrill'],
  kingsword: ['cobalion', 'piplup', 'prinplup', 'empoleon', 'treecko', 'grovyle', 'sceptile', 'gible', 'gabite', 'garchomp', 'gallade', 'axew',
    'fraxure', 'haxorus', 'chienpao', 'absol', 'oshawott', 'dewott', 'samurott'],
  flashbang: ['grubbin', 'charjabug', 'vikavolt', 'magnemite', 'magneton', 'magnezone', 'regieleki', 'tadbulb', 'bellibolt', 'xurkitree'],
  stormdive: ['zapdos', 'wattrel', 'kilowattrel', 'pidgey', 'pidgeotto', 'pidgeot', 'tornadus'],
  stealthflying: ['noibat', 'noivern', 'yanma', 'yanmega', 'rowlet', 'dartrix', 'decidueye', 'decidueyehisui', 'gligar', 'gliscor', 'hoothoot', 'noctowl'],
  crimsonlotus: ['flareon', 'turtonator', 'magby', 'magmar', 'magmortar', 'entei', 'heatran'],
  psychojump: ['mew', 'mewtwo', 'raichualola', 'abra', 'kadabra', 'alakazam', 'natu', 'xatu', 'celebi', 'blipbug', 'dottler', 'orbeetle'],
  curerain: ['vaporeon', 'luvdisc', 'tapufini', 'manaphy'],
  thunderarrow: ['electrike', 'manectric', 'regieleki', 'grubbin', 'charjabug', 'vikavolt'],
  psychout: ['natu', 'xatu', 'espeon', 'drowzee', 'hypno', 'ralts', 'kirlia', 'gardevoir', 'deoxys', 'meloetta'],
  nightveil: ['umbreon', 'murkrow', 'honchkrow', 'zorua', 'zoroark', 'zoruahisui', 'zoroarkhisui', 'hoothoot', 'noctowl'],
  verdantstorm: ['leafeon', 'tropius', 'shaymin'],
  polarspear: ['seel', 'dewgong', 'swinub', 'piloswine', 'mamoswine'],
  mysticreturn: ['ponytagalar', 'rapidashgalar', 'togepi', 'togetic', 'togekiss', 'spritzee', 'aromatisse'],
  piercedrill: ['spearow', 'fearow', 'weedle', 'kakuna', 'beedrill', 'goldeen', 'seaking', 'karrablast', 'escavalier', 'dunsparce', 'dudunsparce',
    'rhyhorn', 'rhydon', 'rhyperior'],
  suddeneater: ['stunfiskgalar', 'durant'],
  frostsword: ['piplup', 'prinplup', 'empoleon'],
  terrorgas: ['drifloon', 'drifblim'],
  throwshuriken: ['shelmet', 'accelgor', 'nincada', 'ninjask'],
  hottoxic: ['ironmoth'],
  forestrap: ['tangela', 'tangrowth', 'carnivine', 'bellsprout', 'weepinbell', 'victreebel'],
  ripoff: ['scyther', 'scizor', 'mawile', 'durant', 'binacle', 'barbaracle', 'carnivine', 'skorupi', 'drapion', 'gligar', 'gliscor', 'pinsir',
    'grubbin', 'charjabug', 'vikavolt', 'totodile', 'croconaw', 'feraligatr', 'druddigon', 'tyrunt', 'tyrantrum', 'bruxish', 'carvanha', 'sharpedo',
    'avalugghisui', 'yungoos', 'gumshoos', 'chewtle', 'drednaw', 'dracovish', 'guzzlord'],
  stealsteel: ['nosepass', 'probopass', 'klink', 'klang', 'klinklang', 'duraludon', 'archaludon', 'irontreads', 'bronzor', 'bronzong', 'pineco',
    'forretress', 'ferroseed', 'ferrothorn'],
  dragonchomp: ['gible', 'gabite', 'garchomp', 'druddigon', 'guzzlord', 'dracovish', 'regidrago', 'roaringmoon', 'walkingwake', 'gougingfire', 'ragingbolt',
    'koraidon', 'rayquaza', 'zygarde', 'gyarados', 'totodile', 'croconaw', 'feraligatr', 'aerodactyl'],
  magicalmelody: ['cleffa', 'clefairy', 'clefable', 'audino', 'ponytagalar', 'rapidashgalar', 'smoochum', 'jynx', 'chingling', 'chimecho', 'popplio',
    'brionne', 'primarina'],
};
export const NEW_LEVEL_MOVES: Record<string, [number, string][]> = {};
for (const [move, rows] of Object.entries(LEVEL)) for (const [lv, ids] of rows) for (const id of ids) (NEW_LEVEL_MOVES[id] ??= []).push([lv, move]);
export const NEW_MACHINE_MOVES: Record<string, string[]> = {};
for (const [move, ids] of Object.entries(MACHINE)) for (const id of ids) {
  if (NEW_LEVEL_MOVES[id]?.some(([, m]) => m === move)) continue; // learnt by level already
  (NEW_MACHINE_MOVES[id] ??= []).push(move);
}
