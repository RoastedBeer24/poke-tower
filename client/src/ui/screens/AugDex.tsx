import { Kbd } from '../components/Kbd';
import { useState } from 'react';
import { useApp, go } from '../store';
import { ALL_AUGMENTS, CONCEPTS, TIER_KO, CATEGORY_KO, categoryOf, type Tier, type Scope, type Category } from '../../game/augments/defs';
import { AugCard } from '../components/Augments';

/** Augment dex: every augment is available from the start; this page is for reading and records. */
export function AugDex() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [scope, setScope] = useState<Scope>('shared');
  const [tier, setTier] = useState<Tier | 0>(0);
  const [cat, setCat] = useState<Category | ''>('');
  const [q, setQ] = useState('');
  if (!slot) return null;
  const stats = slot.meta.augStats ?? {};
  const list = ALL_AUGMENTS.filter(a => a.concept.scope === scope && (!tier || a.tier === tier) && (!cat || categoryOf(a.concept.id) === cat) && (!q || a.name.includes(q) || a.desc.includes(q)));
  const cats = [...new Set(ALL_AUGMENTS.filter(a => a.concept.scope === scope).map(a => categoryOf(a.concept.id)))];
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>증강 도감</h1>
        <button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>모든 증강은 처음부터 증강 등반의 선택지로 나와요. 적 전용 증강은 적 트레이너만 가지고 나옵니다.</p>
      <div className="row">
        <div className="tabs">{(['shared', 'player', 'enemy', 'luck'] as const).map(k => <button key={k} className={'tab' + (scope === k ? ' on' : '')} onClick={() => { setScope(k); setCat(''); }}>{{ shared: '공용', player: '플레이어 전용', enemy: '트레이너 전용', luck: '운빨 대전 전용' }[k]} {CONCEPTS.filter(c => c.scope === k).length}</button>)}</div>
        <div className="tabs">{([0, 1, 2, 3] as const).map(t => <button key={t} className={'tab' + (tier === t ? ' on' : '')} onClick={() => setTier(t)}>{t ? TIER_KO[t] : '전체 등급'}</button>)}</div>
        <input id="aug-search" type="text" placeholder="이름·효과 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 200 }} />
      </div>
      <div className="tabs">
        <button className={'tab' + (!cat ? ' on' : '')} onClick={() => setCat('')}>전체 분류</button>
        {cats.map(c => <button key={c} className={'tab' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{CATEGORY_KO[c]}</button>)}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        {list.map(a => (
          <AugCard key={a.key} k={a.key} footer={scope === 'enemy' || scope === 'luck' ? null : <span className="muted" style={{ fontSize: 11 }}>획득 {stats[a.key]?.picked ?? 0}회 · 이 증강으로 정복 {stats[a.key]?.cleared ?? 0}회</span>} />
        ))}
      </div>
      {!list.length && <p className="muted">조건에 맞는 증강이 없어요.</p>}
    </div>
  );
}
