import { augment, TIER_KO, type Augment } from '../../game/augments/defs';

const SCOPE_KO = { shared: '공용', player: '플레이어 전용', enemy: '트레이너 전용', luck: '운빨 대전 전용' } as const;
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
  const a = augment(k);
  if (!a) return null; // removed since (an old save)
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

/** Choose one of the offered augments. Each option has its own reroll button. */
export function AugPick({ offers, title, canReroll, extra, onPick, onReroll, onSkip, coins, onRerollAll }: { offers: string[]; title?: string; canReroll: (slot: number) => boolean; extra: number; onPick: (k: string) => void; onReroll: (slot: number) => void; onSkip?: () => void; coins?: number; onRerollAll?: () => void }) {
  const tier = augment(offers[0] ?? '')?.tier;
  return (
    <div className="box col" style={{ gap: 12 }}>
      <h2>{title ?? '증강 선택'}{tier ? ` · ${TIER_KO[tier]}` : ''}</h2>
      <p className="muted" style={{ fontSize: 12 }}>하나를 고르면 이번 등반이 끝날 때까지 유지돼요. 선택지마다 한 번씩 다시 뽑을 수 있어요{extra ? ` (추가 다시 뽑기 ${extra}회 남음)` : ''}. 적 트레이너도 같은 등급의 증강을 가지고 나와요.</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {offers.map((k, i) => augment(k) && (
          <div key={i} className="col" style={{ gap: 4 }}>
            <AugCard k={k} onClick={() => onPick(k)} />
            <button className="btn small" disabled={!canReroll(i)} onClick={() => onReroll(i)}>다시 뽑기</button>
          </div>
        ))}
      </div>
      {onRerollAll && !!coins && <button className="btn coin-btn" onClick={onRerollAll}>🪙 행운 코인으로 세 개 모두 다시 뽑기 <span className="muted">(코인 {coins}개)</span></button>}
      {onSkip && <div className="row"><button className="btn dark" onClick={onSkip}>{offers.length ? '고르지 않는다' : '계속'}</button></div>}
    </div>
  );
}
