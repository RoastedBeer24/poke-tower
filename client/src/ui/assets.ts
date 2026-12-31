import assets from '../data/gen/assets.json';
import { species, toID, Dex, moveType } from '../game/dex';

// 2D sprites, item icons, trainers and battle arenas come from PokeRogue's public asset repository.
export const PR = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta/images';
const POKEAPI = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
const A = assets as {
  pokemon: Record<string, string>;
  noBack: string[];
  noShiny: string[];
  female: string[];
  items: Record<string, string>;
  itemFiles: string[];
  trainers: string[];
  arenas: string[];
};
const noBack = new Set(A.noBack);
const noShiny = new Set(A.noShiny);
const itemFiles = new Set(A.itemFiles);
const trainerSet = new Set(A.trainers);
const arenaSet = new Set(A.arenas);

/** Fan-made Megas (game/battle/custom.ts FAN_MEGAS, tools/fanmega.py) and the 포모나 forms (battle/regionForms.ts,
 *  tools/regionforms.py): atlases of our own in public/pokemon. */
const LOCAL_MONS: Record<string, string> = { flygonmega: '330-mega', jumpluffmega: '189-mega', infernapemega: '392-mega', empoleonmega: '395-mega', torterramega: '389-mega', serperiormega: '497-mega', samurottmega: '503-mega', parasectmega: '47-mega', tropiusmega: '357-mega', whiscashmega: '340-mega', bronzongmega: '437-mega', torkoalmega: '324-mega', palossandmega: '770-mega', musharnapomona: '518-pomona', starmiepomona: '121-pomona', noctowlpomona: '164-pomona', mightyenapomona: '262-pomona', toxicroakpomona: '454-pomona', dragalgepomona: '691-pomona', tsareenapomona: '763-pomona', swannapomona: '581-pomona', dustoxpomona: '269-pomona', lucariopomona: '448-pomona', auroruspomona: '699-pomona' };
const LOCAL_KEYS = new Set(Object.values(LOCAL_MONS));
export function monKey(id: string): string {
  const s = species(id);
  return LOCAL_MONS[s.id] ?? A.pokemon[s.id] ?? String(s.num);
}

/**
 * The PokeRogue sprite of a forme on the field when Showdown's id is not enough: Minior's shell (Minior-Meteor) is one
 * forme for every core colour, but each colour has its own (774-orange-meteor), so the Pokemon's own colour picks it.
 * Xerneas stands on the field in its Active Mode (everywhere else it is shown at rest, as in the games).
 */
export function fieldKey(fieldSpecies: string, own?: string): string | undefined {
  if (toID(fieldSpecies) === 'xerneas') return '716-active';
  if (toID(fieldSpecies) !== 'miniormeteor') return undefined;
  const o = own ? species(own) : undefined;
  const colour = o && o.baseSpecies === 'Minior' && o.forme && o.forme !== 'Meteor' ? o.forme.toLowerCase() : 'red';
  return `774-${colour}-meteor`;
}

/** Atlas base URLs (without extension) to try in order. `key`: a PokeRogue file to use instead (fieldKey). */
export function monAtlas(id: string, opts: { back?: boolean; shiny?: boolean; key?: string } = {}): string[] {
  const key = opts.key ?? monKey(id);
  const base = String(species(id).num);
  const out: string[] = [];
  const root = LOCAL_KEYS.has(key) ? `${import.meta.env.BASE_URL}pokemon` : `${PR}/pokemon`;
  const dir = (back: boolean, shiny: boolean) => `${root}/${back ? 'back/' : ''}${shiny ? 'shiny/' : ''}`;
  const back = !!opts.back && !noBack.has(key);
  if (opts.shiny && !noShiny.has(key)) out.push(dir(back, true) + key);
  out.push(dir(back, false) + key);
  if (key !== base) out.push(dir(back, false) + base);
  return out;
}
export const monStatic = (id: string) => `${POKEAPI}/pokemon/${species(id).num}.png`;
export const monIcon7 = (num: number) => `${POKEAPI}/pokemon/versions/generation-vii/icons/${num}.png`;
export const monStaticNum = (num: number) => `${POKEAPI}/pokemon/${num}.png`;

/** Stones of the owner's Megas that borrow an official stone's icon of like colours. */
const STONE_LIKE: Record<string, string> = { parasectite: 'scizorite', tropiusite: 'abomasite', whiscashite: 'gyaradosite', bronzongite: 'metagrossite', torkoalite: 'cameruptite', palossandite: 'tyranitarite' };
const EXTRA_ICONS: Record<string, string> = {
  ppmax: `${POKEAPI}/items/pp-max.png`, hpup: `${POKEAPI}/items/hp-up.png`, oddkeystone: `${POKEAPI}/items/odd-keystone.png`, freshwater: `${POKEAPI}/items/fresh-water.png`, gimmighoulcoin: `${POKEAPI}/items/gimmighoul-coin.png`, relicgold: `${POKEAPI}/items/relic-gold.png`,
  xspeed: `${POKEAPI}/items/x-speed.png`, escaperope: `${POKEAPI}/items/escape-rope.png`, bigpearl: `${POKEAPI}/items/big-pearl.png`, amuletcoin: 'amulet_coin', expshare: `${POKEAPI}/items/exp-share.png`, luckyegg: `${POKEAPI}/items/lucky-egg.png`, smokeball: `${POKEAPI}/items/smoke-ball.png`, soothebell: `${POKEAPI}/items/soothe-bell.png`, starpiece: `${POKEAPI}/items/star-piece.png`, prettyfeather: `${POKEAPI}/items/pretty-wing.png`, superpotion: 'super_potion', hyperpotion: 'hyper_potion', maxpotion: 'max_potion', maxrevive: 'max_revive', rarecandy: 'rare_candy',
  abilitycapsule: 'ability_capsule', expcandyxs: `${POKEAPI}/items/exp-candy-xs.png`, expcandys: `${POKEAPI}/items/exp-candy-s.png`, expcandym: `${POKEAPI}/items/exp-candy-m.png`, expcandyl: `${POKEAPI}/items/exp-candy-l.png`, expcandyxl: `${POKEAPI}/items/exp-candy-xl.png`, fullrestore: 'full_restore', fullheal: 'full_heal', maxether: 'max_ether', maxelixir: 'max_elixir',
};
const EXTRA_FALLBACK: Record<string, string> = Object.fromEntries(Object.keys(EXTRA_ICONS).map(k => [k, `${POKEAPI}/items/${EXTRA_ICONS[k].replace(/_/g, '-')}.png`]));

export function itemSrcs(key: string): string[] {
  let id = key;
  if (key.startsWith('tm:')) {
    const t = moveType(key.slice(3)).toLowerCase(); // Hidden Power: Dark (perfect IVs)
    return [`${PR}/items/tm_${t}.png`];
  }
  id = toID(id);
  // Items outside Showdown's item list (and Z-Crystals) need their file names spelled out.
  // Fan Mega stones: Flygonite has its own icon (tools/fanmega.py); Jumpluffite borrows Venusaurite's green stone.
  if (id === 'flygonite') return [`${import.meta.env.BASE_URL}items/flygonite.png`];
  if (id === 'jumpluffite') id = 'venusaurite';
  if (id === 'infernapite') id = 'blazikenite';
  if (id === 'empoleonite') id = 'swampertite';
  if (id === 'torterrite') id = 'venusaurite';
  if (id === 'serperiorite') id = 'sceptilite';
  if (id === 'samurottite') id = 'galladite';
  id = STONE_LIKE[id] ?? id;
  const extra = EXTRA_ICONS[id];
  if (extra) return extra.startsWith('http') ? [extra] : [`${PR}/items/${extra}.png`, ...(EXTRA_FALLBACK[id] ? [EXTRA_FALLBACK[id]] : [])];
  const mapped = A.items[id];
  const out: string[] = [];
  if (mapped?.startsWith('ball:')) out.push(`${PR}/pokeball/${mapped.slice(5)}.png`);
  else if (mapped && itemFiles.has(mapped)) out.push(`${PR}/items/${mapped}.png`);
  else if (itemFiles.has(id)) out.push(`${PR}/items/${id}.png`);
  const it = Dex.items.get(id);
  const name = it.name;
  if (name && it.zMove) out.push(`${POKEAPI}/items/${name.toLowerCase().replace(/ /g, '-')}--held.png`);
  if (name) out.push(`${POKEAPI}/items/${name.toLowerCase().replace(/é/g, 'e').replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')}.png`);
  return out;
}

const TRAINER_ALIAS: Record<string, string> = {
  ltsurge: 'lt_surge', crasherwake: 'crasher_wake', tateandliza: 'tate', teamrocket: 'rocket_grunt_m', teamflare: 'flare_grunt_m',
  silver: 'rival_m', youngster: 'youngster_m', lass: 'school_kid_f', bugcatcher: 'bug_catcher', acetrainer: 'ace_trainer_m',
  acetrainerf: 'ace_trainer_f', scientist: 'scientist_m', psychic: 'psychic_m', blackbelt: 'black_belt_m', aromalady: 'aroma_lady',
  pokemonranger: 'ranger_m', swimmer: 'swimmer_m', hexmaniac: 'hex_maniac', veteran: 'veteran_m', worker: 'worker_m', dragontamer: 'dragon_tamer',
  picnicker: 'camper_f', ilima: 'youngster_m', lana: 'swimmer_f', kiawe: 'firebreather', mallow: 'school_kid_f', sophocles: 'scientist_m',
  mina: 'artist', nanu: 'officer', hapu: 'hiker', hop: 'rival_m', rose: 'rose', n: 'unknown_m', ghetsis: 'ghetsis', lysandre: 'lysandre',
  rika: 'rika', hassel: 'hassel', larry: 'larry', poppy: 'poppy', geeta: 'geeta', blue: 'blue', red: 'red', leon: 'leon',
  camper: 'camper_m', bird_keeper: 'bird_keeper_m', tuber: 'preschooler_m', tuber_f: 'preschooler_f', ninja_boy: 'youngster_m', expert_m: 'veteran_m', gentleman: 'rich_m', lady: 'rich_f',
};
export function trainerKey(sprite: string): string {
  const k = TRAINER_ALIAS[sprite] ?? sprite.replace(/-/g, '_');
  return trainerSet.has(k) ? k : 'unknown_m';
}
/** The protagonists' own battle art (tools/town/hero.py): hero_m / hero_f (hero_m_ms / hero_f_ms: the same, with the
 *  Masters portrait as avatar). */
export const isHero = (sprite: string) => /^hero_[mf](_ms)?$/.test(sprite);
const heroSprite = (sprite: string) => sprite.replace(/_ms$/, '');
/** Battle art made from the owner's own pictures (tools/town/npcs.py `battle`), served locally like the heroes'. */
export const isLocalTrainer = (sprite: string) => isHero(sprite) || SD_TRAINERS.has(sprite);
/** Named trainers PokeRogue has no art for: Showdown's sprites, served locally (tools/sdtrainers.py → public/trainers/sd). */
export const SD_TRAINERS = new Set(['silver', 'n', 'tateandliza', 'hop', 'ilima', 'lana', 'kiawe', 'mallow', 'sophocles', 'mina', 'nanu', 'hapu',
  'palmer', 'thorton', 'dahlia', 'evelyn', 'dana', 'morgan', 'nita']);
export const trainerAtlas = (sprite: string) => (SD_TRAINERS.has(sprite) ? `${import.meta.env.BASE_URL}trainers/sd/${sprite}`
  : isLocalTrainer(sprite) ? `${import.meta.env.BASE_URL}trainers/${heroSprite(sprite)}` : `${PR}/trainer/${trainerKey(sprite)}`);

/** Fishing icons (PokeAPI item sprites in public/fish): bait, tackle, rods, treasures (games/fishing.ts). */
export const fishIcon = (id: string) => import.meta.env.BASE_URL + 'fish/' + id + '.png';
export function arena(biome: string) {
  const k = biome.replace(/-/g, '_');
  const key = arenaSet.has(k) ? k : 'plains';
  return { bg: `${PR}/arenas/${key}_bg.png`, player: `${PR}/arenas/${key}_a.png`, enemy: `${PR}/arenas/${key}_b.png` };
}

/** Player character choices (PokeRogue trainer art) until custom art is provided. */
/** The basic avatars: the two protagonists (other trainers are special avatars, unlocked by achievements). */
export const AVATARS = ['hero_m', 'hero_f', 'hero_m_ms', 'hero_f_ms'];
