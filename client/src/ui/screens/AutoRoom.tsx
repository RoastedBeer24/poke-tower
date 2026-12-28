// 포켓몬 오토배틀 · 협동 (ui/multi/auto.ts): the room before a run (level, 보통 판 / 빠른 판), then the game's own screen (AutoBattle.tsx with `duo`)
// for this player's half. Each player is paid on their own save.
import { useEffect, useState } from 'react';
import { useApp, go, toast } from '../store';
import { music, sfx } from '../audio';
import { askYes } from '../ask';
import { HowTo, markHowTo, seenHowTo } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { InviteFriends } from '../components/InviteFriends';
import { useMeta } from '../components/games/frame';
import { AutoBattleGame } from '../components/games/AutoBattle';
import { payMult, playing, QUICK_ROUNDS, ROUNDS, LEVELS } from '../../game/games/auto';
import { autoRoom, hand, leaveAuto, settleOldDuo } from '../multi/auto';

export function AutoRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '', meta = useMeta(), code = autoRoom.use(s => s.code), st = autoRoom.use(s => s.state), members = autoRoom.use(s => s.members), connected = autoRoom.use(s => s.connected), host = autoRoom.use(s => s.host);
  const [how, setHow] = useState(() => !seenHowTo('auto')), [shut, setShut] = useState('');
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  const mine = !!st && !!st.match && hand.m === st.match && !!hand.current, live = mine && shut !== st.match && (playing(st) || st.phase === 'end');
  useEffect(() => { if (!live) music('town'); }, [live]);
  useEffect(() => { if (st?.players.includes(me)) { const tp = settleOldDuo(me, st.match); if (tp) toast(`오토배틀: 끝을 보지 못한 협동 판의 ${tp.toLocaleString()} TP를 받았다.`); } }, [me, !!st]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!code) return null;
  const busy = !!st && playing(st) && mine, name = (p: string) => (st?.names[p] ?? p) + (p === me ? ' (나)' : '');
  const leave = async () => { if (busy && !(await askYes(`판이 끝나지 않았어요. 나가면 지금까지 번 ${(hand.current?.tp ?? 0).toLocaleString()} TP를 받고, 친구는 혼자서 계속해요. 나갈까요?`))) return; leaveAuto(); music('town'); go('lobby'); };
  const tops = Math.max(1, ...(st?.players ?? []).map(p => st!.tops[p] ?? 1)), full = !!st && st.players.length === 2 && st.players.every(p => p === me || members.includes(p)), duo = meta.auto?.duo;
  return (
    <div className="col" style={{ gap: 10, maxWidth: live ? 1220 : 900, width: '100%', alignSelf: 'center' }}>
      <div className="spread wrap" style={{ gap: 8 }}><h1>♟️ 포켓몬 오토배틀 · 협동</h1><div className="row wrap" style={{ gap: 6 }}><span className="chip">방 코드 {code}</span>{!live && <InviteFriends code={code} kind="auto" />}<button className="btn small" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={() => void leave()}><Kbd k="Esc" />나가기</button></div></div>
      {!connected && <div className="box"><p>{live ? '연결이 끊겼어요. 다시 연결하는 중…' : '서버에 연결하는 중…'}</p></div>}
      {live && <AutoBattleGame key={st.match} onClose={() => setShut(st.match)} duo={{ st, me, here: st.players.every(p => p === me || members.includes(p)) }} />}
      {st && !live && <>
        <div className="box col" style={{ gap: 8 }}><b>함께할 사람 {st.players.length} / 2</b><div className="row wrap" style={{ gap: 8 }}>{st.players.map(p => <span key={p} className="chip">{name(p)}{p === me || members.includes(p) ? '' : ' · 연결 끊김'}</span>)}</div>{st.players.length < 2 && <span className="muted">친구를 기다리는 중… 「친구 초대」로 불러 보세요.</span>}</div>
        {!st.players.includes(me) ? <div className="box"><p>{playing(st) ? '이미 시작한 방이에요.' : '두 자리가 모두 찼어요.'}</p></div> : <>
          <div className="box col" style={{ gap: 8 }}>
            <span>같은 길목을 둘이 나누어 지켜요. 가게와 자금, 벤치는 저마다 따로이고, HP와 유대는 함께 써요. 한 사람이 필드에 5마리까지 세울 수 있고, 적은 혼자일 때보다 많고 튼튼해요.</span>
            <div className="row wrap" style={{ gap: 6 }}>{[false, true].map(q => <button key={String(q)} className={'btn' + (st.quick === q ? ' primary' : '')} disabled={!host} onClick={() => autoRoom.send({ t: 'ad-set', quick: q })}>{q ? `빠른 판 ${QUICK_ROUNDS}라운드` : `보통 판 ${ROUNDS}라운드`}</button>)}</div>
            <div className="row wrap" style={{ gap: 5 }}>{Array.from({ length: LEVELS }, (_, i) => i + 1).map(lv => <button key={lv} className={'btn small' + (st.level === lv ? ' primary' : '')} disabled={!host || lv > tops} title={lv > tops ? '혼자 하는 보통 판의 앞 난이도를 깨면 열려요' : `TP ×${payMult(lv)}`} onClick={() => autoRoom.send({ t: 'ad-set', level: lv })}>난이도 {lv}</button>)}</div>
            <span className="muted" style={{ fontSize: 12 }}>난이도는 두 사람 가운데 더 높이 연 쪽까지 고를 수 있어요. 협동 기록은 따로 남고, 난이도를 열지는 않아요.</span>
          </div>
          {host ? <button className="btn primary" data-numkeys style={{ alignSelf: 'center' }} disabled={!full} onClick={() => { sfx('confirm'); autoRoom.send({ t: 'ad-start' }); }}>{full ? (st.phase === 'end' ? '한 판 더' : '함께 시작') : '친구가 들어오면 시작할 수 있어요'}</button> : <p className="muted" style={{ textAlign: 'center' }}>방장이 시작하기를 기다리는 중…</p>}
        </>}
        <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>협동 {duo?.plays ?? 0}판 · 클리어 {Object.values(duo?.clears ?? {}).reduce((a, b) => a + b, 0)}번</span>
      </>}
      {how && <HowTo id="auto" title="포켓몬 오토배틀" onClose={() => { setHow(false); markHowTo('auto'); }} />}
    </div>
  );
}
