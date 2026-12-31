// 포켓몬 카드 배틀: where everything lies on the table on a phone held upright (table units, my side at the bottom). Pure.
export interface Lay { key: string; /** the card it is; null = face down */ id: string | null; shiny?: boolean; /** the species it looks like now */ look?: string; x: number; y: number; k: number; /** another side has just come up: the step it was */ flip?: number; /** degrees it lies turned */ turn?: number; /** height over the cloth */ z?: number }
export const CW = 0.47, CH = CW * 1.4;
/** How the table of a phone held upright is laid (a wide screen has none: TcgWide.tsx): the bench as wide as the screen, the piles beside the one in front. The other side's lie the same way round. */
export interface Table { /** 0 = in front, 1-5 = the bench behind it (it fills from the middle): x, y, size */ places: [number, number, number][]; pileK: number; deck: [number, number]; trash: [number, number]; /** where the weather and the field are written */ sky: [number, number]; /** half of what must be seen: width, height */ half: [number, number] }
const row = (step: number, y: number, k: number): [number, number, number][] => [0, -1, 1, -2, 2].map(i => [i * step, y, k]);
export const TABLE: Table = { places: [[0, -0.388, 0.94], ...row(0.375, -1.09, 0.7)], pileK: 0.58, deck: [0.72, -0.44], trash: [-0.72, -0.44], sky: [0.64, 0], half: [0.95, 1.37] };
/** how high (of the table's height) one unit is */
export const flatUnit = (asp: number, T: Table) => Math.min(0.5 / T.half[1], asp / (2 * T.half[0]));
export const spotOf = (T: Table, mine: boolean, at: number): [number, number, number] => { const [x, y, k] = T.places[at]!; return [x, mine ? y : -y, k]; };
/** a pile's middle, and where its number stands: below it, never on it */
export const deckAt = (T: Table, mine: boolean): [number, number] => [T.deck[0], mine ? T.deck[1] : -T.deck[1]], trashAt = (T: Table, mine: boolean): [number, number] => [T.trash[0], mine ? T.trash[1] : -T.trash[1]], underPile = (T: Table, p: [number, number]): [number, number] => [p[0], p[1] - CH * T.pileK / 2 - 0.015];
