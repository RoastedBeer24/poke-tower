// The house's save (`meta.home`) and the farm's (`meta.farm`) are two, but the rest of the game asks the house for goods, seeds and fertilizer (game/home.ts haveGood, giveItem...): home.ts `homeOf` ties the pair together here.
import type { FarmSave } from './types';

const PAIR = new WeakMap<object, FarmSave>();
export const pair = (home: object, farm: FarmSave) => { PAIR.set(home, farm); };
export const farmFor = (home: object): FarmSave | undefined => PAIR.get(home);
