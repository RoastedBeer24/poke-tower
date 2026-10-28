// 피라미드 탐사 (B8): Max Adventure in a pyramid (rules in game/pyramid.ts). Alone with three helper bots, or with
// up to three friends (ui/multi/pyramidRoom.ts): pick a rental, vote at each fork, beat its Dynamax Pokemon (the raid
// screen, Dynamax rules), the first to ask takes it as their rental, meet the legendary at the bottom, then everyone
// keeps one Pokemon that was beaten.
import { BgmButton } from '../components/BgmPicker';
import { InviteFriends } from '../components/InviteFriends';
import { useEffect, useState } from 'react';
import { go, toast, useApp, currentSlot } from '../store';
import { updateSlot } from '../save';
import { sfx, music, chosenBattleTrack, legendaryTrack } from '../audio';
import { Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { RaidBattle } from './Raid';
import { CHAMBERS, LEVEL, bpFor, isLegendRoom, type Adventure } from '../../game/pyramid';
import { deposit } from '../../game/storage';
import { markOrigin } from '../../game/records';
import { healMon } from '../../game/mon';
import { koSpecies, koType, species } from '../../game/dex';
import { eul, gwa, iga } from '../../game/battle/josa';
import type { Mon } from '../../game/types';
import { usePyramidRoom, startSoloPyramid, createPyramidRoom, enterPyramidRoom, leavePyramid, pyramidSend, isPyramidHost, type PyrState } from '../multi/pyramidRoom';

export function PyramidScreen() {
  const account = useApp(s => s.account);
  const code = usePyramidRoom(s => s.code);
  const solo = usePyramidRoom(s => s.solo);
  const connected = usePyramidRoom(s => s.connected);
  const st = usePyramidRoom(s => s.state);
  const [join, setJoin] = useState('');
  const me = account?.username ?? 'me';
  const name = currentSlot().character.name;
  const inRoom = solo || !!code;
  const online = !!account && !account.offline;
  const adv = st?.adv;
  const battle = st?.phase === 'battle';
  useEffect(() => music(battle ? chosenBattleTrack(`pyr:${st?.seed}:${adv?.depth}`, 'pyramid') ?? (adv && isLegendRoom(adv) ? legendaryTrack(adv.legend) : null) ?? 'battle_legendary_kanto' : 'menu'), [battle]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>피라미드 탐사</h1>
        <div className="row">
          <BgmButton />
          {code && <span className="chip">방 코드 {code}</span>}
          {code && st?.phase === 'lobby' && <InviteFriends code={code} kind="pyramid" />}
          {adv && <span className="chip">무덤방 {Math.min(adv.depth, CHAMBERS)}/{CHAMBERS}{adv.depth >= CHAMBERS ? ' · 가장 깊은 방' : ''}</span>}
          <button className="btn" onClick={() => { if (inRoom) leavePyramid(); go('lobby'); }}>{st && st.phase !== 'end' && st.phase !== 'lobby' ? '탐사 포기' : inRoom ? '나가기' : '돌아가기'}</button>
        </div>
      </div>
      {code && !connected && <div className="box muted">연결이 끊겼어요. 다시 잇는 중...</div>}
      {body}
    </div>
  );

  if (!inRoom) return frame(
    <>
      <div className="box col" style={{ gap: 6 }}>
        <p>모래 속에 잠든 피라미드. 무덤방마다 다이맥스의 힘으로 거대해진 포켓몬이 지키고 있다. 네 명의 탐험가가 함께 아래로 내려간다.</p>
        <span className="muted" style={{ fontSize: 12 }}>대여 포켓몬 하나를 고른다 (Lv.{LEVEL}). 갈림길에서는 함께 갈 무덤방을 정하고, 쓰러뜨린 포켓몬은 가장 먼저 손든 사람이 데려가 바꿀 수 있다. 한 번이라도 지면 탐사가 끝난다. 끝나면 저마다 쓰러뜨린 포켓몬 하나를 데려간다.</span>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <div className="box col" style={{ gap: 8 }}>
          <h2>혼자 탐사</h2>
          <span className="muted" style={{ fontSize: 12 }}>탐험가 셋은 봇이 맡아요.</span>
          <button className="btn primary" onClick={() => startSoloPyramid(me, name)}>탐사 시작</button>
        </div>
        <div className="box col" style={{ gap: 8 }}>
          <h2>함께 탐사</h2>
          {online ? (
            <>
              <button className="btn primary" onClick={() => createPyramidRoom(me, name).catch(() => toast('방을 만들 수 없어요.'))}>방 만들기</button>
              <div className="row"><input type="text" maxLength={5} placeholder="방 코드" value={join} onChange={e => setJoin(e.target.value.toUpperCase())} style={{ maxWidth: 120 }} /><button className="btn" disabled={join.length !== 5} onClick={() => enterPyramidRoom(join, me, name)}>참가</button></div>
              <span className="muted" style={{ fontSize: 12 }}>친구 화면에서 초대할 수도 있어요. 남는 자리는 봇이 채워요.</span>
            </>
          ) : <span className="muted">로그인하면 친구와 함께할 수 있어요.</span>}
        </div>
      </div>
    </>,
  );
  if (!st) return frame(<div className="box muted">방에 들어가는 중...</div>);
  const who = (p: string) => st.names[p] ?? p;
  const party = <Party st={st} />;

  if (st.phase === 'lobby') return frame(
    <div className="box col" style={{ gap: 8 }}>
      <h2>탐험대 ({st.players.length}/4)</h2>
      {st.players.map(p => <span key={p}>{p === st.players[0] ? '👑 ' : ''}{who(p)}</span>)}
      <span className="muted" style={{ fontSize: 12 }}>남는 자리는 봇 탐험가가 채워요. 방 코드를 알려 주거나 친구를 초대하세요.</span>
      {isPyramidHost() ? <button className="btn primary" onClick={() => pyramidSend({ t: 'pyr-start' })}>탐사 시작</button> : <span className="muted">방장이 시작하기를 기다리는 중...</span>}
    </div>,
  );

  if (st.phase === 'rent') {
    const mine = st.rentals[me];
    return frame(
      <div className="box col" style={{ gap: 8 }}>
        <p>대여 포켓몬 하나를 고른다 (Lv.{LEVEL}).</p>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {(st.offers[me] ?? []).map((m, i) => (
            <button key={m.uid} className={'card' + (mine?.uid === m.uid ? ' sel' : '')} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('confirm'); pyramidSend({ t: 'pyr-rent', i }); }}>
              <Sprite species={m.species} size={72} />
              <b>{koSpecies(m.species)}</b>
              <div className="row" style={{ gap: 4, justifyContent: 'center' }}>{species(m.species).types.map(t => <TypeBadge key={t} type={t} />)}</div>
            </button>
          ))}
        </div>
        {st.players.length > 1 && <span className="muted" style={{ fontSize: 12 }}>{st.players.filter(p => !st.rentals[p]).map(who).join(', ') || '모두 골랐어요'}{st.players.some(p => !st.rentals[p]) ? ' 고르는 중...' : ''}</span>}
      </div>,
    );
  }
  if (!adv) return null;
  if (st.phase === 'battle') return frame(st.view ? <RaidBattle v={st.view} me={me} send={a => pyramidSend({ t: 'pyr-act', action: a })} /> : <div className="box muted">무덤방에 들어가는 중...</div>);

  if (st.phase === 'fork') {
    const voted = st.votes[me];
    const waiting = st.players.filter(p => st.votes[p] === undefined).map(who);
    const wait = voted !== undefined && waiting.length ? <span className="muted" style={{ fontSize: 12 }}>{waiting.join(', ')} 고르는 중...</span> : null;
    if (isLegendRoom(adv)) return frame(
      <div className="box col" style={{ alignItems: 'center', gap: 8, textAlign: 'center' }}>
        <p>가장 깊은 방의 봉인이 풀린다. 거대한 기운이 방 안을 가득 채운다…</p>
        <Sprite species={adv.legend} size={140} />
        <b>{koSpecies(adv.legend)}</b>
        <button className="btn primary" disabled={voted !== undefined} onClick={() => pyramidSend({ t: 'pyr-vote', i: 0 })}>{voted !== undefined ? '준비됐다' : '맞선다'}</button>
        {wait}
        {party}
      </div>,
    );
    return frame(
      <div className="box col" style={{ gap: 8 }}>
        <p>통로가 둘로 갈라진다. 어느 무덤방으로 갈까?{st.players.length > 1 ? ' (표가 많은 쪽으로, 같으면 방장이 고른 쪽으로)' : ''}</p>
        {party}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
          {adv.forks[adv.depth]!.map((r, i) => {
            const by = st.players.filter(p => st.votes[p] === i).map(who);
            return (
              <button key={i} className={'card' + (voted === i ? ' sel' : '')} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('confirm'); pyramidSend({ t: 'pyr-vote', i }); }}>
                <span className="muted" style={{ fontSize: 12 }}>{i ? '오른쪽 통로' : '왼쪽 통로'}</span>
                <span>벽화에 새겨진 것:</span>
                <TypeBadge type={r.type} />
                <span className="muted" style={{ fontSize: 11 }}>{koType(r.type)} 타입의 기운이 흘러나온다</span>
                {st.players.length > 1 && by.length > 0 && <span style={{ fontSize: 11 }}>✋ {by.join(', ')}</span>}
              </button>
            );
          })}
        </div>
        {wait}
      </div>,
    );
  }

  if (st.phase === 'won' && st.won) {
    const m = st.won;
    const done = st.ready.includes(me);
    const last = adv.over === 'won';
    return frame(
      <div className="box col" style={{ alignItems: 'center', gap: 8, textAlign: 'center' }}>
        <p>{eul(koSpecies(m.species))} 쓰러뜨렸다! {last ? '피라미드의 가장 깊은 곳까지 다다랐다.' : st.taken ? `${who(st.taken)}${st.taken === me ? '(나)' : ''}의 새 동료가 되었다.` : '함께 데려갈까?'}</p>
        <Sprite species={m.species} size={100} />
        {last ? <button className="btn primary" disabled={done} onClick={() => pyramidSend({ t: 'pyr-next' })}>탐사를 마친다</button> : done ? null : (
          <div className="row" style={{ gap: 8 }}>
            {!st.taken && <button className="btn" onClick={() => { pyramidSend({ t: 'pyr-take' }); toast(`${eul(koSpecies(m.species))} 데려가기로 했다.`); }}>{gwa(koSpecies(m.species))} 바꾼다</button>}
            <button className="btn primary" onClick={() => pyramidSend({ t: 'pyr-next' })}>{gwa(koSpecies(st.rentals[me]?.species ?? m.species))} 계속 간다</button>
          </div>
        )}
        {done && st.players.some(p => !st.ready.includes(p)) && <span className="muted" style={{ fontSize: 12 }}>{st.players.filter(p => !st.ready.includes(p)).map(who).join(', ')} 고르는 중...</span>}
      </div>,
    );
  }
  // The end: keep one Pokemon that was beaten (if any) and the BP.
  return frame(<Ending adv={adv} />);
}

/** Who goes down with what (more than one trainer). */
function Party({ st }: { st: PyrState }) {
  if (st.players.length < 2) {
    const m = st.rentals[st.players[0]!];
    return m ? <div className="row" style={{ gap: 8, alignItems: 'center', justifyContent: 'flex-start' }}><Sprite species={m.species} size={56} /><span>지금 함께하는 포켓몬: <b>{koSpecies(m.species)}</b></span></div> : null;
  }
  return (
    <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
      {st.players.map(p => st.rentals[p] && (
        <div key={p} className="col" style={{ alignItems: 'center', gap: 0 }}>
          <Sprite species={st.rentals[p]!.species} size={48} />
          <span style={{ fontSize: 11 }}>{st.names[p] ?? p}</span>
        </div>
      ))}
    </div>
  );
}

function Ending({ adv }: { adv: Adventure }) {
  const [done, setDone] = useState<string | null>(null);
  const bp = bpFor(adv);
  const keep = (m: Mon | null) => {
    let msg = '';
    updateSlot(s => {
      s.meta.bp += bp;
      if (m) {
        const c = { ...structuredClone(m), uid: `pyr:${adv.seed}:${Date.now()}` } as Mon;
        healMon(c);
        markOrigin(c, '피라미드 탐사');
        msg = deposit(s.meta, [c]) ? `${eul(koSpecies(m.species))} 외부 박스로 데려갔다.` : '외부 박스가 가득 차서 데려가지 못했다.';
      }
    });
    sfx('level');
    setDone(`BP를 ${bp} 받았다. ${msg}`);
  };
  return (
    <div className="box col" style={{ alignItems: 'center', gap: 8, textAlign: 'center' }}>
      <h2>{adv.over === 'won' ? '탐사 성공!' : '탐사 끝'}</h2>
      {adv.over === 'lost' && <p className="muted">{iga(koSpecies(adv.legend))} 잠든 방까지는 닿지 못했다…</p>}
      {done ? <><p>{done}</p><button className="btn primary" onClick={() => { leavePyramid(); go('lobby'); }}>돌아가기</button></> : (
        <>
          <p>{adv.beaten.length ? '쓰러뜨린 포켓몬 가운데 하나를 데려갈 수 있다.' : '아무것도 얻지 못했다…'} (BP {bp})</p>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {adv.beaten.map((m, i) => (
              <button key={i} className="card" style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => keep(m)}>
                <Sprite species={m.species} size={64} />
                <span style={{ fontSize: 12 }}>{koSpecies(m.species)}</span>
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => keep(null)}>{adv.beaten.length ? '아무도 데려가지 않는다' : '돌아간다'}</button>
        </>
      )}
    </div>
  );
}
