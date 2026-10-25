import { augment, TIER_KO, type Augment } from '../../game/augments/defs';

const SCOPE_KO = { shared: '공용', player: '플레이어 전용', enemy: '적 전용' } as const;
export const augTip = (a: Augment) => `[${TIER_KO[a.tier]}] ${a.name} (${SCOPE_KO[a.concept.scope]})\n${a.desc}`;

/** Small diamond icon; hover / tap shows the effect. */
export function AugIcon({ k }: { k: string }) {
  const a = augment(k);
  if (!a) return null;
  return <span className={`aug-ico aug-t${a.tier} tip`} data-tip={augTip(a)}><span>{a.name.slice(0, 1)}</span></span>;
}

export function AugBar({ keys, label }: { keys: string[]; label?: string }) {
  if (!keys.length) return null;
  return (
    <div className="aug-bar">
      {label && <span className="muted" style={{ fontSize: 11 }}>{label}</span>}
      {keys.map(k => <AugIcon key={k} k={k} />)}
    </div>
  );
}

export function AugCard({ k, onClick, footer }: { k: string; onClick?: () => void; footer?: React.ReactNode }) {
  const a = augment(k)!;
  return (
    <div className={`card aug-card aug-c${a.tier}`} onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default', gap: 6 }}>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <AugIcon k={k} />
        <b style={{ fontSize: 15 }}>{a.name}</b>
        <span style={{ fontSize: 11, marginLeft: 'auto', fontWeight: 'bold', color: ['', '#c9d1da', '#f2c14e', '#f09ad8'][a.tier] }}>{TIER_KO[a.tier]}</span>
      </div>
      <span style={{ fontSize: 13, lineHeight: 1.5, color: '#f2f4f8' }}>{a.desc}</span>
      {footer}
    </div>
  );
}

/** Choose one of the offered augments. */
export function AugPick({ offers, rerolls, title, onPick, onReroll, onSkip }: { offers: string[]; rerolls: number; title?: string; onPick: (k: string) => void; onReroll?: () => void; onSkip?: () => void }) {
  const tier = augment(offers[0] ?? '')?.tier;
  return (
    <div className="box col" style={{ gap: 12 }}>
      <h2>{title ?? '증강 선택'}{tier ? ` · ${TIER_KO[tier]}` : ''}</h2>
      <p className="muted" style={{ fontSize: 12 }}>하나를 고르면 이번 등반이 끝날 때까지 유지됩니다. 적 트레이너도 같은 등급의 증강을 가지고 나와요.</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {offers.map(k => <AugCard key={k} k={k} onClick={() => onPick(k)} />)}
      </div>
      {!offers.length && <p>고를 수 있는 증강이 없어요. 증강 도감에서 더 해금해 보세요.</p>}
      <div className="row">
        {onReroll && <button className="btn" disabled={rerolls <= 0} onClick={onReroll}>다시 뽑기 ({rerolls})</button>}
        {onSkip && <button className="btn dark" onClick={onSkip}>{offers.length ? '고르지 않는다' : '계속'}</button>}
      </div>
    </div>
  );
}
