// 포켓몬 리듬 스테이지 · 친구와 함께 (ui/multi/rhythm.ts): the same song at once for 2-4 players, each at their own level.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getState, go, toast, useApp } from '../store';
import { updateSlot } from '../save';
import { music } from '../audio';
import { Kbd } from '../components/Kbd';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { Sprite } from '../components/Sprite';
import { noteStat, statOf } from '../../game/stats';
import { CLEAR, fullOf, LEVEL_KO, noteRhythm, rhythmPay, songOf, type Level, type RhythmResult } from '../../game/games/rhythm';
import { RHYTHM_PLAYERS, rhythmRank } from '../../game/games/rhythmRoom';
import { teamOf } from '../../game/games/rhythmTeam';
import { startPlay } from '../../game/games/common';
import { cornerResult, payRound } from '../components/games/frame';
import { useHeld, useWhole } from '../components/games/Landscape';
import { RhythmField } from '../components/games/RhythmField';
import { KeyNote, LEVEL_COL, LevelPick, RankMark, ResultCard, RhythmSettings, SongList, SongSource, TeamPick } from '../components/games/RhythmParts';
import { loadSong, rhythmCtx } from '../rhythmAudio';
import { live, rhythmRoom } from '../multi/rhythm';
import { askYes } from '../ask';

export function RhythmRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '', meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null));
  const code = rhythmRoom.use(s => s.code), st = rhythmRoom.use(s => s.state), members = rhythmRoom.use(s => s.members), connected = rhythmRoom.use(s => s.connected), host = rhythmRoom.use(s => s.host);
  const [how, setHow] = useState(false), [set, setSet] = useState(false), [buf, setBuf] = useState<{ m: string; b: AudioBuffer } | null>(null), [last, setLast] = useState<{ r: RhythmResult; best: boolean; paid: number; m: string } | null>(null), told = useRef(0);
  const on = st?.phase === 'load' || st?.phase === 'play', mine = !!st && on && st.in.includes(me), playing = mine && st?.phase === 'play' && !st.done[me], held = useHeld(); useWhole(mine);
  useEffect(() => { music(on ? '' : 'town'); }, [on]);
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  // the song is fetched as soon as the match is called, and the host told
  useEffect(() => { if (!st || st.phase !== 'load' || !st.in.includes(me)) return; let ok = true; const m = st.match; rhythmCtx(); void loadSong(st.song).then(b => { if (!ok) return; setBuf({ m, b }); rhythmRoom.send({ t: 'ry-ready', m }); }, () => { if (ok) toast('곡을 불러오지 못했어요. 이번 곡은 지켜봐 주세요.'); }); return () => { ok = false; }; }, [st?.phase === 'load', st?.match]); // eslint-disable-line react-hooks/exhaustive-deps
  // (one who comes back in the middle fetches it then)
  useEffect(() => { if (!playing || !st || buf?.m === st.match) return; let ok = true; const m = st.match; void loadSong(st.song).then(b => { if (ok) setBuf({ m, b }); }, () => undefined); return () => { ok = false; }; }, [playing, st?.match, buf?.m]); // eslint-disable-line react-hooks/exhaustive-deps
  const dancers = useMemo(() => (st ? [me, ...st.in.filter(p => p !== me)].filter(p => st.in.includes(p)).map(p => ({ key: p, sp: st.mons[p]?.sp ?? 'pikachu', shiny: st.mons[p]?.shiny, name: (st.names[p] ?? p) + (p === me ? ' (나)' : '') })) : []), [st?.match]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!code) return null;
  const leave = async () => { if (mine && !(await askYes('곡이 나오는 중이에요. 정말 나갈까요?'))) return; rhythmRoom.leave(); music('town'); go('lobby'); };
  const name = (p: string) => st?.names[p] ?? p, lv = (p: string): Level => st?.levels[p] ?? 1;
  const finish = (r: RhythmResult) => {
    if (!st) return; updateSlot(s => startPlay(s.meta, 'rhythm')); const { paid } = payRound('rhythm', rhythmPay(r.song, r.level, r.acc), r.acc >= CLEAR); let best = false;
    updateSlot(s => { const had = (s.meta.rhythm?.best?.[`${r.song}:${r.level}`] ?? 0) > 0; best = noteRhythm(s.meta, r) && had; if (fullOf(r)) noteStat(s.meta, 'rhythm:full'); }); cornerResult(paid);
    setLast({ r, best, paid, m: st.match }); live.set(me, { score: r.score, combo: 0 }); rhythmRoom.send({ t: 'ry-done', m: st.match, r });
  };
  const start = st && buf?.m === st.match && playing ? performance.now() + (st.at - rhythmRoom.now()) : 0;
  if (playing && st) return <div className={'ry-room' + (held === 'no' ? '' : held === 'tall' ? ' tall-win' : ' land-win')}>
    {buf?.m === st.match ? <RhythmField key={st.match} song={st.song} level={lv(me)} buf={buf.b} dancers={dancers} startAt={start} rows={() => dancers.map(d => ({ key: d.key, ...(live.get(d.key) ?? { score: 0, combo: 0 }) }))}
      onLive={l => { live.set(me, l); const n = performance.now(); if (n - told.current > 250) { told.current = n; rhythmRoom.shout({ t: 'ry-now', m: st.match, s: l.score, c: l.combo }); } }} onEnd={finish} /> : <p className="box">곡을 불러오는 중…</p>}
    <button className="btn small ry-leave" onClick={() => void leave()}>나가기</button></div>;
  return (
    <div className="col" style={{ gap: 8, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>🎵 포켓몬 리듬 스테이지 · 친구와 함께</h1><div className="row"><span className="chip">방 코드 {code}</span>{!on && <InviteFriends code={code} kind="rhythm" />}<button className="btn small" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={() => void leave()}><Kbd k="Esc" />나가기</button></div></div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {st && on && <div className="box col" style={{ gap: 8, alignItems: 'center' }}><h2>{songOf(st.song)!.name}</h2><SongSource song={st.song} /><b>{st.phase === 'load' ? `곡을 불러오는 중… (${st.ready.length} / ${st.in.length})` : st.done[me] ? '다른 사람을 기다리는 중…' : '곡이 나오는 중이에요. 끝나면 함께할 수 있어요.'}</b>{st.phase === 'play' && last?.m === st.match && <ResultCard r={last.r} best={last.best} paid={last.paid} />}</div>}
      {st && !on && meta && <>
        {st.phase === 'end' && <div className="box col" style={{ gap: 8, alignItems: 'center' }}>
          <h2>{songOf(st.song)!.name} 결과</h2><SongSource song={st.song} />
          {rhythmRank(st).map(r => <div key={r.p} className="row" style={{ gap: 10, alignItems: 'center' }}><b>{r.place}위</b><Sprite species={st.mons[r.p]?.sp ?? 'pikachu'} shiny={st.mons[r.p]?.shiny} size={40} /><span>{name(r.p)}{r.p === me ? ' (나)' : ''}</span><span style={{ color: LEVEL_COL[r.r.level], fontWeight: 700 }}>{LEVEL_KO[r.r.level]}</span><RankMark acc={r.r.acc} /><b className="num">{r.r.score.toLocaleString()}점</b><span className="muted">{(Math.floor(r.r.acc * 1000) / 10).toFixed(1)}% · {r.r.combo}콤보</span></div>)}
          {last?.m === st.match && <b>{last.paid ? `${last.paid.toLocaleString()} TP를 받았다!` : 'TP는 받지 못했다.'}{last.best ? ' 최고 기록 경신!' : ''}</b>}
        </div>}
        <div className="box col" style={{ gap: 8 }}>
          <b>참가자 {st.players.length} / {RHYTHM_PLAYERS}</b>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>{st.players.map(p => <span key={p} className="chip"><Sprite species={st.mons[p]?.sp ?? 'pikachu'} shiny={st.mons[p]?.shiny} size={28} /> {name(p)}{p === me ? ' (나)' : ''} · <b style={{ color: LEVEL_COL[lv(p)] }}>{LEVEL_KO[lv(p)]}</b>{members.includes(p) || p === me ? '' : ' · 연결 끊김'}</span>)}</div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><b>내 난이도</b><LevelPick song={st.song} level={lv(me)} onPick={n => rhythmRoom.send({ t: 'ry-level', n })} /><TeamPick meta={meta} onChange={() => { const m = teamOf(getState().slots[getState().slot!]!.meta)[0]!; rhythmRoom.send({ t: 'ry-hello', mon: { sp: m.sp, ...(m.shiny ? { shiny: true } : {}) } }); }} /><button className="btn small" onClick={() => setSet(true)}>⚙ 빠르기 · 소리 지연</button></div>
          <div className="col" style={{ gap: 2 }}><b>{songOf(st.song)!.name}</b><SongSource song={st.song} /></div>
          <SongList meta={meta} song={st.song} level={lv(me)} onPick={host ? id => rhythmRoom.send({ t: 'ry-song', id }) : undefined} />
        </div>
        {host ? <button className="btn primary" data-numkeys style={{ alignSelf: 'center', position: 'sticky', bottom: 10, zIndex: 2 }} disabled={st.players.filter(p => p === me || members.includes(p)).length < 2} onClick={() => rhythmRoom.send({ t: 'ry-start' })}>{st.players.length < 2 ? '친구가 들어오면 시작할 수 있어요' : '시작'}</button> : <p className="muted" style={{ textAlign: 'center' }}>방장이 곡을 고르고 시작하기를 기다리는 중…</p>}
        <KeyNote />
      </>}
      {meta && !on && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>친구와 함께 {statOf(meta, 'rhythm:online')}곡 · 1등 {statOf(meta, 'rhythm:online:win')}번 · TP는 혼자 할 때와 똑같이 받아요.</span>}
      {how && <HowTo id="rhythm" title="포켓몬 리듬 스테이지" onClose={() => setHow(false)} />}
      {set && <RhythmSettings onClose={() => setSet(false)} />}
    </div>
  );
}
