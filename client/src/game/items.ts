import { eul } from './battle/josa';
import { Dex, koItem, koItemDesc, koSpecies, koType, koMove, TYPES, tmMoves, levelMoves } from './dex';
import type { RunOptions } from './types';
import { ascensionDef } from './meta';
import type { Rng } from './rng';

export type ItemKind = 'ball' | 'heal' | 'revive' | 'pp' | 'status' | 'level' | 'evo' | 'held' | 'mega' | 'z' | 'tm' | 'mint' | 'tera' | 'ability' | 'key';

export interface ItemDef {
  id: string;
  kind: ItemKind;
  price: number; // 0 = not sold
  ball?: number;
  heal?: number; // HP amount; 9999 = full
  cure?: boolean;
  revive?: number; // fraction
  pp?: number; // pp restored; `all` restores every move
  all?: boolean;
  battle?: boolean; // usable in battle
}

const I = (id: string, kind: ItemKind, price: number, extra: Partial<ItemDef> = {}): ItemDef => ({ id, kind, price, ...extra });

const BASE: ItemDef[] = [
  I('pokeball', 'ball', 200, { ball: 1, battle: true }),
  I('greatball', 'ball', 600, { ball: 1.5, battle: true }),
  I('ultraball', 'ball', 1200, { ball: 2, battle: true }),
  I('masterball', 'ball', 0, { ball: 255, battle: true }),
  I('potion', 'heal', 300, { heal: 20, battle: true }),
  I('superpotion', 'heal', 700, { heal: 60, battle: true }),
  I('hyperpotion', 'heal', 1500, { heal: 120, battle: true }),
  I('maxpotion', 'heal', 2500, { heal: 9999, battle: true }),
  I('fullrestore', 'heal', 3000, { heal: 9999, cure: true, battle: true }),
  I('fullheal', 'status', 400, { cure: true, battle: true }),
  I('revive', 'revive', 2000, { revive: 0.5, battle: true }),
  I('maxrevive', 'revive', 4000, { revive: 1, battle: true }),
  I('ether', 'pp', 1200, { pp: 10, battle: true }),
  I('elixir', 'pp', 3000, { pp: 10, all: true, battle: true }),
  I('rarecandy', 'level', 2500),
  I('linkingcord', 'evo', 3000),
  I('abilitycapsule', 'ability', 5000),
  I('abilitypatch', 'ability', 0),
];

export const STONES = ['firestone', 'waterstone', 'thunderstone', 'leafstone', 'moonstone', 'sunstone', 'shinystone', 'duskstone', 'dawnstone', 'icestone', 'ovalstone'];
const TRADE_ITEMS = ['metalcoat', 'kingsrock', 'dragonscale', 'upgrade', 'dubiousdisc', 'protector', 'electirizer', 'magmarizer', 'reapercloth', 'prismscale', 'whippeddream', 'sachet', 'deepseatooth', 'deepseascale', 'razorclaw', 'razorfang', 'galaricacuff', 'galaricawreath', 'auspiciousarmor', 'maliciousarmor', 'sweetapple', 'tartapple', 'syrupyapple', 'crackedpot', 'chippedpot', 'metalalloy'];
export const HELD = [
  'leftovers', 'lifeorb', 'choiceband', 'choicespecs', 'choicescarf', 'focussash', 'assaultvest', 'rockyhelmet', 'expertbelt',
  'sitrusberry', 'lumberry', 'weaknesspolicy', 'eviolite', 'heavydutyboots', 'blacksludge', 'airballoon', 'shellbell', 'quickclaw',
  'scopelens', 'widelens', 'muscleband', 'wiseglasses', 'lightclay', 'mentalherb', 'whiteherb', 'powerherb', 'redcard', 'ejectbutton',
  'safetygoggles', 'covertcloak', 'clearamulet', 'loadeddice', 'boosterenergy', 'charcoal', 'mysticwater', 'miracleseed', 'magnet',
  'nevermeltice', 'blackbelt', 'poisonbarb', 'softsand', 'sharpbeak', 'twistedspoon', 'silverpowder', 'hardstone', 'spelltag',
  'dragonfang', 'blackglasses', 'silkscarf', 'fairyfeather', 'flameorb', 'toxicorb', 'bigroot', 'damprock', 'heatrock', 'smoothrock', 'icyrock',
];
const MEGA_STONES = Dex.items.all().filter(i => i.megaStone && !i.isNonstandard?.includes('CAP')).map(i => i.id);
const Z_CRYSTALS = Dex.items.all().filter(i => i.zMove && !i.isNonstandard?.includes('CAP')).map(i => i.id);

export const ITEMS: Record<string, ItemDef> = {};
for (const d of BASE) ITEMS[d.id] = d;
for (const id of STONES) ITEMS[id] = I(id, 'evo', 2100);
for (const id of TRADE_ITEMS) ITEMS[id] = I(id, 'evo', 0);
for (const id of HELD) ITEMS[id] = I(id, 'held', 4000);
for (const id of MEGA_STONES) ITEMS[id] = I(id, 'mega', 0);
for (const id of Z_CRYSTALS) ITEMS[id] = I(id, 'z', 0);
ITEMS.mint = I('mint', 'mint', 3000);
ITEMS.terashard = I('terashard', 'tera', 3000);

/** Bag keys: plain item ids, or "tm:<move>" for technical machines. */
export function itemDef(key: string): ItemDef {
  if (key.startsWith('tm:')) return { id: key, kind: 'tm', price: 3000 };
  return ITEMS[key] ?? I(key, 'held', 0);
}
export function itemName(key: string): string {
  if (key.startsWith('tm:')) return `기술머신 (${koMove(key.slice(3))})`;
  if (key.startsWith('expcandy')) return { expcandyxs: '경험사탕XS', expcandys: '경험사탕S', expcandym: '경험사탕M', expcandyl: '경험사탕L', expcandyxl: '경험사탕XL' }[key] ?? key;
  if (key === 'mint') return '민트 (성격 변경)';
  if (key === 'terashard') return '테라피스 (테라스탈 타입 변경)';
  return koItem(key);
}
export function itemDesc(key: string): string {
  if (key.startsWith('expcandy')) return '외부 박스의 포켓몬에게 먹이면 경험치를 얻는다. (테라 레이드 보상)';
  const d = itemDef(key);
  switch (d.kind) {
    case 'ball': return d.ball! >= 255 ? '반드시 잡을 수 있는 볼.' : `포획률 ${d.ball}배.`;
    case 'heal': return d.heal! >= 9999 ? `HP를 모두 회복${d.cure ? '하고 상태이상도 고친다' : '한다'}.` : `HP를 ${d.heal} 회복한다.`;
    case 'status': return '모든 상태이상을 고친다.';
    case 'revive': return d.revive! >= 1 ? '기절한 포켓몬을 HP 전부로 되살린다.' : '기절한 포켓몬을 HP 절반으로 되살린다.';
    case 'pp': return d.all ? '모든 기술의 PP를 10 회복한다.' : 'PP를 10 회복한다.';
    case 'level': return '레벨을 1 올린다.';
    case 'evo': return key === 'linkingcord' ? '통신교환으로 진화하는 포켓몬을 진화시킨다.' : koItemDesc(key) ?? '특정 포켓몬을 진화시킨다.';
    case 'tm': {
      const m = Dex.moves.get(key.slice(3));
      const cat = m.category === 'Physical' ? '물리' : m.category === 'Special' ? '특수' : '변화';
      return `포켓몬에게 ${eul(koMove(m.id))} 가르친다. (${koType(m.type)} · ${cat}${m.basePower ? ` · 위력 ${m.basePower}` : ''}${m.accuracy === true ? '' : ` · 명중 ${m.accuracy}`})`;
    }
    case 'mint': return '포켓몬의 성격을 원하는 것으로 바꾼다.';
    case 'tera': return '테라스탈 타입을 원하는 타입으로 바꾼다.';
    case 'ability': return key === 'abilitypatch' ? '숨겨진 특성으로 바꾼다.' : '일반 특성 두 가지를 서로 바꾼다.';
    case 'mega': return `${Dex.items.get(key).megaStone ? koSpecies(Object.keys(Dex.items.get(key).megaStone!)[0]) + '에게 ' : ''}지니게 하면 메가진화할 수 있다.`;
    case 'z': return koItemDesc(key) ?? '지니게 하면 Z기술을 쓸 수 있다.';
    default: {
      return koItemDesc(key) ?? '지니게 하는 도구.';
    }
  }
}

export function sellPrice(key: string): number {
  const p = itemDef(key).price || 2000;
  return Math.floor(p / 2);
}

export function typeName(t: string) {
  return koType(t);
}

/** Random reward offers after a battle (pick one of three), scaled by stage. */
export function rollRewards(rng: Rng, stage: number, opts: RunOptions, count = 3, elite = false, party: string[] = []): string[] {
  const out: string[] = [];
  const tier = Math.min(3, Math.floor((stage - 1) / 3) + (elite ? 1 : 0));
  const pools: [string[], number][] = [
    [['pokeball', 'greatball', 'potion', 'superpotion', 'fullheal', 'ether'], [8, 4, 2, 1][tier]],
    [['greatball', 'ultraball', 'hyperpotion', 'revive', 'elixir', 'rarecandy'], [3, 6, 5, 4][tier]],
    [['ultraball', 'maxpotion', 'fullrestore', 'maxrevive', 'rarecandy', 'linkingcord', ...(elite ? [] : ['mint']), 'abilitycapsule'], [0, 2, 4, 5][tier]],
    [STONES, 2],
    // Elite trainers pay out in held items instead of mints and TMs.
    [HELD, [1, 2, 3, 4][tier] + (elite ? 3 : 0)],
    [['tm'], elite ? 0 : [0.5, 1, 1, 1][tier]],
  ];
  if (opts.gimmicks.mega) {
    // Prefer stones that someone in the party can use.
    const usable = MEGA_STONES.filter(m => Object.keys(Dex.items.get(m).megaStone ?? {}).some(sp => party.some(p => Dex.species.get(p).baseSpecies === sp)));
    pools.push([usable.length ? usable : MEGA_STONES, [0, 1, 2, 2][tier]]);
  }
  if (opts.gimmicks.z) pools.push([Z_CRYSTALS.filter(z => Dex.items.get(z).zMoveType), [0, 1, 1, 2][tier]]);
  if (opts.gimmicks.tera) pools.push([['terashard'], [0, 1, 1, 1][tier]]);
  if (tier >= 3 && elite) pools.push([['masterball', 'abilitypatch'], 1]);
  for (let i = 0; i < count * 6 && out.length < count; i++) {
    const pool = rng.weighted(pools.filter(([, w]) => w > 0));
    let key = rng.pick(pool);
    if (key === 'tm') key = 'tm:' + rng.pick(usefulTMs(party));
    if (!out.includes(key)) out.push(key);
  }
  return out;
}

/** TMs worth offering: moves someone in the party can learn (falls back to the whole pool). */
export function usefulTMs(party: string[]): string[] {
  if (!party.length) return TM_POOL;
  const can = new Set(party.flatMap(sp => [...tmMoves(sp), ...levelMoves(sp).map(([, m]) => m)]));
  const ok = TM_POOL.filter(m => can.has(m));
  return ok.length ? ok : TM_POOL;
}

/** Moves offered as TMs: damaging moves and common utility, excluding signature / nonstandard ones. */
export const TM_POOL = Dex.moves
  .all()
  .filter(m => !m.isNonstandard && !m.isZ && !m.isMax && m.id !== 'struggle' && (m.basePower >= 60 || ['swordsdance', 'nastyplot', 'calmmind', 'bulkup', 'dragondance', 'protect', 'substitute', 'willowisp', 'thunderwave', 'toxic', 'recover', 'roost', 'stealthrock', 'uturn', 'voltswitch', 'trickroom', 'taunt', 'agility', 'reflect', 'lightscreen', 'leechseed', 'spikes', 'rest', 'sleeptalk', 'irondefense', 'quiverdance', 'shellsmash'].includes(m.id)) && !m.flags.nosleeptalk && m.basePower < 200)
  .map(m => m.id);

export function shopStock(rng: Rng, stage: number, opts: RunOptions, party: string[] = []): string[] {
  const base = ['pokeball', 'greatball', 'potion', 'superpotion', 'fullheal', 'revive', 'ether'];
  if (stage >= 3) base.push('ultraball', 'hyperpotion', 'elixir');
  if (stage >= 6) base.push('maxpotion', 'fullrestore', 'maxrevive');
  const extras = new Set<string>();
  extras.add(rng.pick(STONES));
  extras.add(rng.pick(STONES));
  extras.add(rng.pick(HELD));
  extras.add(rng.pick(HELD));
  extras.add('tm:' + rng.pick(usefulTMs(party)));
  if (rng.chance(0.4)) extras.add('linkingcord');
  if (rng.chance(0.3)) extras.add('mint');
  if (rng.chance(0.2)) extras.add('abilitycapsule');
  if (opts.gimmicks.tera && rng.chance(0.3)) extras.add('terashard');
  return [...base, ...extras];
}
export function shopPrice(key: string, ascension: number): number {
  const p = itemDef(key).price || 3000;
  return Math.round(p * ascensionDef(ascension).shopMult);
}

export { TYPES, MEGA_STONES, Z_CRYSTALS };
