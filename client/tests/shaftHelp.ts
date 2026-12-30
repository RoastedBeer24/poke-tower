import { koAbility, koItem as name } from '../src/game/dex';
export const ABILITY_KO_IDS = (id: string) => { const k = koAbility(id); return k && !/^[a-z]/i.test(k) ? k : ''; };
export const itemName = (id: string) => { const k = name(id); return k && !/^[a-z]/i.test(k) ? k : ''; };
