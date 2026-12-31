// 포켓몬 카드 배틀: a 포모나 form caught outdoors or in a raid brings its own card (the 보통 one) the first time. Apart from collect.ts, so that catching doesn't load the cards.
import type { Meta } from '../../types';

/** true = the card is new */
export function cardOfCatch(meta: Meta, sp: string): boolean {
  if (!sp.endsWith('pomona')) return false; const t = meta.tcg?.v === 2 ? meta.tcg : (meta.tcg = { v: 2 }), own = (t.own ??= {}); if (own[sp]) return false; own[sp] = 1; return true;
}
