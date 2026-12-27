// 찌리리공 골프 · 친구와 함께 (ui/multi/golf.ts): everybody plays the same hole at once; the next one starts when all are done.
import { useEffect, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { updateSlot } from '../save';
import { music } from '../audio';
import { Kbd } from '../components/Kbd';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { statOf } from '../../game/stats';
import { COURSES, courseOf, parOf } from '../../game/games/golf';
import { GOLF_PLAYERS, golfRank, golfTotal } from '../../game/games/golfRoom';
import { BallPic, BallPick, GolfCard, GolfField, type Rival } from '../components/games/GolfField';
import { golfRoom, others } from '../multi/golf';
import { askYes } from '../ask';

const BGM: Record<string, string> = { park: 'forest', trail: 'desert', master: 'ice_cave' };
export function GolfRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '';
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null));
  const code = golfRoom.use(s => s.code), st = golfRoom.use(s => s.state), members = golfRoom.use(s => s.members), connected = golfRoom.use(s => s.connected), host = golfRoom.use(s => s.host);
  const [how, setHow] = useState(false), [, tick] = useState(0), stRef = useRef(st); stRef.current = st;
  const live = st?.phase === 'play' || st?.phase === 'show', course = st ? courseOf(st.course) : COURSES[0]!, mine = st?.scores[me], playing = live && !!mine, done = mine?.[st?.hole ?? 0] != null;
  useEffect(() => { music(live ? BGM[course.id] as Parameters<typeof music>[0] : 'town'); }, [live, course.id]);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(t); }, []);
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  if (!code) return null;
  const leave = async () => { if (playing && !(await askYes('시합 중이에요. 정말 나갈까요?'))) return; golfRoom.leave(); music('town'); go('lobby'); };
  const name = (p: string) => st?.names[p] ?? p;
  const rivals = (): Rival[] => { const s = stRef.current; if (!s) return []; return [...others].filter(([p, o]) => p !== me && o.hole === s.hole && s.scores[p] && s.scores[p]![s.hole] == null).map(([p, o]) => { o.x += (o.tx - o.x) * 0.25; o.y += (o.ty - o.y) * 0.25; return { id: p, name: name(p), ball: s.balls[p] ?? 0, x: o.x, y: o.y }; }); };
  const left = st && live ? Math.max(0, Math.ceil((st.until - golfRoom.now()) / 1000)) : 0;
  const rows = st ? st.players.filter(p => st.scores[p]).map(p => ({ name: name(p), ball: st.balls[p], scores: st.scores[p]!, me: p === me })) : [];
  return (
    <div className="col" style={{ gap: 8, maxWidth: 960, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>⛳ 찌리리공 골프 · 친구와 함께</h1>
        <div className="row"><span className="chip">방 코드 {code}</span>{!live && <InviteFriends code={code} kind="golf" />}<button className="btn small" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button></div>
      </div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {st && live && <div className="box col" style={{ gap: 8 }}>
        <div className="spread"><span className="chip">{course.name} {st.hole + 1} / {course.holes.length}</span><b>{st.phase === 'show' ? '다음 홀로 가는 중…' : done ? '다른 사람을 기다리는 중…' : ' '}</b><span className={'chip' + (st.phase === 'play' && left <= 20 ? ' warn' : '')}>{st.phase === 'play' ? `남은 시간 ${left}초` : `${left}초`}</span></div>
        {playing ? <GolfField key={st.match + st.hole} hole={course.holes[st.hole]!} no={st.hole + 1} skin={st.balls[me] ?? 0} rivals={rivals} locked={st.phase !== 'play' || done}
          onMove={(x, y) => golfRoom.shout({ t: 'gf-ball', hole: st.hole, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 })}
          onDone={n => golfRoom.send({ t: 'gf-done', m: st.match, hole: st.hole, n })} /> : <p className="muted">시합이 끝나면 함께할 수 있어요.</p>}
        <GolfCard holes={course.holes} now={st.hole} rows={rows} />
      </div>}
      {st && !live && <>
        {st.phase === 'end' && rows.length > 0 && <div className="box col" style={{ gap: 8, alignItems: 'center' }}>
          <h2>{course.name} 결과</h2>
          {golfRank(st).map(r => <div key={r.p} className="row" style={{ gap: 8 }}><b>{r.place}위</b><BallPic i={st.balls[r.p] ?? 0} />{name(r.p)}{r.p === me ? ' (나)' : ''}<b>{golfTotal(st, r.p)}타</b><span className="muted">(기준 {parOf(course)})</span></div>)}
          <GolfCard holes={course.holes} rows={rows} />
        </div>}
        <div className="box col" style={{ gap: 8 }}>
          <b>참가자 {st.players.length} / {GOLF_PLAYERS}</b>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>{st.players.map(p => <span key={p} className="chip"><BallPic i={st.balls[p] ?? 0} /> {name(p)}{p === me ? ' (나)' : ''}{members.includes(p) || p === me ? '' : ' · 연결 끊김'}</span>)}</div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b>내 공</b><BallPick value={st.balls[me] ?? 0} onPick={i => { updateSlot(s => { (s.meta.golf ??= {}).ball = i; }); golfRoom.send({ t: 'gf-hello', ball: i }); }} /></div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b>코스</b>{COURSES.map(c => <button key={c.id} className={'btn small' + (st.course === c.id ? ' primary' : '')} disabled={!host} onClick={() => golfRoom.send({ t: 'gf-course', id: c.id })}>{c.name} (기준 {parOf(c)}타)</button>)}</div>
        </div>
        {host ? <button className="btn primary" data-numkeys style={{ alignSelf: 'center' }} disabled={st.players.filter(p => p === me || members.includes(p)).length < 2} onClick={() => golfRoom.send({ t: 'gf-start' })}>{st.players.length < 2 ? '친구가 들어오면 시작할 수 있어요' : st.phase === 'end' ? '한 코스 더' : '시작'}</button> : <p className="muted" style={{ textAlign: 'center' }}>방장이 시작하기를 기다리는 중…</p>}
      </>}
      {meta && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>친구와 함께 {statOf(meta, 'golf:online')}판 · 1등 {statOf(meta, 'golf:online:win')}번 · TP는 걸지도 받지도 않아요.</span>}
      {how && <HowTo id="golf" title="찌리리공 골프" onClose={() => setHow(false)} />}
    </div>
  );
}
