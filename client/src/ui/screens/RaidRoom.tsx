// 레이드 online: the lobby at a den (who comes along, their Pokemon, the host starts whenever they like: free places are bots'), the fight for up to four (components/raid/Play.tsx over game/raid/net.ts) and what came of it.
// Opened from the raid window's 「함께할 트레이너 모집」, from the den while somebody nearby recruits, or by a friend's invitation. Rules game/raid/room.ts, the room multi/raid.ts.
import { useEffect, useReducer, useRef, useState } from 'react';
import { go, useApp } from '../store';
import { updateSlot } from '../save';
import { music, sfx } from '../audio';
import { askYes } from '../ask';
import { holdInput } from '../inputGuard';
import { loadFollowers } from '../follow';
import { useWhole } from '../components/games/Landscape';
import { HowTo, markHowTo, seenHowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { Kbd } from '../components/Kbd';
import { Sprite } from '../components/Sprite';
import { RaidPlay } from '../components/raid/Play';
import { RaidCatch, RaidEnd, RaidLate } from '../components/raid/End';
import { TeamPick, Weaks } from './Raid';
import { fight, leaveRaid, onFight, raidRoom, tellOver, tellTown } from '../multi/raid';
import { isOpen, startBlock } from '../../game/raid/room';
import { SEATS, type Raid } from '../../game/raid/fight';
import { clockText, denById } from '../../game/raid/dens';
import { isCleared } from '../../game/raid/cleared';
import { syncRaids } from '../raidSync';
import { claimOf } from '../../game/raid/reward';
import { raidBoss } from '../../game/raid/bosses';
import { atLevel } from '../../game/facility/rules';
import { BOSS_LEVEL } from '../../game/legend/engine';
import { WILD_PLACE_NAME } from '../../game/townLife';
import { noteStat } from '../../game/stats';
import { koSpecies } from '../../game/dex';
import { raidName } from '../../game/raid/second';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export function RaidRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '', meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const code = raidRoom.use(s => s.code), st = raidRoom.use(s => s.state), members = raidRoom.use(s => s.members), connected = raidRoom.use(s => s.connected), host = raidRoom.use(s => s.host);
  const [, tick] = useReducer((n: number) => n + 1, 0), [picked, setPicked] = useState<string[]>([]), [end, setEnd] = useState<{ g: Raid; match: string; me: number; friends: number } | null>(null), [taking, setTaking] = useState(false), [how, setHow] = useState(() => !seenHowTo('raid')), sent = useRef('');
  const den = st ? denById(st.den) : null, box = meta.storage?.mons ?? [], team = picked.map(u => box.find(m => m.uid === u)!).filter(Boolean), claim = claimOf(meta), net = st?.phase === 'fight' && fight.match === st.match ? fight.net : end ? fight.net : null, mineReady = !!st?.ready[me], full = !!st && !st.players.includes(me), playing = !!net && !end;
  useWhole((playing || !!end) && COARSE);
  useEffect(() => { void loadFollowers(); return onFight(tick); }, []);
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  useEffect(() => { if (!playing) music('town'); }, [playing]);
  useEffect(() => { const t = setInterval(tick, 1000), u = setInterval(() => { tellTown(); void syncRaids(); }, 5000); void syncRaids(); return () => { clearInterval(t); clearInterval(u); }; }, []);
  useEffect(() => { tellTown(); }, [st?.phase, st?.players.length, host]);
  // my three go to the room as they are now
  useEffect(() => { if (!st?.players.includes(me) || !connected) return; const l = team.map(m => atLevel(m, 50)).map(({ diary: _d, plan: _p, ...m }) => m), k = JSON.stringify(l.map(m => [m.uid, m.item, m.moves, m.ability, m.nature])); if (k === sent.current && (st.teams[me]?.length ?? 0) === l.length) return; sent.current = k; raidRoom.send({ t: 'rd-team', team: l }); });
  // the fight can be nowhere any more (everybody reloaded at once): the room goes back to its lobby
  const lost = useRef(0); useEffect(() => { const t = setInterval(() => { const n = fight.net, s = raidRoom.get().state; if (!s || s.phase !== 'fight' || !n || !n.waiting || !raidRoom.get().connected) { lost.current = 0; return; } if (++lost.current > 12) { lost.current = 0; raidRoom.send({ t: 'rd-lost', m: s.match }); } }, 1000); return () => clearInterval(t); }, []);
  if (!code) return null;
  const leave = async () => { if (playing && !(await askYes('지금 나가면 이 레이드의 보상과 포획 찬스를 받을 수 없어요. 자리는 봇이 이어받아요. 나갈까요?'))) return; leaveRaid(); music('town'); go('lobby'); };
  if ((playing || end) && net && den) return (
    <RaidPlay key={fight.match} link={net} title={raidName(den.sp)} hard={den.hard} stars={den.stars} note="지금 그만두면 자리를 봇이 이어받고, 이 레이드의 보상과 포획 찬스를 받을 수 없어요." onQuit={() => { leaveRaid(); music('town'); go('lobby'); }}
      onEnd={g => { holdInput(700); tellOver(); updateSlot(s => noteStat(s.meta, 'raid:online')); setEnd({ g, match: fight.match, me: net.me, friends: net.who.filter((u, i) => u && i !== net.me).length }); }}>
      {end && <RaidEnd key={end.match} g={end.g} me={end.me} den={den} shiny={!!st?.lucky} runKey={end.match} friends={end.friends}><button className="btn primary" onClick={() => { sfx('confirm'); setEnd(null); }}>대기실로</button><button className="btn" onClick={() => { leaveRaid(); music('town'); go('lobby'); }}>돌아가기</button></RaidEnd>}
    </RaidPlay>);
  const now = Date.now(), open = !!st && isOpen(st.den, now), here = [me, ...members], why = st && host ? startBlock(st, me, here, raidRoom.now()) : null, late = st?.last && st.last.deeds[me] && meta.raid?.last !== st.last.match && den ? st.last : null;
  return (
    <div className="col" style={{ gap: 12, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>레이드 · 함께하기</h1><div className="row"><span className="chip">방 코드 {code}</span><InviteFriends code={code} kind="raid" /><button className="btn" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button></div></div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {connected && !st && <div className="box"><p>대기실에 들어가는 중…</p></div>}
      {st && den && <>
        <div className="box row" style={{ gap: 14 }}>
          <div style={{ flex: '0 0 96px' }}><Sprite species={den.sp} size={96} /></div>
          <div className="col" style={{ gap: 4, flex: 1 }}><b style={{ fontSize: 17 }}>{raidName(den.sp)} <span style={{ color: '#c89010' }}>{'★'.repeat(den.stars)}</span>{den.hard && <span className="lg-type" style={{ background: '#b3261e', marginLeft: 6 }}>강적</span>} <span className="muted">{raidBoss(den.sp).title} · Lv.{BOSS_LEVEL}</span></b>
            <Weaks sp={den.sp} /><span className="muted" style={{ fontSize: 12.5 }}>{WILD_PLACE_NAME[den.zone]} · {open ? `${clockText(den.to)}까지 열려 있어요. 이로치인지는 레이드가 시작되면 알 수 있어요.` : isCleared(den.id) ? '이미 클리어된 레이드예요. 이 방에서는 더 도전할 수 없어요.' : '레이드 존이 닫혔어요. 이 방에서는 더 도전할 수 없어요.'}</span></div>
        </div>
        <div className="rd-seats">{Array.from({ length: SEATS }, (_, i) => { const p = st.phase === 'fight' ? st.crew[i]?.who : st.players[i]; return <div key={i} className={'box rd-seat' + (p ? '' : ' free') + (p && (st.ready[p] || i === 0) ? ' on' : '')}>
          <b>{p ? <>{st.names[p] ?? p}{p === me ? ' (나)' : ''}</> : '빈자리'}</b>
          {p ? <span className="row" style={{ gap: 2, minHeight: 34 }}>{(st.teams[p] ?? []).map(m => <Sprite key={m.uid} species={m.species} size={34} />)}{!st.teams[p]?.length && <span className="muted">포켓몬을 고르는 중</span>}</span> : <span className="muted" style={{ minHeight: 34 }}>봇이 채워요</span>}
          <small>{!p ? '' : st.phase === 'fight' ? '전투 중' : !here.includes(p) ? '연결 끊김' : i === 0 ? '방장' : st.ready[p] ? '준비 완료' : '준비 중'}</small></div>; })}</div>
        {late && <RaidLate den={den} r={late} me={me} />}
        {claim && <div className="box row" style={{ gap: 10 }}><span style={{ flex: 1 }}>지난 레이드에서 이긴 {koSpecies(claim.sp)}의 포획 찬스가 남아 있어요. 먼저 포획을 마쳐야 다시 도전할 수 있어요.</span><button className="btn primary" onClick={() => setTaking(true)}>포획하러 가기</button></div>}
        {taking && <RaidCatch onClose={() => setTaking(false)} />}
        {full ? <div className="box"><p>자리가 모두 찼어요. 누군가 나가면 들어갈 수 있어요.</p></div> : st.phase === 'fight' ? <div className="box"><p>레이드가 진행 중이에요. 끝나면 함께할 수 있어요.</p></div> :
          <TeamPick box={box} picked={picked} setPicked={l => { setPicked(l); if (mineReady) raidRoom.send({ t: 'rd-ready', on: false }); }}>
            {host ? <button className="btn primary" disabled={!!why || !!claim || !team.length} onClick={() => { sfx('confirm'); raidRoom.send({ t: 'rd-start' }); }}>{st.players.length > 1 ? '레이드 시작' : '봇과 바로 시작'}</button>
              : <button className={'btn' + (mineReady ? '' : ' primary')} disabled={!team.length || !!claim || !open} onClick={() => { sfx('confirm'); raidRoom.send({ t: 'rd-ready', on: !mineReady }); }}>{mineReady ? '준비 취소' : '준비 완료'}</button>}</TeamPick>}
        {!full && st.phase === 'lobby' && <p className="muted" style={{ textAlign: 'center', margin: 0 }}>{host ? why ?? '빈자리는 봇이 채워요. 언제든 시작할 수 있어요.' : mineReady ? '방장이 시작하기를 기다리고 있어요.' : '포켓몬을 고르고 준비를 눌러 주세요.'}</p>}
      </>}
      {how && <HowTo id="raid" onClose={() => { setHow(false); markHowTo('raid'); }} />}
    </div>
  );
}
