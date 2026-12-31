// 레이드: who can stand in a raid den and how many stars they have (owner's call, 2026-12-29: final forms only, so three stars are the least; no Megas or Gigantamax yet).
// 3 / 4 = by base stats, 5 = 535 and up, every starter's last form and the popular ones, 6 = 준전설 / 울트라비스트 / 패러독스 / 희귀 개체 / 환상, 7 = 초전설 and 아르세우스.
import { ALL_SPECIES, Dex, species } from '../dex';
import { LEGEND_BOSSES } from '../legend/list';
import { baseOf, modeOf } from './second';

export type Stars = 3 | 4 | 5 | 6 | 7;
export const FOUR_FROM = 490, FIVE_FROM = 535;
/** The owner's list of five-star Pokemon whose attacks are made one by one (bosses/five*.ts): the 600 families, every starter, the popular ones. */
export const TOP_600 = 'dragonite tyranitar salamence metagross garchomp hydreigon goodra kommoo dragapult baxcalibur'.split(' ');
export const TOP_STARTERS = ('venusaur charizard blastoise meganium typhlosion feraligatr sceptile blaziken swampert torterra infernape empoleon serperior emboar samurott chesnaught delphox greninja decidueye incineroar primarina '
  + 'rillaboom cinderace inteleon meowscarada skeledirge quaquaval typhlosionhisui samurotthisui decidueyehisui').split(' ');
export const TOP_LIKED = 'gengar lucario gyarados snorlax arcanine lapras gardevoir gallade sylveon umbreon togekiss volcarona kingambit gholdengo corviknight mimikyu zoroark chandelure milotic aegislash'.split(' ');
/** This game's own: the 포모나 forms (owner's call, 2026-12-30: all of them five stars). 루카리오 fights as in its own boss fight (legend/bosses/rare.ts). */
export const TOP_OWN = 'musharna starmie noctowl mightyena toxicroak dragalge tsareena swanna dustox aurorus'.split(' ').map(k => `${k}pomona`), OWN_LEGEND = 'lucariopomona';
export const CRAFTED = [...TOP_600, ...TOP_STARTERS, ...TOP_LIKED, ...TOP_OWN];
const LEG = new Set(LEGEND_BOSSES), TOP = new Set(CRAFTED);
/** The regional forms that are last stages (Alola, Galar, Hisui, Paldea; 포모나's are species of their own in ALL_SPECIES). */
const REGIONS: string[] = (Dex.species.all() as unknown as { id: string; forme: string; evos?: string[]; isNonstandard?: string | null }[]).filter(s => /^(Alola|Galar|Hisui|Paldea)/.test(s.forme) && !s.evos?.length && !/totem|cap$|galarzen/.test(s.id) && s.isNonstandard !== 'CAP' && !LEG.has(s.id)).map(s => s.id);
/** Every last stage that is no 전설급. */
export const COMMON_KINDS: readonly string[] = [...new Set([...ALL_SPECIES.filter(id => !species(id).evos?.length && !LEG.has(id)), ...REGIONS])];
export const RAID_KINDS: readonly string[] = [...COMMON_KINDS, ...LEGEND_BOSSES.filter(id => !species(id).evos?.length)];   // (코스모그, 타입:널, 치고마... are no last forms)
const memo = new Map<string, Stars>();
export function starsOf(sp: string): Stars {
  const got = memo.get(sp); if (got) return got; const m = modeOf(sp); if (m) { const b = m === 'mega' ? starsOf(baseOf(sp)) : 5, v = Math.max(5, b) as Stars; memo.set(sp, v); return v; } const s = species(sp);
  const v: Stars = sp === OWN_LEGEND ? 5 : LEG.has(sp) ? ((s.tags as string[] | undefined)?.includes('Restricted Legendary') || sp === 'arceus' ? 7 : 6) : TOP.has(sp) || s.bst >= FIVE_FROM ? 5 : s.bst >= FOUR_FROM ? 4 : 3;
  memo.set(sp, v); return v;
}
/** Five stars and up are always 강적; the others now and then (the schedule says which). */
export const alwaysHard = (sp: string) => starsOf(sp) >= 5;
