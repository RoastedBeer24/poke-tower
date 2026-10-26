import { Kbd } from './Kbd';
import { koType } from '../../game/dex';
import { STATUS_KO } from '../../game/battle/text';
import { useEffect, useRef, useState } from 'react';
import type { Mon } from '../../game/types';
import { expForLevel } from '../../game/dex';
import { itemSrcs } from '../assets';

export function TypeBadge({ type }: { type: string }) {
  return <span className={`type t-${type}`}>{type === 'Status' ? '변화' : koType(type)}</span>;
}

export function HpBar({ hp, max, width }: { hp: number; max: number; width?: number | string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  const cls = pct <= 20 ? 'low' : pct <= 50 ? 'mid' : '';
  // Dropping into yellow or red: the bar flashes once.
  const prev = useRef(cls);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    const rank = (c: string) => (c === 'low' ? 2 : c === 'mid' ? 1 : 0);
    const worse = rank(cls) > rank(prev.current);
    prev.current = cls;
    if (!worse) return;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 650);
    return () => clearTimeout(t);
  }, [cls]);
  return (
    <div className={'hp ' + cls + (flash ? ' drop' : '')} style={{ width }} role="meter" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: pct + '%' }} />
    </div>
  );
}

export function StatusTag({ status }: { status?: string | null }) {
  if (!status) return null;
  return <span className={`status st-${status}`}>{status === 'fnt' ? '기절' : STATUS_KO[status] ?? status}</span>;
}

export function ItemIcon({ id, size = 24 }: { id: string; size?: number }) {
  const srcs = itemSrcs(id);
  const [i, setI] = useState(0);
  if (i >= srcs.length) {
    // Generic bag icon when no sprite exists.
    return <span className="item-blank" style={{ width: size, height: size }} aria-hidden="true" />;
  }
  return <img key={srcs[i]} src={srcs[i]} alt="" width={size} height={size} className="px" style={{ objectFit: 'contain' }} onError={() => setI(i + 1)} />;
}

export function Modal({ children, onClose, title }: { children: React.ReactNode; onClose?: () => void; title?: string }) {
  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose?.()}>
      <div className="modal box">
        {(title || onClose) && (
          <div className="spread" style={{ marginBottom: 10 }}>
            <h2>{title}</h2>
            {onClose && <button className="btn small" onClick={onClose}><Kbd k="Esc" />닫기</button>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';

export function ExpBar({ mon, width }: { mon: Mon; width?: number | string }) {
  const cur = expForLevel(mon.species, mon.level);
  const next = expForLevel(mon.species, mon.level + 1);
  const pct = mon.level >= 100 ? 100 : Math.max(0, Math.min(100, ((mon.exp - cur) / Math.max(1, next - cur)) * 100));
  return (
    <div className="exp" style={{ width }} role="meter" aria-label="경험치" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: pct + '%' }} />
    </div>
  );
}
