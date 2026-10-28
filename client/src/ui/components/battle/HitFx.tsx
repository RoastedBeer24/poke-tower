import { useCallback, useRef, useState } from 'react';
import type { Hit } from '../../../game/battle/text';
import { battleSpeed } from '../../store';
import '../../battleFx.css';

interface Pop { id: number; x: number; y: number; text: string; mine: boolean; crit?: boolean; eff?: Hit['eff'] }

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/**
 * Hitstop and damage numbers: when a move's damage lands the arena freezes for a few frames (longer for a
 * super-effective hit, longest for a critical one; scaled by the battle speed), the target flashes, then the
 * damage floats up over it: HP lost as a % of the foe's max HP, actual HP for your own Pokemon.
 */
export function useHitFx() {
  const [pops, setPops] = useState<Pop[]>([]);
  const seq = useRef(0);

  const hit = useCallback(async (arena: HTMLElement | null, side: 'me' | 'foe', slot: number, before: { hp: number; maxhp: number }, after: number, h: Hit, freeze: boolean) => {
    const lost = before.hp - Math.max(0, after);
    if (!arena || lost <= 0 || !before.maxhp) return;
    const el = arena.querySelector<HTMLElement>(`.mon.${side}.s${slot}`);
    if (freeze && el) {
      const frames = h.crit ? 9 : h.eff === 'super' ? 6 : 4;
      arena.classList.add('hitstop');
      el.classList.add('hit-freeze');
      if (h.crit) el.classList.add('crit');
      await sleep((frames * 1000) / 60 / battleSpeed());
      arena.classList.remove('hitstop');
      el.classList.remove('hit-freeze', 'crit');
    }
    // Over the sprite's upper part, as a share of the arena (stays put if the arena is resized).
    const a = arena.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    const x = r ? ((r.left + r.width / 2 - a.left) / a.width) * 100 : side === 'me' ? 32 : 67;
    const y = r ? Math.max(10, ((r.top + r.height * 0.3 - a.top) / a.height) * 100) : side === 'me' ? 60 : 30;
    const text = side === 'me' ? `-${lost}` : `-${Math.max(1, Math.round((lost / before.maxhp) * 100))}%`;
    const id = ++seq.current;
    setPops(ps => [...ps.slice(-5), { id, x, y, text, mine: side === 'me', crit: h.crit, eff: h.eff }]);
    setTimeout(() => setPops(ps => ps.filter(p => p.id !== id)), 1400 / battleSpeed() + 200);
  }, []);

  const layer = (
    <div className="dmg-pops" aria-hidden="true" style={{ ['--spd' as string]: String(battleSpeed()) }}>
      {pops.map(p => (
        <div key={p.id} className={'dmg-pop' + (p.mine ? ' mine' : ' foe') + (p.crit ? ' crit' : '') + (p.eff ? ' ' + p.eff : '')} style={{ left: p.x + '%', top: p.y + '%' }}>
          {(p.crit || p.eff === 'super') && <i>{p.crit && p.eff === 'super' ? '급소 · 효과 굉장!' : p.crit ? '급소!' : '효과 굉장!'}</i>}
          <b>{p.text}</b>
        </div>
      ))}
    </div>
  );
  return { hit, layer };
}
