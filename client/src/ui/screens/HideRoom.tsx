// 메타몽 숨바꼭질 · 친구와 함께 (ui/multi/hide.ts): one player seeks each round, the others and the computer's Ditto hide.
import { useEffect, useState } from 'react';
import { useApp, go } from '../store';
import { music } from '../audio';
import { heroOf } from '../avatars';
import { Kbd } from '../components/Kbd';
import { HowTo, howtoOpen } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { statOf } from '../../game/stats';
import { HIDE_MAPS, HIDE_PLAYERS, hideMap, hidersOf, hideRank, MAX_BOTS, seekerOf, TAUNT_CD, TAUNT_MAX, type HideState } from '../../game/games/hide';
import { HideField, type Other } from '../components/games/HideField';
import { hideRoom, walkers } from '../multi/hide';
import { iga, eul } from '../../game/battle/josa';
import { askYes } from '../ask';

const others = (st: HideState, me: string): Other[] => { const k = seekerOf(st); return [...walkers].filter(([p]) => p !== me && p in st.score && !st.away.includes(p)).map(([p, walker]) => ({ id: p, walker, seeker: p === k, look: st.looks[p], name: st.names[p] ?? p })); };
export function HideRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '';
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null));
  const code = hideRoom.use(s => s.code), st = hideRoom.use(s => s.state), members = hideRoom.use(s => s.members), connected = hideRoom.use(s => s.connected), host = hideRoom.use(s => s.host);
  const [how, setHow] = useState(false), [, tick] = useState(0);
  const live = !!st && st.phase !== 'lobby' && st.phase !== 'end', seeker = st ? seekerOf(st) : undefined, plays = live && me in st!.score, role = !plays ? 'watch' : seeker === me ? 'seek' : 'hide';
  useEffect(() => { music((live ? hideMap(st!.map).bgm : 'town') as Parameters<typeof music>[0]); }, [live, st?.map]);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 200); return () => clearInterval(t); }, []);
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  const tag = st && { m: st.match, r: st.round }, mine = st?.taunt[me], now = hideRoom.now(), wait = mine ? Math.max(0, Math.ceil(TAUNT_CD - (now - mine.at) / 1000)) : 0;
  const canTaunt = role === 'hide' && st?.phase === 'seek' && !(me in st.found) && !wait && (mine?.n ?? 0) < TAUNT_MAX;
  const taunt = () => { if (canTaunt && tag) hideRoom.send({ t: 'hd-taunt', ...tag }); };
  useEffect(() => { const kd = (e: KeyboardEvent) => { if (e.code === 'KeyQ' && !e.repeat && !e.ctrlKey && !e.metaKey && !howtoOpen()) taunt(); }; window.addEventListener('keydown', kd); return () => window.removeEventListener('keydown', kd); });
  if (!code) return null;
  const leave = async () => { if (plays && !(await askYes('놀이 중이에요. 정말 나갈까요?'))) return; hideRoom.leave(); music('town'); go('lobby'); };
  const name = (p: string) => (p === me ? `${st?.names[p] ?? p} (나)` : st?.names[p] ?? p), left = st && live ? Math.max(0, Math.ceil((st.until - now) / 1000)) : 0;
  const total = st ? hidersOf(st).length + st.bots : 0, nFound = st ? Object.keys(st.found).length : 0;
  const line = !st ? '' : st.phase === 'hide' ? (role === 'seek' ? '눈을 감고 기다려요…' : role === 'hide' ? '변신할 모습을 고르고 숨어요!' : `${iga(name(seeker ?? ''))} 술래예요.`) : st.phase === 'seek' ? (role === 'seek' ? '메타몽을 찾아요!' : me in st.found ? '들켰어요! 술래를 지켜봐요.' : role === 'hide' ? '들키지 않게 버텨요!' : `${iga(name(seeker ?? ''))} 찾는 중이에요.`) : '이번 판 끝!';
  return (
    <div className="col" style={{ gap: 8, maxWidth: 960, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>🫠 메타몽 숨바꼭질 · 친구와 함께</h1>
        <div className="row"><span className="chip">방 코드 {code}</span>{!live && <InviteFriends code={code} kind="hide" />}<button className="btn small" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button></div>
      </div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {st && live && <div className="box col" style={{ gap: 8 }}>
        <div className="spread" style={{ flexWrap: 'wrap', gap: 6 }}><span className="chip">{st.round + 1} / {st.order.length}판 · {hideMap(st.map).name}</span><b>{line}</b><span className="row" style={{ gap: 6 }}><span className="chip">술래 {name(seeker ?? '')}</span><span className="chip">찾음 {nFound} / {total}</span><span className={'chip' + (st.phase === 'seek' && left < 20 ? ' warn' : '')}>{left}초</span></span></div>
        <div style={{ position: 'relative' }}>
          <HideField key={st.match + st.round + role} map={st.map} seed={st.seed} bots={st.bots} role={role} look={meta ? heroOf(meta) : 'm'} meId={me} clock={() => { const s = hideRoom.get().state; return s ? (hideRoom.now() - s.since) / 1000 : 0; }} open={st.phase === 'seek'} others={() => { const s = hideRoom.get().state; return s ? others(s, me) : []; }} found={st.found} taunts={Object.fromEntries(Object.entries(st.taunt).map(([p, v]) => [p, { at: (v.at - st.since) / 1000 }]))} reveal={st.phase === 'show'}
            onMove={w => hideRoom.shout({ t: 'hd-at', ...tag, x: w.x, y: w.y, dir: w.dir, kind: w.kind })} onCheck={id => hideRoom.send(id ? { t: 'hd-found', ...tag, id } : { t: 'hd-miss', ...tag })} />
          {st.phase === 'hide' && role === 'seek' && <span className="golf-say">{left}</span>}
        </div>
        {role === 'hide' && st.phase === 'seek' && !(me in st.found) && <button className="btn" style={{ alignSelf: 'center' }} disabled={!canTaunt} onClick={taunt}><Kbd k="Q" />도발하기 (+1점){wait ? ` · ${wait}초` : ` · ${TAUNT_MAX - (mine?.n ?? 0)}번 남음`}</button>}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>{hideRank(st).map(r => <span key={r.p} className="chip">{name(r.p)} {r.n}점{st.phase === 'show' && st.got[r.p] !== undefined ? ` (+${st.got[r.p]})` : r.p in st.found ? ' · 들킴' : ''}</span>)}</div>
        {role === 'watch' && <p className="muted">이번 놀이가 끝나면 함께할 수 있어요.</p>}
      </div>}
      {st && !live && <>
        {st.phase === 'end' && hideRank(st).length > 0 && <div className="box col" style={{ gap: 6, alignItems: 'center' }}><h2>숨바꼭질 결과</h2>{hideRank(st).map(r => <div key={r.p} className="row" style={{ gap: 8 }}><b>{r.place}위</b>{name(r.p)}<b>{r.n}점</b></div>)}</div>}
        <div className="box col" style={{ gap: 8 }}>
          <b>참가자 {st.players.length} / {HIDE_PLAYERS}</b>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{st.players.map(p => <span key={p} className="chip">{name(p)}{members.includes(p) || p === me ? '' : ' · 연결 끊김'}</span>)}</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><b>장소</b>{[{ id: 'any', name: '판마다 다른 곳' }, ...HIDE_MAPS].map(m => <button key={m.id} className={'btn small' + (st.pick === m.id ? ' primary' : '')} disabled={!host} onClick={() => hideRoom.send({ t: 'hd-set', pick: m.id })}>{m.name}</button>)}</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><b>컴퓨터 메타몽</b>{Array.from({ length: MAX_BOTS + 1 }, (_, n) => <button key={n} className={'btn small' + (st.bots === n ? ' primary' : '')} disabled={!host} onClick={() => hideRoom.send({ t: 'hd-set', bots: n })}>{n}</button>)}</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><b>판 수</b>{[0, 1, 2, 3, 4].map(n => <button key={n} className={'btn small' + (st.rounds === n ? ' primary' : '')} disabled={!host} onClick={() => hideRoom.send({ t: 'hd-set', rounds: n })}>{n ? `${n}판` : '모두 한 번씩 술래'}</button>)}</div>
        </div>
        {host ? <button className="btn primary" style={{ alignSelf: 'center' }} disabled={st.players.filter(p => p === me || members.includes(p)).length < 2} onClick={() => hideRoom.send({ t: 'hd-start' })}>{st.players.length < 2 ? '친구가 들어오면 시작할 수 있어요' : '시작'}</button> : <p className="muted" style={{ textAlign: 'center' }}>{st.names[st.players[0]!] ? `방장이 ${eul('놀이')} 시작하기를 기다리는 중…` : ''}</p>}
      </>}
      {meta && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>친구와 함께 {statOf(meta, 'hide:online')}번 · 1등 {statOf(meta, 'hide:online:win')}번 · TP는 걸지도 받지도 않아요.</span>}
      {how && <HowTo id="hide" title="메타몽 숨바꼭질" onClose={() => setHow(false)} />}
    </div>
  );
}
