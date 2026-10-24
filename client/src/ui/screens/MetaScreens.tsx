import { useMemo, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { ALL_SPECIES, koSpecies, species, eggMoves, koMove } from '../../game/dex';
import { starterCost, eggMovePrice, ACHIEVEMENTS } from '../../game/meta';
import { DEX_MILESTONE, DEX_REWARD_BP } from '../../game/run';
import { Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { sfx } from '../audio';

const PAGE = 120;

export function Dex() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [page, setPage] = useState(0);
  const [only, setOnly] = useState<'all' | 'caught' | 'seen'>('all');
  const caughtBase = useMemo(() => new Set((meta?.caught ?? []).map(id => species(id).num)), [meta]);
  const seenBase = useMemo(() => new Set((meta?.seen ?? []).map(id => species(id).num)), [meta]);
  if (!meta) return null;
  const list = ALL_SPECIES.filter(id => only === 'all' || (only === 'caught' ? caughtBase.has(species(id).num) : seenBase.has(species(id).num)));
  const pages = Math.ceil(list.length / PAGE);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>도감</h1>
        <div className="row"><span className="chip">포획 {caughtBase.size} / {ALL_SPECIES.length}</span><span className="chip">발견 {seenBase.size}</span><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>새로운 포켓몬을 {DEX_MILESTONE}종 잡을 때마다 BP {DEX_REWARD_BP}를 받아요. 잡은 포켓몬은 스타팅으로 고를 수 있어요.</p>
      <div className="tabs">
        {(['all', 'caught', 'seen'] as const).map(k => <button key={k} className={'tab' + (only === k ? ' on' : '')} onClick={() => { setOnly(k); setPage(0); }}>{{ all: '전체', caught: '잡음', seen: '발견' }[k]}</button>)}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
        {list.slice(page * PAGE, page * PAGE + PAGE).map(id => {
          const n = species(id).num;
          const c = caughtBase.has(n);
          const s = seenBase.has(n);
          return (
            <div key={id} className="card" style={{ cursor: 'default', alignItems: 'center' }}>
              <span className="muted num" style={{ fontSize: 10, alignSelf: 'flex-start' }}>No.{String(n).padStart(4, '0')}</span>
              {s ? <Sprite species={id} size={56} style={{ filter: c ? undefined : 'brightness(0.4)' }} /> : <div style={{ width: 56, height: 56, borderRadius: 8, background: '#0d1220' }} />}
              <span style={{ fontSize: 11 }}>{s ? koSpecies(id) : '???'}</span>
            </div>
          );
        })}
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn small" disabled={page === 0} onClick={() => setPage(page - 1)}>이전</button>
        <span className="num">{page + 1} / {Math.max(1, pages)}</span>
        <button className="btn small" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>다음</button>
      </div>
    </div>
  );
}

export function EggShop() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  if (!meta) return null;
  const list = [...meta.starters].filter(id => eggMoves(id).length && (!q || koSpecies(id).includes(q))).sort((a, b) => species(a).num - species(b).num);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>알기술 해금</h1>
        <div className="row"><span className="chip">BP {meta.bp}</span><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>포켓몬을 골라 BP를 쓰면 그 포켓몬의 알기술이 모두 영구 해금돼요. 해금한 알기술은 스타팅을 고를 때 가르칠 수 있어요. BP는 등반한 스테이지 수와 도감 보상으로 얻어요.</p>
      <input id="egg-search" type="text" placeholder="이름 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 220 }} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
        {list.map(id => {
          const owned = meta.eggMoves.includes(id);
          const price = eggMovePrice(id);
          return (
            <div key={id} className={'card' + (open === id ? ' sel' : '')} onClick={() => setOpen(open === id ? null : id)}>
              <Sprite species={id} size={56} />
              <span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(id)}</span>
              <div className="row" style={{ justifyContent: 'center' }}>{species(id).types.map(t => <TypeBadge key={t} type={t} />)}</div>
              <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>코스트 {starterCost(id)} · 알기술 {eggMoves(id).length}개</span>
              {owned ? (
                <span style={{ textAlign: 'center', color: 'var(--good)', fontSize: 12 }}>해금됨</span>
              ) : (
                <button className="btn small primary" disabled={meta.bp < price} onClick={e => {
                  e.stopPropagation();
                  updateSlot(s => { s.meta.bp -= price; s.meta.eggMoves.push(id); });
                  sfx('catch');
                  toast(`${koSpecies(id)}의 알기술을 해금했다!`);
                }}>BP {price}로 해금</button>
              )}
              {open === id && <span className="muted" style={{ fontSize: 10 }}>{eggMoves(id).map(koMove).join(', ')}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Achievements() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  if (!meta) return null;
  return (
    <div className="col" style={{ gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>업적 · 칭호</h1><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      <p className="muted" style={{ fontSize: 12 }}>달성한 업적은 칭호로 달 수 있어요.</p>
      <div className="col" style={{ gap: 6 }}>
        {ACHIEVEMENTS.map(a => {
          const got = meta.achievements.includes(a.id);
          return (
            <div key={a.id} className="box spread" style={{ opacity: got ? 1 : 0.6, padding: '10px 14px' }}>
              <div className="col" style={{ gap: 0 }}><b>{a.name}</b><span className="muted" style={{ fontSize: 12 }}>{a.desc}</span></div>
              {got ? (
                <button className={'btn small' + (meta.title === a.id ? ' primary' : '')} onClick={() => updateSlot(s => { s.meta.title = s.meta.title === a.id ? undefined : a.id; })}>{meta.title === a.id ? '칭호 사용 중' : '칭호로 달기'}</button>
              ) : <span className="muted" style={{ fontSize: 12 }}>미달성</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
