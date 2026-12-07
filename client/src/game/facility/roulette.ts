// Battle Roulette (Platinum / HGSS Battle Arcade, with rentals): before each battle a roulette
// picks one effect. Effects change the field, one side's Pokemon, the rental teams, or the rewards.
import type { Battle, Pokemon as P } from '@pkmn/sim';
import type { Mon } from '../types';
import { Rng } from '../rng';
import { calcStats } from '../mon';
import { passiveOf } from '../passives';
import { makeSet, poolFor } from './sets';
import type { FacilityLevel } from './rules';
import { tierFor, type FacilityState } from './facility';
import type { ControllerConfig } from '../battle/controller';
import { once } from '../battle/once';

export type Who = 'self' | 'foe' | 'both' | 'gold';
export interface RouletteEffect {
  id: string;
  name: string;
  desc: string;
  who: Who;
  good: number; // -2 (bad for you) .. 2 (good for you); used to make long streaks harsher
  /** Change the battle copies of the teams before the battle. */
  teams?: (mine: Mon[], foe: Mon[], rng: Rng, level: FacilityLevel, tier: number) => void;
  /** Sim hooks during the battle. */
  battle?: (b: Battle & { onEvent: (ev: string, t: unknown, ...r: unknown[]) => void; chainModify: (x: number) => number }, mine: 'p1') => void;
  gimmick?: 'mega' | 'z' | 'dmax' | 'tera';
  bpMult?: number;
  walkover?: boolean;
}

const fullHp = (m: Mon) => { m.hp = calcStats(m).hp; };
const each = (team: Mon[], f: (m: Mon) => void) => team.forEach(f);
const side = (who: 'self' | 'foe', mine: Mon[], foe: Mon[]) => (who === 'self' ? mine : foe);

/** Permanent weather / terrain / room set when the first Pokemon comes in. */
function field(kind: 'weather' | 'terrain' | 'pseudo', id: string): RouletteEffect['battle'] {
  return b => {
    b.onEvent('SwitchIn', b.format, -20, function (this: Battle, p: P) {
      if (!once(this, 'field:' + id)) return;
      if (kind === 'weather') { this.field.setWeather(id, p); if (this.field.weatherState) this.field.weatherState.duration = 0; }
      else if (kind === 'terrain') { this.field.setTerrain(id, p); if (this.field.terrainState) this.field.terrainState.duration = 0; }
      else { this.field.addPseudoWeather(id, p); const st = this.field.pseudoWeather[id] as { duration?: number } | undefined; if (st) st.duration = 0; }
    });
  };
}
/** Stat stages each Pokemon of one side gets when it first comes in (marked on the Pokemon, which is saved). */
function boostsOnEntry(who: 'p1' | 'p2' | 'both', boosts: Record<string, number>): RouletteEffect['battle'] {
  const key = 'rouletteBoost:' + who + ':' + Object.entries(boosts).join();
  return b => {
    b.onEvent('SwitchIn', b.format, -15, function (this: Battle, p: P) {
      if (p.m[key] || (who !== 'both' && p.side.id !== who)) return;
      p.m[key] = true;
      this.boost(boosts as never, p, p);
    });
  };
}
const status = (who: 'self' | 'foe', st: string, ko: string): RouletteEffect => ({
  id: `${who}:${st}`, name: `${who === 'self' ? '자신' : '상대'} ${ko}`, desc: `${who === 'self' ? '자신의' : '상대의'} 포켓몬이 모두 ${ko} 상태로 시작한다.`, who, good: who === 'self' ? -2 : 2,
  teams: (mine, foe) => each(side(who, mine, foe), m => { m.status = st; }),
});


/** A side condition (hazard, screen, wind) put on one side when the first Pokemon comes in. */
function sideCond(who: 'p1' | 'p2' | 'both', ids: string[], turns?: number): RouletteEffect['battle'] {
  return b => {
    b.onEvent('SwitchIn', b.format, -21, function (this: Battle) {
      if (!once(this, 'side:' + who + ':' + ids.join())) return;
      for (const sd of this.sides) {
        if (who !== 'both' && sd.id !== who) continue;
        for (const id of ids) { sd.addSideCondition(id); const st = sd.sideConditions[id] as { duration?: number } | undefined; if (st && turns) st.duration = turns; }
      }
    });
  };
}
const RANDOM_ABILITIES = ['hugepower', 'speedboost', 'intimidate', 'levitate', 'sturdy', 'magicguard', 'regenerator', 'technician', 'adaptability', 'moxie', 'multiscale', 'protean', 'sheerforce', 'contrary', 'simple', 'truant', 'slowstart', 'klutz', 'defeatist', 'stall', 'wonderguard', 'shadowtag', 'drought', 'drizzle', 'prankster', 'unaware', 'tintedlens', 'serenegrace', 'noguard', 'pixilate'];

export const EFFECTS: RouletteEffect[] = [
  // ---- field (both sides) ----
  { id: 'sun', name: '쾌청 고정', desc: '전투 내내 햇살이 강하다.', who: 'both', good: 0, battle: field('weather', 'sunnyday') },
  { id: 'rain', name: '비 고정', desc: '전투 내내 비가 내린다.', who: 'both', good: 0, battle: field('weather', 'raindance') },
  { id: 'sand', name: '모래바람 고정', desc: '전투 내내 모래바람이 분다.', who: 'both', good: 0, battle: field('weather', 'sandstorm') },
  { id: 'snow', name: '설경 고정', desc: '전투 내내 눈이 내린다.', who: 'both', good: 0, battle: field('weather', 'snow') },
  { id: 'eterrain', name: '일렉트릭필드', desc: '전투 내내 일렉트릭필드가 펼쳐진다.', who: 'both', good: 0, battle: field('terrain', 'electricterrain') },
  { id: 'gterrain', name: '그래스필드', desc: '전투 내내 그래스필드가 펼쳐진다.', who: 'both', good: 0, battle: field('terrain', 'grassyterrain') },
  { id: 'mterrain', name: '미스트필드', desc: '전투 내내 미스트필드가 펼쳐진다.', who: 'both', good: 0, battle: field('terrain', 'mistyterrain') },
  { id: 'pterrain', name: '사이코필드', desc: '전투 내내 사이코필드가 펼쳐진다.', who: 'both', good: 0, battle: field('terrain', 'psychicterrain') },
  { id: 'trickroom', name: '트릭룸', desc: '전투 내내 느린 포켓몬이 먼저 움직인다.', who: 'both', good: 0, battle: field('pseudo', 'trickroom') },
  { id: 'magicroom', name: '매직룸', desc: '전투 내내 지닌 도구의 효과가 사라진다.', who: 'both', good: 0, battle: field('pseudo', 'magicroom') },
  { id: 'wonderroom', name: '원더룸', desc: '전투 내내 방어와 특수방어가 뒤바뀐다.', who: 'both', good: 0, battle: field('pseudo', 'wonderroom') },
  { id: 'gravity', name: '중력', desc: '전투 내내 중력이 강해진다. 비행 타입과 공중부양에도 땅 기술이 맞는다.', who: 'both', good: 0, battle: field('pseudo', 'gravity') },
  {
    id: 'inverse', name: '역상성 배틀', desc: '타입 상성이 반대가 된다. 효과가 없던 기술은 효과가 굉장하다.', who: 'both', good: 0,
    battle: b => {
      b.onEvent('NegateImmunity', b.format, () => false);
      b.onEvent('Effectiveness', b.format, -10, function (this: Battle, typeMod: number, _t: unknown, type: string, move: { type: string }) {
        if (move && !this.dex.getImmunity(move.type, type)) return 1;
        return -typeMod;
      });
    },
  },
  {
    id: 'inverserank', name: '거꾸로 랭크', desc: '능력이 오르면 떨어지고, 떨어지면 오른다.', who: 'both', good: 0,
    battle: b => b.onEvent('ChangeBoost', b.format, (boost: Record<string, number>) => { for (const k in boost) boost[k] = -boost[k]; }),
  },
  {
    id: 'power', name: '강화 전장', desc: '모든 기술의 위력이 1.3배. 대신 모든 포켓몬의 방어와 특수방어가 1랭크 떨어진 채 시작한다.', who: 'both', good: 0,
    battle: b => {
      b.onEvent('BasePower', b.format, function (this: { chainModify: (x: number) => number }) { return this.chainModify(1.3); });
      boostsOnEntry('both', { def: -1, spd: -1 })!(b, 'p1');
    },
  },
  // ---- one side ----
  status('self', 'par', '마비'), status('foe', 'par', '마비'),
  status('self', 'brn', '화상'), status('foe', 'brn', '화상'),
  status('self', 'psn', '독'), status('foe', 'psn', '독'),
  status('self', 'slp', '잠듦'), status('foe', 'slp', '잠듦'),
  status('foe', 'frz', '얼음'),
  { id: 'self:atk', name: '자신 공격 상승', desc: '자신의 포켓몬이 나올 때 공격과 특수공격이 1랭크 오른다.', who: 'self', good: 2, battle: boostsOnEntry('p1', { atk: 1, spa: 1 }) },
  { id: 'foe:atk', name: '상대 공격 상승', desc: '상대 포켓몬이 나올 때 공격과 특수공격이 1랭크 오른다.', who: 'foe', good: -2, battle: boostsOnEntry('p2', { atk: 1, spa: 1 }) },
  { id: 'self:spe', name: '자신 스피드 +2', desc: '자신의 포켓몬이 나올 때 스피드가 2랭크 오른다.', who: 'self', good: 2, battle: boostsOnEntry('p1', { spe: 2 }) },
  { id: 'foe:spe', name: '상대 스피드 +2', desc: '상대 포켓몬이 나올 때 스피드가 2랭크 오른다.', who: 'foe', good: -2, battle: boostsOnEntry('p2', { spe: 2 }) },
  { id: 'self:eva', name: '자신 회피 +1', desc: '자신의 포켓몬이 나올 때 회피율이 1랭크 오른다.', who: 'self', good: 1, battle: boostsOnEntry('p1', { evasion: 1 }) },
  { id: 'foe:down', name: '상대 전능력 −1', desc: '상대 포켓몬이 나올 때 모든 능력이 1랭크 떨어진다.', who: 'foe', good: 2, battle: boostsOnEntry('p2', { atk: -1, def: -1, spa: -1, spd: -1, spe: -1 }) },
  { id: 'self:down', name: '자신 전능력 −1', desc: '자신의 포켓몬이 나올 때 모든 능력이 1랭크 떨어진다.', who: 'self', good: -2, battle: boostsOnEntry('p1', { atk: -1, def: -1, spa: -1, spd: -1, spe: -1 }) },
  { id: 'self:item', name: '강력한 도구', desc: '자신의 포켓몬이 모두 생명의구슬을 지닌다.', who: 'self', good: 1, teams: mine => each(mine, m => { m.item = 'lifeorb'; }) },
  { id: 'foe:noitem', name: '상대 도구 압수', desc: '상대 포켓몬의 도구를 모두 빼앗는다.', who: 'foe', good: 2, teams: (_m, foe) => each(foe, m => { m.item = undefined; }) },
  { id: 'self:noitem', name: '자신 도구 압수', desc: '자신의 포켓몬의 도구를 모두 빼앗긴다.', who: 'self', good: -2, teams: mine => each(mine, m => { m.item = undefined; }) },
  { id: 'both:berry', name: '나무열매 축제', desc: '양쪽 포켓몬의 도구가 모두 자뭉열매로 바뀐다.', who: 'both', good: 0, teams: (mine, foe) => each([...mine, ...foe], m => { m.item = 'sitrusberry'; }) },
  { id: 'self:lvup', name: '자신 레벨 +5', desc: '이번 전투만 자신의 포켓몬 레벨이 5 오른다.', who: 'self', good: 2, teams: mine => each(mine, m => { m.level = Math.min(100, m.level + 5); fullHp(m); }) },
  { id: 'foe:lvup', name: '상대 레벨 +5', desc: '이번 전투만 상대 포켓몬 레벨이 5 오른다.', who: 'foe', good: -2, teams: (_m, foe) => each(foe, m => { m.level = Math.min(100, m.level + 5); fullHp(m); }) },
  { id: 'foe:half', name: '상대 체력 절반', desc: '상대 포켓몬이 모두 체력 절반으로 시작한다.', who: 'foe', good: 2, teams: (_m, foe) => each(foe, m => { m.hp = Math.ceil(calcStats(m).hp / 2); }) },
  { id: 'self:half', name: '자신 체력 절반', desc: '자신의 포켓몬이 모두 체력 절반으로 시작한다.', who: 'self', good: -2, teams: mine => each(mine, m => { m.hp = Math.ceil(calcStats(m).hp / 2); }) },
  { id: 'self:sash', name: '기합의띠', desc: '자신의 포켓몬이 모두 기합의띠를 지닌다.', who: 'self', good: 1, teams: mine => each(mine, m => { m.item = 'focussash'; }) },
  { id: 'self:passive', name: '패시브 각성', desc: '자신의 포켓몬이 모두 패시브 특성을 함께 쓴다.', who: 'self', good: 1, teams: mine => each(mine, m => { m.passive = passiveOf(m.species) ?? m.passive; }) },
  { id: 'foe:passive', name: '상대 패시브 각성', desc: '상대 포켓몬이 모두 패시브 특성을 함께 쓴다.', who: 'foe', good: -1, teams: (_m, foe) => each(foe, m => { m.passive = passiveOf(m.species) ?? m.passive; }) },
  { id: 'both:swapability', name: '특성 교환', desc: '양쪽 선두 포켓몬의 특성이 서로 바뀐다.', who: 'both', good: 0, teams: (mine, foe) => { if (mine[0] && foe[0]) [mine[0].ability, foe[0].ability] = [foe[0].ability, mine[0].ability]; } },
  // ---- rentals ----
  {
    id: 'gold:emergency', name: '긴급 교체', desc: '이번 전투에서 자신의 포켓몬 1마리가 무작위 포켓몬으로 바뀐다.', who: 'gold', good: 0,
    teams: (mine, _f, rng, level, tier) => { const i = rng.int(0, mine.length - 1); mine[i] = makeSet(rng, rng.pick(poolFor(tier)), level); },
  },
  {
    id: 'gold:shuffle', name: '팀 셔플', desc: '양쪽 팀의 포켓몬 1마리씩을 맞바꾼 채 시작한다.', who: 'gold', good: 0,
    teams: (mine, foe, rng) => { const a = rng.int(0, mine.length - 1), b = rng.int(0, foe.length - 1); [mine[a], foe[b]] = [foe[b], mine[a]]; },
  },
  { id: 'gold:mega', name: '메가진화 해금', desc: '이번 전투에서 양쪽 모두 메가진화만 쓸 수 있다.', who: 'gold', good: 0, gimmick: 'mega' },
  { id: 'gold:tera', name: '테라스탈 해금', desc: '이번 전투에서 양쪽 모두 테라스탈만 쓸 수 있다.', who: 'gold', good: 0, gimmick: 'tera' },
  { id: 'gold:dmax', name: '다이맥스 해금', desc: '이번 전투에서 양쪽 모두 다이맥스만 쓸 수 있다.', who: 'gold', good: 0, gimmick: 'dmax' },
  { id: 'gold:z', name: 'Z기술 해금', desc: '이번 전투에서 양쪽 모두 Z기술만 쓸 수 있다.', who: 'gold', good: 0, gimmick: 'z' },
  // ---- more ----
  { id: 'self:screens', name: '빛의장막+리플렉터', desc: '자신의 진영에 리플렉터와 빛의장막이 8턴 동안 펼쳐진다.', who: 'self', good: 2, battle: sideCond('p1', ['reflect', 'lightscreen'], 8) },
  { id: 'foe:screens', name: '상대 벽', desc: '상대 진영에 리플렉터와 빛의장막이 8턴 동안 펼쳐진다.', who: 'foe', good: -2, battle: sideCond('p2', ['reflect', 'lightscreen'], 8) },
  { id: 'self:tailwind', name: '순풍', desc: '자신의 진영에 순풍이 6턴 동안 분다.', who: 'self', good: 1, battle: sideCond('p1', ['tailwind'], 6) },
  { id: 'foe:tailwind', name: '상대 순풍', desc: '상대 진영에 순풍이 6턴 동안 분다.', who: 'foe', good: -1, battle: sideCond('p2', ['tailwind'], 6) },
  { id: 'foe:rocks', name: '상대 스텔스록', desc: '상대 진영에 스텔스록과 독압정이 깔린 채 시작한다.', who: 'foe', good: 1, battle: sideCond('p2', ['stealthrock', 'toxicspikes']) },
  { id: 'self:rocks', name: '자신 스텔스록', desc: '자신의 진영에 스텔스록과 독압정이 깔린 채 시작한다.', who: 'self', good: -1, battle: sideCond('p1', ['stealthrock', 'toxicspikes']) },
  { id: 'both:spikes', name: '압정 지옥', desc: '양쪽 진영에 압정이 3겹 깔린 채 시작한다.', who: 'both', good: 0, battle: sideCond('both', ['spikes', 'spikes', 'spikes']) },
  {
    id: 'self:crit', name: '급소 집중', desc: '자신의 포켓몬의 기술이 급소에 맞기 쉬워진다 (급소 랭크 +2).', who: 'self', good: 2,
    battle: b => b.onEvent('ModifyCritRatio', b.format, (r: number, src: P) => (src?.side?.id === 'p1' ? r + 2 : r)),
  },
  {
    id: 'foe:crit', name: '상대 급소 집중', desc: '상대 포켓몬의 기술이 급소에 맞기 쉬워진다 (급소 랭크 +2).', who: 'foe', good: -2,
    battle: b => b.onEvent('ModifyCritRatio', b.format, (r: number, src: P) => (src?.side?.id === 'p2' ? r + 2 : r)),
  },
  {
    id: 'both:sure', name: '필중 전장', desc: '모든 기술이 반드시 명중한다.', who: 'both', good: 0,
    battle: b => b.onEvent('Accuracy', b.format, -100, () => true),
  },
  {
    id: 'both:drain', name: '흡혈 전장', desc: '모든 포켓몬이 준 피해의 1/4만큼 HP를 회복한다.', who: 'both', good: 0,
    battle: b => b.onEvent('AfterMoveSecondarySelf', b.format, function (this: Battle, src: P, _t: P, move: { totalDamage?: number }) { if (move?.totalDamage && src.hp) this.heal(Math.ceil(move.totalDamage / 4), src, src); }),
  },
  { id: 'both:metronome', name: '손가락 흔들기 대회', desc: '양쪽 포켓몬의 기술이 모두 손가락흔들기 하나가 된다.', who: 'both', good: 0, teams: (mine, foe) => each([...mine, ...foe], m => { m.moves = [{ id: 'metronome', pp: 16, maxpp: 16 } as Mon['moves'][number]]; }) },
  { id: 'both:randability', name: '특성 셔플', desc: '양쪽 포켓몬의 특성이 무작위로 바뀐다. 무엇이 나올지는 아무도 모른다.', who: 'both', good: 0, teams: (mine, foe, rng) => each([...mine, ...foe], m => { m.ability = rng.pick(RANDOM_ABILITIES); }) },
  { id: 'self:randability', name: '특성 뽑기', desc: '자신의 포켓몬의 특성이 무작위로 바뀐다.', who: 'self', good: 0, teams: (mine, _f, rng) => each(mine, m => { m.ability = rng.pick(RANDOM_ABILITIES); }) },
  { id: 'both:itemswap', name: '도구 맞교환', desc: '같은 순번끼리 자신과 상대 포켓몬의 도구가 서로 바뀐다.', who: 'both', good: 0, teams: (mine, foe) => mine.forEach((m, i) => { if (foe[i]) [m.item, foe[i].item] = [foe[i].item, m.item]; }) },
  { id: 'self:scarf', name: '전원 구애스카프', desc: '자신의 포켓몬이 모두 구애스카프를 지닌다.', who: 'self', good: 1, teams: mine => each(mine, m => { m.item = 'choicescarf'; }) },
  { id: 'foe:ironball', name: '상대 검은철구', desc: '상대 포켓몬이 모두 검은철구를 지닌다.', who: 'foe', good: 2, teams: (_m, foe) => each(foe, m => { m.item = 'ironball'; }) },
  { id: 'both:quarter', name: '벼랑 끝 승부', desc: '모든 포켓몬이 체력 1/4로 시작한다.', who: 'both', good: 0, teams: (mine, foe) => each([...mine, ...foe], m => { m.hp = Math.ceil(calcStats(m).hp / 4); }) },
  { id: 'both:lv-', name: '꼬마 대결', desc: '이번 전투만 양쪽 포켓몬 레벨이 절반이 된다.', who: 'both', good: 0, teams: (mine, foe) => each([...mine, ...foe], m => { m.level = Math.max(5, Math.floor(m.level / 2)); fullHp(m); }) },
  { id: 'foe:onemon', name: '상대 1마리', desc: '상대는 선두 포켓몬 1마리로만 싸운다. 대신 레벨이 10 오른다.', who: 'foe', good: 1, teams: (_m, foe) => { foe.splice(1); each(foe, m => { m.level = Math.min(100, m.level + 10); fullHp(m); }); } },
  { id: 'self:shiny', name: '반짝반짝', desc: '자신의 포켓몬이 모두 색이 다른 모습이 된다. 이기면 TP 1.5배.', who: 'self', good: 1, bpMult: 1.5, teams: mine => each(mine, m => { m.shiny = true; }) },
  // ---- rewards ----
  { id: 'gold:bp2', name: 'TP 2배', desc: '이번 전투에서 이기면 TP를 2배로 받는다.', who: 'gold', good: 1, bpMult: 2 },
  { id: 'gold:gamble', name: '도박', desc: '이번 전투에서 이기면 TP를 3배로 받는다. 대신 상대의 레벨이 3 오른다.', who: 'gold', good: 0, bpMult: 3, teams: (_m, foe) => each(foe, m => { m.level = Math.min(100, m.level + 3); fullHp(m); }) },
  { id: 'gold:walkover', name: '부전승', desc: '상대가 기권했다! 싸우지 않고 승리한다.', who: 'gold', good: 2, walkover: true },
  { id: 'gold:none', name: '아무 일 없음', desc: '아무 일도 일어나지 않았다.', who: 'gold', good: 0 },
];
export const effect = (id: string) => EFFECTS.find(e => e.id === id);

/** The effects in play this battle (the Arcade Star adds a second one). */
export const activeEffects = (st: Pick<FacilityState, 'roulette'>) => [st.roulette?.result, st.roulette?.result2].map(id => (id ? effect(id) : undefined)).filter(Boolean) as RouletteEffect[];

/** Apply the roulette result to this battle's team copies; returns extra controller config. The same state gives the
 *  same teams and rules again (a resumed battle rebuilds them). */
export function rouletteBattle(st: Pick<FacilityState, 'roulette' | 'seed' | 'wins' | 'level'>, mine: Mon[], foe: Mon[]): Partial<ControllerConfig> {
  const res = activeEffects(st);
  const rng = new Rng(st.seed + st.wins * 977);
  for (const e of res) e.teams?.(mine, foe, rng, st.level, tierFor(st.wins));
  const out: Partial<ControllerConfig> = {};
  const g = res.find(e => e.gimmick)?.gimmick;
  if (g) out.gimmicks = { mega: g === 'mega', z: g === 'z', dmax: g === 'dmax', tera: g === 'tera' };
  else out.gimmicks = { mega: false, z: false, dmax: false, tera: false };
  const hooks = res.filter(e => e.battle);
  if (hooks.length) out.install = (b: Battle) => { for (const e of hooks) e.battle!(b as never, 'p1'); };
  return out;
}

/** A wheel of 12 cells. Longer streaks put more bad cells on the board, and walkovers get rare. */
export function makeBoard(rng: Rng, wins: number): string[] {
  const harsh = Math.min(1, wins / 42);
  const weight = (e: RouletteEffect) => (e.walkover ? 0.4 * (1 - harsh) + 0.05 : 1) * (e.good < 0 ? 1 + harsh * 1.5 : e.good > 0 ? 1.4 - harsh : 1);
  const out: string[] = [];
  while (out.length < 12) {
    const e = rng.weighted(EFFECTS.filter(x => !out.includes(x.id)).map(x => [x, weight(x)] as [RouletteEffect, number]));
    out.push(e.id);
  }
  return out;
}
/** Spin speed (cells per second) grows with the streak. */
export const spinSpeed = (wins: number) => 9 + Math.min(16, wins * 0.5);
