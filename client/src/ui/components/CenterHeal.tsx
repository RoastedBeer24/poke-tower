// Pokémon Center: the balls go into the healing machine one by one to the healing jingle. Tap / A / Esc skips.
import { useEffect, useRef, useState } from 'react';
import { jingle, endJingle } from '../audio';

export function CenterHeal({ balls, onDone }: { balls: string[]; onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const [glow, setGlow] = useState(false);
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; endJingle(); onDone(); };
  useEffect(() => {
    const ts: ReturnType<typeof setTimeout>[] = [];
    balls.forEach((_b, i) => ts.push(setTimeout(() => setShown(i + 1), 350 * (i + 1))));
    const t0 = 350 * balls.length + 300;
    ts.push(setTimeout(() => { setGlow(true); jingle('bw/heal', true); }, t0));
    ts.push(setTimeout(() => { done.current = true; onDone(); }, t0 + 2600));
    const key = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' ', 'u', 'U', 'i', 'I'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); finish(); } };
    window.addEventListener('keydown', key, true);
    return () => { ts.forEach(clearTimeout); window.removeEventListener('keydown', key, true); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="center-heal" onPointerDown={finish}>
      {/* Emerald's machine and healing balls (tools/balls.py), placed like field_effect.c: 6 px across, 4 px down. */}
      <div className={'heal-machine' + (glow ? ' glow' : '')}>
        {balls.slice(0, 6).map((_b, i) => <i key={i} className={i < shown ? 'in' : ''} style={{ left: `${((10 + (i % 2) * 6) / 32) * 100}%`, top: `${((9 + Math.floor(i / 2) * 4) / 32) * 100}%` }} />)}
      </div>
      <span className="heal-skip">눌러서 건너뛰기</span>
    </div>
  );
}
