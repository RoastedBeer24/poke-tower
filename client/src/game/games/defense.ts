// 포켓몬 타워 디펜스 (게임기, owner's pick 15), one battle: wild Pokemon come along the road of an outdoor map in waves; up to six
// Pokemon stand beside it and stop them. No UI here. A Pokemon attacks with ONE of its own moves (the player picks): the move's
// type, power, contact / reach, spread and extra effects decide what it is good for, its real stats how hard and how fast, its
// ability (ABILITY), held item and the run's relics (`Perk`) a twist. `tick(g)` = one step of 1/30 s, deterministic for a seed.
// The roguelite run around the battles (team, map, rewards, records, pay) = tdRun.ts.
import type { Mon } from '../types';
import { bst, Dex, koType, moveType, species } from '../dex';
import { calcStats } from '../mon';
import { Rng } from '../rng';

export const FPS = 30, TD_W = 26, TD_H = 16, TEAM = 6, LIVES = 20, MAX_LV = 5;
type XY = [number, number];
export type Weather = 'sun' | 'rain' | 'sand' | 'snow' | '';
export interface Stage { id: string; name: string; map: string; bgm: string; at: XY; path: XY[]; weather: Weather; night?: boolean; small: string[]; mid: string[]; big: string[]; bosses: [string, string] }
/** Paths follow open ground of the real maps (map tiles; checked by tests/defense.test.ts). Pools = who lives there. */
export const STAGES: Stage[] = [
  { id: 'forest', name: '초록 숲길', map: 'forest', bgm: 'forest', at: [0, 7], weather: '', path: [[0, 15], [8, 15], [8, 11], [16, 11], [16, 8], [24, 8], [24, 16], [10, 16], [10, 21], [25, 21]], small: ['caterpie', 'weedle', 'sentret', 'oddish', 'wurmple', 'hoothoot'], mid: ['butterfree', 'beedrill', 'furret', 'gloom', 'noctowl', 'pidgeotto'], big: ['vileplume', 'pinsir', 'breloom', 'leavanny'], bosses: ['heracross', 'sceptile'] },
  { id: 'beach', name: '물빛 해변', map: 'beach', bgm: 'beach', at: [18, 6], weather: 'sun', path: [[43, 11], [34, 11], [34, 15], [26, 15], [26, 9], [20, 9], [20, 18], [43, 18]], small: ['krabby', 'wingull', 'staryu', 'shellder', 'wooper', 'psyduck'], mid: ['kingler', 'pelipper', 'starmie', 'golduck', 'quagsire', 'tentacruel'], big: ['cloyster', 'crawdaunt', 'poliwrath', 'azumarill'], bosses: ['walrein', 'gyarados'] },
  { id: 'desert', name: '모래바람 사막', map: 'desert', bgm: 'desert', at: [0, 8], weather: 'sand', path: [[0, 15], [7, 15], [7, 10], [18, 10], [18, 14], [11, 14], [11, 19], [21, 19], [21, 14], [25, 14]], small: ['sandshrew', 'trapinch', 'cacnea', 'baltoy', 'sandile', 'hippopotas'], mid: ['sandslash', 'vibrava', 'cacturne', 'claydol', 'krokorok', 'maractus'], big: ['hippowdon', 'krookodile', 'steelix', 'rhydon'], bosses: ['garchomp', 'tyranitar'] },
  { id: 'swamp', name: '안개 늪지', map: 'swamp', bgm: 'swamp', at: [4, 4], weather: 'rain', path: [[16, 4], [16, 6], [14, 6], [14, 9], [23, 9], [23, 14], [9, 14], [9, 9], [4, 9]], small: ['ekans', 'grimer', 'gulpin', 'lotad', 'croagunk', 'wooperpaldea'], mid: ['arbok', 'muk', 'swalot', 'lombre', 'toxicroak', 'carnivine'], big: ['ludicolo', 'clodsire', 'drapion', 'whiscash'], bosses: ['swampert', 'goodra'] },
  { id: 'volcano', name: '불꽃산 기슭', map: 'volcano', bgm: 'volcano', at: [2, 8], weather: 'sun', path: [[27, 17], [21, 17], [21, 13], [20, 13], [20, 10], [15, 10], [15, 8], [9, 8], [9, 18], [8, 18], [8, 22], [15, 22], [15, 23]], small: ['slugma', 'numel', 'houndour', 'growlithe', 'magby', 'larvesta'], mid: ['magcargo', 'camerupt', 'houndoom', 'magmar', 'salandit', 'turtonator'], big: ['arcanine', 'magmortar', 'salazzle', 'rapidash'], bosses: ['volcarona', 'charizard'] },
  { id: 'snowfield', name: '은빛 설원', map: 'snowfield', bgm: 'snowy_forest', at: [8, 2], weather: 'snow', path: [[33, 16], [27, 16], [27, 10], [22, 10], [22, 15], [18, 15], [18, 10], [11, 10], [11, 2]], small: ['snorunt', 'swinub', 'vanillite', 'snover', 'spheal', 'cubchoo'], mid: ['glalie', 'piloswine', 'vanillish', 'sealeo', 'delibird', 'sneasel'], big: ['beartic', 'froslass', 'weavile', 'abomasnow'], bosses: ['mamoswine', 'baxcalibur'] },
  { id: 'moonwood', name: '달빛 숲', map: 'moonwood', bgm: 'grass', at: [6, 6], weather: '', night: true, path: [[19, 21], [19, 18], [25, 18], [25, 13], [17, 13], [17, 9], [10, 9], [10, 12], [8, 12], [8, 15], [6, 15]], small: ['gastly', 'misdreavus', 'shuppet', 'duskull', 'litwick', 'phantump'], mid: ['haunter', 'dusclops', 'banette', 'lampent', 'mismagius', 'sableye'], big: ['trevenant', 'umbreon', 'absol', 'dusknoir'], bosses: ['chandelure', 'dragapult'] },
  { id: 'skypillar', name: '하늘기둥 정상', map: 'skypillar', bgm: 'space', at: [2, 3], weather: '', path: [[27, 9], [23, 9], [23, 5], [17, 5], [17, 9], [8, 9], [8, 12], [15, 12], [15, 13], [17, 13], [17, 16], [21, 16], [21, 15]], small: ['swablu', 'dratini', 'bagon', 'noibat', 'axew', 'gible'], mid: ['altaria', 'dragonair', 'shelgon', 'fraxure', 'gabite', 'skarmory'], big: ['flygon', 'noivern', 'aerodactyl', 'haxorus'], bosses: ['dragonite', 'rayquaza'] },
];
export const stageOf = (id: string) => STAGES.find(s => s.id === id)!;
/** One battle of a run: where, what kind, how far along the way (row 0-10) and the run's 난이도 (0-5). */
export interface Fight { stage: string; kind: 'battle' | 'elite' | 'boss' | 'endless'; row: number; asc: number }
export const wavesOf = (f: Fight) => (f.kind === 'endless' ? 9999 : f.kind === 'boss' ? 8 : f.kind === 'elite' ? 6 : f.row < 3 ? 4 : 5);
/** Every cell of the road, in order (map tiles). */
export function roadOf(s: Stage): XY[] {
  const out: XY[] = [s.path[0]!];
  for (let i = 1; i < s.path.length; i++) { let [x, y] = s.path[i - 1]!; const [a, b] = s.path[i]!; while (x !== a || y !== b) { x += Math.sign(a - x); y += Math.sign(b - y); out.push([x, y]); } }
  return out;
}

// ---------------- moves and abilities ----------------
export interface TdMove { id: string; type: string; bp: number; phys: boolean; contact: boolean; range: number; area: number; cd: number; crit: number; hits: number; brn: number; psn: number; slow: number; stun: number; def: number; sure: boolean; second: boolean; drain: number }
/** What a move does here. Contact = beside the road, other physical ones farther, special ones farthest; big moves are slow. */
export function tdMove(id: string): TdMove | null {
  const m = Dex.moves.get(id);
  if (!m.exists || m.category === 'Status') return null;
  const fixed: Record<string, number> = { seismictoss: 70, nightshade: 70, superfang: 70, naturesmadness: 80, ruination: 80, counter: 60, mirrorcoat: 60, metalburst: 60, endeavor: 60, finalgambit: 90, grassknot: 75, lowkick: 75, heavyslam: 80, heatcrash: 80, gyroball: 75, electroball: 75, return: 102, frustration: 60, flail: 60, reversal: 60, crushgrip: 90, wringout: 90, present: 60, magnitude: 70, beatup: 60, spitup: 80, fling: 50, naturalgift: 70, trumpcard: 60, storedpower: 50, powertrip: 50, dragonenergy: 120, waterspout: 120, eruption: 120, hardpress: 80 };
  const h = m.multihit, hits = Array.isArray(h) ? 3 : h ?? 1, ohko = !!m.ohko;
  let bp = ohko ? 100 : (m.basePower || fixed[m.id] || 60) * hits;
  if (m.id === 'tripleaxel' || m.id === 'triplekick' || m.id === 'tripleunit') bp = m.basePower * 6;
  const acc = m.accuracy === true ? 1 : m.accuracy / 100, contact = !!m.flags.contact, phys = m.category === 'Physical';
  const spread = m.target === 'allAdjacentFoes' || m.target === 'allAdjacent' || !!m.flags.sound;
  const slowMove = m.flags.recharge ? 2 : m.flags.charge ? 1.6 : m.selfdestruct ? 2.4 : m.self?.volatileStatus === 'lockedmove' ? 1.1 : 1;
  const sec = m.secondaries ?? (m.secondary ? [m.secondary] : []);
  const t: TdMove = { id: m.id, type: moveType(m.id), bp: bp * (0.6 + 0.4 * (ohko ? 0.6 : acc)), phys, contact, range: contact ? 2.3 : phys ? 3.2 : 3.7, area: spread ? 1.25 : 0, cd: (0.62 + bp / 135) * slowMove * (m.priority > 0 ? 0.8 : 1), crit: m.willCrit ? 1 : [0, 0.05, 0.14, 0.35, 1][Math.min(4, m.critRatio ?? 1)]!, hits, brn: 0, psn: 0, slow: 0, stun: 0, def: 0, sure: m.accuracy === true, second: sec.length > 0, drain: m.drain ? m.drain[0] / m.drain[1] : 0 };
  for (const s of sec) {
    const p = (s.chance ?? 100) / 100;
    if (s.status === 'brn') t.brn += p; else if (s.status === 'psn' || s.status === 'tox') t.psn += p; else if (s.status === 'par') t.slow += p; else if (s.status === 'frz' || s.status === 'slp') t.stun += p;
    if (s.volatileStatus === 'flinch') t.stun += p * 0.5; else if (s.volatileStatus === 'confusion') t.slow += p;
    if (s.boosts?.spe && s.boosts.spe < 0) t.slow += p;
    if ((s.boosts?.def ?? 0) < 0 || (s.boosts?.spd ?? 0) < 0) t.def += p;
  }
  if (m.volatileStatus === 'partiallytrapped') t.slow += 0.6;
  return t;
}
/** Words for a move's extras (the move picker). */
export function moveNotes(t: TdMove): string[] {
  const n: string[] = [t.contact ? '가까이' : t.phys ? '조금 멀리' : '멀리'];
  if (t.area) n.push('범위'); if (t.brn) n.push('화상'); if (t.psn) n.push('독'); if (t.slow) n.push('느려짐'); if (t.stun) n.push('멈칫'); if (t.def) n.push('방어 하락'); if (t.crit >= 0.14) n.push('급소'); if (t.drain) n.push('기운 회복');
  return n;
}
interface Knobs { dmg: number; spd: number; range: number; stab: number; weak: number; crit: number; chance: number; brn: number; psn: number; slow: number; stun: number; pierce: number; energy: number; steady: boolean; ramp: number; moxie: number; aura: number; auraRange: number; field: number; heat: number; critP: number; koE: number }
/** A held item's or relic's twist (tdRun.ts `ITEMS` / `RELICS`). `proc` = a chance of its own on every hit. */
export interface Perk { ko?: string; type?: string; young?: boolean; k?: Partial<Knobs>; when?: (m: TdMove, w: Weather) => boolean; proc?: { stun?: number; psn?: number; brn?: number } }
/** What the run changes in every battle. */
export interface TdMods { energy: number; koE: number; waveE: number; upK: number; slow: number; bossSlow: number; startLv: number; steady: boolean; refund: number; weather: Weather; perks: Perk[] }
export const NO_MODS: TdMods = { energy: 0, koE: 0, waveE: 0, upK: 1, slow: 0, bossSlow: 0, startLv: 1, steady: false, refund: 0.7, weather: '', perks: [] };
export type TdMonster = Mon & { perks?: Perk[] };
type Ab = { ko: string; k?: Partial<Knobs>; when?: (m: TdMove, w: Weather) => boolean; weather?: Weather; type?: string; pinch?: string };
const T = (t: string) => (m: TdMove) => m.type === t;
const flag = (f: 'punch' | 'bite' | 'slicing' | 'pulse' | 'sound' | 'bullet') => (m: TdMove) => !!Dex.moves.get(m.id).flags[f];
const pinch = (t: string): Ab => ({ ko: `지킬 힘이 절반 아래면 ${koType(t)}타입 기술 ×1.4`, pinch: t });
/** Abilities that do something here (the rest do nothing). Damage twists are multipliers on the chosen move. */
export const ABILITY: Record<string, Ab> = {
  overgrow: pinch('Grass'), blaze: pinch('Fire'), torrent: pinch('Water'), swarm: pinch('Bug'),
  hugepower: { ko: '물리 기술 ×1.5', k: { dmg: 1.5 }, when: m => m.phys }, purepower: { ko: '물리 기술 ×1.5', k: { dmg: 1.5 }, when: m => m.phys }, hustle: { ko: '물리 기술 ×1.25', k: { dmg: 1.25 }, when: m => m.phys }, gorillatactics: { ko: '물리 기술 ×1.3', k: { dmg: 1.3 }, when: m => m.phys }, solarpower: { ko: '쾌청에서 특수 기술 ×1.3', k: { dmg: 1.3 }, when: (m, w) => !m.phys && w === 'sun' },
  adaptability: { ko: '자기 타입 기술이 더 세진다 (×1.5 → ×2)', k: { stab: 2 } }, technician: { ko: '위력 60 이하 기술 ×1.5', k: { dmg: 1.5 }, when: m => m.bp <= 60 || m.hits > 1 }, sheerforce: { ko: '추가 효과가 있는 기술 ×1.3', k: { dmg: 1.3, chance: 0 }, when: m => m.second },
  toughclaws: { ko: '접촉 기술 ×1.3', k: { dmg: 1.3 }, when: m => m.contact }, ironfist: { ko: '펀치 기술 ×1.25', k: { dmg: 1.25 }, when: flag('punch') }, strongjaw: { ko: '무는 기술 ×1.4', k: { dmg: 1.4 }, when: flag('bite') }, sharpness: { ko: '베는 기술 ×1.4', k: { dmg: 1.4 }, when: flag('slicing') }, megalauncher: { ko: '파동 기술 ×1.4', k: { dmg: 1.4 }, when: flag('pulse') }, punkrock: { ko: '소리 기술 ×1.3', k: { dmg: 1.3 }, when: flag('sound') }, reckless: { ko: '반동 기술 ×1.25', k: { dmg: 1.25 }, when: m => !!Dex.moves.get(m.id).recoil },
  transistor: { ko: '전기타입 기술 ×1.3', k: { dmg: 1.3 }, when: T('Electric') }, dragonsmaw: { ko: '드래곤타입 기술 ×1.4', k: { dmg: 1.4 }, when: T('Dragon') }, steelworker: { ko: '강철타입 기술 ×1.4', k: { dmg: 1.4 }, when: T('Steel') }, rockypayload: { ko: '바위타입 기술 ×1.4', k: { dmg: 1.4 }, when: T('Rock') }, waterbubble: { ko: '물타입 기술 ×1.5', k: { dmg: 1.5 }, when: T('Water') }, darkaura: { ko: '모두의 악타입 기술 ×1.15', k: { aura: 0.15, auraRange: 99 }, type: 'Dark' }, fairyaura: { ko: '모두의 페어리타입 기술 ×1.15', k: { aura: 0.15, auraRange: 99 }, type: 'Fairy' },
  tintedlens: { ko: '효과가 별로인 기술도 두 배로 듣는다', k: { weak: 2 } }, neuroforce: { ko: '효과가 굉장하면 ×1.2', k: { heat: 1.2 } }, sniper: { ko: '급소가 더 아프다 (×1.5 → ×2.2)', k: { crit: 2.2 } }, parentalbond: { ko: '두 번 때린다 (×1.25)', k: { dmg: 1.25 } }, moldbreaker: { ko: '방어의 3할을 무시한다', k: { pierce: 0.3 } }, teravolt: { ko: '방어의 3할을 무시한다', k: { pierce: 0.3 } }, turboblaze: { ko: '방어의 3할을 무시한다', k: { pierce: 0.3 } }, unseenfist: { ko: '방어의 3할을 무시한다', k: { pierce: 0.3 } }, infiltrator: { ko: '방어의 2할을 무시한다', k: { pierce: 0.2 } }, protean: { ko: '모든 기술이 자기 타입처럼 세다', k: { field: 1 } }, libero: { ko: '모든 기술이 자기 타입처럼 세다', k: { field: 1 } },
  speedboost: { ko: '물결이 이어지는 동안 점점 빨라진다 (최대 ×1.5)', k: { ramp: 0.5 } }, moxie: { ko: '쓰러뜨릴 때마다 이번 물결 동안 +4% (최대 +60%)', k: { moxie: 0.04 } }, beastboost: { ko: '쓰러뜨릴 때마다 이번 물결 동안 +4% (최대 +60%)', k: { moxie: 0.04 } }, chillingneigh: { ko: '쓰러뜨릴 때마다 이번 물결 동안 +4% (최대 +60%)', k: { moxie: 0.04 } }, grimneigh: { ko: '쓰러뜨릴 때마다 이번 물결 동안 +4% (최대 +60%)', k: { moxie: 0.04 } }, supremeoverlord: { ko: '기술 ×1.15', k: { dmg: 1.15 } },
  swiftswim: { ko: '비가 오면 공격 속도 ×1.4', k: { spd: 1.4 }, when: (_, w) => w === 'rain' }, chlorophyll: { ko: '쾌청에서 공격 속도 ×1.4', k: { spd: 1.4 }, when: (_, w) => w === 'sun' }, sandrush: { ko: '모래바람에서 공격 속도 ×1.4', k: { spd: 1.4 }, when: (_, w) => w === 'sand' }, slushrush: { ko: '눈이 오면 공격 속도 ×1.4', k: { spd: 1.4 }, when: (_, w) => w === 'snow' }, sandforce: { ko: '모래바람에서 땅 · 바위 · 강철 기술 ×1.3', k: { dmg: 1.3 }, when: (m, w) => w === 'sand' && ['Ground', 'Rock', 'Steel'].includes(m.type) },
  drizzle: { ko: '비를 부른다', weather: 'rain' }, drought: { ko: '햇살을 부른다', weather: 'sun' }, sandstream: { ko: '모래바람을 부른다', weather: 'sand' }, snowwarning: { ko: '눈을 부른다', weather: 'snow' }, orichalcumpulse: { ko: '햇살을 부른다', weather: 'sun' },
  intimidate: { ko: '둘레의 적이 12% 느려진다', k: { slow: 0.12, auraRange: 3 } }, pressure: { ko: '둘레의 적이 10% 느려진다', k: { slow: 0.1, auraRange: 3.4 } }, gooey: { ko: '바로 옆의 적이 25% 느려진다', k: { slow: 0.25, auraRange: 1.8 } }, tanglinghair: { ko: '바로 옆의 적이 25% 느려진다', k: { slow: 0.25, auraRange: 1.8 } }, arenatrap: { ko: '둘레의 땅에 있는 적이 20% 느려진다', k: { slow: 0.2, auraRange: 2.6 }, type: 'ground' }, shadowtag: { ko: '둘레의 적이 15% 느려진다', k: { slow: 0.15, auraRange: 2.8 } }, magnetpull: { ko: '둘레의 강철타입이 35% 느려진다', k: { slow: 0.35, auraRange: 3.4 }, type: 'steel' },
  static: { ko: '20%로 적을 느리게 한다', k: { spd: 1 }, type: 'par' }, effectspore: { ko: '20%로 독을 남긴다', type: 'psn' }, poisontouch: { ko: '30%로 독을 남긴다', type: 'psn' }, poisonpoint: { ko: '20%로 독을 남긴다', type: 'psn' }, toxicchain: { ko: '30%로 독을 남긴다', type: 'psn' }, flamebody: { ko: '20%로 화상을 입힌다', type: 'brn' }, stench: { ko: '10%로 멈칫하게 한다', type: 'fln' }, serenegrace: { ko: '추가 효과가 두 배로 잘 터진다', k: { chance: 2 } }, merciless: { ko: '독에 걸린 적에게 ×1.5', type: 'mercy' },
  compoundeyes: { ko: '닿는 거리 +12%', k: { range: 1.12 } }, keeneye: { ko: '닿는 거리 +10%', k: { range: 1.1 } }, noguard: { ko: '닿는 거리 +15%', k: { range: 1.15 } }, victorystar: { ko: '곁의 포켓몬 기술 +10%', k: { aura: 0.1, auraRange: 2.6 } }, longreach: { ko: '접촉 기술도 멀리 닿는다', type: 'long' }, frisk: { ko: '닿는 거리 +8%', k: { range: 1.08 } },
  powerspot: { ko: '곁의 포켓몬 기술 +20%', k: { aura: 0.2, auraRange: 2.6 } }, battery: { ko: '곁의 포켓몬 특수 기술 +20%', k: { aura: 0.2, auraRange: 2.6 }, type: 'special' }, steelyspirit: { ko: '모두의 강철타입 기술 +25%', k: { aura: 0.25, auraRange: 99 }, type: 'Steel' }, flowergift: { ko: '쾌청에서 곁의 포켓몬 기술 +20%', k: { aura: 0.2, auraRange: 3 }, type: 'sun' }, plus: { ko: '곁의 포켓몬 기술 +8%', k: { aura: 0.08, auraRange: 2.6 } }, minus: { ko: '곁의 포켓몬 기술 +8%', k: { aura: 0.08, auraRange: 2.6 } }, commander: { ko: '곁의 포켓몬 기술 +15%', k: { aura: 0.15, auraRange: 2 } },
  pickup: { ko: '물결이 끝날 때 기운 +15', k: { energy: 15 } }, honeygather: { ko: '물결이 끝날 때 기운 +15', k: { energy: 15 } }, harvest: { ko: '물결이 끝날 때 기운 +12', k: { energy: 12 } }, goodasgold: { ko: '물결이 끝날 때 기운 +10 · 기절하지 않는다', k: { energy: 10, steady: true } },
  innerfocus: { ko: '기절하지 않는다', k: { steady: true } }, sturdy: { ko: '기절하지 않는다', k: { steady: true } }, vitalspirit: { ko: '기절하지 않는다', k: { steady: true } }, insomnia: { ko: '기절하지 않는다', k: { steady: true } }, owntempo: { ko: '기절하지 않는다', k: { steady: true } }, clearbody: { ko: '기절하지 않는다', k: { steady: true } }, thickfat: { ko: '기절하지 않는다', k: { steady: true } }, multiscale: { ko: '기절하지 않는다', k: { steady: true } }, unaware: { ko: '기절하지 않는다', k: { steady: true } }, levitate: { ko: '기절하지 않는다', k: { steady: true } }, regenerator: { ko: '기절하지 않는다', k: { steady: true } }, magicguard: { ko: '기절하지 않는다', k: { steady: true } }, wonderguard: { ko: '기절하지 않는다', k: { steady: true } },
  truant: { ko: '게으름을 피워 공격 속도 ×0.7', k: { spd: 0.7 } }, slowstart: { ko: '시동이 걸릴 때까지 느리다', k: { spd: 0.8 } }, defeatist: { ko: '지킬 힘이 절반 아래면 약해진다', type: 'defeat' },
};
for (const [id, t] of [['aerilate', 'Flying'], ['pixilate', 'Fairy'], ['refrigerate', 'Ice'], ['galvanize', 'Electric']] as const) ABILITY[id] = { ko: `노말 기술이 ${koType(t)}타입이 되고 ×1.2`, type: 'ate' + t };

// ---------------- the state ----------------
export interface Foe { id: number; sp: string; types: string[]; hp: number; max: number; def: number; spd: number; v: number; d: number; kind: 0 | 1 | 2 | 3; brn: number; psn: number; psnN: number; slow: number; stun: number; armor: number; act: number; dead?: boolean; hit?: number }
export interface Tower { id: number; mon: Mon; perks: Perk[]; x: number; y: number; lv: number; move: TdMove; moves: TdMove[]; ab: string; A: { atk: number; spa: number }; haste: number; bulk: number; cd: number; stun: number; kos: number; run: number; paid: number; wave: number; dir: number; lunge: number; dmg: number }
export interface Shot { from: number; to: number; x: number; y: number; t: number; len: number; type: string; dmg: number; m: TdMove; crit: boolean; mult: number; x0: number; y0: number }
export type TdEvent = { k: 'hit'; x: number; y: number; type: string; dmg: number; mult: number; crit: boolean; area?: boolean } | { k: 'ko'; x: number; y: number; boss: boolean; sp: string } | { k: 'leak'; n: number } | { k: 'wave'; n: number } | { k: 'cleared'; n: number; gain: number } | { k: 'roar'; x: number; y: number; sp: string } | { k: 'shot'; id: number } | { k: 'win' } | { k: 'lose' };
export interface TdGame { stage: Stage; fight: Fight; waves: number; mods: TdMods; road: XY[]; len: number; energy: number; lives: number; wave: number; t: number; foes: Foe[]; towers: Tower[]; shots: Shot[]; queue: { at: number; f: Foe }[]; waveT: number; running: boolean; over: '' | 'win' | 'lose'; id: number; ev: TdEvent[]; r: () => number; ko: number; seed: number; auto: boolean; rest: number }

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
const mkRng = (seed: number) => { const r = new Rng(seed); return () => r.next(); };
export const START_ENERGY = (f: Fight) => 230 + 34 * (f.kind === 'endless' ? 10 : f.row);
export function newTd(f: Fight, seed: number, mods: TdMods = NO_MODS): TdGame {
  const stage = stageOf(f.stage), road = roadOf(stage);
  return { stage, fight: f, waves: wavesOf(f), mods, road, len: road.length - 1, energy: START_ENERGY(f) + mods.energy, lives: LIVES, wave: 0, t: 0, foes: [], towers: [], shots: [], queue: [], waveT: 0, running: false, over: '', id: 1, ev: [], r: mkRng(seed), ko: 0, seed, auto: false, rest: 0 };
}
export const isLastWave = (g: TdGame) => g.wave >= g.waves;
type Kind = 0 | 1 | 2 | 3;
/** Who comes in wave n: [species, count, kind] (kind 0 small, 1 middle, 2 big, 3 우두머리). The same for the preview and the wave. */
export function waveOf(f: Fight, n: number, seed = 0): [string, number, Kind][] {
  const s = stageOf(f.stage), pick = (l: string[], k: number) => l[Math.floor(new Rng(hash(`w:${s.id}:${seed}:${n}:${k}`)).next() * l.length)]!;
  const last = wavesOf(f), out: [string, number, Kind][] = [], v = f.row + n; // v = how far along: 1 at the very start, 18 in the boss's last wave
  if (f.kind === 'endless') {
    if (n % 5 === 0) out.push([pick(s.big, 0), 4 + Math.floor(n / 5), 2], [s.bosses[n % 10 ? 0 : 1], 1 + Math.floor(n / 15), 3]);
    else out.push([pick(s.mid, 0), 7 + (n % 3) * 2, 1], [pick(s.big, 1), 2 + Math.floor(n / 3), 2]);
  } else if (v <= 4) { out.push([pick(s.small, 0), 5 + n * 2, 0]); if (n > 1) out.push([pick(s.small, 1), 2 + n, 0]); }
  else if (v <= 8) out.push([pick(s.small, 0), 7 + (n % 2) * 3, 0], [pick(s.mid, 1), 2 + Math.floor(v / 2.5), 1]);
  else out.push([pick(s.mid, 0), 6 + (n % 2) * 3, 1], [pick(s.small, 1), 6, 0], [pick(s.big, 2), Math.floor((v - 5) / 3), 2]);
  if (f.kind === 'elite' && n === last) out.push([s.bosses[0], 1, 3]);
  if (f.kind === 'boss' && n === 4) out.push([s.bosses[0], 1, 3]);
  if (f.kind === 'boss' && n === last) out.push([s.bosses[1], 1, 3], ...(f.asc >= 3 ? [[s.bosses[0], 1, 3] as [string, number, Kind]] : []));
  const seen = new Map<string, [string, number, Kind]>();
  for (const e of out) { const o = seen.get(e[0]); if (o) o[1] += e[1]; else seen.set(e[0], [...e]); }
  return [...seen.values()];
}
const KIND_HP = [1, 1.35, 2.1, 9];
/** How much tougher the same Pokemon is by how far along the run is, the wave, the kind of battle and the 난이도. */
export function toughOf(f: Fight, n: number): number {
  const row = f.kind === 'endless' ? 10 : f.row;
  return (1 + 0.3 * row + 0.012 * row * row) * (1 + (f.kind === 'boss' ? 0.1 : 0.15) * (n - 1) + (f.kind === 'endless' ? 0.011 * (n - 1) ** 2 + (n > 14 ? 0.01 * (n - 14) ** 2.5 : 0) : 0)) * (f.kind === 'elite' ? 1.12 : 1) * (1 + 0.11 * f.asc);
}
export function makeFoe(g: TdGame, sp: string, kind: Kind, n: number): Foe {
  const s = species(sp), b = s.baseStats, hp = Math.round((70 + b.hp) * 0.62 * KIND_HP[kind]! * toughOf(g.fight, n));
  const v = (kind === 3 ? 0.72 : 0.95) + (Math.min(130, b.spe) / 130) * (kind === 3 ? 0.35 : 0.75);
  return { id: g.id++, sp, types: [...s.types], hp, max: hp, def: 45 + b.def, spd: 45 + b.spd, v: v * (1 - g.mods.slow) * (kind === 3 ? 1 - g.mods.bossSlow : 1), d: 0, kind, brn: 0, psn: 0, psnN: 0, slow: 0, stun: 0, armor: 0, act: kind === 3 ? FPS * 5 : 0 };
}
export function startWave(g: TdGame): boolean {
  if (g.running || g.over || isLastWave(g)) return false;
  g.wave++; g.running = true; g.waveT = 0; g.rest = 0;
  const groups = waveOf(g.fight, g.wave, g.seed);
  let at = 0;
  for (const [sp, n, kind] of groups) { const gap = kind === 3 ? 90 : kind === 2 ? 34 : Math.max(12, 24 - g.wave * 0.6); for (let i = 0; i < n; i++) { g.queue.push({ at, f: makeFoe(g, sp, kind, g.wave) }); at += gap; } at += 30; }
  for (const t of g.towers) t.run = 0;
  g.ev.push({ k: 'wave', n: g.wave });
  return true;
}
/** Where something `d` steps along the road stands (map tiles) and the way it faces (0 down, 1 up, 2 left, 3 right). */
export function posAt(g: Pick<TdGame, 'road'>, d: number): { x: number; y: number; dir: number } {
  const i = Math.max(0, Math.min(g.road.length - 2, Math.floor(d))), [x, y] = g.road[i]!, [a, b] = g.road[i + 1]!, f = Math.min(1, d - i);
  return { x: x + (a - x) * f, y: y + (b - y) * f, dir: a > x ? 3 : a < x ? 2 : b < y ? 1 : 0 };
}

// ---------------- your Pokemon ----------------
export const placeCost = (sp: string) => Math.round((40 + Math.max(0, bst(sp) - 250) * 0.3) / 5) * 5;
export const upCost = (t: Tower, g?: Pick<TdGame, 'mods'>) => Math.round((placeCost(t.mon.species) * (0.55 + 0.4 * t.lv) * (g?.mods.upK ?? 1)) / 5) * 5;
export const refund = (t: Tower, g?: Pick<TdGame, 'mods'>) => Math.floor(t.paid * (g?.mods.refund ?? 0.7));
export const movesOf = (m: Mon): TdMove[] => { const l = m.moves.map(x => tdMove(x.id)).filter((x): x is TdMove => !!x); return l.length ? l : [tdMove('struggle')!]; };
export function weatherOf(g: TdGame): Weather { let w = g.mods.weather || g.stage.weather, id = 0; for (const t of g.towers) { const a = ABILITY[t.ab]?.weather; if (a && t.id > id) { w = a; id = t.id; } } return w; }
export function canPlace(g: TdGame, open: (x: number, y: number) => boolean, x: number, y: number, skip?: number): boolean {
  const [ox, oy] = g.stage.at;
  return x >= ox && y >= oy && x < ox + TD_W && y < oy + TD_H && open(x, y) && !g.road.some(([a, b]) => a === x && b === y) && !g.towers.some(t => t.x === x && t.y === y && t.id !== skip);
}
export function place(g: TdGame, mon: TdMonster, x: number, y: number, move?: string): Tower | null {
  const cost = placeCost(mon.species);
  if (g.over || g.energy < cost || g.towers.length >= TEAM || g.towers.some(t => t.mon.uid === mon.uid)) return null;
  g.energy -= cost;
  const s = calcStats({ ...mon, level: 50 }), moves = movesOf(mon);
  const t: Tower = { id: g.id++, mon, perks: mon.perks ?? [], x, y, lv: g.mods.startLv, moves, move: moves.find(m => m.id === move) ?? moves[0]!, ab: mon.ability, A: { atk: s.atk, spa: s.spa }, haste: 0.72 + s.spe / 260, bulk: s.hp + s.def + s.spd, cd: 8, stun: 0, kos: 0, run: 0, paid: cost, wave: 0, dir: 0, lunge: 0, dmg: 0 };
  if (!move) t.move = [...moves].sort((a, b) => dps(g, t, b) - dps(g, t, a))[0]!;
  g.towers.push(t);
  return t;
}
export function upgrade(g: TdGame, t: Tower): boolean { const c = upCost(t, g); if (t.lv >= MAX_LV || g.energy < c) return false; g.energy -= c; t.paid += c; t.lv++; return true; }
export function recall(g: TdGame, t: Tower) { g.energy += refund(t, g); g.towers = g.towers.filter(x => x !== t); }
export function setMove(t: Tower, id: string) { const m = t.moves.find(x => x.id === id); if (m && m !== t.move) { t.move = m; t.cd = Math.max(t.cd, FPS); } }
const NONE: Knobs = { dmg: 1, spd: 1, range: 1, stab: 1.5, weak: 1, crit: 1.5, chance: 1, brn: 0, psn: 0, slow: 0, stun: 0, pierce: 0, energy: 0, steady: false, ramp: 0, moxie: 0, aura: 0, auraRange: 0, field: 0, heat: 1, critP: 0, koE: 0 };
const MUL = ['dmg', 'spd', 'range', 'heat', 'chance'] as const, TOP = ['stab', 'weak', 'crit', 'ramp', 'auraRange', 'aura', 'slow'] as const, ADD = ['pierce', 'moxie', 'critP', 'koE', 'energy', 'field'] as const;
/** The ability, the held item and the relics together, for one move. */
export function knobs(g: Pick<TdGame, 'mods'>, t: Tower, m: TdMove, w: Weather): Knobs {
  const l: Partial<Knobs>[] = [], a = ABILITY[t.ab];
  if (a?.k && (!a.when || a.when(m, w))) l.push(a.k);
  for (const p of [...t.perks, ...g.mods.perks]) if (p.k && (!p.when || p.when(m, w))) l.push(p.k);
  if (!l.length) return NONE;
  const k = { ...NONE };
  for (const x of l) { for (const q of MUL) k[q] *= x[q] ?? 1; for (const q of TOP) k[q] = Math.max(k[q], x[q] ?? 0); for (const q of ADD) k[q] += x[q] ?? 0; k.steady ||= !!x.steady; }
  return k;
}
const procOf = (t: Tower | undefined, q: 'stun' | 'psn' | 'brn') => (t ? t.perks.reduce((a, p) => a + (p.proc?.[q] ?? 0), 0) : 0);
const ateType = (t: Tower, m: TdMove) => { const a = ABILITY[t.ab]?.type; return a?.startsWith('ate') && m.type === 'Normal' ? a.slice(3) : m.type; };
export const lvMult = (lv: number) => 1 + 0.42 * (lv - 1);
export function rangeOf(t: Tower, m = t.move, w: Weather = '', g: Pick<TdGame, 'mods'> = { mods: NO_MODS }): number { return (m.contact && ABILITY[t.ab]?.type === 'long' ? 3.4 : m.range) * knobs(g, t, m, w).range * (1 + 0.05 * (t.lv - 1)); }
const wxMult = (type: string, w: Weather) => (w === 'sun' ? (type === 'Fire' ? 1.25 : type === 'Water' ? 0.75 : 1) : w === 'rain' ? (type === 'Water' ? 1.25 : type === 'Fire' ? 0.75 : 1) : w === 'sand' ? (type === 'Rock' || type === 'Ground' ? 1.12 : 1) : w === 'snow' && type === 'Ice' ? 1.15 : 1);
/** Damage before the target's defences and type. */
export function powerOf(g: TdGame, t: Tower, m = t.move, w = weatherOf(g)): number {
  const k = knobs(g, t, m, w), type = ateType(t, m), own = species(t.mon.species).types.includes(type as never), a = ABILITY[t.ab];
  let p = m.bp * (m.phys ? t.A.atk : t.A.spa) * lvMult(t.lv) * k.dmg * wxMult(type, w) * (own || k.field ? k.stab : 1) * (type !== m.type ? 1.2 : 1) * (m.contact ? 1.25 : 1) * (1 + Math.min(0.6, t.run * k.moxie));
  if (a?.pinch === type && g.lives <= LIVES / 2) p *= 1.4;
  if (a?.type === 'defeat' && g.lives <= LIVES / 2) p *= 0.6;
  let aura = 0;
  for (const o of g.towers) { const b = ABILITY[o.ab], bk = b?.k; if (!bk?.aura || (o === t && !['Dark', 'Fairy', 'Steel'].includes(b!.type ?? ''))) continue; if (b!.type === 'special' ? m.phys : b!.type === 'sun' ? w !== 'sun' : b!.type && b!.type !== type) continue; if (Math.hypot(o.x - t.x, o.y - t.y) <= bk.auraRange! + 0.01) aura += bk.aura; }
  return p * (1 + aura);
}
export const cooldown = (g: TdGame, t: Tower, m = t.move, w = weatherOf(g)) => { const k = knobs(g, t, m, w); return (m.cd * FPS) / (t.haste * k.spd * (1 + (k.ramp ? Math.min(k.ramp, (g.waveT / FPS / 40) * k.ramp * 2) : 0))); };
export const typeMult = (type: string, foe: string[]) => (Dex.getImmunity(type, foe) ? 2 ** Dex.getEffectiveness(type, foe) : 0);
const SCALE = 0.0072;
/** Roughly how much a second it deals to an ordinary target (shown and used to pick the first move). */
export function dps(g: TdGame, t: Tower, m = t.move): number { const w = weatherOf(g); return Math.round(((powerOf(g, t, m, w) * SCALE * 100) / 115 / (cooldown(g, t, m, w) / FPS)) * (m.area ? 1.6 : 1)); }

function hurt(g: TdGame, f: Foe, t: Tower | undefined, dmg: number) {
  if (f.dead) return;
  f.hp -= dmg; f.hit = 5; if (t) t.dmg += dmg;
  if (f.hp > 0) return;
  f.dead = true; g.ko++;
  const gain = [5, 8, 15, 70][f.kind]! + Math.floor((g.fight.kind === 'endless' ? 10 + g.wave : g.fight.row + g.wave) / 3) + g.mods.koE + (t ? knobs(g, t, t.move, '').koE : 0); g.energy += gain;
  if (t) { t.kos++; t.run++; }
  const p = posAt(g, f.d); g.ev.push({ k: 'ko', x: p.x, y: p.y, boss: f.kind === 3, sp: f.sp });
}
function land(g: TdGame, s: Shot) {
  const t = g.towers.find(x => x.id === s.from), m = s.m, w = weatherOf(g), k = t ? knobs(g, t, m, w) : NONE, a = t && ABILITY[t.ab]?.type;
  const main = g.foes.find(f => f.id === s.to && !f.dead), at = main ? posAt(g, main.d) : { x: s.x, y: s.y };
  const list = m.area ? g.foes.filter(f => { if (f.dead) return false; const p = posAt(g, f.d); return Math.hypot(p.x - at.x, p.y - at.y) <= m.area; }) : main ? [main] : [];
  let top = 0;
  for (const f of list) {
    let mult = typeMult(s.type, f.types); if (mult > 0 && mult < 1) mult = Math.min(1, mult * k.weak); if (mult > 1) mult *= k.heat;
    if (!mult) { if (f === main) g.ev.push({ k: 'hit', x: at.x, y: at.y, type: s.type, dmg: 0, mult: 0, crit: false }); continue; }
    const D = (m.phys ? f.def : f.spd) * (1 - k.pierce) * (f.armor > 0 ? 0.75 : 1);
    const dmg = Math.max(1, Math.round(((s.dmg * SCALE * 100) / D) * mult * (s.crit ? k.crit : 1) * (m.area ? (f === main ? 0.8 : 0.6) : 1) * (a === 'mercy' && f.psn > 0 ? 1.5 : 1)));
    top = Math.max(top, dmg); hurt(g, f, t, dmg);
    if (f.dead) continue;
    const boss = f.kind === 3 ? 0.45 : 1, roll = (c: number) => c > 0 && g.r() < c * k.chance;
    if ((roll(m.brn) || (a === 'brn' && g.r() < 0.2) || (procOf(t, 'brn') && g.r() < procOf(t, 'brn'))) && !f.types.includes('Fire')) f.brn = FPS * 4;
    if ((roll(m.psn) || (a === 'psn' && g.r() < 0.25) || (procOf(t, 'psn') && g.r() < procOf(t, 'psn'))) && !f.types.includes('Poison') && !f.types.includes('Steel')) { f.psn = FPS * 5; f.psnN = Math.min(4, f.psnN + 1); }
    if (roll(m.slow) || (a === 'par' && g.r() < 0.2)) f.slow = Math.max(f.slow, FPS * 1.6 * boss);
    if (roll(m.stun) || (a === 'fln' && g.r() < 0.1) || (procOf(t, 'stun') && g.r() < procOf(t, 'stun'))) f.stun = Math.max(f.stun, FPS * 0.6 * boss);
    if (roll(m.def)) f.armor = FPS * 5;
    if (f === main) g.ev.push({ k: 'hit', x: at.x, y: at.y, type: s.type, dmg, mult, crit: s.crit, area: m.area > 0 });
  }
  if (!main && list.length) g.ev.push({ k: 'hit', x: at.x, y: at.y, type: s.type, dmg: top, mult: 1, crit: false, area: true });
  if (m.drain && t && top && g.r() < 0.12) g.energy += 1;
}
/** One step (1/30 s). Returns what happened (sounds and effects). */
export function tick(g: TdGame): TdEvent[] {
  if (g.over) return [];
  g.t++;
  const w = weatherOf(g);
  if (g.running) {
    g.waveT++;
    while (g.queue.length && g.queue[0]!.at <= g.waveT) g.foes.push(g.queue.shift()!.f);
  }
  const slows = g.towers.flatMap(t => [ABILITY[t.ab], ...t.perks].filter(a => a?.k?.slow).map(a => ({ t, a: a as Pick<Ab, 'k' | 'type'> })));
  for (const f of g.foes) {
    if (f.hit) f.hit--;
    if (f.brn > 0 && f.brn-- % 15 === 0) hurt(g, f, undefined, Math.max(1, Math.round(f.max * (f.kind === 3 ? 0.004 : 0.018))));
    if (f.psn > 0) { if (f.psn-- % 15 === 0) hurt(g, f, undefined, Math.max(1, Math.round(f.max * (f.kind === 3 ? 0.002 : 0.009) * f.psnN))); } else f.psnN = 0;
    if (f.armor > 0) f.armor--;
    if (f.dead) continue;
    if (f.stun > 0) { f.stun--; continue; }
    const p = posAt(g, f.d);
    let v = f.v;
    if (f.slow > 0) { f.slow--; v *= 0.6; }
    let drag = 0;
    for (const { t, a } of slows) if (Math.hypot(t.x - p.x, t.y - p.y) <= a.k!.auraRange! && (a.type === 'ground' ? !f.types.includes('Flying') : a.type === 'steel' ? f.types.includes('Steel') : true)) drag = Math.max(drag, a.k!.slow!);
    f.d += (v * (1 - drag)) / FPS;
    if (f.kind === 3 && --f.act <= 0) { // a boss roars: your nearest ones freeze for a moment (sturdy ones shorter)
      f.act = FPS * 7; g.ev.push({ k: 'roar', x: p.x, y: p.y, sp: f.sp });
      for (const t of g.towers) if (Math.hypot(t.x - p.x, t.y - p.y) <= 3.2 && !knobs(g, t, t.move, w).steady && !ABILITY[t.ab]?.k?.steady && !g.mods.steady) t.stun = Math.max(t.stun, Math.round(FPS * Math.max(0.8, 3.2 - t.bulk / 220)));
    }
    if (f.d >= g.len) { f.dead = true; const n = [1, 1, 2, 8][f.kind]!; g.lives = Math.max(0, g.lives - n); g.ev.push({ k: 'leak', n }); }
  }
  for (const s of g.shots) if (++s.t >= s.len) land(g, s); else { const f = g.foes.find(x => x.id === s.to); if (f && !f.dead) { const p = posAt(g, f.d); s.x = p.x; s.y = p.y; } }
  g.shots = g.shots.filter(s => s.t < s.len);
  g.foes = g.foes.filter(f => !f.dead);
  for (const t of g.towers) {
    if (t.lunge > 0) t.lunge--;
    if (t.stun > 0) { t.stun--; continue; }
    if (t.cd > 0) { t.cd--; continue; }
    const R = rangeOf(t, t.move, w, g), type = ateType(t, t.move);
    let best: Foe | null = null, bp = { x: 0, y: 0 }, score = -1;
    for (const f of g.foes) { const p = posAt(g, f.d); if (Math.hypot(p.x - t.x, p.y - t.y) > R) continue; const m = typeMult(type, f.types), sc = m ? 1000 + f.d : f.d; if (m && sc > score) { score = sc; best = f; bp = p; } }
    if (!best) continue;
    t.cd = cooldown(g, t, t.move, w); t.lunge = 8;
    const dx = bp.x - t.x, dy = bp.y - t.y; t.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : dy < 0 ? 1 : 0;
    g.shots.push({ from: t.id, to: best.id, x: bp.x, y: bp.y, x0: t.x, y0: t.y, t: 0, len: t.move.contact ? 4 : 7, type, dmg: powerOf(g, t, t.move, w), m: t.move, crit: g.r() < t.move.crit + knobs(g, t, t.move, w).critP, mult: 1 });
    g.ev.push({ k: 'shot', id: t.id });
  }
  if (g.lives <= 0) { g.over = 'lose'; g.running = false; g.ev.push({ k: 'lose' }); }
  else if (g.running && !g.queue.length && !g.foes.length) {
    g.running = false;
    const gain = 60 + (g.fight.kind === 'endless' ? 10 + g.wave : g.fight.row + g.wave) * 8 + g.mods.waveE + g.towers.reduce((a, t) => a + (ABILITY[t.ab]?.k?.energy ?? 0) + t.perks.reduce((b, p) => b + (p.k?.energy ?? 0), 0), 0);
    g.energy += gain; g.ev.push({ k: 'cleared', n: g.wave, gain });
    if (isLastWave(g)) { g.over = 'win'; g.ev.push({ k: 'win' }); }
  } else if (!g.running && g.auto && g.wave > 0 && ++g.rest > FPS * 3) startWave(g);
  const ev = g.ev; g.ev = [];
  return ev;
}
