// 포켓몬 레이스: the tracks, the kinds of race and what abilities do in a race (data; the run itself is raceSim.ts).
import type { Rng } from '../rng';

export type Surface = 'grass' | 'sand' | 'ash' | 'snow' | 'mud' | 'stone' | 'water' | 'metal';
export const SURFACE_KO: Record<Surface, string> = { grass: '잔디', sand: '모래', ash: '화산재', snow: '눈', mud: '진흙', stone: '돌바닥', water: '물속', metal: '철판' };
/** Types at home on a surface, and ones it slows down. */
export const APT: Record<Surface, { good: string[]; bad: string[] }> = {
  grass: { good: ['Grass', 'Bug', 'Normal', 'Fairy'], bad: ['Rock', 'Steel'] },
  sand: { good: ['Ground', 'Rock', 'Steel'], bad: ['Electric', 'Fairy', 'Ice'] },
  ash: { good: ['Fire', 'Rock', 'Dragon'], bad: ['Ice', 'Grass', 'Bug'] },
  snow: { good: ['Ice', 'Water'], bad: ['Dragon', 'Ground', 'Fire'] },
  mud: { good: ['Poison', 'Water', 'Ground'], bad: ['Fire', 'Steel', 'Electric'] },
  stone: { good: ['Fighting', 'Psychic', 'Ghost'], bad: ['Water', 'Grass'] },
  water: { good: ['Water', 'Dragon'], bad: ['Fire', 'Rock', 'Ground', 'Electric'] },
  metal: { good: ['Electric', 'Steel'], bad: ['Water', 'Flying', 'Grass'] },
};
export type Weather = 'clear' | 'cloud' | 'rain' | 'snow' | 'sand' | 'fog' | 'none';
export const WEATHER_KO: Record<Weather, string> = { clear: '맑음', cloud: '흐림', rain: '비', snow: '눈', sand: '모래바람', fog: '안개', none: '실내' };
export const WEATHER_ICON: Record<Weather, string> = { clear: '☀️', cloud: '☁️', rain: '🌧️', snow: '❄️', sand: '🌪️', fog: '🌫️', none: '🏛️' };
/** hills: [from, to, grade] as parts of the race (grade + = up); turn: how much of the race is corners. */
export interface Course { id: string; name: string; arena: string; surface: Surface; dists: number[]; hills: [number, number, number][]; turn: number; lap: number; wx: [Weather, number][]; note: string }
export const COURSES: Course[] = [
  { id: 'plaza', name: '타워 광장 경주장', arena: 'plains', surface: 'grass', dists: [1200, 1600, 2000, 2400], hills: [], turn: 0.35, lap: 1600, wx: [['clear', 5], ['cloud', 4], ['rain', 3]], note: '평탄하고 마지막 직선이 길다' },
  { id: 'flower', name: '꽃밭 언덕 경주장', arena: 'tall_grass', surface: 'grass', dists: [1800, 2400, 3200], hills: [[0.3, 0.45, 1], [0.45, 0.6, -1], [0.82, 0.92, 1]], turn: 0.35, lap: 1800, wx: [['clear', 6], ['cloud', 3], ['rain', 2], ['fog', 1]], note: '언덕을 넘는 장거리 경주장' },
  { id: 'beach', name: '물빛 해변 경주장', arena: 'beach', surface: 'sand', dists: [1000, 1400, 1800], hills: [], turn: 0.25, lap: 1400, wx: [['clear', 6], ['cloud', 3], ['rain', 3]], note: '짧고 곧은 모래사장' },
  { id: 'desert', name: '모래바람 사막 경주장', arena: 'desert', surface: 'sand', dists: [1200, 1800, 2600], hills: [[0.5, 0.65, 1]], turn: 0.3, lap: 1600, wx: [['clear', 5], ['sand', 5]], note: '모래 언덕이 하나, 모래바람이 잦다' },
  { id: 'volcano', name: '불꽃산 경주장', arena: 'volcano', surface: 'ash', dists: [1400, 2000, 2800], hills: [[0.2, 0.4, 1], [0.6, 0.7, -1], [0.75, 0.9, 1.4]], turn: 0.4, lap: 1600, wx: [['clear', 6], ['cloud', 4]], note: '오르막이 가파르다. 파워가 중요' },
  { id: 'snow', name: '은빛 설원 경주장', arena: 'snowy_forest', surface: 'snow', dists: [1200, 1600, 2200], hills: [[0.4, 0.5, -1]], turn: 0.35, lap: 1500, wx: [['snow', 6], ['clear', 3], ['cloud', 2]], note: '눈이 자주 내린다' },
  { id: 'swamp', name: '안개 늪지 경주장', arena: 'swamp', surface: 'mud', dists: [1000, 1600, 2400], hills: [], turn: 0.4, lap: 1400, wx: [['fog', 4], ['rain', 5], ['cloud', 2]], note: '발이 빠지는 진흙. 파워와 스태미나가 필요' },
  { id: 'ruins', name: '고대 유적 경주장', arena: 'ruins', surface: 'stone', dists: [1200, 1800], hills: [], turn: 0.55, lap: 1000, wx: [['none', 1]], note: '모퉁이가 많아 가속력이 중요' },
  { id: 'sea', name: '해저 경주장', arena: 'seabed', surface: 'water', dists: [1200, 2000], hills: [[0.35, 0.5, 1], [0.6, 0.75, -1]], turn: 0.3, lap: 1600, wx: [['none', 1]], note: '해류를 거스르고 타며 달린다' },
  { id: 'plant', name: '뉴보라 발전소 경주장', arena: 'power_plant', surface: 'metal', dists: [1000, 1400], hills: [], turn: 0.5, lap: 900, wx: [['none', 1]], note: '실내 단거리. 출발이 승부를 가른다' },
];
export const distKind = (d: number) => (d <= 1400 ? '단거리' : d <= 1800 ? '마일' : d <= 2400 ? '중거리' : '장거리');

/** The kinds of race. bst = who may enter, n = field size, pool = the crowd's money on a usual race (TP), w = how often. */
export type KindId = 'rookie' | 'normal' | 'open' | 'type' | 'handicap' | 'hurdle' | 'g3' | 'g2' | 'g1';
export interface RaceKind { name: string; tag: string; bst: [number, number]; n: [number, number]; pool: number; w: number; nfe?: boolean; legend?: boolean; rule: string }
export const KINDS: Record<KindId, RaceKind> = {
  rookie: { name: '새싹 경주', tag: '새싹', bst: [240, 370], n: [6, 9], pool: 6e6, w: 14, nfe: true, rule: '아직 다 진화하지 않은 포켓몬만' },
  normal: { name: '일반 경주', tag: '일반', bst: [400, 490], n: [7, 12], pool: 8e6, w: 20, rule: '최종 진화형, 종족값 400~490' },
  open: { name: '오픈 경주', tag: '오픈', bst: [480, 535], n: [8, 13], pool: 11e6, w: 16, rule: '최종 진화형, 종족값 480~535' },
  type: { name: '타입 특별 경주', tag: '특별', bst: [420, 540], n: [7, 10], pool: 9e6, w: 13, rule: '정해진 타입의 포켓몬만' },
  handicap: { name: '핸디캡 경주', tag: '핸디캡', bst: [400, 560], n: [9, 14], pool: 11e6, w: 12, rule: '강할수록 무거운 짐을 지고 달린다' },
  hurdle: { name: '장애물 경주', tag: '장애물', bst: [430, 535], n: [6, 9], pool: 8e6, w: 11, rule: '통나무를 뛰어넘는다. 걸리면 크게 늦어진다' },
  g3: { name: '슈퍼볼배', tag: 'G3', bst: [500, 545], n: [8, 14], pool: 16e6, w: 7, rule: '대상 경주. 종족값 500~545' },
  g2: { name: '하이퍼볼배', tag: 'G2', bst: [525, 610], n: [8, 14], pool: 22e6, w: 4, legend: true, rule: '대상 경주. 종족값 525~610, 준전설도 출전' },
  g1: { name: '마스터볼배', tag: 'G1', bst: [570, 720], n: [10, 14], pool: 32e6, w: 3, legend: true, rule: '최고의 대상 경주. 600족과 전설의 포켓몬' },
};

// ---- abilities ----
/** What helps or hinders a runner. Speeds are in % (v all along, start = the first sixth, mid, last = the final third). */
export interface Mods {
  v: number; start: number; mid: number; last: number;
  sta: number;     // stamina, in parts of the tank
  guts: number;    // how well it holds on when tired (1 = one stat step)
  noise: number;   // times its unsteadiness
  jump: number;    // fewer / more trips over hurdles (parts)
  accum: number;   // % gained evenly from the start to the end
  pass: number;    // % per rival overtaken (up to 5)
  behind: number;  // % while in the back half
  lead: number;    // % while in front
  weak: number;    // % while the tank is below half
  hill: number;    // times what a climb costs
  foeStart: number; foeSta: number; // what it does to every rival
  rest: number;    // Truant: seconds lost at a stop
  noGround?: boolean; noWeather?: boolean; calm?: boolean; anySurface?: boolean;
}
export const noMods = (): Mods => ({ v: 0, start: 0, mid: 0, last: 0, sta: 0, guts: 0, noise: 1, jump: 0, accum: 0, pass: 0, behind: 0, lead: 0, weak: 0, hill: 1, foeStart: 0, foeSta: 0, rest: 0 });
export interface Ctx { surface: Surface; weather: Weather; heavy: boolean; dist: number; hilly: boolean; hurdle: boolean; types: string[]; cond: number }
type M = Partial<Mods>;
type Row = [string, M | ((c: Ctx) => M | null)];
const wx = (w: Weather, m: M) => (c: Ctx) => (c.weather === w ? m : null);
const on = (s: Surface[], m: M) => (c: Ctx) => (s.includes(c.surface) ? m : null);
const wet = (m: M) => (c: Ctx) => (c.weather === 'rain' || c.surface === 'water' || c.surface === 'mud' ? m : null);
const type = (t: string, m: M) => (c: Ctx) => (c.types.includes(t) ? m : null);
const PINCH = '지치기 시작하면 마지막 힘을 낸다';
export const ABILITY_RACE: Record<string, Row> = {
  // the weather
  swiftswim: ['비가 오거나 물속이면 빨라진다', c => (c.weather === 'rain' || c.surface === 'water' ? { v: 1 } : null)],
  chlorophyll: ['맑은 날 빨라진다', wx('clear', { v: 0.9 })],
  sandrush: ['모래바람 속이나 모래 위에서 빨라진다', c => (c.weather === 'sand' ? { v: 1.1, noWeather: true } : c.surface === 'sand' ? { v: 0.4 } : null)],
  slushrush: ['눈이 내리거나 눈 위에서 빨라진다', c => (c.weather === 'snow' ? { v: 1, noWeather: true } : c.surface === 'snow' ? { v: 0.4 } : null)],
  surgesurfer: ['철판 위에서 빨라진다', on(['metal'], { v: 1 })],
  sandforce: ['모래바람 속에서 막판이 강하다', wx('sand', { last: 1.2, noWeather: true })],
  sandveil: ['모래바람을 타지 않고 모래에서 안정된다', c => (c.weather === 'sand' || c.surface === 'sand' ? { v: 0.3, noWeather: true } : null)],
  snowcloak: ['눈을 타지 않고 눈길에서 안정된다', c => (c.weather === 'snow' || c.surface === 'snow' ? { v: 0.3, noWeather: true } : null)],
  solarpower: ['맑은 날 빨라지지만 빨리 지친다', wx('clear', { v: 1, sta: -0.07 })],
  raindish: ['비를 맞으면 덜 지친다', wet({ sta: 0.08 })], hydration: ['비를 맞으면 덜 지친다', wet({ sta: 0.07 })],
  dryskin: ['비에는 힘이 나고 맑으면 빨리 지친다', c => (c.weather === 'rain' || c.surface === 'water' ? { sta: 0.1 } : c.weather === 'clear' ? { sta: -0.06 } : null)],
  waterabsorb: ['젖은 주로에서 덜 지친다', wet({ sta: 0.08 })], stormdrain: ['젖은 주로에서 힘이 난다', wet({ v: 0.4 })],
  icebody: ['눈길에서 덜 지친다', c => (c.weather === 'snow' || c.surface === 'snow' ? { sta: 0.09 } : null)],
  leafguard: ['맑은 날 안정된다', wx('clear', { noise: 0.7, sta: 0.03 })], harvest: ['맑은 날 덜 지친다', wx('clear', { sta: 0.07 })],
  flowergift: ['맑은 날 힘이 난다', wx('clear', { v: 0.7 })], orichalcumpulse: ['맑은 날 힘이 난다', wx('clear', { v: 0.8 })],
  protosynthesis: ['맑은 날 빨라진다', wx('clear', { v: 0.7 })], quarkdrive: ['철판 위에서 빨라진다', on(['metal'], { v: 0.8 })], hadronengine: ['철판 위에서 힘이 난다', on(['metal'], { v: 0.9 })],
  windrider: ['모래바람을 타고 빨라진다', wx('sand', { v: 1.1, noWeather: true })], forecast: ['날씨에 몸을 맞춘다', { noWeather: true, v: 0.2 }],
  overcoat: ['날씨의 영향을 받지 않는다', { noWeather: true }], cloudnine: ['날씨의 영향을 받지 않는다', { noWeather: true }], airlock: ['날씨의 영향을 받지 않는다', { noWeather: true }],
  magicguard: ['날씨와 주로 상태에 방해받지 않는다', { noWeather: true, noGround: true }],
  steamengine: ['화산재나 물속에서 단숨에 빨라진다', on(['ash', 'water'], { start: 1.4, v: 0.5 })],
  // the ground
  levitate: ['떠서 달려 주로와 언덕을 타지 않는다', { noGround: true, hill: 0.4, jump: 1 }],
  adaptability: ['잘 맞는 주로에서 더 빨라진다', c => (c.types.some(t => APT[c.surface].good.includes(t)) ? { v: 0.7 } : null)],
  protean: ['어떤 주로에도 몸을 맞춘다', { anySurface: true }], libero: ['어떤 주로에도 몸을 맞춘다', { anySurface: true }], colorchange: ['어떤 주로에도 몸을 맞춘다', { anySurface: true }],
  flashfire: ['화산재 위에서 힘이 난다', on(['ash'], { v: 0.7 })], flamebody: ['눈길에서도 몸이 식지 않는다', on(['snow'], { noGround: true })], magmaarmor: ['눈길에서도 몸이 식지 않는다', on(['snow'], { noGround: true, v: 0.3 })],
  thickfat: ['눈과 화산재를 타지 않는다', on(['snow', 'ash'], { noGround: true, noWeather: true })], heatproof: ['화산재를 타지 않는다', on(['ash'], { noGround: true })],
  thermalexchange: ['화산재 위에서 힘이 난다', on(['ash'], { v: 0.6 })], waterveil: ['젖은 주로에 강하다', wet({ noGround: true })], damp: ['젖은 주로에 강하다', wet({ noGround: true })],
  grasspelt: ['잔디에서 힘이 난다', on(['grass'], { v: 0.6 })], sapsipper: ['잔디에서 힘이 난다', on(['grass'], { v: 0.5 })], grassysurge: ['잔디에서 힘이 난다', on(['grass'], { v: 0.7 })],
  motordrive: ['철판 위에서 빨라진다', on(['metal'], { v: 1 })], voltabsorb: ['철판 위에서 덜 지친다', on(['metal'], { sta: 0.1 })], lightningrod: ['철판 위에서 힘이 난다', on(['metal'], { v: 0.5 })], static: ['철판 위에서 힘이 난다', on(['metal'], { v: 0.4 })],
  electricsurge: ['철판 위에서 힘이 난다', on(['metal'], { v: 0.8 })], magnetpull: ['철판에 발이 붙어 느려진다', on(['metal'], { v: -0.6 })],
  eartheater: ['모래와 진흙에서 덜 지친다', on(['sand', 'mud'], { sta: 0.1 })], watercompaction: ['젖은 주로에서 단단해진다', wet({ guts: 1.5 })], stickyhold: ['진흙에서 미끄러지지 않는다', on(['mud'], { noGround: true })],
  suctioncups: ['미끄러지지 않아 모퉁이에서 안정된다', { noise: 0.8 }], gooey: ['진흙에서 미끄러지듯 달린다', on(['mud'], { v: 0.6 })],
  // the start
  runaway: ['누구보다 먼저 뛰쳐나간다', { start: 1.8 }], earlybird: ['출발이 빠르다', { start: 1.4 }], quickdraw: ['출발이 빠르다', { start: 1.6 }], prankster: ['남보다 먼저 움직인다', { start: 1.3 }],
  rattled: ['깜짝 놀라 튀어나간다', { start: 1.6, noise: 1.15 }], vitalspirit: ['출발부터 기운이 넘친다', { start: 0.9 }], insomnia: ['늘 깨어 있어 출발을 놓치지 않는다', { start: 0.8 }], anticipation: ['출발 신호를 미리 느낀다', { start: 0.9 }], forewarn: ['출발 신호를 미리 느낀다', { start: 0.9 }],
  galewings: ['힘이 남아 있을 때 바람처럼 빠르다', { start: 1.4, mid: 0.7 }], flamerush: ['힘이 남아 있을 때 불꽃처럼 빠르다', { start: 1.4, mid: 0.7 }], wimpout: ['초반에만 빠르다', { start: 1.6, last: -0.5 }], emergencyexit: ['초반에만 빠르다', { start: 1.6, last: -0.5 }],
  comatose: ['졸면서 출발한다', { start: -1 }], stall: ['출발이 느리다', { start: -1.2 }], slowstart: ['초반은 매우 느리지만 뒤로 갈수록 살아난다', { start: -3, mid: 0.4, last: 1.8 }],
  // the middle and the end
  speedboost: ['달릴수록 점점 빨라진다', { accum: 1.7 }], unburden: ['몸이 가벼워져 막판에 빨라진다', { last: 1.1 }], moxie: ['앞지를 때마다 기세가 오른다', { pass: 0.28 }], beastboost: ['앞지를 때마다 기세가 오른다', { pass: 0.28 }], chillingneigh: ['앞지를 때마다 기세가 오른다', { pass: 0.28 }], grimneigh: ['앞지를 때마다 기세가 오른다', { pass: 0.28 }],
  defiant: ['뒤처지면 오기가 생긴다', { behind: 0.9 }], competitive: ['뒤처지면 승부욕이 생긴다', { behind: 0.9 }], justified: ['뒤처지면 힘을 낸다', { behind: 0.6 }], analytic: ['뒤에서 살피다 따라잡는다', { behind: 0.8 }], stakeout: ['숨어 있다가 막판에 덮친다', { last: 1 }], supremeoverlord: ['앞설수록 당당하다', { lead: 0.8 }], rivalry: ['라이벌이 있으면 불타오른다', { noise: 1.1, last: 0.6 }],
  guts: ['지쳐도 근성으로 버틴다', { guts: 2.4 }], sturdy: ['쉽게 무너지지 않는다', { guts: 1.6 }], angerpoint: ['지치면 화가 나서 힘이 솟는다', { weak: 1.2 }], berserk: ['지치면 발끈해 힘이 솟는다', { weak: 1.2 }],
  overgrow: [PINCH, type('Grass', { weak: 0.7 })], blaze: [PINCH, type('Fire', { weak: 0.7 })], torrent: [PINCH, type('Water', { weak: 0.7 })], swarm: [PINCH, type('Bug', { weak: 0.7 })], defeatist: ['지치면 기가 꺾인다', { v: 0.5, weak: -2.4 }],
  reckless: ['막판에 몸을 던지지만 빨리 지친다', { last: 1.7, sta: -0.05 }], hustle: ['의욕이 앞서 들쭉날쭉하다', { v: 0.6, noise: 1.5 }], sheerforce: ['막판을 힘으로 밀어붙인다', { last: 0.6 }], technician: ['단거리를 빈틈없이 달린다', c => (c.dist <= 1400 ? { v: 0.6 } : null)],
  weakarmor: ['달리다 보면 몸이 가벼워진다', { accum: 0.8, guts: -0.6 }], quickfeet: ['컨디션이 나쁠수록 오히려 빨라진다', c => (c.cond < 0 ? { v: 0.6 - c.cond * 0.4 } : null)], victorystar: ['승리의 기운이 따른다', { v: 0.6 }], superluck: ['운이 좋아 막판이 잘 풀린다', { last: 0.7 }],
  dancer: ['가볍게 스텝을 밟는다', { v: 0.4, jump: 0.5 }], hugepower: ['엄청난 힘으로 박차고 나간다', { hill: 0.3, last: 0.9 }], purepower: ['엄청난 힘으로 박차고 나간다', { hill: 0.3, last: 0.9 }], simianmastery: ['몸놀림이 자유롭다', { v: 0.4, jump: 0.6 }],
  // stamina
  stamina: ['오래 달려도 지치지 않는다', { sta: 0.14 }], regenerator: ['달리면서 기운을 되찾는다', { sta: 0.1 }], shedskin: ['가끔 기운을 되찾는다', { sta: 0.05 }], naturalcure: ['기운을 되찾는다', { sta: 0.05 }], gluttony: ['든든히 먹고 나와 오래 버틴다', { sta: 0.05 }], cudchew: ['되새김질로 오래 버틴다', { sta: 0.07 }], cheekpouch: ['볼에 넣어 둔 간식으로 버틴다', { sta: 0.06 }], honeygather: ['꿀을 먹고 버틴다', { sta: 0.05 }], poisonheal: ['지칠수록 기운을 되찾는다', { sta: 0.09 }],
  truant: ['가끔 멈춰 쉰다', { v: 1.2, rest: 1.6 }],
  // steadiness
  innerfocus: ['무엇에도 흔들리지 않는다', { noise: 0.75, calm: true }], owntempo: ['자기 페이스를 지킨다', { noise: 0.7, calm: true }], oblivious: ['주위를 신경 쓰지 않는다', { noise: 0.85, calm: true }], unaware: ['주위를 신경 쓰지 않는다', { noise: 0.85, calm: true }], steadfast: ['흔들려도 다시 속도를 낸다', { noise: 0.9, behind: 0.5, calm: true }], clearbody: ['방해를 받지 않는다', { calm: true, noise: 0.9 }], whitesmoke: ['방해를 받지 않는다', { calm: true, noise: 0.9 }], fullmetalbody: ['방해를 받지 않는다', { calm: true, noise: 0.9 }],
  scrappy: ['겁먹지 않는다', { calm: true, start: 0.5 }], keeneye: ['앞이 잘 보여 안정된다', { noise: 0.85, jump: 0.4 }], compoundeyes: ['앞이 잘 보여 안정된다', { noise: 0.8, jump: 0.5 }], serenegrace: ['차분하게 달린다', { noise: 0.85, v: 0.2 }],
  moody: ['그날 기분에 따라 크게 달라진다', { noise: 2 }], klutz: ['자주 허둥댄다', { noise: 1.3, jump: -0.6 }], tangledfeet: ['발이 꼬일 때가 있다', { noise: 1.35, v: 0.3 }], contrary: ['컨디션이 거꾸로 나타난다', c => (c.cond ? { v: -0.7 * c.cond } : null)],
  // rivals
  intimidate: ['다른 포켓몬이 출발에서 움츠러든다', { foeStart: 0.45 }], pressure: ['다른 포켓몬이 더 빨리 지친다', { foeSta: 0.02 }], unnerve: ['다른 포켓몬이 긴장한다', { foeStart: 0.35 }], perishbody: ['다른 포켓몬이 더 빨리 지친다', { foeSta: 0.02 }], cottondown: ['솜털로 다른 포켓몬을 방해한다', { foeStart: 0.4 }], supersweetsyrup: ['끈적한 꿀로 다른 포켓몬을 방해한다', { foeStart: 0.4 }],
  infiltrator: ['무리 사이를 빠져나간다', { behind: 0.6 }], shadowtag: ['앞선 상대를 바짝 따라붙는다', { behind: 0.6 }], arenatrap: ['모래와 진흙에서 상대의 발을 묶는다', on(['sand', 'mud'], { foeStart: 0.5 })],
  // the body
  limber: ['몸이 유연해 모퉁이와 장애물에 강하다', { noise: 0.85, jump: 0.7, v: 0.15 }], lightmetal: ['몸이 가볍다', { v: 0.6, jump: 0.4 }], heavymetal: ['몸이 무겁지만 언덕에서 밀리지 않는다', { v: -0.4, hill: 0.3, guts: 0.8 }], fluffy: ['복슬복슬한 털로 추위를 막는다', on(['snow'], { noGround: true, noWeather: true })], rockhead: ['장애물에 부딪혀도 끄떡없다', c => (c.hurdle ? { jump: 0.8 } : null)], propellertail: ['물속에서 힘차게 나아간다', on(['water'], { v: 0.8 })], schooling: ['물속에서 힘차게 나아간다', on(['water'], { v: 0.8 })],
};
/** What a runner's ability does in this race (null = nothing here). */
export function abilityMods(id: string, c: Ctx): M | null { const r = ABILITY_RACE[id]; return !r ? null : typeof r[1] === 'function' ? r[1](c) : r[1]; }
export const abilityText = (id: string) => ABILITY_RACE[id]?.[0] ?? '달리기에는 영향이 없다';

// ---- a race on the card ----
export interface Card { course: Course; kind: KindId; type?: string; dist: number; weather: Weather; going: 0 | 1 | 2; n: number; seed: number }
export const GOING_KO = ['양호', '다습', '불량'] as const;
export const cardName = (c: Card, typeKo: (t: string) => string) => (c.type ? `${typeKo(c.type)}타입 특별 경주` : KINDS[c.kind].name);
export const TYPE_RACES = ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
export function makeCard(r: Rng, not: readonly string[] = [], kinds: readonly KindId[] = Object.keys(KINDS) as KindId[]): Card {
  const course = r.pick(COURSES.filter(c => !not.includes(c.id))), kind = r.weighted(kinds.map(k => [k, KINDS[k].w] as const)), k = KINDS[kind];
  const weather = r.weighted(course.wx);
  return {
    course, kind, dist: r.pick(course.dists), weather, going: weather === 'rain' || weather === 'snow' ? (r.chance(0.4) ? 2 : 1) : r.chance(0.12) && weather !== 'none' ? 1 : 0,
    n: r.int(k.n[0], k.n[1]), seed: r.int(1, 2 ** 31 - 1), ...(kind === 'type' ? { type: r.pick(TYPE_RACES) } : {}),
  };
}
