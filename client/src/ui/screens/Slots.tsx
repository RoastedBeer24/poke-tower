import { eul } from '../../game/battle/josa';
import { useEffect, useState } from 'react';
import { useApp, go, setState, toast } from '../store';
import { deleteSlot, exportSlot, importSlot, restoreBackup, localBackups, restoreLocalBackup } from '../save';
import { setToken, api } from '../../net/api';
import { AvatarImage, Sprite } from '../components/Sprite';
import type { SaveSlot } from '../../game/types';

/** Map names for the preview (아스달 index), fetched once. */
let placeNames: Record<string, { name: string }> | null = null;
function placeOf(s: SaveSlot): string {
  const k = s.meta.townPos?.map;
  if (!k) return '';
  if (k.startsWith('asdal/')) return placeNames?.[k]?.name ?? '';
  return '첨탑시티';
}
import { Modal } from '../components/bits';

export function Slots() {
  const slots = useApp(s => s.slots);
  const account = useApp(s => s.account);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [io, setIo] = useState<{ slot: number; mode: 'export' | 'import' } | null>(null);
  const [code, setCode] = useState('');
  const [, setNames] = useState(placeNames);
  useEffect(() => { if (!placeNames) fetch(import.meta.env.BASE_URL + 'region/asdal/index.json').then(r => r.json()).then(j => { placeNames = j; setNames(j); }, () => undefined); }, []);
  const [backups, setBackups] = useState<{ slot: number; list: { saved_at: number; updated_at: number; size: number; note?: string | null; device_name?: string | null }[] | null } | null>(null);
  const openBackups = (i: number) => {
    setBackups({ slot: i, list: account?.offline ? [] : null });
    if (!account?.offline) api.backups(i).then(r => setBackups({ slot: i, list: r.backups }), () => setBackups({ slot: i, list: [] }));
  };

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
            {s ? <AvatarImage avatar={s.character.avatar} size={64} /> : <div style={{ width: 64, height: 64 }} />}
            <div className="col" style={{ gap: 2 }}>
              <h3>기록 {i + 1}{s ? ` · ${s.character.name}` : ''}</h3>
              {s ? (
                <>
                  <p className="muted" style={{ fontSize: 12 }}>
                    {placeOf(s) && `${placeOf(s)} · `}배지 {s.meta.asdal?.badges?.length ?? 0}개 · 도감 {s.meta.caught.length}종 · 정복 {s.meta.clears}회 · {s.run?.status === 'active' ? `등반 중 (스테이지 ${s.run.stage})` : '대기 중'}
                  </p>
                  {!!s.meta.storage?.mons?.length && (
                    <div className="row slot-party" style={{ gap: 0 }}>
                      {s.meta.storage.mons.slice(0, 6).map((m, j) => <Sprite key={j} species={m.species} shiny={m.shiny} size={36} />)}
                    </div>
                  )}
                </>
              ) : (
                <p className="muted" style={{ fontSize: 12 }}>비어 있음</p>
              )}
            </div>
          </div>
          <div className="row">
            <button className="btn primary" onClick={() => open(i)}>{s ? '이어하기' : '새로 시작'}</button>
            {s && <button className="btn small" onClick={() => { setIo({ slot: i, mode: 'export' }); setCode(exportSlot(i)); }}>내보내기</button>}
            <button className="btn small" onClick={() => { setIo({ slot: i, mode: 'import' }); setCode(''); }}>가져오기</button>
            <button className="btn small" onClick={() => openBackups(i)}>백업</button>
            {s && <button className="btn small dark" onClick={() => setConfirm(i)}>삭제</button>}
          </div>
        </div>
      ))}
      {confirm !== null && (
        <Modal title="기록 삭제" onClose={() => setConfirm(null)}>
          <div className="col">
            <p>기록 {eul(String(confirm + 1))} 삭제할까요? 되돌릴 수 없어요.</p>
            <div className="row">
              <button className="btn primary" onClick={async () => { await deleteSlot(confirm); setConfirm(null); toast('삭제했어요.'); }}>삭제</button>
              <button className="btn" onClick={() => setConfirm(null)}>취소</button>
            </div>
          </div>
        </Modal>
      )}
      {backups && (
        <Modal title={`기록 ${backups.slot + 1} 백업`} onClose={() => setBackups(null)}>
          <div className="col" style={{ gap: 6 }}>
            <b style={{ fontSize: 13 }}>이 기기의 백업</b>
            <p className="muted" style={{ fontSize: 12 }}>플레이 중 10분마다 최근 3개를 이 기기에 보관해요. 기록이 손상되면 자동으로 가장 최근 백업을 불러와요.</p>
            {account && localBackups(account.username, backups.slot).length === 0 && <span className="muted">아직 백업이 없어요.</span>}
            {account && localBackups(account.username, backups.slot).map(b => (
              <div key={b.at} className="row" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
                <span className="grow">{new Date(b.at).toLocaleString('ko-KR')}</span>
                <span className="muted" style={{ fontSize: 11 }}>{Math.ceil(b.data.length / 1024)}KB</span>
                <button className="btn small primary" onClick={() => {
                  if (!window.confirm('이 시점으로 되돌릴까요?')) return;
                  if (restoreLocalBackup(backups.slot, b.at)) { toast('되돌렸어요.'); setBackups(null); } else toast('되돌리지 못했어요.');
                }}>되돌리기</button>
              </div>
            ))}
            {!account?.offline && <b style={{ fontSize: 13, marginTop: 8 }}>서버 백업</b>}
            {!account?.offline && <p className="muted" style={{ fontSize: 12 }}>서버가 플레이 중 10분마다 이전 기록을 보관해요 (최근 12개). 기기끼리 기록이 엇갈렸을 때 고르지 않은 쪽과 합치기 전 기록도 따로 남아요. 되돌리면 지금 기록도 백업으로 남아요.</p>}
            {backups.list === null && <span className="muted">불러오는 중...</span>}
            {!account?.offline && backups.list?.length === 0 && <span className="muted">아직 백업이 없어요.</span>}
            {backups.list?.map(b => (
              <div key={b.saved_at} className="row" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
                <span className="grow">
                  {new Date(b.updated_at).toLocaleString('ko-KR')}
                  {(b.note || b.device_name) && <span className="muted" style={{ fontSize: 11, display: 'block' }}>{[b.note, b.device_name].filter(Boolean).join(' · ')}</span>}
                </span>
                <span className="muted" style={{ fontSize: 11 }}>{Math.ceil(b.size / 1024)}KB</span>
                <button className="btn small primary" onClick={async () => {
                  if (!window.confirm('이 시점으로 되돌릴까요?')) return;
                  try { await restoreBackup(backups.slot, b.saved_at); toast('되돌렸어요.'); setBackups(null); } catch { toast('되돌리지 못했어요.'); }
                }}>되돌리기</button>
              </div>
            ))}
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
