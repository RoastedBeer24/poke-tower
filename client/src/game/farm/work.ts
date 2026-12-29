// 작업 적성: what a Pokemon is good at on the farm: its types, its ability and the moves it knows (owner's call: never the types alone).
// 0 = not its work (done slowly when nobody else does it), 1-4 = steps. Pure tables; no import from the engine.
import type { Mon } from '../types';
import { species } from '../dex';
import type { Job } from './types';

export interface JobDef { ko: string; what: string; types: string[]; ab: string[]; mv: string[] }
export const JOBS: Record<Job, JobDef> = {
  till: { ko: '밭갈이', what: '빈 밭을 갈아 둔다', types: ['Ground'], ab: ['arenatrap', 'sandforce', 'sandveil', 'sandrush', 'eartheater', 'sandspirit', 'sandstream'], mv: ['dig', 'earthquake', 'bulldoze', 'highhorsepower', 'drillrun', 'mudslap', 'mudshot', 'earthpower'] },
  sow: { ko: '심기', what: '창고의 씨앗을 심는다', types: ['Grass'], ab: ['seedsower', 'grassysurge', 'flowerveil', 'leafguard', 'overgrow', 'chlorophyll', 'flowergift', 'hornofplenty'], mv: ['bulletseed', 'seedbomb', 'leechseed', 'worryseed', 'grassyterrain', 'growth'] },
  water: { ko: '물 주기', what: '마른 밭에 물을 준다', types: ['Water'], ab: ['drizzle', 'waterabsorb', 'stormdrain', 'waterveil', 'waterbubble', 'torrent', 'hydration', 'raindish', 'swiftswim'], mv: ['raindance', 'surf', 'waterpulse', 'lifedew', 'bubblebeam', 'scald', 'muddywater', 'soak', 'whirlpool', 'curerain'] },
  pick: { ko: '거두기', what: '익은 작물을 거둔다', types: ['Bug'], ab: ['harvest', 'hypercutter', 'sharpness', 'skilllink', 'ripen', 'cheekpouch', 'swarm'], mv: ['cut', 'xscissor', 'leafblade', 'nightslash', 'furycutter', 'slash', 'crosspoison', 'psychocut', 'airslash', 'sacredsword', 'razorleaf'] },
  carry: { ko: '나르기', what: '작물과 재료를 창고로 옮긴다', types: ['Fighting', 'Flying', 'Normal'], ab: ['hugepower', 'purepower', 'guts', 'pickup', 'stamina', 'runaway', 'moxie', 'levitate', 'galewings', 'battlearmor'], mv: ['fly', 'strength', 'bulkup', 'tailwind', 'bodypress', 'heavyslam', 'agility'] },
  fire: { ko: '불 지피기', what: '가공소와 제련로의 불을 본다', types: ['Fire'], ab: ['flashfire', 'flamebody', 'blaze', 'drought', 'magmaarmor', 'steamengine', 'turboblaze', 'solarpower'], mv: ['flamethrower', 'fireblast', 'heatwave', 'willowisp', 'lavaplume', 'sunnyday', 'ember', 'overheat'] },
  craft: { ko: '손재주', what: '가공품을 만들고 별 등급을 올린다', types: ['Psychic', 'Fairy'], ab: ['magician', 'technician', 'synchronize', 'forewarn', 'pastelveil', 'symbiosis', 'telepathy', 'simianmastery'], mv: ['psychic', 'trick', 'helpinghand', 'recycle', 'calmmind', 'dazzlinggleam', 'covet'] },
  care: { ko: '돌보기', what: '축사를 보고 지친 포켓몬을 쉬게 한다', types: ['Fairy', 'Normal'], ab: ['healer', 'friendguard', 'naturalcure', 'regenerator', 'sweetveil', 'aromaveil', 'hospitality', 'triage', 'serenegrace', 'cutecharm'], mv: ['wish', 'healpulse', 'charm', 'softboiled', 'milkdrink', 'aromatherapy', 'healbell', 'sing'] },
  gather: { ko: '채집', what: '채집지에서 나무와 돌을 얻는다', types: ['Rock', 'Steel', 'Fighting'], ab: ['rockhead', 'solidrock', 'sheerforce', 'ironfist', 'toughclaws', 'steelworker', 'sturdy', 'rockypayload'], mv: ['rocksmash', 'stoneedge', 'rockslide', 'ironhead', 'hammerarm', 'brickbreak', 'woodhammer', 'rocktomb'] },
  cool: { ko: '식히기', what: '창고를 식혀 신선도가 천천히 닳게 한다', types: ['Ice'], ab: ['icebody', 'snowwarning', 'snowcloak', 'refrigerate', 'slushrush', 'icescales', 'frozendust'], mv: ['icebeam', 'blizzard', 'icywind', 'auroraveil', 'freezedry', 'haze', 'snowscape'] },
  mix: { ko: '조합', what: '시든 작물로 비료를 만들고 품종을 돕는다', types: ['Poison'], ab: ['corrosion', 'poisonpoint', 'stench', 'toxicdebris', 'neutralizinggas', 'effectspore', 'gooey', 'toxicscales'], mv: ['sludgebomb', 'toxic', 'acidspray', 'sludgewave', 'gunkshot', 'coil', 'stockpile'] },
  power: { ko: '발전', what: '발전기를 돌려 건물 작업을 빠르게 한다', types: ['Electric'], ab: ['static', 'lightningrod', 'motordrive', 'voltabsorb', 'galvanize', 'electricsurge', 'battery', 'transistor'], mv: ['thunderbolt', 'charge', 'chargebeam', 'discharge', 'wildcharge', 'thunder', 'electricterrain'] },
  patrol: { ko: '순찰', what: '밤에 농장을 돌며 서리꾼을 쫓는다', types: ['Dark', 'Ghost'], ab: ['intimidate', 'keeneye', 'frisk', 'pressure', 'insomnia', 'vitalspirit', 'unnerve', 'infiltrator', 'guarddog'], mv: ['glare', 'thief', 'crunch', 'snarl', 'darkpulse', 'shadowball', 'nightshade', 'meanlook'] },
};
export const JOB_IDS = Object.keys(JOBS) as Job[];
/** Work speed by step (0 = not its work). */
export const SPEED = [0.4, 1, 1.45, 1.95, 2.5];

export type Skills = Record<Job, 0 | 1 | 2 | 3 | 4>;
const bst = (sp: string) => { const b = species(sp).baseStats as Record<string, number>; return Object.values(b).reduce((a, x) => a + x, 0); };
/** Its step from its kind alone: not fully evolved 1, else by base stats (under 460 one, under 535 two, above three). */
export const kindStep = (sp: string): 1 | 2 | 3 => (species(sp).evos?.length ? 1 : bst(sp) < 460 ? 1 : bst(sp) < 535 ? 2 : 3);
/** What a Pokemon can do on the farm. A fitting ability or move lifts a job by one step (both together still one), or opens it at step 1. */
export function skillsOf(m: Pick<Mon, 'species' | 'ability' | 'moves'>): Skills {
  const ty = species(m.species).types as string[], k = kindStep(m.species), mv = new Set((m.moves ?? []).map(x => (typeof x === 'string' ? x : (x as { id: string }).id)));
  const out = {} as Skills;
  for (const j of JOB_IDS) {
    const d = JOBS[j], base = d.types.some(t => ty.includes(t)) ? k : ty.includes('Dragon') ? 1 : 0, plus = d.ab.includes(m.ability) || d.mv.some(x => mv.has(x)) ? 1 : 0;
    // an ability that is all about the work counts as the work itself
    out[j] = Math.min(4, base + plus + (!base && d.ab.includes(m.ability) ? 1 : 0)) as 0 | 1 | 2 | 3 | 4;
  }
  return out;
}
/** Its best jobs, best first (for lists). */
export const bestJobs = (s: Skills, n = 3): Job[] => JOB_IDS.filter(j => s[j] > 0).sort((a, b) => s[b] - s[a]).slice(0, n);
const NIGHT_KINDS = new Set(['hoothoot', 'noctowl', 'noctowlpomona', 'zubat', 'golbat', 'crobat', 'woobat', 'swoobat', 'noibat', 'noivern', 'clefairy', 'clefable', 'cleffa', 'lunatone', 'venonat', 'venomoth', 'volbeat', 'illumise']);
/** Night ones: Ghost / Dark types, the owls, bats and moths, and whoever never sleeps. */
export const nocturnal = (sp: string, ability = '') => NIGHT_KINDS.has(sp) || ability === 'insomnia' || ability === 'vitalspirit' || species(sp).types.some(t => t === 'Ghost' || t === 'Dark');
export const worksAtNight = (m: Pick<Mon, 'species' | 'ability'>, shift?: 'auto' | 'day' | 'night') => (shift === 'day' ? false : shift === 'night' ? true : nocturnal(m.species, m.ability));
/** Never sleeps (불면, 의기양양): works through both halves of the day, resting only when tired. */
export const sleepless = (ab: string) => ab === 'insomnia' || ab === 'vitalspirit';
