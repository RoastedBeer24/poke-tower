// 포켓몬 레이스의 기술 (owner's call, 2026-12: what decides a race = base stats, the ability and the race-like moves a Pokemon
// can really learn). Each runner brings up to three of these; whether one goes off is up to its wits (raceSim.ts `skillOdds`).
// Data only. `on` = when it is used, `v` = % of speed for `s` seconds, `tank` = stamina won (parts of the tank), `foe` = what
// it does to rivals, `ok` = the races it is any use in (the others never bring it), `w` = how readily it is brought along
// (moves nearly everyone can learn: less).
import type { Ctx } from './raceTrack';

/** start: the first sixth · mid · late: the last third · hill: on a climb · tired: tank under 45% · back / front: in that half
 *  (from a quarter on) · hurdle: at the logs · calm: when it is about to run wild. */
export type When = 'start' | 'mid' | 'late' | 'hill' | 'tired' | 'back' | 'front' | 'hurdle' | 'calm';
export const WHEN_KO: Record<When, string> = { start: '출발', mid: '중반', late: '막판', hill: '오르막', tired: '지쳤을 때', back: '뒤처졌을 때', front: '앞설 때', hurdle: '장애물', calm: '흥분할 때' };
export interface RaceSkill {
  on: When; text: string; v?: number; s?: number; tank?: number; w?: number; ok?: (c: Ctx) => boolean;
  /** rivals slowed by v % for s seconds, or driven wild (`wild`): the leader, those ahead, those behind, all */
  foe?: { who: 'lead' | 'ahead' | 'behind' | 'all'; v?: number; s?: number; wild?: boolean };
  /** metres gained at once (순간이동) */ leap?: number;
  /** seconds lost while using it (잠자기) */ stop?: number;
  /** runs wild itself afterwards (역린...) */ wild?: boolean;
  /** slower Pokemon gain more (트릭룸) */ slow?: boolean;
  /** pays no attention to the ground, climbs and logs while it lasts */ air?: boolean;
}
const wet = (c: Ctx) => c.weather === 'rain' || c.surface === 'water' || c.surface === 'mud';
const on = (...s: string[]) => (c: Ctx) => s.includes(c.surface);
const hilly = (c: Ctx) => c.hilly, hurdle = (c: Ctx) => c.hurdle, sunny = (c: Ctx) => c.weather === 'clear';
const START = '총알처럼 튀어나간다', RUSH = '몸을 던져 막판을 달리지만 힘이 많이 든다';
export const RACE_SKILLS: Record<string, RaceSkill> = {
  // the start
  quickattack: { on: 'start', text: START, v: 6, s: 6 }, machpunch: { on: 'start', text: START, v: 6, s: 6 }, bulletpunch: { on: 'start', text: START, v: 6, s: 6 },
  accelerock: { on: 'start', text: START, v: 7, s: 7 }, jetpunch: { on: 'start', text: START, v: 7, s: 7 },
  aquajet: { on: 'start', text: '젖은 주로에서 물살처럼 튀어나간다', v: 7, s: 7, ok: wet }, grassyglide: { on: 'start', text: '잔디 위를 미끄러지듯 튀어나간다', v: 6, s: 7, w: 0.6, ok: on('grass') },
  suckerpunch: { on: 'start', text: '남들보다 한발 먼저 움직인다', v: 5, s: 6, w: 0.7 }, fakeout: { on: 'start', text: '손뼉을 쳐 모두를 움찔하게 한다', foe: { who: 'all', v: 3, s: 4 } },
  feint: { on: 'start', text: '속임 동작으로 앞의 포켓몬을 늦춘다', foe: { who: 'ahead', v: 3.2, s: 5 } },
  // the middle
  agility: { on: 'mid', text: '몸의 힘을 빼고 오래 가속한다', v: 4.5, s: 11 }, rockpolish: { on: 'mid', text: '몸을 갈고닦아 오래 가속한다', v: 4.5, s: 11 }, shiftgear: { on: 'mid', text: '기어를 바꿔 힘껏 가속한다', v: 5.5, s: 11 },
  dragondance: { on: 'mid', text: '격렬한 춤으로 기세를 올린다', v: 4.5, s: 10 }, quiverdance: { on: 'mid', text: '아름다운 춤으로 몸이 가벼워진다', v: 5, s: 11 },
  flamecharge: { on: 'mid', text: '불꽃을 두르고 속도를 붙인다', v: 4.5, s: 9 }, trailblaze: { on: 'mid', text: '풀숲을 헤치며 속도를 붙인다', v: 4.5, s: 9, w: 0.4, ok: on('grass', 'mud') },
  tailwind: { on: 'mid', text: '순풍을 타고 길게 달린다', v: 3, s: 17 }, rapidspin: { on: 'mid', text: '빙글 돌며 속도를 붙인다', v: 4.5, s: 9 }, icespinner: { on: 'mid', text: '눈과 얼음 위를 돌며 나아간다', v: 5, s: 9, ok: on('snow') },
  rollout: { on: 'mid', text: '구를수록 빨라진다', v: 4, s: 10, w: 0.5 }, steelroller: { on: 'mid', text: '철판 위를 굴러간다', v: 5, s: 10, ok: on('metal') }, spinout: { on: 'mid', text: '바퀴를 헛돌리듯 튀어나간다', v: 7, s: 7 },
  magnetrise: { on: 'mid', text: '떠올라서 땅과 언덕을 타지 않는다', v: 2.5, s: 16, air: true, w: 0.7 }, electricterrain: { on: 'mid', text: '철판에 전기를 흘려 힘을 얻는다', v: 4.5, s: 12, ok: on('metal') }, grassyterrain: { on: 'mid', text: '무성한 잔디에서 기운을 얻는다', tank: 0.05, ok: on('grass'), w: 0.7 },
  teleport: { on: 'mid', text: '순식간에 앞쪽으로 옮겨 간다', v: 3, s: 4, leap: 7, w: 1.5 }, dig: { on: 'mid', text: '땅속으로 지름길을 판다', v: 5, s: 9, w: 0.4, ok: on('sand', 'ash', 'snow', 'mud') },
  surf: { on: 'mid', text: '파도를 타고 나아간다', v: 5, s: 11, ok: on('water') }, dive: { on: 'mid', text: '깊이 잠겨 물살을 가른다', v: 4.5, s: 11, w: 0.8, ok: on('water') }, flipturn: { on: 'back', text: '몸을 뒤집어 단숨에 치고 나간다', v: 5, s: 8, ok: wet },
  trickroom: { on: 'mid', text: '느린 포켓몬일수록 빨라지는 공간을 만든다', v: 5, s: 11, slow: true }, swift: { on: 'mid', text: '별빛처럼 가볍게 속도를 붙인다', v: 3.5, s: 9, w: 0.25 },
  // from behind
  uturn: { on: 'back', text: '몸을 돌려 무리를 빠져나간다', v: 4.5, s: 9, w: 0.6 }, voltswitch: { on: 'back', text: '전기처럼 자리를 바꾼다', v: 4.5, s: 9 }, acrobatics: { on: 'back', text: '가볍게 무리 위를 넘어간다', v: 5, s: 8, w: 0.7 },
  reversal: { on: 'back', text: '몰릴수록 힘을 낸다', v: 5, s: 8, w: 0.5 }, flail: { on: 'back', text: '바둥거리며 쫓아간다', v: 5, s: 8, w: 0.6 }, icywind: { on: 'back', text: '찬바람으로 앞의 포켓몬을 늦춘다', foe: { who: 'ahead', v: 3, s: 7 }, w: 0.4 },
  electroweb: { on: 'back', text: '전기 그물로 앞의 포켓몬을 붙잡는다', foe: { who: 'ahead', v: 3, s: 7 }, w: 0.7 }, scaryface: { on: 'back', text: '무서운 얼굴로 선두를 얼어붙게 한다', foe: { who: 'lead', v: 6, s: 8 }, w: 0.5 },
  mudshot: { on: 'back', text: '진흙을 뿌려 앞의 포켓몬을 늦춘다', foe: { who: 'ahead', v: 3.2, s: 7 }, ok: on('mud', 'sand') }, stringshot: { on: 'back', text: '실로 선두의 발을 묶는다', foe: { who: 'lead', v: 6.5, s: 8 } },
  confuseray: { on: 'back', text: '이상한 빛으로 선두를 흥분하게 한다', foe: { who: 'lead', wild: true }, w: 0.7 }, taunt: { on: 'back', text: '앞의 포켓몬을 도발해 흥분하게 한다', foe: { who: 'lead', wild: true }, w: 0.4 },
  // while in front
  stickyweb: { on: 'front', text: '끈적한 그물을 깔아 뒤를 늦춘다', foe: { who: 'behind', v: 2.8, s: 7 }, w: 1.5 }, smokescreen: { on: 'front', text: '연막으로 뒤를 가린다', foe: { who: 'behind', v: 2.7, s: 7 } },
  sandattack: { on: 'front', text: '모래를 차올려 뒤를 늦춘다', foe: { who: 'behind', v: 3, s: 7 }, ok: on('sand', 'ash') }, bulldoze: { on: 'front', text: '땅을 울려 뒤를 비틀거리게 한다', foe: { who: 'behind', v: 2.7, s: 7 }, w: 0.35, ok: c => c.surface !== 'water' }, roar: { on: 'front', text: '울부짖어 뒤쫓는 포켓몬을 주춤하게 한다', foe: { who: 'behind', v: 2.8, s: 6 }, w: 0.4 },
  // the finish
  extremespeed: { on: 'late', text: '눈에 보이지 않는 속도로 막판을 가른다', v: 10, s: 9, w: 2 }, takedown: { on: 'late', text: RUSH, v: 5.5, s: 8, tank: -0.02, w: 0.2 }, doubleedge: { on: 'late', text: RUSH, v: 6, s: 8, tank: -0.03, w: 0.2 },
  bravebird: { on: 'late', text: RUSH, v: 6.5, s: 8, tank: -0.03 }, flareblitz: { on: 'late', text: RUSH, v: 6.5, s: 8, tank: -0.03 }, wildcharge: { on: 'late', text: RUSH, v: 6, s: 8, tank: -0.02, w: 0.7 }, volttackle: { on: 'late', text: RUSH, v: 7, s: 8, tank: -0.03, w: 2 },
  wavecrash: { on: 'late', text: RUSH, v: 6.5, s: 8, tank: -0.03, ok: wet }, headsmash: { on: 'late', text: RUSH, v: 7, s: 8, tank: -0.04 }, dragonrush: { on: 'late', text: '용처럼 거칠게 몰아친다', v: 6, s: 7 }, headlongrush: { on: 'late', text: RUSH, v: 6.5, s: 8, tank: -0.03, w: 1.5 },
  outrage: { on: 'late', text: '날뛰며 내달리다 제풀에 흥분한다', v: 7.5, s: 9, wild: true, w: 0.6 }, thrash: { on: 'late', text: '날뛰며 내달리다 제풀에 흥분한다', v: 7, s: 9, wild: true, w: 0.7 }, petaldance: { on: 'late', text: '춤추듯 내달리다 제풀에 흥분한다', v: 7, s: 9, wild: true }, ragingfury: { on: 'late', text: '불꽃처럼 날뛰며 내달린다', v: 7.5, s: 9, wild: true, w: 1.5 },
  focusenergy: { on: 'late', text: '기를 모아 결정적인 순간에 쓴다', v: 5, s: 8, w: 0.7 }, workup: { on: 'late', text: '스스로를 북돋운다', v: 4.5, s: 8, w: 0.3 }, closecombat: { on: 'late', text: '방어를 버리고 파고든다', v: 5.5, s: 8, tank: -0.02, w: 0.6 }, powertrip: { on: 'front', text: '앞서 있는 기세로 더 달린다', v: 4.5, s: 9 },
  electrodrift: { on: 'late', text: '전광 같은 속도로 막판을 가른다', v: 8, s: 8, w: 2 }, collisioncourse: { on: 'late', text: '맹렬하게 막판을 가른다', v: 8, s: 8, w: 2 }, zingzap: { on: 'late', text: '찌릿찌릿하게 몰아친다', v: 6, s: 8, w: 1.5 },
  // climbs
  strength: { on: 'hill', text: '괴력으로 언덕을 밀고 오른다', v: 5, s: 9, w: 0.5, ok: hilly }, highhorsepower: { on: 'hill', text: '10만 마력으로 언덕을 넘는다', v: 6, s: 9, ok: hilly }, superpower: { on: 'hill', text: '있는 힘을 다해 언덕을 넘는다', v: 6.5, s: 9, tank: -0.02, w: 0.7, ok: hilly }, bulkup: { on: 'hill', text: '근육을 부풀려 언덕을 넘는다', v: 5, s: 10, w: 0.7, ok: hilly }, waterfall: { on: 'hill', text: '물살을 거슬러 오른다', v: 6, s: 9, ok: c => c.hilly && (c.surface === 'water' || c.weather === 'rain') },
  // logs
  bounce: { on: 'hurdle', text: '높이 뛰어 통나무를 넘고 앞으로 나간다', v: 4, s: 5, air: true, w: 2, ok: hurdle }, fly: { on: 'hurdle', text: '날아서 통나무를 넘는다', v: 3.5, s: 6, air: true, w: 2, ok: hurdle }, highjumpkick: { on: 'hurdle', text: '힘껏 뛰어올라 통나무를 넘는다', v: 5, s: 5, air: true, w: 2, ok: hurdle }, doublekick: { on: 'hurdle', text: '통나무를 차고 나간다', v: 4, s: 5, air: true, ok: hurdle }, detect: { on: 'hurdle', text: '통나무를 미리 보고 피한다', v: 2, s: 6, air: true, w: 1.5, ok: hurdle }, skyattack: { on: 'late', text: '하늘 높이 날아 내리꽂힌다', v: 6, s: 7 },
  // breath
  recover: { on: 'tired', text: '지친 몸을 되돌린다', tank: 0.07, w: 1.3 }, roost: { on: 'tired', text: '날개를 쉬며 달린다', tank: 0.065 }, slackoff: { on: 'tired', text: '슬쩍 게으름을 피우며 쉰다', tank: 0.07, w: 1.3 }, softboiled: { on: 'tired', text: '알로 기운을 되찾는다', tank: 0.07, w: 1.5 }, milkdrink: { on: 'tired', text: '우유로 기운을 되찾는다', tank: 0.07, w: 1.5 },
  synthesis: { on: 'tired', text: '햇빛으로 기운을 되찾는다', tank: 0.07, ok: sunny }, morningsun: { on: 'tired', text: '햇빛으로 기운을 되찾는다', tank: 0.075, ok: sunny }, moonlight: { on: 'tired', text: '빛을 받아 기운을 되찾는다', tank: 0.06 }, shoreup: { on: 'tired', text: '모래를 모아 기운을 되찾는다', tank: 0.08, ok: on('sand') },
  aquaring: { on: 'tired', text: '물의 고리를 둘러 기운을 되찾는다', tank: 0.06, ok: wet }, wish: { on: 'tired', text: '희망사항이 이루어져 기운을 되찾는다', tank: 0.06 }, lifedew: { on: 'tired', text: '생명의물방울로 기운을 되찾는다', tank: 0.055 }, rest: { on: 'tired', text: '잠깐 잠들어 크게 회복한다', tank: 0.16, stop: 0.5, w: 0.12 },
  endure: { on: 'tired', text: '이를 악물고 버틴다', v: 4, s: 8, w: 0.12 }, facade: { on: 'tired', text: '지칠수록 객기를 부린다', v: 4.5, s: 8, w: 0.12 },
  // a cool head
  calmmind: { on: 'calm', text: '마음을 가라앉혀 폭주를 막고 힘을 아낀다', tank: 0.045, w: 0.7 }, amnesia: { on: 'calm', text: '모두 잊고 폭주를 막는다', tank: 0.045, w: 0.8 },
};
export const skillUse = (id: string) => { const k = RACE_SKILLS[id]!; return `${WHEN_KO[k.on]} · ${k.text}`; };
