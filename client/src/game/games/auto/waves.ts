// The rounds of a game and who comes down the road in each. A game draws its foe types and its three 우두머리 at the start (shown from
// the first round), and every wave is worked out from the game's seed and the round, so a reload meets the same wave.
import { Rng } from '../../rng';

export const ROUNDS = 12, HIDDEN_ROUND = 13;
export type RoundKind = 'pack' | 'elite' | 'boss';
/** Kind and time limit (seconds) of rounds 1-13 (index 0 unused). */
export const ROUND: { kind: RoundKind; limit: number }[] = [
  { kind: 'pack', limit: 0 }, { kind: 'pack', limit: 45 }, { kind: 'pack', limit: 45 }, { kind: 'pack', limit: 55 }, { kind: 'elite', limit: 60 }, { kind: 'pack', limit: 60 }, { kind: 'boss', limit: 95 },
  { kind: 'pack', limit: 80 }, { kind: 'elite', limit: 85 }, { kind: 'pack', limit: 95 }, { kind: 'pack', limit: 95 }, { kind: 'elite', limit: 110 }, { kind: 'boss', limit: 120 }, { kind: 'boss', limit: 120 },
];
export const roundKind = (r: number) => ROUND[r]?.kind ?? 'pack';
/** HP a normal round can cost at most; what one foe that gets through costs. */
export const LEAK_CAP = 10, LEAK = { grunt: 1, runner: 1, brute: 1, shooter: 1, flyer: 1, elite: 3, boss: 12 } as const;
export type FoeKind = keyof typeof LEAK;

/** A type's wild Pokemon: small (packs and runners), mid (shoots from afar), big (slow and tough, and the elite), flyer. */
export const FOES: Record<string, { s: string; m: string; b: string; f: string }> = {
  Normal: { s: 'lechonk', m: 'stantler', b: 'tauros', f: 'pidove' }, Fire: { s: 'slugma', m: 'ponyta', b: 'camerupt', f: 'fletchinder' }, Water: { s: 'barboach', m: 'remoraid', b: 'wailmer', f: 'wingull' },
  Electric: { s: 'voltorb', m: 'electrike', b: 'manectric', f: 'emolga' }, Grass: { s: 'sunkern', m: 'cacnea', b: 'tangela', f: 'skiploom' }, Ice: { s: 'snom', m: 'smoochum', b: 'beartic', f: 'delibird' },
  Fighting: { s: 'tyrogue', m: 'meditite', b: 'throh', f: 'hawlucha' }, Poison: { s: 'ekans', m: 'koffing', b: 'weezing', f: 'golbat' }, Ground: { s: 'diglett', m: 'baltoy', b: 'hippowdon', f: 'gligar' },
  Flying: { s: 'spearow', m: 'taillow', b: 'pelipper', f: 'fearow' }, Psychic: { s: 'gothita', m: 'elgyem', b: 'slowbro', f: 'sigilyph' }, Bug: { s: 'wurmple', m: 'kricketot', b: 'pinsir', f: 'yanma' },
  Rock: { s: 'nosepass', m: 'lunatone', b: 'onix', f: 'archen' }, Ghost: { s: 'phantump', m: 'misdreavus', b: 'trevenant', f: 'drifloon' }, Dragon: { s: 'noibat', m: 'dragonair', b: 'druddigon', f: 'noivern' },
  Dark: { s: 'purrloin', m: 'nickit', b: 'scrafty', f: 'vullaby' }, Steel: { s: 'klink', m: 'mawile', b: 'copperajah', f: 'skarmory' }, Fairy: { s: 'spritzee', m: 'dedenne', b: 'slurpuff', f: 'cutiefly' },
};
/** 우두머리: a big Pokemon with a way of its own (`twist`, what the arena makes of it). */
export interface BossDef { id: string; twist: 'armor' | 'bulk' | 'venom' | 'stomp' | 'rage' | 'erupt' | 'call' | 'charge' | 'barrier' | 'soar'; text: string; legend?: true }
export const BOSSES: BossDef[] = [
  { id: 'steelix', twist: 'armor', text: '단단한 몸: 물리 공격으로 받는 피해가 절반 가까이 줄어요. 특수 공격이 잘 통해요.' },
  { id: 'wailord', twist: 'bulk', text: '거대한 몸: HP가 아주 많고 조금씩 회복해요. 오래 때릴 수 있게 길게 막으세요.' },
  { id: 'drapion', twist: 'venom', text: '맹독: 막고 있는 포켓몬이 독에 걸려요. 회복이나 여럿이 나눠 막기가 필요해요.' },
  { id: 'golurk', twist: 'stomp', text: '땅울림: 몇 초마다 둘레의 포켓몬을 모두 때리고 잠깐 멈춰 세워요.' },
  { id: 'pangoro', twist: 'rage', text: '분노: HP가 절반 아래로 내려가면 빨라지고 세져요. 그 전에 몰아치세요.' },
  { id: 'camerupt', twist: 'erupt', text: '분화: 몇 초마다 멀리까지 불덩이를 뿌려요. 멀리 선 포켓몬도 안전하지 않아요.' },
  { id: 'kangaskhan', twist: 'call', text: '무리 부르기: HP가 깎일 때마다 야생 포켓몬을 불러요.' },
  { id: 'tauros', twist: 'charge', text: '돌진: 막히지 않은 동안 몇 초마다 빠르게 내달려요. 일찍 막아 세우세요.' },
  { id: 'mewtwo', twist: 'barrier', text: '배리어: 몇 초마다 보호막을 두르고 둘레를 염력으로 때려요.', legend: true },
  { id: 'rayquaza', twist: 'soar', text: '날아오름: 아무도 막을 수 없어요. 지나가는 동안 쏟아부어야 해요.', legend: true },
  { id: 'groudon', twist: 'erupt', text: '대지의 힘: 몇 초마다 멀리까지 불덩이를 뿌리고, 물리 공격에 단단해요.', legend: true },
];
export const bossOf = (id: string) => BOSSES.find(b => b.id === id)!;
/** Three 우두머리 of a game: rounds 6 and 12, and the hidden one. */
export function drawBosses(rng: Rng): [string, string, string] { const a = rng.shuffle(BOSSES.filter(b => !b.legend).map(b => b.id)); return [a[0]!, a[1]!, rng.pick(BOSSES.filter(b => b.legend)).id]; }

export interface Spawn { t: number; kind: FoeKind; sp: string; type: string; lane: number }
export interface Wave { round: number; kind: RoundKind; limit: number; boss?: string; spawns: Spawn[] }
/** How strong a round's foes are (HP / attack factor of one ordinary foe) and how many points of foes come. */
export const foeHp = (r: number, level: number) => 62 * 1.3 ** (r - 1) * (1 + 0.1 * (level - 1));
export const foeAtk = (r: number, level: number) => 11 * 1.17 ** (r - 1) * (1 + 0.05 * (level - 1));
const POINTS = [0, 4, 6, 8, 9, 12, 8, 15, 15, 19, 22, 22, 14, 20];
const COST: Record<FoeKind, number> = { grunt: 1, runner: 0.8, brute: 2.4, shooter: 1.4, flyer: 1.4, elite: 6, boss: 0 };
/** The wave of a round: packs by cost until the round's points are spent, elites and the 우두머리 on their rounds. */
export function waveOf(seed: number, round: number, types: string[], bosses: string[], lanes: number, rules: string[] = []): Wave {
  const rng = new Rng((seed ^ Math.imul(round, 0x9e3779b1)) >>> 0), kind = roundKind(round), limit = ROUND[round]!.limit, spawns: Spawn[] = [];
  let pts = POINTS[round]! * (rules.includes('horde') ? 1.2 : 1), t = 1.5;
  const span = limit * 0.5, storm = rules.includes('storm');
  const put = (k: FoeKind, at: number, type = rng.pick(types)) => { const f = FOES[type]!; spawns.push({ t: Math.round(at * 10) / 10, kind: k, type, sp: k === 'shooter' ? f.m : k === 'flyer' ? f.f : k === 'brute' || k === 'elite' ? f.b : f.s, lane: rng.int(0, lanes - 1) }); };
  const boss = kind === 'boss' ? bosses[round === 6 ? 0 : round === ROUNDS ? 1 : 2] : undefined;
  if (kind === 'elite') { const n = round >= 11 ? 3 : round >= 8 ? 2 : 1; for (let i = 0; i < n; i++) { put('elite', span * (0.35 + 0.3 * i)); pts -= 3; } }
  const kinds: [FoeKind, number][] = [['grunt', 5], ['runner', round >= 2 ? 2.5 : 0], ['brute', round >= 3 ? 2 : 0], ['shooter', round >= 4 ? 2 : 0], ['flyer', round >= 5 ? (storm ? 3.5 : 1.6) : 0]];
  const list: FoeKind[] = [];
  while (pts > 0.5) { const k = rng.weighted(kinds.filter(x => x[1] > 0)); list.push(k); pts -= COST[k]; }
  const gap = Math.max(0.35, (span - 2) / Math.max(1, list.length));
  for (const k of list) { put(k, t); t += gap * (0.6 + rng.next() * 0.8); }
  if (boss) spawns.push({ t: 4, kind: 'boss', sp: boss, type: '', lane: rng.int(0, lanes - 1) });
  spawns.sort((a, b) => a.t - b.t);
  return { round, kind, limit, boss, spawns };
}
