// 포켓몬 카드 배틀 · 친구와 대전 (ui/multi/tcg.ts): each picks a deck, then a match without rewards.
import { useMemo, useEffect, useRef, useState } from 'react';
import { go, useApp } from '../store';
import { music } from '../audio';
import { Kbd } from '../components/Kbd';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { AvatarImage } from '../components/Sprite';
import { statOf } from '../../game/stats';
import { useHeld, useWhole } from '../components/games/Landscape';
import { DeckPick } from '../components/games/Tcg';
import { TcgBoard, useFilm, type Who } from '../components/games/TcgBoard';
import { filmed, type Game, type Side } from '../../game/games/tcg/engine';
import { tcgWinner, toAct, type TcgRoomState } from '../../game/games/tcg/room';
import { count, newTally } from '../../game/games/tcg/tally';
import { MatchSum } from '../components/games/TcgParts';
import { mySeat, tcgRoom } from '../multi/tcg';
import { BASE_BACK, deco } from '../../game/games/tcg/deco';
import { askYes } from '../ask';
import '../components/games/tcg.css';

export function TcgRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '', meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null)), code = tcgRoom.use(s => s.code), st = tcgRoom.use(s => s.state), members = tcgRoom.use(s => s.members), connected = tcgRoom.use(s => s.connected), [how, setHow] = useState(false), [seen, setSeen] = useState('');
  const mine = !!st && st.in.includes(me) && !!st.from, on = mine && st!.match !== seen, held = useHeld(); useWhole(on);
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  if (!code) return null;
  const leave = async () => { if (st?.phase === 'play' && mine && !(await askYes('대전 중이에요. 나가면 지는 것으로 끝나요. 나갈까요?'))) return; tcgRoom.leave(); music('town'); go('lobby'); }, name = (p: string) => st?.names[p] ?? p;
  if (st && on && meta) return <div className={'tc-room' + (held === 'no' ? '' : held === 'tall' ? ' tall-win' : ' land-win')}><Table key={st.match} st={st} me={me} onDone={() => setSeen(st.match)} /></div>;
  return (
    <div className="col" style={{ gap: 8, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>🎴 포켓몬 카드 배틀 · 친구와 대전</h1><div className="row"><span className="chip">방 코드 {code}</span>{st?.phase !== 'play' && <InviteFriends code={code} kind="tcg" />}<button className="btn small" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={() => void leave()}><Kbd k="Esc" />나가기</button></div></div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {st && meta && <>
        {st.phase === 'end' && st.match && <div className="box" style={{ textAlign: 'center' }}><h2>{tcgWinner(st) ? `${name(tcgWinner(st))} 승리!` : '비겼다!'}</h2>{st.gave && <span className="muted">{name(st.gave)}님이 대전을 그만두었어요.</span>}</div>}
        {st.phase === 'play' && !mine && <div className="box">두 사람이 대전하는 중이에요. 끝나면 앉을 수 있어요.</div>}
        <div className="box col" style={{ gap: 8 }}><b>참가자 {st.players.length} / 2</b><div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>{st.players.map(p => <span key={p} className="chip"><AvatarImage avatar={st.seat[p]?.look ?? 'hero_m'} size={26} /> {name(p)}{p === me ? ' (나)' : ''} · {st.seat[p]?.deck ?? '덱 고르는 중'}{st.ready.includes(p) ? ' · 준비 완료' : ''}{members.includes(p) || p === me ? '' : ' · 연결 끊김'}</span>)}</div>
          {st.players.includes(me) && st.phase !== 'play' && <button className="btn primary" data-numkeys style={{ alignSelf: 'center' }} onClick={() => tcgRoom.send({ t: 'tc-ready', on: !st.ready.includes(me) })}>{st.ready.includes(me) ? '준비 취소' : st.players.length < 2 ? '준비 (친구를 기다리는 중)' : '준비'}</button>}</div>
        {st.phase !== 'play' && <div className="box col" style={{ gap: 8 }}><b>내 덱</b><DeckPick meta={meta} on={meta.tcg?.last ?? 'b:sun'} onPick={() => tcgRoom.send({ t: 'tc-hello', name: name(me), seat: mySeat() })} /></div>}
        <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>친구 대전 {statOf(meta, 'tcg:online')}판 · 승리 {statOf(meta, 'tcg:online:win')}번 · 친구 대전에는 보상이 없어요. 덱은 게임코너 카드 창구의 「포켓몬 카드 배틀」에서 짜요.</span>
      </>}
      {how && <HowTo id="tcg" title="포켓몬 카드 배틀" onClose={() => setHow(false)} />}
    </div>
  );
}
function Table({ st, me, onDone }: { st: TcgRoomState; me: string; onDone: () => void }) {
  const side = st.in.indexOf(me) as Side, g = useRef<Game | null>(null), n = useRef(0);
  // one who comes in the middle sees it as it stands; every later step is played on this device's own copy
  if (!g.current) { g.current = st.game ?? st.from!; n.current = st.acts.length; }
  const film = useFilm(g.current, side), [now, setNow] = useState(() => tcgRoom.now());
  useEffect(() => { while (n.current < st.acts.length) { const a = st.acts[n.current++]!, r = filmed(g.current!, a.s, a.a); if (!r) { g.current = st.game!; n.current = st.acts.length; film.cut(st.game!); return; } g.current = r.g; film.show(r.film, r.g); } }, [st.acts.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => setNow(tcgRoom.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((st.until - now) / 1000)), turn = st.game ? toAct(st.game) : [], over = st.phase === 'end' && !film.busy, win = tcgWinner(st), sum = useMemo(() => { const t = newTally(); if (over) { let q = st.from!; for (const a of st.acts) { const r = filmed(q, a.s, a.a); if (!r) break; count(t, r.film); q = r.g; } } return t; }, [over]), /* eslint-disable-line react-hooks/exhaustive-deps */ who = st.in.map(p => ({ name: (st.names[p] ?? p) + (st.phase === 'play' && turn.includes(st.in.indexOf(p) as Side) && left <= 30 ? ` · ${left}초` : ''), face: <span className="tc-pic"><AvatarImage avatar={st.seat[p]?.look ?? 'hero_m'} size={34} /></span>, shiny: st.seat[p]?.shiny ?? [], back: deco(st.seat[p]?.back)?.back ?? BASE_BACK, plate: deco(st.seat[p]?.plate)?.plate })) as [Who, Who];
  return <div style={{ position: 'relative' }}><TcgBoard film={film} me={side} who={who} onAct={a => tcgRoom.send({ t: 'tc-act', m: st.match, n: st.acts.length, a })} quit={async () => { if (await askYes('이 대전을 포기할까요?')) tcgRoom.send({ t: 'tc-give' }); }} keepOut={over} waiting="상대의 턴이에요." />
    {over && <div className="tc-end"><div><h2>{!win ? '비겼다!' : win === me ? '이겼다!' : '졌다…'}</h2><span>{st.game!.turn}번째 턴 · {st.game!.sd[st.in[0] === me ? 0 : 1]!.pts} : {st.game!.sd[st.in[0] === me ? 1 : 0]!.pts}</span>{st.gave && <span>{st.names[st.gave] ?? st.gave}님이 대전을 그만두었어요.</span>}<MatchSum t={sum} me={side} /><button className="btn primary" data-numkeys onClick={onDone}>방으로</button></div></div>}</div>;
}
