// 깊은 갱도 alone (game/shaft.ts): the trip begun at the lift in the mine (components/shaft/ShaftStart.tsx). Afterwards one stands at that lift again.
import { go } from '../store';
import { music } from '../audio';
import { updateSlot } from '../save';
import { ShaftPlay } from '../components/shaft/ShaftPlay';
import { checkAchievementsNow } from '../handoff';
import { LIFT_AT } from '../../game/shaft';

export const backToLift = () => { updateSlot(s => { s.meta.townPos = { map: 'asdal/underground', x: LIFT_AT[0], y: LIFT_AT[1] + 1, dir: 'down' }; }); checkAchievementsNow(); music('town'); go('lobby'); };
export function ShaftScreen() { return <ShaftPlay onOver={backToLift} />; }
