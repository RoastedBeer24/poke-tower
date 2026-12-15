import { Kbd } from '../components/Kbd';
import { useEffect, useState } from 'react';
import { go, toast, useApp } from '../store';
import { api, type AdminDay, type ServerEvent } from '../../net/api';
import { TP_SOURCES } from '../../game/tp';
import { GAMES } from '../../game/games/common';
import { MODE_KO } from '../../game/growth';
import { Modal } from '../components/bits';

type Report = Awaited<ReturnType<typeof api.admin.reports>>['reports'][number];
const fmt = (t: number) => new Date(t).toLocaleString('ko-KR');
const toLocalInput = (t: number) => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** Admin page: bug reports, notices, daily stats. */
export function AdminScreen() {
  const admin = useApp(s => !!s.account?.admin);
  const [tab, setTab] = useState<'reports' | 'notices' | 'stats'>('reports');
  if (!admin) return <div className="box"><p>관리자만 볼 수 있어요.</p><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>;
  return (
    <div className="col" style={{ gap: 12, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>관리자</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      <div className="tabs">
        {([['reports', '오류 신고'], ['notices', '공지'], ['stats', '통계']] as const).map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'reports' && <Reports />}
      {tab === 'notices' && <Events kind="notice" />}
      {tab === 'stats' && <Stats />}
    </div>
  );
}

function Reports() {
  const [list, setList] = useState<Report[] | null>(null);
  const [open, setOpen] = useState<{ id: number; context: unknown } | null>(null);
  const [showDone, setShowDone] = useState(false);
  const load = () => api.admin.reports().then(r => setList(r.reports), e => { setList([]); toast('신고를 불러오지 못했어요: ' + ((e as Error).message || '')); });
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
            <button className="btn small" onClick={() => api.admin.report(r.id).then(x => setOpen({ id: r.id, context: x.context })).catch(e => toast((e as Error).message || '실패했어요.'))}>첨부 보기</button>
            <button className="btn small" onClick={() => api.admin.setReport(r.id, r.status === 'done' ? 'open' : 'done').then(load).catch(e => toast((e as Error).message || '실패했어요.'))}>{r.status === 'done' ? '다시 열기' : '처리 완료'}</button>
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

function Events({ kind }: { kind: 'notice' }) {
  const [list, setList] = useState<ServerEvent[] | null>(null);
  const now = Date.now();
  const [from, setFrom] = useState(toLocalInput(now));
  const [to, setTo] = useState(toLocalInput(now + 7 * 864e5));
  const [title, setTitle] = useState('');
  const [bodyText, setBody] = useState('');
  const load = () => api.admin.events().then(r => setList(r.events.filter(e => e.kind === kind)), () => setList([]));
  useEffect(() => { void load(); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = async () => {
    try {
      await api.admin.addEvent(kind, { title, body: bodyText }, new Date(from).getTime(), new Date(to).getTime());
      toast('등록했어요. 게임에는 10분 안에 반영돼요.');
      void load();
    } catch (e) { toast((e as Error).message); }
  };
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="box col" style={{ gap: 8 }}>
        <b>공지 추가</b>
        <div className="row">
          <label className="field">시작<input id="ev-from" type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label className="field">끝<input id="ev-to" type="datetime-local" value={to} onChange={e => setTo(e.target.value)} /></label>
        </div>
        <label className="field">제목<input id="ev-title" type="text" value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className="field">내용<textarea id="ev-body" rows={4} value={bodyText} onChange={e => setBody(e.target.value)} /></label>
        <button className="btn primary" disabled={!title.trim()} onClick={add}>등록</button>
      </div>
      <div className="col" style={{ gap: 6 }}>
        {!list && <p className="muted">불러오는 중...</p>}
        {list?.length === 0 && <p className="muted">공지가 없어요.</p>}
        {list?.map(e => (
          <div key={e.id} className="box row" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
            <span className="grow">
              {`${e.data.title}`}
              <br /><span className="muted" style={{ fontSize: 11 }}>{fmt(e.starts_at)} ~ {fmt(e.ends_at)}{e.ends_at < now ? ' (종료)' : e.starts_at > now ? ' (예정)' : ' (진행 중)'}</span>
            </span>
            <button className="btn small dark" onClick={() => api.admin.deleteEvent(e.id).then(load).catch(e => toast((e as Error).message || '실패했어요.'))}>삭제</button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A usage key's name: `play:<game>`, `clear:<game>`, `battle:<mode>` or one of the plain counters (game/stats.ts). */
const USE_KO: Record<string, string> = { climbRuns: '탑 등반 (끝난 등반)', forge: '대장간 제작', forgeTop: '대장간 명품', orders: '대장간 주문·수리', scout: '스카우트 영입', scoutShiny: '스카우트 색이 다른 포켓몬', quiz: '퀴즈 정답', bigwin: '큰 당첨 (5,000 TP+)', harvest: '마이 하우스 수확', shipTp: '마이 하우스 출하 TP', dig: '발굴', vein: '광맥 채굴', stocks: '포켓 증권 거래', 'play:slots': '슬롯 회전' };
function useName(k: string): string {
  if (USE_KO[k]) return USE_KO[k];
  const [kind, id] = k.split(':');
  const game = (GAMES as Record<string, { name: string } | undefined>)[id ?? '']?.name;
  if (kind === 'play' && game) return `${game} 판`;
  if (kind === 'clear' && game) return `${game} 클리어`;
  if (kind === 'battle') return `${(MODE_KO as Record<string, string>)[id ?? ''] ?? id} 배틀`;
  return k;
}
const dayLabel = (d: number) => { const t = new Date(d * 864e5); return `${t.getUTCMonth() + 1}/${t.getUTCDate()}`; };

/** Daily totals of every player (test accounts left out): players, TP by source, plays by content. */
function Stats() {
  const [days, setDays] = useState<AdminDay[] | null>(null);
  const [span, setSpan] = useState(14);
  useEffect(() => { setDays(null); api.admin.stats(span).then(r => setDays(r.days), e => { toast((e as Error).message); setDays([]); }); }, [span]);
  if (!days) return <span className="muted">불러오는 중...</span>;
  if (!days.length) return <span className="muted">아직 올라온 통계가 없어요.</span>;
  const table = (title: string, pick: (d: AdminDay) => Record<string, number>, name: (k: string) => string) => {
    const keys = [...new Set(days.flatMap(d => Object.keys(pick(d))))];
    const total = (k: string) => days.reduce((a, d) => a + (pick(d)[k] ?? 0), 0);
    keys.sort((a, b) => Math.abs(total(b)) - Math.abs(total(a)));
    return (
      <div className="box col" style={{ gap: 6 }}>
        <b>{title}</b>
        <div style={{ overflowX: 'auto' }}>
          <table className="admin-stats" style={{ fontSize: 12, borderCollapse: 'collapse', whiteSpace: 'nowrap' }}>
            <thead><tr><th style={{ textAlign: 'left', paddingRight: 10 }}>항목</th><th style={{ paddingRight: 10 }}>합계</th>{days.map(d => <th key={d.day} style={{ paddingRight: 8 }}>{dayLabel(d.day)}</th>)}</tr></thead>
            <tbody>
              {keys.map(k => (
                <tr key={k}>
                  <td style={{ paddingRight: 10 }} title={k}>{name(k)}</td>
                  <td style={{ textAlign: 'right', paddingRight: 10, fontWeight: 700 }}>{total(k).toLocaleString()}</td>
                  {days.map(d => <td key={d.day} style={{ textAlign: 'right', paddingRight: 8 }}>{(pick(d)[k] ?? 0).toLocaleString()}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ fontSize: 12 }}>
        {[7, 14, 30].map(n => <button key={n} className={'btn small' + (span === n ? ' primary' : '')} onClick={() => setSpan(n)}>{n}일</button>)}
        <span className="muted">날짜는 각 플레이어 기기의 날짜 기준이에요. 테스트 계정은 빠져요.</span>
      </div>
      {table('접속한 플레이어', d => ({ users: d.users }), () => '플레이어 수')}
      {table('출처별 TP (순수익)', d => d.tp, k => (TP_SOURCES as Record<string, string>)[k] ?? k)}
      {table('콘텐츠별 이용 횟수', d => d.use, useName)}
    </div>
  );
}
