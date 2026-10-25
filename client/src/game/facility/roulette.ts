// Battle Roulette (Platinum / HGSS Battle Arcade, with rentals): before each battle a roulette
// picks one effect. Effects change the field, one side's Pokemon, the rental teams, or the rewards.
import type { Battle, Pokemon as P } from '@pkmn/sim';
import type { Mon } from '../types';
import { Rng } from '../rng';
import { calcStats } from '../mon';
import { passiveOf } from '../passives';
import { makeSet, poolFor } from './sets';
import type { FacilityLevel } from './rules';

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
    let done = false;
    b.onEvent('SwitchIn', b.format, -20, function (this: Battle, p: P) {
      if (done) return;
      done = true;
      if (kind === 'weather') { this.field.setWeather(id, p); if (this.field.weatherState) this.field.weatherState.duration = 0; }
      else if (kind === 'terrain') { this.field.setTerrain(id, p); if (this.field.terrainState) this.field.terrainState.duration = 0; }
      else { this.field.addPseudoWeather(id, p); const st = this.field.pseudoWeather[id] as { duration?: number } | undefined; if (st) st.duration = 0; }
    });
  };
}
/** Stat stages each Pokemon of one side gets when it first comes in. */
function boostsOnEntry(who: 'p1' | 'p2' | 'both', boosts: Record<string, number>): RouletteEffect['battle'] {
  return b => {
    const seen = new Set<P>();
    b.onEvent('SwitchIn', b.format, -15, function (this: Battle, p: P) {
      if (seen.has(p) || (who !== 'both' && p.side.id !== who)) return;
      seen.add(p);
      this.boost(boosts as never, p, p);
    });
  };
}
const status = (who: 'self' | 'foe', st: string, ko: string): RouletteEffect => ({
  id: `${who}:${st}`, name: `${who === 'self' ? '자신' : '상대'} ${ko}`, desc: `${who === 'self' ? '자신의' : '상대의'} 포켓몬이 모두 ${ko} 상태로 시작한다.`, who, good: who === 'self' ? -2 : 2,
  teams: (mine, foe) => each(side(who, mine, foe), m => { m.status = st; }),
});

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
  // ---- rewards ----
  { id: 'gold:bp2', name: 'BP 2배', desc: '이번 전투에서 이기면 BP를 2배로 받는다.', who: 'gold', good: 1, bpMult: 2 },
  { id: 'gold:gamble', name: '도박', desc: '이번 전투에서 이기면 BP를 3배로 받는다. 대신 상대의 레벨이 3 오른다.', who: 'gold', good: 0, bpMult: 3, teams: (_m, foe) => each(foe, m => { m.level = Math.min(100, m.level + 3); fullHp(m); }) },
  { id: 'gold:walkover', name: '부전승', desc: '상대가 기권했다! 싸우지 않고 승리한다.', who: 'gold', good: 2, walkover: true },
  { id: 'gold:none', name: '아무 일 없음', desc: '아무 일도 일어나지 않았다.', who: 'gold', good: 0 },
];
export const effect = (id: string) => EFFECTS.find(e => e.id === id);

/** A board of 16 cells. Longer streaks put more bad cells on the board, and walkovers get rare. */
export function makeBoard(rng: Rng, wins: number): string[] {
  const harsh = Math.min(1, wins / 42);
  const weight = (e: RouletteEffect) => (e.walkover ? 0.4 * (1 - harsh) + 0.05 : 1) * (e.good < 0 ? 1 + harsh * 1.5 : e.good > 0 ? 1.4 - harsh : 1);
  const out: string[] = [];
  while (out.length < 16) {
    const e = rng.weighted(EFFECTS.filter(x => !out.includes(x.id)).map(x => [x, weight(x)] as [RouletteEffect, number]));
    out.push(e.id);
  }
  return out;
}
/** Spin speed (cells per second) grows with the streak. */
export const spinSpeed = (wins: number) => 9 + Math.min(16, wins * 0.5);
