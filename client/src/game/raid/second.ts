import { Dex, koSpecies, species } from '../dex';
// 레이드 2차 (owner's plan, 2026-12-30): Pokemon that Mega Evolve in the middle of the raid, and giants (거다이맥스). A boss of these is named by its form (`charizardmegax`, `charizardgmax`); `baseOf` = whom one catches.
// 메가: starts ordinary, Mega Evolves when its first shell goes up (bosses/megas.ts). 거다이맥스: stands at the far edge and never walks, its attacks take the whole ground (bosses/gmax.ts); here the trainers' own Pokemon can Dynamax (fight.ts).
// Always 강적; a rare opening (`MEGA_SHARE` / `GMAX_SHARE` in dens.ts). Only Megas whose picture in eight directions there is (tools/legend.py --raid); more come with their pictures.
export const MEGA_OF: Record<string, string> = Object.fromEntries(('charizardmegax alakazammega slowbromega gengarmega kangaskhanmega aerodactylmega steelixmega skarmorymega houndoommega tyranitarmega sceptilemega gardevoirmega sableyemega mawilemega medichammega manectricmega '
  + 'sharpedomega cameruptmega altariamega banettemega absolmega glaliemega lopunnymega lucariomega gallademega excadrillmega scraftymega eelektrossmega floettemega dragalgemega hawluchamega drampamega').split(' ').map(m => [m, m === 'floettemega' ? 'floetteeternal' : m.replace(/mega[xy]?$/, '')]));
/** Ready but for their pictures (tools/raidmegas.py): attacks in bosses/megas.ts, strengths in tune.json. When the pictures are in, their names move up into `MEGA_OF`. */
export const MEGA_NEXT = 'venusaurmega charizardmegay blastoisemega gyaradosmega dragonitemega scizormega blazikenmega swampertmega salamencemega metagrossmega'.split(' ');
export const GMAX_OF: Record<string, string> = Object.fromEntries(('venusaur charizard blastoise butterfree pikachu meowth machamp gengar kingler lapras eevee snorlax garbodor melmetal rillaboom cinderace inteleon corviknight orbeetle drednaw coalossal flapple appletun sandaconda toxtricity centiskorch hatterene grimmsnarl alcremie copperajah duraludon '
  + 'urshifu urshifurapidstrike').split(' ').map(b => [`${b}gmax`, b]));
export const MEGA_RAIDS = Object.keys(MEGA_OF), GMAX_RAIDS = Object.keys(GMAX_OF), SECOND_KINDS: readonly string[] = [...MEGA_RAIDS, ...GMAX_RAIDS];
export type RaidMode = 'mega' | 'gmax' | null;
export const modeOf = (sp: string): RaidMode => (sp in MEGA_OF ? 'mega' : sp in GMAX_OF ? 'gmax' : null);
/** The Pokemon a boss is when it is caught. */
export const baseOf = (sp: string): string => MEGA_OF[sp] ?? GMAX_OF[sp] ?? sp;
/** The raids besides its ordinary one that a Pokemon comes in. */
export const secondOf = (base: string): string[] => SECOND_KINDS.filter(k => baseOf(k) === base);
/** How a boss is called: 메가리자몽X, 거다이맥스 리자몽. */
export function raidName(sp: string): string { const m = modeOf(sp), ko = koSpecies(baseOf(sp)); return m === 'mega' ? `메가${ko.replace(/ \(.*$/, '')}${sp.endsWith('megax') ? 'X' : sp.endsWith('megay') ? 'Y' : ''}` : m === 'gmax' ? `거다이맥스 ${ko}` : ko; }
/** The stone a Mega raid may leave behind. */
export const stoneOf = (sp: string): string | null => (modeOf(sp) === 'mega' ? Dex.items.get(species(sp).requiredItem ?? '').id || null : null);
