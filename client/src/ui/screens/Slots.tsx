import { useState } from 'react';
import { useApp, go, setState, toast } from '../store';
import { deleteSlot, exportSlot, importSlot } from '../save';
import { setToken, api } from '../../net/api';
import { TrainerSprite } from '../components/Sprite';
import { Modal } from '../components/bits';

export function Slots() {
  const slots = useApp(s => s.slots);
  const account = useApp(s => s.account);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [io, setIo] = useState<{ slot: number; mode: 'export' | 'import' } | null>(null);
  const [code, setCode] = useState('');

  const open = (i: number) => {
    setState({ slot: i });
    go(slots[i] ? 'lobby' : 'create');
  };

  async function logout() {
    if (!account?.offline) await api.logout().catch(() => undefined);
    setToken(null);
    setState({ account: null, slots: [null, null, null], slot: null });
    go('title');
  }

  return (
    <div className="col" style={{ gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center', paddingBlock: 20 }}>
      <div className="spread">
        <h1>모험 기록</h1>
        <div className="row">
          <span className="chip">{account?.offline ? '오프라인' : account?.username}</span>
          <button className="btn small dark" onClick={logout}>{account?.offline ? '나가기' : '로그아웃'}</button>
        </div>
      </div>
      {slots.map((s, i) => (
        <div key={i} className="box spread" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 12 }}>
            {s ? <TrainerSprite sprite={s.character.avatar} size={64} /> : <div style={{ width: 64, height: 64 }} />}
            <div className="col" style={{ gap: 2 }}>
              <h3>기록 {i + 1}{s ? ` · ${s.character.name}` : ''}</h3>
              {s ? (
                <p className="muted" style={{ fontSize: 12 }}>
                  도감 {s.meta.caught.length}종 · 정복 {s.meta.clears}회 · {s.run?.status === 'active' ? `등반 중 (스테이지 ${s.run.stage})` : '대기 중'}
                </p>
              ) : (
                <p className="muted" style={{ fontSize: 12 }}>비어 있음</p>
              )}
            </div>
          </div>
          <div className="row">
            <button className="btn primary" onClick={() => open(i)}>{s ? '이어하기' : '새로 시작'}</button>
            {s && <button className="btn small" onClick={() => { setIo({ slot: i, mode: 'export' }); setCode(exportSlot(i)); }}>내보내기</button>}
            <button className="btn small" onClick={() => { setIo({ slot: i, mode: 'import' }); setCode(''); }}>가져오기</button>
            {s && <button className="btn small dark" onClick={() => setConfirm(i)}>삭제</button>}
          </div>
        </div>
      ))}
      {confirm !== null && (
        <Modal title="기록 삭제" onClose={() => setConfirm(null)}>
          <div className="col">
            <p>기록 {confirm + 1}을(를) 삭제할까요? 되돌릴 수 없어요.</p>
            <div className="row">
              <button className="btn primary" onClick={async () => { await deleteSlot(confirm); setConfirm(null); toast('삭제했어요.'); }}>삭제</button>
              <button className="btn" onClick={() => setConfirm(null)}>취소</button>
            </div>
          </div>
        </Modal>
      )}
      {io && (
        <Modal title={io.mode === 'export' ? '기록 내보내기' : '기록 가져오기'} onClose={() => setIo(null)}>
          <div className="col">
            <p className="muted" style={{ fontSize: 12 }}>{io.mode === 'export' ? '아래 코드를 복사해 두면 나중에 다시 가져올 수 있어요.' : `코드를 붙여넣으면 기록 ${io.slot + 1}에 덮어써요.`}</p>
            <textarea id="slot-code" rows={6} value={code} onChange={e => setCode(e.target.value)} readOnly={io.mode === 'export'} style={{ fontSize: 10, wordBreak: 'break-all' }} />
            <div className="row">
              {io.mode === 'export' ? (
                <button className="btn primary" onClick={() => navigator.clipboard?.writeText(code).then(() => toast('복사했어요.'), () => toast('직접 선택해서 복사하세요.'))}>복사</button>
              ) : (
                <button className="btn primary" onClick={() => { if (importSlot(io.slot, code)) { toast('가져왔어요.'); setIo(null); } else toast('코드가 올바르지 않아요.'); }}>가져오기</button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
