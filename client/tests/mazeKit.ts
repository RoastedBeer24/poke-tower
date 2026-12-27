import { Dex, koAbility } from '../src/game/dex';
export const ABILITY_KO_CHECK = (id: string) => Dex.abilities.get(id).exists && /[가-힣]/.test(koAbility(id));
