// 전선: 특성 = 재능. What a real ability does on this field, as numbers the engine reads by name (subs.ts `K`).
import { koAbility } from '../../dex';
import type { K } from './subs';

export interface Talent { k: K; text: string }
const t = (k: K, text: string): Talent => ({ k, text });
export const TALENTS: Record<string, Talent> = {
  intimidate: t({ fear: 0.15 }, '범위 안에 있는 적의 공격 -15%'),
  sturdy: t({ sturdy: 1 }, '쓰러질 타격을 한 번 HP 1로 버팀'),
  roughskin: t({ thorns: 0.35 }, '자신을 가까이서 때린 적에게 공격력의 35% 피해'),
  ironbarbs: t({ thorns: 0.35 }, '자신을 가까이서 때린 적에게 공격력의 35% 피해'),
  speedboost: t({ haste: 1 }, '놓여 있는 동안 3초마다 공격 속도 +3% (최대 +30%)'),
  technician: t({ tech: 0.25 }, '기술2의 위력 +25%'),
  guts: t({ guts: 0.3 }, '상태 이상 수치가 쌓여 있으면 공격 +30%'),
  overgrow: t({ lowAtk: 0.3 }, 'HP가 절반 아래면 공격 +30%'), blaze: t({ lowAtk: 0.3 }, 'HP가 절반 아래면 공격 +30%'), torrent: t({ lowAtk: 0.3 }, 'HP가 절반 아래면 공격 +30%'), swarm: t({ lowAtk: 0.3 }, 'HP가 절반 아래면 공격 +30%'),
  static: t({ backPar: 130 }, '자신을 가까이서 때린 적에게 마비 수치 +130'), flamebody: t({ backBrn: 130 }, '자신을 가까이서 때린 적에게 화상 수치 +130'), poisonpoint: t({ backPsn: 130 }, '자신을 가까이서 때린 적에게 독 수치 +130'), effectspore: t({ backPsn: 90, backPar: 60 }, '자신을 가까이서 때린 적에게 독 · 마비 수치'),
  regenerator: t({ regen: 0.012 }, '초당 HP 1.2% 회복'), naturalcure: t({ shed: 80 }, '자신에게 쌓인 상태 이상 수치가 빨리 빠짐'), shedskin: t({ shed: 80 }, '자신에게 쌓인 상태 이상 수치가 빨리 빠짐'),
  pressure: t({ drag: 0.18 }, '자신이 막은 적의 공격 속도 -18%'), levitate: t({ float: 1 }, '바닥 장치의 영향을 받지 않고, 땅 타입 공격을 덜 받음'),
  hugepower: t({ atk: 0.2 }, '공격 +20%'), purepower: t({ atk: 0.2 }, '공격 +20%'), thickfat: t({ fat: 0.3 }, '불꽃 · 얼음 타입 공격의 피해 -30%'), serenegrace: t({ grace: 0.5 }, '상태 이상 수치와 기술의 덤 효과 +50%'),
  sniper: t({ crit: 0.15 }, '급소 확률 15% (급소는 150%)'), superluck: t({ crit: 0.15 }, '급소 확률 15% (급소는 150%)'), adaptability: t({ stab: 0.15 }, '자기 타입 기술의 위력 +15%'),
  innerfocus: t({ firm: 1 }, '멈춤 효과를 받지 않음'), owntempo: t({ firm: 1 }, '멈춤 효과를 받지 않음'), oblivious: t({ firm: 1 }, '멈춤 효과를 받지 않음'),
  swiftswim: t({ aspd: 0.1 }, '공격 속도 +10%'), chlorophyll: t({ aspd: 0.1 }, '공격 속도 +10%'), sandrush: t({ aspd: 0.1 }, '공격 속도 +10%'), unburden: t({ aspd: 0.1 }, '공격 속도 +10%'), quickfeet: t({ aspd: 0.1 }, '공격 속도 +10%'),
  moxie: t({ moxie: 0.06 }, '적을 쓰러뜨릴 때마다 공격 +6% (최대 +30%)'), multiscale: t({ fullDr: 0.3 }, 'HP가 가득일 때 받는 피해 -30%'), magicguard: t({ magic: 1 }, '상태 이상이 터져도 피해를 받지 않음'),
  pickup: t({ killCost: 0.34 }, '적을 셋 쓰러뜨릴 때마다 배치 코스트 +1'), healer: t({ mend: 60 }, '범위 안 아군의 상태 이상 수치를 조금씩 덜어 줌'), friendguard: t({ cover: 0.1 }, '범위 안의 아군이 받는 피해 -10%'),
  ironfist: t({ f_punch: 0.2 }, '주먹 기술의 위력 +20%'), strongjaw: t({ f_bite: 0.2 }, '무는 기술의 위력 +20%'), megalauncher: t({ f_pulse: 0.3 }, '파동 기술의 위력 +30%'), toughclaws: t({ f_contact: 0.15 }, '접촉 기술의 위력 +15%'), sharpness: t({ f_slicing: 0.2 }, '베는 기술의 위력 +20%'), punkrock: t({ f_sound: 0.2 }, '소리 기술의 위력 +20%'),
  sheerforce: t({ skillK: 0.2 }, '기술2 · 기술4의 위력 +20%'), moldbreaker: t({ pierce: 0.3 }, '적의 방어를 30% 무시'), stamina: t({ stamina: 1 }, '맞을 때마다 방어 +4% (최대 +40%)'),
  prankster: t({ sp3: 0.3 }, '기술3의 게이지가 30% 빨리 참'), shellarmor: t({ dr: 0.08 }, '받는 피해 -8%'), battlearmor: t({ dr: 0.08 }, '받는 피해 -8%'), filter: t({ dr: 0.1 }, '받는 피해 -10%'), solidrock: t({ dr: 0.1 }, '받는 피해 -10%'),
  waterabsorb: t({ ab_Water: 1 }, '물 타입 공격을 받으면 피해 대신 회복'), voltabsorb: t({ ab_Electric: 1 }, '전기 타입 공격을 받으면 피해 대신 회복'), flashfire: t({ ab_Fire: 1 }, '불꽃 타입 공격을 받으면 피해 대신 회복'), lightningrod: t({ ab_Electric: 1 }, '전기 타입 공격을 받으면 피해 대신 회복'),
  marvelscale: t({ marvel: 0.3 }, '상태 이상 수치가 쌓여 있으면 방어 +30%'), hustle: t({ atk: 0.2, miss: 0.1 }, '공격 +20%, 대신 10%는 빗나감'), skilllink: t({ link: 1 }, '여러 번 때리는 기술이 한 번 더 때림'),
  keeneye: t({ seer: 1 }, '숨은 적도 노릴 수 있음'), frisk: t({ seer: 1 }, '숨은 적도 노릴 수 있음'), arenatrap: t({ snare: 0.15 }, '범위 안에 있는 적의 이동 속도 -15%'), shadowtag: t({ snare: 0.15 }, '범위 안에 있는 적의 이동 속도 -15%'),
  synchronize: t({ sync: 1 }, '자신에게 쌓이는 상태 이상 수치를 때린 적에게도 쌓음'), plus: t({ cheer: 0.15 }, '범위 안에 있는 아군의 기술 게이지가 15% 빨리 참'), minus: t({ cheer: 0.15 }, '범위 안에 있는 아군의 기술 게이지가 15% 빨리 참'),
  cutecharm: t({ charm: 0.12 }, '자신을 가까이서 때린 적이 12% 확률로 잠깐 멈춤'), stench: t({ flinch: 0.1 }, '평타가 10% 확률로 적을 잠깐 멈춤'), poisontouch: t({ ailHit: 60 }, '평타가 독 수치를 쌓음'),
  rockhead: t({ noRecoil: 1 }, '기술의 반동을 받지 않음'), reckless: t({ skillK: 0.15 }, '기술2 · 기술4의 위력 +15%'), sandveil: t({ dodge: 0.12 }, '12% 확률로 공격을 피함'), snowcloak: t({ dodge: 0.12 }, '12% 확률로 공격을 피함'),
  clearbody: t({ clear: 1 }, '능력이 깎이지 않음'), whitesmoke: t({ clear: 1 }, '능력이 깎이지 않음'), hypercutter: t({ clear: 1 }, '능력이 깎이지 않음'), bigpecks: t({ clear: 1 }, '능력이 깎이지 않음'),
  cursedbody: t({ curse: 0.15 }, '자신을 때린 적의 공격이 15% 확률로 잠시 깎임'), mummy: t({ curse: 0.15 }, '자신을 때린 적의 공격이 15% 확률로 잠시 깎임'), analytic: t({ lateK: 0.2 }, '느리게 때리는 만큼 강함: 평타 +20%'), download: t({ atk: 0.1 }, '공격 +10%'),
  rivalry: t({ atk: 0.1 }, '공격 +10%'), flowerveil: t({ cover: 0.1 }, '범위 안의 아군이 받는 피해 -10%'), sweetveil: t({ mend: 60 }, '범위 안 아군의 상태 이상 수치를 조금씩 덜어 줌'), aromaveil: t({ mend: 60 }, '범위 안 아군의 상태 이상 수치를 조금씩 덜어 줌'),
  magicbounce: t({ magic: 1 }, '상태 이상이 터져도 피해를 받지 않음'), telepathy: t({ cheer: 0.1 }, '범위 안에 있는 아군의 기술 게이지가 10% 빨리 참'), compoundeyes: t({ grace: 0.3 }, '상태 이상 수치와 기술의 덤 효과 +30%'), tintedlens: t({ lens: 1 }, '효과가 별로인 타입에게도 피해가 줄지 않음'),
  steadfast: t({ firm: 1 }, '멈춤 효과를 받지 않음'), justified: t({ moxie: 0.06 }, '적을 쓰러뜨릴 때마다 공격 +6% (최대 +30%)'), defiant: t({ guts: 0.3 }, '상태 이상 수치가 쌓여 있으면 공격 +30%'), icebody: t({ regen: 0.008 }, '초당 HP 0.8% 회복'), raindish: t({ regen: 0.008 }, '초당 HP 0.8% 회복'), poisonheal: t({ regen: 0.012 }, '초당 HP 1.2% 회복'),
  drought: t({ inspire: 0.06 }, '범위 안에 있는 아군의 공격과 방어 +6%'), drizzle: t({ cheer: 0.12 }, '범위 안에 있는 아군의 기술 게이지가 12% 빨리 참'), sandstream: t({ snare: 0.12 }, '범위 안에 있는 적의 이동 속도 -12%'), snowwarning: t({ snare: 0.12 }, '범위 안에 있는 적의 이동 속도 -12%'),
  noguard: t({ atk: 0.15, dr: -0.1 }, '공격 +15%, 대신 받는 피해 +10%'), scrappy: t({ lens: 1 }, '효과가 별로인 타입에게도 피해가 줄지 않음'), vitalspirit: t({ firm: 1 }, '멈춤 효과를 받지 않음'), insomnia: t({ firm: 1 }, '멈춤 효과를 받지 않음'),
  earlybird: t({ sp3: 0.2 }, '기술3의 게이지가 20% 빨리 참'), truant: t({ atk: 0.35, aspd: -0.25 }, '공격 +35%, 대신 공격 속도 -25%'), contrary: t({ contrary: 1 }, '기술로 자신의 능력이 깎이면 오히려 오름'), bulletproof: t({ dr: 0.1 }, '받는 피해 -10%'), overcoat: t({ magic: 1 }, '상태 이상이 터져도 피해를 받지 않음'),
  dancer: t({ sp3: 0.3 }, '기술3의 게이지가 30% 빨리 참'), stancechange: t({ skillK: 0.2 }, '기술의 위력 +20%'), triage: t({ aspd: 0.12 }, '회복 속도 +12%'), disguise: t({ sturdy: 1 }, '쓰러질 타격을 탈이 한 번 대신 맞아 줌'),
  protean: t({ lens: 1 }, '효과가 별로인 타입에게도 피해가 줄지 않음'), illusion: t({ dodge: 0.15 }, '받는 공격의 15%를 피함'), emergencyexit: t({ refund: 1 }, '철수하면 낸 배치 코스트를 많이 돌려받음(첫 번째 전부, 두 번째 3분의 2)'),
  steelworker: t({ skillK: 0.15 }, '기술의 위력 +15%'), receiver: t({ moxie: 0.06 }, '적을 쓰러뜨릴 때마다 공격 +6% (최대 +30%)'), gulpmissile: t({ flinch: 0.15 }, '공격이 15% 확률로 적을 잠깐 멈춤'), limber: t({ firm: 1 }, '멈춤 효과를 받지 않음'),
};
export const talentOf = (ability: string): Talent | undefined => TALENTS[ability];
export const talentName = (ability: string) => koAbility(ability);
