import { Kbd } from '../components/Kbd';
import { useEffect, useState } from 'react';
import { go, toast, useApp } from '../store';
import { api, type ServerEvent } from '../../net/api';
import { ALL_SPECIES, koSpecies, koType, TYPES, species } from '../../game/dex';
import { Modal } from '../components/bits';
import { Sprite } from '../components/Sprite';

type Report = Awaited<ReturnType<typeof api.admin.reports>>['reports'][number];
const fmt = (t: number) => new Date(t).toLocaleString('ko-KR');
const toLocalInput = (t: number) => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** Admin page: bug reports, event raids, notices. */
export function AdminScreen() {
  const admin = useApp(s => !!s.account?.admin);
  const [tab, setTab] = useState<'reports' | 'raids' | 'notices'>('reports');
  if (!admin) return <div className="box"><p>관리자만 볼 수 있어요.</p><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>;
  return (
    <div className="col" style={{ gap: 12, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>관리자</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      <div className="tabs">
        {([['reports', '오류 신고'], ['raids', '이벤트 레이드'], ['notices', '공지']] as const).map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'reports' && <Reports />}
      {tab === 'raids' && <Events kind="raid" />}
      {tab === 'notices' && <Events kind="notice" />}
    </div>
  );
}

function Reports() {
  const [list, setList] = useState<Report[] | null>(null);
  const [open, setOpen] = useState<{ id: number; context: unknown } | null>(null);
  const [showDone, setShowDone] = useState(false);
  const load = () => api.admin.reports().then(r => setList(r.reports), () => setList([]));
  useEffect(() => { void load(); }, []);
  const shown = (list ?? []).filter(r => showDone || r.status !== 'done');
  return (
    <div className="col" style={{ gap: 6 }}>
      <label className="row" style={{ fontSize: 12 }}><input id="adm-done" type="checkbox" checked={showDone} onChange={e => setShowDone(e.target.checked)} /> 처리한 것도 보기</label>
      {list === null && <span className="muted">불러오는 중...</span>}
      {list && !shown.length && <span className="muted">신고가 없어요.</span>}
      {shown.map(r => (
        <div key={r.id} className="box col" style={{ gap: 4 }}>
          <div className="spread"><b>#{r.id} · {r.username ?? '비회원'}</b><span className="muted" style={{ fontSize: 11 }}>{fmt(r.created_at)} · 첨부 {Math.ceil(r.size / 1024)}KB</span></div>
          <span style={{ whiteSpace: 'pre-line', fontSize: 13 }}>{r.text}</span>
          <div className="row">
            <button className="btn small" onClick={() => api.admin.report(r.id).then(x => setOpen({ id: r.id, context: x.context }))}>첨부 보기</button>
            <button className="btn small" onClick={() => api.admin.setReport(r.id, r.status === 'done' ? 'open' : 'done').then(load)}>{r.status === 'done' ? '다시 열기' : '처리 완료'}</button>
          </div>
        </div>
      ))}
      {open && (
        <Modal title={`신고 #${open.id} 첨부`} onClose={() => setOpen(null)}>
          <div className="col" style={{ gap: 6 }}>
            <button className="btn small" onClick={() => {
              const blob = new Blob([JSON.stringify(open.context, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `report-${open.id}.json`;
              a.click();
            }}>파일로 받기</button>
            {!!(open.context as { battle?: unknown })?.battle && <button className="btn small" onClick={() => {
              const blob = new Blob([JSON.stringify((open.context as { battle: unknown }).battle, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `report-${open.id}-battle.json`;
              a.click();
            }}>전투 저장만 받기 (재현용)</button>}
            <pre style={{ maxHeight: '60vh', overflow: 'auto', fontSize: 10, whiteSpace: 'pre-wrap', wordBreak: 'break-all', userSelect: 'text' }}>{JSON.stringify(open.context, null, 2).slice(0, 60000)}</pre>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Events({ kind }: { kind: 'raid' | 'notice' }) {
  const [list, setList] = useState<ServerEvent[] | null>(null);
  const now = Date.now();
  const [from, setFrom] = useState(toLocalInput(now));
  const [to, setTo] = useState(toLocalInput(now + (kind === 'raid' ? 3 : 7) * 864e5));
  const [title, setTitle] = useState(kind === 'raid' ? '이벤트 테라 레이드' : '');
  const [bodyText, setBody] = useState('');
  const [q, setQ] = useState('');
  const [sp, setSp] = useState('');
  const [stars, setStars] = useState(6);
  const [tera, setTera] = useState('Normal');
  const load = () => api.admin.events().then(r => setList(r.events.filter(e => e.kind === kind)), () => setList([]));
  useEffect(() => { void load(); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const matches = q ? ALL_SPECIES.filter(id => koSpecies(id).includes(q) || id.includes(q.toLowerCase())).slice(0, 12) : [];
  const add = async () => {
    const data = kind === 'raid' ? { species: sp, stars, teraType: tera, title } : { title, body: bodyText };
    try {
      await api.admin.addEvent(kind, data, new Date(from).getTime(), new Date(to).getTime());
      toast('등록했어요. 게임에는 10분 안에 반영돼요.');
      void load();
    } catch (e) { toast((e as Error).message); }
  };
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="box col" style={{ gap: 8 }}>
        <b>{kind === 'raid' ? '이벤트 레이드 추가' : '공지 추가'}</b>
        <div className="row">
          <label className="field">시작<input id="ev-from" type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label className="field">끝<input id="ev-to" type="datetime-local" value={to} onChange={e => setTo(e.target.value)} /></label>
        </div>
        <label className="field">제목<input id="ev-title" type="text" value={title} onChange={e => setTitle(e.target.value)} /></label>
        {kind === 'notice' ? (
          <label className="field">내용<textarea id="ev-body" rows={4} value={bodyText} onChange={e => setBody(e.target.value)} /></label>
        ) : (
          <>
            <label className="field">포켓몬 검색<input id="ev-q" type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="이름 또는 영문 id" /></label>
            <div className="row">{matches.map(id => <button key={id} className={'btn small' + (sp === id ? ' primary' : '')} onClick={() => setSp(id)}>{koSpecies(id)}</button>)}</div>
            {sp && <div className="row"><Sprite species={sp} size={56} /><span>{koSpecies(sp)} ({species(sp).types.map(koType).join('/')})</span></div>}
            <div className="row">
              <label className="field">별<select id="ev-stars" value={stars} onChange={e => setStars(+e.target.value)}>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>★{n}</option>)}</select></label>
              <label className="field">테라스탈 타입<select id="ev-tera" value={tera} onChange={e => setTera(e.target.value)}>{TYPES.map(t => <option key={t} value={t}>{koType(t)}</option>)}</select></label>
            </div>
          </>
        )}
        <button className="btn primary" disabled={kind === 'raid' ? !sp : !title.trim()} onClick={add}>등록</button>
      </div>
      <div className="col" style={{ gap: 6 }}>
        {list?.map(e => (
          <div key={e.id} className="box row" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
            <span className="grow">
              {kind === 'raid' ? `★${e.data.stars} ${koSpecies(String(e.data.species))} (${koType(String(e.data.teraType))}) · ${e.data.title}` : `${e.data.title}`}
              <br /><span className="muted" style={{ fontSize: 11 }}>{fmt(e.starts_at)} ~ {fmt(e.ends_at)}{e.ends_at < now ? ' (종료)' : e.starts_at > now ? ' (예정)' : ' (진행 중)'}</span>
            </span>
            <button className="btn small dark" onClick={() => api.admin.deleteEvent(e.id).then(load)}>삭제</button>
          </div>
        ))}
      </div>
    </div>
  );
}
