import { useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { ALL_AUGMENTS, unlockedAugments, unlockAugment, unlockPrice, TIER_KO, type Tier, type Scope } from '../../game/augments/defs';
import { AugCard } from '../components/Augments';

/** Augment dex: every augment, unlocked with BP. Enemy-only augments are listed for reference. */
export function AugDex() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [scope, setScope] = useState<Scope>('shared');
  const [tier, setTier] = useState<Tier | 0>(0);
  const [only, setOnly] = useState<'all' | 'locked'>('all');
  if (!slot) return null;
  const meta = slot.meta;
  const unlocked = unlockedAugments(meta);
  const list = ALL_AUGMENTS.filter(a => a.concept.scope === scope && (!tier || a.tier === tier) && (only === 'all' || scope === 'enemy' || !unlocked.has(a.key)));
  const count = ALL_AUGMENTS.filter(a => a.concept.scope !== 'enemy' && unlocked.has(a.key)).length;
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>증강 도감</h1>
        <div className="row"><span className="chip">해금 {count} / 225</span><span className="chip">BP {meta.bp}</span><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>증강 등반에서 해금한 증강만 선택지로 나와요. 기본 실버 증강 몇 개는 처음부터 열려 있어요. 적 전용 증강은 해금할 필요 없이 적 트레이너가 가지고 나옵니다.</p>
      <div className="row">
        <div className="tabs">{(['shared', 'player', 'enemy'] as const).map(k => <button key={k} className={'tab' + (scope === k ? ' on' : '')} onClick={() => setScope(k)}>{{ shared: '공용 50', player: '플레이어 전용 25', enemy: '적 전용 25' }[k]}</button>)}</div>
        <div className="tabs">{([0, 1, 2, 3] as const).map(t => <button key={t} className={'tab' + (tier === t ? ' on' : '')} onClick={() => setTier(t)}>{t ? TIER_KO[t] : '전체 등급'}</button>)}</div>
        {scope !== 'enemy' && <div className="tabs">{(['all', 'locked'] as const).map(k => <button key={k} className={'tab' + (only === k ? ' on' : '')} onClick={() => setOnly(k)}>{k === 'all' ? '전체' : '잠김'}</button>)}</div>}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        {list.map(a => (
          <AugCard key={a.key} k={a.key} footer={scope === 'enemy' ? null : unlocked.has(a.key) ? <span style={{ fontSize: 12, color: 'var(--good)' }}>해금됨</span> : (
            <button className="btn small primary" style={{ alignSelf: 'flex-start' }} disabled={meta.bp < unlockPrice(a)} onClick={() => {
              updateSlot(s => { unlockAugment(s.meta, a.key); });
              sfx('catch');
              toast(`${TIER_KO[a.tier]} 증강 ${a.name}을(를) 해금했다!`);
            }}>BP {unlockPrice(a)}</button>
          )} />
        ))}
      </div>
    </div>
  );
}
