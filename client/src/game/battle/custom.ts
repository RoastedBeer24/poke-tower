// This game's own moves and abilities (owner's designs), added to the simulator's data for every battle: the climb,
// the facilities, PvP and 완전 운빨 대전 (its mod copies this data when it loads, and its random pools list every move and
// ability, so they are drawn there too). dex.ts imports this module first, so the data is in place before anything reads it.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dex } from '@pkmn/sim';

const M = Dex.data.Moves as any;
const A = Dex.data.Abilities as any;
const P = Dex.data.Pokedex as any;

const present = M.present.onModifyMove;
const attractStart = M.attract.condition.onStart;
/** New moves (ids, nums from 10001 so they never meet a real one) and changed ones. */
export const CUSTOM_MOVES: Record<string, any> = {
  // 유성연타: Surging Strikes as a Flying move (3 hits of 25, always critical, a punch).
  meteorbarrage: { ...M.surgingstrikes, num: 10001, name: 'Meteor Barrage', type: 'Flying', contestType: 'Cool' },
  // 러브웨이브 (Luvdisc): Water, special 70, 30% to infatuate whatever the genders.
  lovewave: {
    num: 10002, accuracy: 100, basePower: 70, category: 'Special', name: 'Love Wave', pp: 15, priority: 0,
    flags: { protect: 1, mirror: 1, metronome: 1 }, secondary: { chance: 30, volatileStatus: 'attract' }, target: 'normal', type: 'Water', contestType: 'Cute',
  },
  // 프레젠트: never misses; 산타의 자루 makes it always 120 power on a foe and always a heal on a partner.
  present: {
    ...M.present, accuracy: true,
    onModifyMove(this: any, move: any, user: any, target: any) {
      if (!user.hasAbility('santasack')) return present.call(this, move, user, target);
      if (target && target !== user && user.isAlly(target)) { move.heal = [1, 4]; move.infiltrates = true; } else move.basePower = 120;
    },
  },
  // 헤롱헤롱: 러브웨이브's ignores the genders.
  attract: {
    ...M.attract,
    condition: {
      ...M.attract.condition,
      onStart(this: any, p: any, source: any, effect: any) {
        if (effect?.id !== 'lovewave') return attractStart.call(this, p, source, effect);
        if (!this.runEvent('Attract', p, source)) return false;
        this.add('-start', p, 'Attract');
      },
    },
  },
};
/** New abilities. */
export const CUSTOM_ABILITIES: Record<string, any> = {
  // 유성권: punching moves use the user's Sp. Def instead of its Attack (Body Press style; the target still uses Defense).
  meteorfist: {
    num: 10001, name: 'Meteor Fist', rating: 3, flags: {},
    onModifyMove(move: any) { if (move.flags['punch'] && move.category !== 'Status') move.overrideOffensiveStat = 'spd'; },
  },
  // 산타의 자루 (Delibird): its Present (moves above).
  santasack: { num: 10002, name: 'Santa Sack', rating: 3, flags: {} },
  // 예리한 선율 (Kricketune): sound attacks always land a critical hit and do 30% more.
  sharpmelody: {
    num: 10003, name: 'Sharp Melody', rating: 3.5, flags: {},
    onModifyMove(move: any) { if (move.flags['sound'] && move.category !== 'Status') move.willCrit = true; },
    onBasePowerPriority: 23,
    onBasePower(this: any, _bp: number, _a: any, _d: any, move: any) { if (move.flags['sound']) return this.chainModify([5325, 4096]); },
  },
  // 화려한 날갯짓 (Beautifly): every Bug or Flying special move it uses raises its Speed.
  gorgeouswings: {
    num: 10004, name: 'Gorgeous Wings', rating: 3, flags: {},
    onAfterMove(this: any, user: any, _t: any, move: any) {
      if (user.hp && move.category === 'Special' && (move.type === 'Bug' || move.type === 'Flying')) this.boost({ spe: 1 }, user, user);
    },
  },
  // 맹독 비늘 (Dustox): Flame Body with bad poison.
  toxicscales: {
    num: 10005, name: 'Toxic Scales', rating: 2, flags: {},
    onDamagingHit(this: any, _d: number, target: any, source: any, move: any) {
      if (this.checkMoveMakesContact(move, source, target) && this.randomChance(3, 10)) source.trySetStatus('tox', target);
    },
  },
};
/** Species changes: ability slots. */
const ABILITY_SLOTS: Record<string, Record<string, string>> = {
  ledian: { H: 'Meteor Fist' },
  delibird: { H: 'Santa Sack' },
  kricketune: { 1: 'Technician', H: 'Sharp Melody' },
  beautifly: { H: 'Gorgeous Wings' },
  dustox: { H: 'Toxic Scales' },
};
/** Base stat changes (added to the original). */
const STAT_BUFFS: Record<string, Partial<Record<'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe', number>>> = { kricketune: { spa: 20, spe: 16 } };
/** Level-up moves added to the learnsets (dex.ts merges them into the compact table). */
export const CUSTOM_LEVEL_MOVES: Record<string, [number, string][]> = { ledian: [[45, 'meteorbarrage']], luvdisc: [[1, 'lovewave']] };

export const CUSTOM_KO = {
  moves: { meteorbarrage: '유성연타', lovewave: '러브웨이브' } as Record<string, string>,
  abilities: { meteorfist: '유성권', santasack: '산타의 자루', sharpmelody: '예리한 선율', gorgeouswings: '화려한 날갯짓', toxicscales: '맹독 비늘' } as Record<string, string>,
  moveDesc: {
    meteorbarrage: '별똥별처럼 3번 연속으로 주먹을 날린다. 반드시 급소에 맞는다.',
    lovewave: '사랑이 담긴 물결로 공격한다. 30% 확률로 성별과 관계없이 상대를 헤롱헤롱 상태로 만든다.',
  } as Record<string, string>,
  abilityDesc: {
    meteorfist: '펀치 기술의 피해를 공격 대신 자신의 특수방어로 계산한다.',
    santasack: '프레젠트가 상대에게는 항상 위력 120으로, 같은 편에게는 항상 회복으로 나간다.',
    sharpmelody: '소리 기술이 반드시 급소에 맞고 위력이 1.3배가 된다.',
    gorgeouswings: '벌레·비행 타입 특수 기술을 쓸 때마다 자신의 스피드가 1랭크 오른다.',
    toxicscales: '접촉한 상대를 30% 확률로 맹독 상태로 만든다.',
  } as Record<string, string>,
};
/** Changed moves whose own Korean description no longer fits. */
export const CUSTOM_MOVE_DESC_OVERRIDE: Record<string, string> = {
  present: '덫을 설치한 상자를 상대에게 건네어 공격한다. 반드시 맞는다. HP가 회복돼버릴 때도 있다.',
};

Object.assign(M, CUSTOM_MOVES);
Object.assign(A, CUSTOM_ABILITIES);
for (const [id, slots] of Object.entries(ABILITY_SLOTS)) P[id] = { ...P[id], abilities: { ...P[id].abilities, ...slots } };
for (const [id, add] of Object.entries(STAT_BUFFS)) {
  const bs = { ...P[id].baseStats };
  for (const [k, n] of Object.entries(add)) bs[k] += n!;
  P[id] = { ...P[id], baseStats: bs };
}
// Forget anything read before the data changed.
const dexAny = Dex as any;
dexAny.moves.allCache = null;
for (const id of Object.keys(CUSTOM_MOVES)) dexAny.moves.moveCache.delete(id);
dexAny.abilities.allCache = null;
for (const id of Object.keys(CUSTOM_ABILITIES)) dexAny.abilities.abilityCache?.delete(id);
dexAny.conditions.conditionCache?.delete('attract');
dexAny.species.allCache = null;
for (const id of [...Object.keys(ABILITY_SLOTS), ...Object.keys(STAT_BUFFS)]) dexAny.species.speciesCache?.delete(id);
