import { Dex, koSpecies, species } from '../dex';
// 레이드 2차 (owner's plan, 2026-12-30): Pokemon that Mega Evolve in the middle of the raid, and giants (거다이맥스). A boss of these is named by its form (`charizardmegax`, `charizardgmax`); `baseOf` = whom one catches.
// 메가: starts ordinary, Mega Evolves when its first shell goes up (bosses/megas.ts). 거다이맥스: stands at the far edge and never walks, its attacks take the whole ground (bosses/gmax.ts); here the trainers' own Pokemon can Dynamax (fight.ts).
// Always 강적; a rare opening (`MEGA_SHARE` / `GMAX_SHARE` in dens.ts). Every Mega of this game's (2026-12-31); whoever has no sheet of the collection's gets one drawn from its 3D body (tools/pokemodels/raidsheet.mjs), for devices that show no bodies.
export const MEGA_OF: Record<string, string> = Object.fromEntries(('venusaurmega charizardmegax charizardmegay blastoisemega beedrillmega pidgeotmega raichumegax raichumegay clefablemega alakazammega victreebelmega slowbromega gengarmega kangaskhanmega starmiemega pinsirmega gyaradosmega aerodactylmega dragonitemega mewtwomegax mewtwomegay '
  + 'meganiummega feraligatrmega ampharosmega steelixmega scizormega heracrossmega skarmorymega houndoommega tyranitarmega sceptilemega blazikenmega swampertmega gardevoirmega sableyemega mawilemega aggronmega medichammega manectricmega sharpedomega cameruptmega altariamega banettemega chimechomega absolmega absolmegaz glaliemega '
  + 'salamencemega metagrossmega latiasmega latiosmega kyogreprimal groudonprimal rayquazamega staraptormega lopunnymega garchompmega garchompmegaz lucariomega lucariomegaz abomasnowmega gallademega froslassmega heatranmega darkraimega emboarmega excadrillmega audinomega scolipedemega scraftymega eelektrossmega chandeluremega golurkmega '
  + 'chesnaughtmega delphoxmega greninjamega pyroarmega floettemega malamarmega barbaraclemega dragalgemega hawluchamega dianciemega crabominablemega golisopodmega drampamega magearnamega zeraoramega falinksmega scovillainmega glimmoramega baxcaliburmega '
  + 'flygonmega jumpluffmega empoleonmega torterramega serperiormega samurottmega infernapemega parasectmega tropiusmega whiscashmega bronzongmega torkoalmega palossandmega').split(' ').map(m => [m, m === 'floettemega' ? 'floetteeternal' : m.replace(/(mega[xyz]?|primal)$/, '')]));
/** 원시회귀: called differently, otherwise as a Mega. */
export const isPrimal = (sp: string) => sp.endsWith('primal');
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
export function raidName(sp: string): string { const m = modeOf(sp), ko = koSpecies(baseOf(sp)); return m === 'mega' ? `${isPrimal(sp) ? '원시' : '메가'}${ko.replace(/ \(.*$/, '')}${(/mega([xyz])$/.exec(sp)?.[1] ?? '').toUpperCase()}` : m === 'gmax' ? `거다이맥스 ${ko}` : ko; }
/** The stone a Mega raid may leave behind. */
export const stoneOf = (sp: string): string | null => (modeOf(sp) === 'mega' ? Dex.items.get(species(sp).requiredItem ?? '').id || null : null);
