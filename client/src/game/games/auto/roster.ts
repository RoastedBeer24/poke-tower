// 포켓몬 오토배틀 (위수 협의 방식): who can be bought. A line = the form you buy and the form it has after 승급 (three of a kind, once).
// The battle core (game/games/front) owns the real roster, positions and 기술; until it is merged this file also carries a stand-in
// list (`STANDIN`). What stays mine either way: a Pokemon's 등급 (`grade`), its 표식 (`MARKS`) and the pool a game draws.
import { species } from '../../dex';
import { Rng } from '../../rng';

export type Grade = 1 | 2 | 3 | 4 | 5 | 6;
export type Pos = 'van' | 'grd' | 'def' | 'snp' | 'cst' | 'med' | 'sup' | 'spc';
export const POS: Record<Pos, { name: string; short: string; does: string }> = {
  van: { name: '뱅가드', short: '뱅', does: '앞에서 먼저 막고 기술을 자주 써요.' }, grd: { name: '가드', short: '가', does: '길을 막고 세게 때려요.' },
  def: { name: '디펜더', short: '디', does: '적 셋을 막아 세워요.' }, snp: { name: '스나이퍼', short: '스', does: '멀리서 빠르게 쏴요.' },
  cst: { name: '캐스터', short: '캐', does: '멀리서 특수 공격으로 여럿을 때려요.' }, med: { name: '메딕', short: '메', does: '다친 포켓몬을 회복해요.' },
  sup: { name: '서포터', short: '서', does: '적을 느리게 하고 멈춰 세워요.' }, spc: { name: '스페셜리스트', short: '특', does: '재빠르게 급소를 노려요.' },
};
export const POS_IDS = Object.keys(POS) as Pos[];
export type Mark = 'pickup' | 'luck' | 'grit' | 'copy' | 'loner';
export interface Line { id: string; top: string; grade: Grade; pos: Pos; move: string }

const L = (grade: Grade, pos: Pos, id: string, top: string, move: string): Line => ({ id, top, grade, pos, move });
/** The stand-in roster (goes when the battle core's is merged). */
const STANDIN: Line[] = [
  // Ⅰ
  L(1, 'sup', 'caterpie', 'butterfree', 'sleeppowder'), L(1, 'van', 'weedle', 'beedrill', 'twineedle'), L(1, 'snp', 'pidgey', 'pidgeot', 'airslash'), L(1, 'van', 'rattata', 'raticate', 'hyperfang'),
  L(1, 'def', 'geodude', 'golem', 'rockslide'), L(1, 'grd', 'poliwag', 'poliwrath', 'waterfall'), L(1, 'med', 'hoppip', 'jumpluff', 'synthesis'), L(1, 'sup', 'whismur', 'exploud', 'hypervoice'),
  L(1, 'spc', 'seedot', 'shiftry', 'leafblade'), L(1, 'sup', 'spheal', 'walrein', 'blizzard'), L(1, 'spc', 'venipede', 'scolipede', 'megahorn'), L(1, 'van', 'fletchling', 'talonflame', 'flamecharge'),
  L(1, 'spc', 'zubat', 'crobat', 'crosspoison'), L(1, 'def', 'wooper', 'quagsire', 'muddywater'), L(1, 'van', 'shinx', 'luxray', 'wildcharge'), L(1, 'spc', 'sandshrew', 'sandslash', 'dig'),
  L(1, 'sup', 'spinarak', 'ariados', 'stickyweb'), L(1, 'grd', 'snubbull', 'granbull', 'playrough'), L(1, 'cst', 'shuppet', 'banette', 'shadowball'), L(1, 'van', 'poochyena', 'mightyena', 'crunch'),
  L(1, 'spc', 'meowth', 'persian', 'payday'), L(1, 'cst', 'snorunt', 'glalie', 'icebeam'), L(1, 'sup', 'bronzor', 'bronzong', 'gyroball'), L(1, 'van', 'mankey', 'primeape', 'closecombat'),
  L(1, 'sup', 'spoink', 'grumpig', 'psybeam'), L(1, 'snp', 'pikachu', 'raichu', 'thunderbolt'), L(1, 'cst', 'vulpix', 'ninetales', 'flamethrower'), L(1, 'snp', 'joltik', 'galvantula', 'electroweb'),
  // Ⅱ
  L(2, 'grd', 'machop', 'machamp', 'dynamicpunch'), L(2, 'snp', 'magnemite', 'magnezone', 'flashcannon'), L(2, 'cst', 'mareep', 'ampharos', 'discharge'), L(2, 'med', 'oddish', 'vileplume', 'aromatherapy'),
  L(2, 'van', 'swinub', 'mamoswine', 'iciclecrash'), L(2, 'grd', 'sandile', 'krookodile', 'earthquake'), L(2, 'def', 'aron', 'aggron', 'ironhead'), L(2, 'snp', 'trapinch', 'flygon', 'dragonbreath'),
  L(2, 'grd', 'tinkatink', 'tinkaton', 'gigatonhammer'), L(2, 'def', 'rolycoly', 'coalossal', 'tarshot'), L(2, 'cst', 'budew', 'roserade', 'sludgebomb'), L(2, 'van', 'growlithe', 'arcanine', 'flareblitz'),
  L(2, 'snp', 'psyduck', 'golduck', 'hydropump'), L(2, 'sup', 'natu', 'xatu', 'futuresight'), L(2, 'med', 'clefairy', 'clefable', 'moonlight'), L(2, 'sup', 'drowzee', 'hypno', 'hypnosis'),
  L(2, 'cst', 'houndour', 'houndoom', 'darkpulse'), L(2, 'van', 'phanpy', 'donphan', 'rollout'), L(2, 'grd', 'teddiursa', 'ursaring', 'slash'), L(2, 'def', 'duskull', 'dusknoir', 'shadowpunch'),
  L(2, 'cst', 'snover', 'abomasnow', 'blizzard'), L(2, 'def', 'pineco', 'forretress', 'gyroball'), L(2, 'van', 'zigzagoon', 'linoone', 'extremespeed'), L(2, 'sup', 'swablu', 'altaria', 'dragonpulse'),
  L(2, 'def', 'roggenrola', 'gigalith', 'stoneedge'), L(2, 'snp', 'murkrow', 'honchkrow', 'darkpulse'), L(2, 'med', 'audino', 'audino', 'healpulse'), L(2, 'spc', 'sewaddle', 'leavanny', 'xscissor'),
  L(2, 'def', 'makuhita', 'hariyama', 'forcepalm'), L(2, 'def', 'grimer', 'muk', 'gunkshot'),
  // Ⅲ
  L(3, 'snp', 'rowlet', 'decidueye', 'spiritshackle'), L(3, 'med', 'bulbasaur', 'venusaur', 'sludgebomb'), L(3, 'cst', 'charmander', 'charizard', 'flamethrower'), L(3, 'def', 'squirtle', 'blastoise', 'withdraw'),
  L(3, 'cst', 'abra', 'alakazam', 'psychic'), L(3, 'cst', 'gastly', 'gengar', 'shadowball'), L(3, 'med', 'hatenna', 'hatterene', 'healpulse'), L(3, 'grd', 'timburr', 'conkeldurr', 'hammerarm'),
  L(3, 'def', 'rhyhorn', 'rhyperior', 'rockwrecker'), L(3, 'sup', 'impidimp', 'grimmsnarl', 'spiritbreak'), L(3, 'spc', 'sneasel', 'weavile', 'nightslash'), L(3, 'spc', 'scyther', 'scizor', 'bulletpunch'),
  L(3, 'med', 'chansey', 'blissey', 'softboiled'), L(3, 'med', 'togepi', 'togekiss', 'wish'), L(3, 'snp', 'riolu', 'lucario', 'aurasphere'), L(3, 'def', 'skarmory', 'skarmory', 'steelwing'),
  L(3, 'snp', 'horsea', 'kingdra', 'dragonpulse'), L(3, 'van', 'elekid', 'electivire', 'thunderpunch'), L(3, 'snp', 'magby', 'magmortar', 'fireblast'), L(3, 'grd', 'cranidos', 'rampardos', 'headsmash'),
  L(3, 'def', 'shieldon', 'bastiodon', 'metalburst'), L(3, 'spc', 'ditto', 'ditto', 'transform'), L(3, 'cst', 'litwick', 'chandelure', 'hex'), L(3, 'sup', 'cottonee', 'whimsicott', 'tailwind'),
  L(3, 'cst', 'staryu', 'starmie', 'psychic'), L(3, 'sup', 'smoochum', 'jynx', 'lovelykiss'),
  // Ⅳ
  L(4, 'def', 'honedge', 'aegislash', 'kingsshield'), L(4, 'grd', 'litten', 'incineroar', 'darkestlariat'), L(4, 'cst', 'piplup', 'empoleon', 'hydropump'), L(4, 'sup', 'lapras', 'lapras', 'icebeam'),
  L(4, 'spc', 'absol', 'absol', 'nightslash'), L(4, 'grd', 'heracross', 'heracross', 'megahorn'), L(4, 'spc', 'gligar', 'gliscor', 'acrobatics'), L(4, 'sup', 'rotom', 'rotom', 'thunderwave'),
  L(4, 'snp', 'porygon', 'porygonz', 'triattack'), L(4, 'spc', 'mimikyu', 'mimikyu', 'shadowclaw'), L(4, 'grd', 'tyrunt', 'tyrantrum', 'headsmash'), L(4, 'snp', 'amaura', 'aurorus', 'freezedry'),
  L(4, 'cst', 'toxel', 'toxtricity', 'overdrive'), L(4, 'spc', 'zorua', 'zoroark', 'nightdaze'), L(4, 'van', 'torchic', 'blaziken', 'blazekick'), L(4, 'snp', 'treecko', 'sceptile', 'energyball'),
  L(4, 'med', 'comfey', 'comfey', 'floralhealing'), L(4, 'van', 'pawmi', 'pawmot', 'doubleshock'),
  L(4, 'spc', 'tynamo', 'eelektross', 'wildcharge'),
  // Ⅴ
  L(5, 'def', 'munchlax', 'snorlax', 'bodyslam'), L(5, 'med', 'feebas', 'milotic', 'recover'), L(5, 'grd', 'axew', 'haxorus', 'dragonclaw'), L(5, 'spc', 'froakie', 'greninja', 'watershuriken'),
  L(5, 'cst', 'ralts', 'gardevoir', 'moonblast'), L(5, 'van', 'bagon', 'salamence', 'dragondance'), L(5, 'def', 'goomy', 'goodra', 'acidarmor'), L(5, 'cst', 'gimmighoul', 'gholdengo', 'makeitrain'),
  L(5, 'med', 'flabebe', 'florges', 'floralhealing'), L(5, 'def', 'rookidee', 'corviknight', 'bravebird'), L(5, 'def', 'nacli', 'garganacl', 'saltcure'), L(5, 'cst', 'charcadet', 'armarouge', 'armorcannon'),
  L(5, 'spc', 'sprigatito', 'meowscarada', 'flowertrick'), L(5, 'def', 'ferroseed', 'ferrothorn', 'powerwhip'), L(5, 'sup', 'bounsweet', 'tsareena', 'tropkick'), L(5, 'cst', 'tadbulb', 'bellibolt', 'paraboliccharge'),
  L(5, 'snp', 'grubbin', 'vikavolt', 'zapcannon'), L(5, 'def', 'cetoddle', 'cetitan', 'iciclecrash'), L(5, 'spc', 'mienfoo', 'mienshao', 'highjumpkick'), L(5, 'cst', 'glimmet', 'glimmora', 'mortalspin'),
  // Ⅵ
  L(6, 'grd', 'larvitar', 'tyranitar', 'stoneedge'), L(6, 'grd', 'gible', 'garchomp', 'dragonclaw'), L(6, 'grd', 'dratini', 'dragonite', 'dragonrush'), L(6, 'def', 'beldum', 'metagross', 'meteormash'),
  L(6, 'cst', 'deino', 'hydreigon', 'dracometeor'), L(6, 'snp', 'dreepy', 'dragapult', 'dragondarts'), L(6, 'cst', 'larvesta', 'volcarona', 'fierydance'), L(6, 'grd', 'slakoth', 'slaking', 'gigaimpact'),
  L(6, 'grd', 'pawniard', 'kingambit', 'kowtowcleave'), L(6, 'grd', 'frigibax', 'baxcalibur', 'glaiverush'), L(6, 'van', 'magikarp', 'gyarados', 'waterfall'), L(6, 'grd', 'jangmoo', 'kommoo', 'clangingscales'),
];
/** 표식 (my own tags, keyed by the form you buy). */
export const MARKS: Record<string, Mark[]> = {
  meowth: ['pickup'], phanpy: ['pickup'], teddiursa: ['pickup'], zigzagoon: ['pickup'], munchlax: ['pickup'], gimmighoul: ['pickup'],
  chansey: ['luck'], togepi: ['luck'], murkrow: ['luck'], absol: ['luck', 'loner'], clefairy: ['luck'],
  geodude: ['grit'], aron: ['grit'], pineco: ['grit'], shieldon: ['grit'], skarmory: ['grit'], heracross: ['grit'], machop: ['grit'], roggenrola: ['grit'], nacli: ['grit'],
  ditto: ['copy'], mimikyu: ['loner'], lapras: ['loner'], zorua: ['loner'], rotom: ['loner'],
};
export const MARK: Record<Mark, { name: string }> = { pickup: { name: '줍기' }, luck: { name: '행운' }, grit: { name: '끈기' }, copy: { name: '변신' }, loner: { name: '외톨이' } };

export const LINES: Line[] = STANDIN;
const BY = new Map(LINES.map(l => [l.id, l]));
export const lineOf = (id: string): Line => BY.get(id)!;
export const isLine = (id: unknown): id is string => typeof id === 'string' && BY.has(id);
/** The species shown: the form bought, or the one after 승급. */
export const formOf = (id: string, up: boolean) => (up ? lineOf(id).top : id);
/** A line's types are its last form's from the start, so a team's 유대 don't change by 승급. */
export const typesOf = (id: string): string[] => species(lineOf(id).top).types as string[];
export const marksOf = (id: string): Mark[] => MARKS[id] ?? [];

/** Cards of one Pokemon in a game, by grade (a promoted one holds three). */
export const COPIES = [0, 12, 14, 18, 16, 8, 5];
/** How many kinds of each grade a game's pool holds, and how many types are in play. */
export const POOL_KINDS = [0, 10, 10, 10, 9, 8, 7], TYPES_IN_PLAY = 12, TYPE_MIN = 6, POS_MIN = 5;

/** This game's Pokemon: every one has a type in play; picked grade by grade so that each type in play gets enough kinds (a type that
 *  is running out of kinds takes its own first) and every position some. */
export function drawPool(types: string[], rng: Rng): string[] {
  const live = new Set(types), ok = LINES.filter(l => typesOf(l.id).some(t => live.has(t)));
  const n: Record<string, number> = Object.fromEntries(types.map(t => [t, 0])), rem: Record<string, number> = Object.fromEntries(types.map(t => [t, ok.filter(l => typesOf(l.id).includes(t)).length]));
  const np: Record<string, number> = Object.fromEntries(POS_IDS.map(p => [p, 0])), out: string[] = [];
  const target = Math.ceil((POOL_KINDS.reduce((a, b) => a + b, 0) * 1.4) / types.length);
  const need = (t: string) => Math.max(0.2, target - n[t]!) + (n[t]! < TYPE_MIN ? (8 * (TYPE_MIN - n[t]!)) / Math.max(1, rem[t]! - (TYPE_MIN - n[t]!) + 1) : 0);
  for (let g = 1; g <= 6; g++) {
    const left = ok.filter(l => l.grade === g);
    for (let k = 0; k < POOL_KINDS[g]! && left.length; k++) {
      let best = 0, score = -1e9;
      left.forEach((l, i) => { const s = typesOf(l.id).reduce((a, t) => a + (live.has(t) ? need(t) : -1.5), 0) + Math.max(0, POS_MIN - np[l.pos]!) * 1.2 + rng.next() * 2; if (s > score) { score = s; best = i; } });
      const l = left.splice(best, 1)[0]!; out.push(l.id); np[l.pos]!++; for (const t of typesOf(l.id)) if (live.has(t)) { n[t]!++; rem[t]!--; }
    }
    for (const l of left) for (const t of typesOf(l.id)) if (live.has(t)) rem[t]!--; // passed over: no longer to be had
  }
  for (const t of types) { // a type still short: one of its kinds takes the place of a kind of the same grade that nobody is short of
    while (n[t]! < TYPE_MIN) {
      const inn = ok.find(l => !out.includes(l.id) && typesOf(l.id).includes(t) && out.some(o => lineOf(o).grade === l.grade && typesOf(o).every(x => !live.has(x) || n[x]! > TYPE_MIN)));
      if (!inn) break;
      const gone = out.findIndex(o => lineOf(o).grade === inn.grade && typesOf(o).every(x => !live.has(x) || n[x]! > TYPE_MIN));
      for (const x of typesOf(out[gone]!)) if (live.has(x)) n[x]!--;
      out[gone] = inn.id; for (const x of typesOf(inn.id)) if (live.has(x)) n[x]!++;
    }
  }
  return out;
}
