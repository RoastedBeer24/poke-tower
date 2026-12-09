// Online battles run on the host: a player who walked away (closed tab, lost connection) must not hang
// the battle for everyone. After `ms` without a choice, the simulator picks one for that side.
import type { BattleController } from '../../game/battle/controller';

export function turnTimer(ctl: BattleController, ms = 180_000) {
  const since = { p1: 0, p2: 0 };
  const t = setInterval(() => {
    if (ctl.done || ctl.abandoned) { clearInterval(t); return; }
    const now = Date.now();
    for (const sd of ['p1', 'p2'] as const) {
      if (!ctl.needs(sd)) { since[sd] = 0; continue; }
      since[sd] ||= now;
      if (now - since[sd] > ms) { since[sd] = 0; ctl.timeOut(sd); }
    }
  }, 5000);
  return () => clearInterval(t);
}
