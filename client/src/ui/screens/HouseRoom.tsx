// 배틀하우스 with a friend: lobby (2 Pokemon each from the external box), the streak hub, the battles.
import { addTp } from '../../game/tp';
import { BgmButton } from '../components/BgmPicker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import { noteBattle } from '../../game/growth';
import { sfx, music, battleTrack } from '../audio';
import type { Mon } from '../../game/types';
import type { FeedEvent, SideRequest } from '../../game/battle/controller';
import { TrainerSprite } from '../components/Sprite';
import { InviteFriends } from '../components/InviteFriends';
import { Kbd } from '../components/Kbd';
import { BattleView, type Feed } from './BattleView';
import { MonCard } from './Facility';
import { TeamPresets } from '../components/TeamPresets';
import { banned } from '../../game/facility/rules';
import { storageOf } from '../../game/storage';
import { addRibbon } from '../../game/mon';
import { FACILITIES, isBossBattle, recordKey, winBp, streakTickets } from '../../game/facility/facility';
import { useHouse, createHouseRoom, enterHouseRoom, leaveHouseRoom, houseSend, isHouseHost, houseProblem, houseSubscribe, houseChoose, type HouseState } from '../multi/house';
import { askYes } from '../ask';

export function HouseRoomScreen() {
  const account = useApp(s => s.account);
  const code = useHouse(s => s.code);
  const st = useHouse(s => s.state);
  const [join, setJoin] = useState('');
  const me = account?.username ?? '';
  const [held, setHeld] = useState<HouseState | null>(null);
  const [heldDone, setHeldDone] = useState<string | null>(null);
  useEffect(() => { if (st?.phase === 'battle' && st.battleId && st.battleId !== heldDone && st.players.includes(me)) setHeld(st); }, [st?.phase, st?.battleId]); // eslint-disable-line react-hooks/exhaustive-deps
  // The battle was cut off (its host left or reloaded: the room has no such battle any more): nothing will ever end it here.
  useEffect(() => { if (held && st && st.battleId !== held.battleId && st.phase !== 'battle') { setHeld(null); toast('방장의 연결이 끊겨 배틀이 중단됐어요. 이 배틀은 다시 할 수 있어요.'); } }, [held, st?.battleId, st?.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (st?.phase !== 'battle' && !held) music('town'); }, [st?.phase, held]);
  // TP for every win, once per win on this save.
  useEffect(() => {
    if (!st || !code || !st.wins || !st.lastBp) return;
    const seen = currentSlot().meta.houseSeen?.[`${code}:${st.seed}`] ?? 0;
    if (st.wins <= seen) return;
    // Every win since the last one this save saw (a guest offline meanwhile gets the ones it missed).
    let pay = 0;
    for (let w = seen + 1; w <= st.wins; w++) pay += w === st.wins ? st.lastBp : winBp(FACILITIES.house, w);
    updateSlot(s => {
      addTp(s.meta, pay, 'facility');
      for (let w = seen + 1; w <= st.wins; w++) streakTickets(s.meta, FACILITIES.house, w);
      (s.meta.houseSeen ??= {})[`${code}:${st.seed}`] = st.wins;
      noteBattle(s.meta, 'house', st.teams[me] ?? [], true, st.wins);
      const rec = ((s.meta.facilities ??= {})[recordKey('house', st.level)] ??= { best: 0 });
      rec.best = Math.max(rec.best, st.wins);
      rec.total = (rec.total ?? 0) + 1;
      const bi = FACILITIES.house.bosses.indexOf(st.wins);
      if (bi === 0) rec.silver = true;
      if (bi === 1) rec.gold = true;
      // Ribbons for my own two (the stored ones).
      if (bi >= 0) for (const m of st.teams[me] ?? []) { const t = storageOf(s.meta).mons.find(x => x.uid === m.uid); if (t) addRibbon(t, `배틀하우스 ${bi ? '금' : '은'} 상징`); }
    });
    toast(`${pay.toLocaleString()} TP를 받았다!`);
  }, [st?.wins]); // eslint-disable-line react-hooks/exhaustive-deps

  // A lost streak counts once in 모드별 통계.
  useEffect(() => {
    if (!st || !code || st.phase !== 'done') return;
    const key = `${code}:${st.seed}:lost`;
    if ((currentSlot().meta.houseSeen?.[key] ?? -1) === st.wins) return;
    updateSlot(s => { (s.meta.houseSeen ??= {})[key] = st.wins; noteBattle(s.meta, 'house', st.teams[me] ?? [], false, st.wins); });
  }, [st?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>배틀하우스 · 친구와 함께</h1>
        <div className="row">{code && <span className="chip">방 코드 {code}</span>}{code && st?.phase === 'lobby' && <InviteFriends code={code} kind="house" />}
          <BgmButton />
          <button className="btn" onClick={async () => { if (code) { if (st && st.phase !== 'lobby' && st.phase !== 'done' && !(await askYes('나가면 도전이 멈춰요. 나갈까요?'))) return; leaveHouseRoom(); } go('lobby'); }}><Kbd k="Esc" />{code ? '나가기' : '돌아가기'}</button>
        </div>
      </div>
      {body}
    </div>
  );
  if (!account || account.offline) return frame(<div className="box"><p>친구와 함께하는 배틀하우스는 로그인해야 이용할 수 있어요.</p></div>);
  const name = currentSlot().character.name;
  if (!code) {
    return frame(
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <div className="box col" style={{ gap: 8 }}><h2>방 만들기</h2><button className="btn primary" onClick={() => createHouseRoom(me, name).catch(() => toast('방을 만들 수 없어요.'))}>배틀하우스 방 만들기</button><span className="muted" style={{ fontSize: 12 }}>둘이서 2마리씩 데리고 멀티배틀 연승에 도전해요.</span></div>
        <div className="box col" style={{ gap: 8 }}><h2>방 참가</h2><input id="house-code" type="text" maxLength={5} placeholder="방 코드" value={join} onChange={e => setJoin(e.target.value.toUpperCase())} /><button className="btn primary" disabled={join.length !== 5} onClick={() => enterHouseRoom(join, me, name)}>참가</button></div>
      </div>,
    );
  }
  if (!st) return frame(<div className="box"><p>연결하는 중...</p></div>);
  if (st.phase === 'lobby') return frame(<Lobby st={st} me={me} />);
  // The battle stays on screen until its own end (last turn, result) even once the room has moved on.
  if (held && held.battleId !== heldDone) return <HouseBattle st={held} me={me} onDone={() => { setHeldDone(held.battleId!); setHeld(null); }} />;
  if (st.phase === 'battle' && st.battleId && st.battleId !== heldDone) return <HouseBattle st={st} me={me} onDone={() => setHeldDone(st.battleId!)} />;
  if (st.phase === 'done') {
    return frame(
      <div className="box col" style={{ gap: 8, alignItems: 'center', textAlign: 'center' }}>
        <h2>도전 종료</h2>
        <p>{st.wins}연승으로 도전이 끝났다.</p>
        {isHouseHost() ? <button className="btn primary" onClick={() => houseSend({ t: 'hs-again' })}>다시 도전 (팀 다시 고르기)</button> : <p className="muted">방장이 다시 시작할 수 있어요.</p>}
      </div>,
    );
  }
  return frame(<Hub st={st} />);
}

function Lobby({ st, me }: { st: HouseState; me: string }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null))!;
  const box = slot.meta.storage?.mons ?? [];
  const [picked, setPicked] = useState<string[]>([]);
  const host = isHouseHost();
  const mine = st.teams[me];
  const send = (uids: string[]) => houseSend({ t: 'hs-team', team: uids.length === 2 ? uids.map(u => box.find(m => m.uid === u)!) : null });
  const partner = st.players.find(p => p !== me);
  const ready = st.players.length === 2 && st.players.every(p => st.teams[p]?.length === 2);
  const problem = host ? houseProblem() : null;
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="box col" style={{ gap: 8 }}>
        <div className="row">
          <span>레벨</span>
          <div className="tabs">{([50, 100] as const).map(l => <button key={l} className={'tab' + (st.level === l ? ' on' : '')} disabled={!host} onClick={() => houseSend({ t: 'hs-level', level: l })}>Lv.{l}</button>)}</div>
          <span className="muted" style={{ fontSize: 12 }}>{partner ? `파트너: ${st.names[partner] ?? partner}` : '파트너를 기다리는 중... (친구 초대)'}</span>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>각자 포켓몬 박스에서 2마리씩. 4마리 합쳐서 같은 포켓몬·같은 도구는 안 되고, 600족·준전설·희귀는 한 마리만 돼요.</span>
      </div>
      <div className="box col" style={{ gap: 8 }}>
        <h3>내 포켓몬 {mine ? '(확정)' : `${picked.length}/2`}</h3>
        {!box.length && <p>포켓몬 박스에 포켓몬이 없어요.</p>}
        {!mine && <TeamPresets picked={picked} size={2} onLoad={setPicked} allow={m => !banned(m.species)} />}
        {!mine && (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
            {box.map(m => {
              const on = picked.includes(m.uid);
              const off = banned(m.species);
              return <MonCard key={m.uid} m={m} on={on} off={off} note={off ? '참가 불가' : undefined} onClick={off ? undefined : () => { sfx('select'); setPicked(on ? picked.filter(u => u !== m.uid) : picked.length < 2 ? [...picked, m.uid] : picked); }} />;
            })}
          </div>
        )}
        {mine ? <div className="row">{mine.map(m => <div key={m.uid} style={{ width: 120 }}><MonCard m={m} /></div>)}<button className="btn" onClick={() => send([])}>다시 고르기</button></div>
          : <button className="btn primary" disabled={picked.length !== 2} onClick={() => send(picked)}>이 2마리로 확정</button>}
      </div>
      {partner && (
        <div className="box col" style={{ gap: 8 }}>
          <h3>{st.names[partner] ?? partner}의 포켓몬</h3>
          {st.teams[partner] ? <div className="row">{st.teams[partner]!.map(m => <div key={m.uid} style={{ width: 120 }}><MonCard m={m} /></div>)}</div> : <span className="muted">고르는 중...</span>}
        </div>
      )}
      {problem && <p style={{ color: 'var(--bad)' }}>{problem}</p>}
      {host ? <button className="btn primary" disabled={!ready || !!problem} onClick={() => { sfx('confirm'); houseSend({ t: 'hs-start' }); }}>도전 시작</button>
        : <p className="muted">{ready ? '방장이 시작하기를 기다리는 중...' : '둘 다 포켓몬을 확정하면 방장이 시작할 수 있어요.'}</p>}
    </div>
  );
}

function Hub({ st }: { st: HouseState }) {
  const op = st.opponent;
  const boss = isBossBattle(FACILITIES.house, st.wins);
  return (
    <div className="col" style={{ gap: 10 }}>
      <span className="chip" style={{ alignSelf: 'flex-start' }}>Lv.{st.level} · {st.wins}연승 중</span>
      {op && (
        <div className="box col" style={{ gap: 8 }}>
          <h3>다음 상대 ({st.wins + 1}번째)</h3>
          <div className="row"><TrainerSprite sprite={op.sprite} size={72} /><div className="col"><b style={{ color: boss ? 'var(--gold)' : undefined }}>{op.title} {op.name}</b>{boss ? <span style={{ fontSize: 12 }}>{op.intro}</span> : <span className="muted" style={{ fontSize: 12 }}>{op.team.length}마리를 데리고 있다.</span>}</div></div>
        </div>
      )}
      <div className="box col" style={{ gap: 8 }}>
        <h3>우리 팀</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {st.players.flatMap(p => (st.teams[p] ?? []).map(m => <MonCard key={m.uid} m={m} note={st.names[p] ?? p} />))}
        </div>
      </div>
      {isHouseHost() ? <button className="btn primary" onClick={() => { sfx('confirm'); houseSend({ t: 'hs-fight' }); }}>{boss ? '보스에게 도전' : '도전'}</button> : <p className="muted">방장이 도전을 누르면 전투가 시작돼요.</p>}
    </div>
  );
}

function HouseBattle({ st, me, onDone }: { st: HouseState; me: string; onDone: () => void }) {
  const id = st.battleId!;
  const done = useRef(false);
  const feed = useMemo<Feed>(() => {
    music(battleTrack({ kind: st.opponent?.boss ? 'boss' : 'trainer', region: 'hoenn', stage: 9, sprite: st.opponent?.sprite }));
    const [a, b] = st.players;
    const ta = (st.teams[a] ?? []).map(m => ({ ...m, owner: a })), tb = (st.teams[b] ?? []).map(m => ({ ...m, owner: b }));
    const team: Mon[] = [ta[0], tb[0], ta[1], tb[1]].filter(Boolean);
    let owners: Record<number, string> = {};
    const track = (evs: FeedEvent[]) => { for (const e of evs) if (e.t === 'request' && e.req) owners = (e.req as SideRequest).owners ?? owners; };
    return {
      side: 'p1',
      controls: slot => owners[slot] === me,
      team,
      foeTeam: st.opponent?.team ?? [],
      wild: false,
      foeTrainer: st.opponent ? { name: st.opponent.name, title: st.opponent.title, sprite: st.opponent.sprite } : undefined,
      biome: 'battle',
      canForfeit: true,
      canUse: m => m.owner === me || !team.some(x => x.owner === me && x.hp > 0),
      subscribe: cb => houseSubscribe(id, evs => { track(evs); cb(evs); }),
      choose: (slot, action) => houseChoose(id, slot, action),
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // The win's TP, as the host pays it to both (victory summary): the streak as this battle began, plus this win.
  const bp = useMemo(() => winBp(FACILITIES.house, st.wins + 1), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <BattleView key={id} feed={feed} rewards={() => ({ bp })} onEnd={() => { if (!done.current) { done.current = true; music('town'); onDone(); } }} />;
}
