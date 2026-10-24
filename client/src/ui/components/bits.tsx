import { koType } from '../../game/dex';
import { STATUS_KO } from '../../game/battle/text';
import { itemIconUrl } from '../../game/dex';
import { useState } from 'react';

export function TypeBadge({ type }: { type: string }) {
  return <span className={`type t-${type}`}>{koType(type)}</span>;
}

export function HpBar({ hp, max, width }: { hp: number; max: number; width?: number | string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  const cls = pct <= 20 ? 'low' : pct <= 50 ? 'mid' : '';
  return (
    <div className={'hp ' + cls} style={{ width }} role="meter" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: pct + '%' }} />
    </div>
  );
}

export function StatusTag({ status }: { status?: string | null }) {
  if (!status) return null;
  return <span className={`status st-${status}`}>{status === 'fnt' ? '기절' : STATUS_KO[status] ?? status}</span>;
}

export function ItemIcon({ id, size = 24 }: { id: string; size?: number }) {
  const [bad, setBad] = useState(false);
  const key = id.startsWith('tm:') ? 'tm-normal' : id === 'mint' ? 'adamant-mint' : id === 'terashard' ? 'normal-tera-shard' : null;
  const src = key ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${key}.png` : itemIconUrl(id);
  if (bad) return <span style={{ width: size, height: size, display: 'inline-block' }} />;
  return <img src={src} alt="" width={size} height={size} className="px" onError={() => setBad(true)} />;
}

export function Modal({ children, onClose, title }: { children: React.ReactNode; onClose?: () => void; title?: string }) {
  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose?.()}>
      <div className="modal box">
        {(title || onClose) && (
          <div className="spread" style={{ marginBottom: 10 }}>
            <h2>{title}</h2>
            {onClose && <button className="btn small" onClick={onClose}>닫기</button>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';
