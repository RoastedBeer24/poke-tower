// 우두머리 with a friend (ui/multi/alphaMulti.ts): each player picks two box Pokemon, the host starts the doubles battle,
// and a win sends both back to town with their own catch throw (AlphaBattle.tsx setAlphaWon → TownLobby takeAlphaCatch).
import { noteUse } from '../../game/stats';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { music, battleTrack, sfx } from '../audio';
import type { Mon } from '../../game/types';
import type { FeedEvent, SideRequest } from '../../game/battle/controller';
import { BattleView, type Feed } from './BattleView';
import { MonCard } from './Facility';
import { TeamPresets } from '../components/TeamPresets';
import { Sprite } from '../components/Sprite';
import { Kbd } from '../components/Kbd';
import { koSpecies } from '../../game/dex';
import { iga, eul } from '../../game/battle/josa';
import { beatAlpha } from '../../game/catch';
import { ALPHA_MULTI_LEVEL, ALPHA_HERD_LEVEL } from '../../game/alphaBattle';
import { useAlphaRoom, leaveAlphaRoom, alphaSend, isAlphaHost, alphaSubscribe, alphaChoose, type AlphaMultiState } from '../multi/alphaMulti';
import { setAlphaWon } from '../handoff';

export function AlphaRoomScreen() {
  const account = useApp(s => s.account);
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const code = useAlphaRoom(s => s.code);
  const st = useAlphaRoom(s => s.state);
  const members = useAlphaRoom(s => s.members);
  const me = account?.username ?? '';
  const [picked, setPicked] = useState<string[]>([]);
  const [held, setHeld] = useState<AlphaMultiState | null>(null);
  const seenBattle = useRef<string | null>(null);
  useEffect(() => { if (st?.phase === 'battle' && st.battleId && st.battleId !== seenBattle.current && st.players.includes(me)) { seenBattle.current = st.battleId; setHeld(st); } }, [st?.phase, st?.battleId]); // eslint-disable-line react-hooks/exhaustive-deps
  // The battle was cut off (its host left or reloaded: the room has no such battle any more): nothing will ever end it here.
  useEffect(() => { if (held && st && st.battleId !== held.battleId && st.phase !== 'battle') { setHeld(null); music('town'); toast('방장의 연결이 끊겨 배틀이 중단됐어요. 다시 준비하면 처음부터 싸울 수 있어요.'); } }, [held, st?.battleId, st?.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // the win is kept the moment it is seen: leaving by 나가기 / Esc or a reload still lets this player catch it in town
  const wonKept = useRef<string | null>(null);
  useEffect(() => {
    if (st?.phase !== 'won' || !st.players.includes(me) || wonKept.current === st.foe.id) return;
    wonKept.current = st.foe.id;
    updateSlot(s => { beatAlpha(s.meta, st.foe.id, st.foe.w); noteUse(s.meta, 'alphaMultiWin'); });
  }, [st?.phase, st?.foe.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  const box = (meta.storage?.mons ?? []).filter(m => !m.trialDay);
  const leave = () => { leaveAlphaRoom(); music('town'); go('lobby'); };
  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>우두머리 포켓몬 · 친구와 함께</h1>
        <div className="row">{code && <span className="chip">방 코드 {code}</span>}<button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button></div>
      </div>
      {body}
    </div>
  );
  if (!code) return null;
  if (held) return <AlphaMultiBattle st={held} me={me} onDone={() => setHeld(null)} />;
  if (!st) return frame(<div className="box"><p>방에 연결하는 중…</p></div>);
  const foe = st.foe, name = koSpecies(foe.sp);
  if (st.phase === 'won') {
    const take = () => {
      setAlphaWon(foe);
      sfx('confirm');
      leave();
    };
    return frame(
      <div className="box col" style={{ gap: 10, alignItems: 'center' }}>
        <Sprite species={foe.sp} shiny={foe.shiny} size={96} />
        <b>우두머리 {iga(name)} 지쳐서 숨을 고르고 있다!</b>
        <span style={{ fontSize: 13 }}>함께 이겼다! 각자 한 번씩 포획에 도전할 수 있다. (지금 나가도 마을에서 다시 말을 걸어 잡을 수 있다.)</span>
        <button className="btn primary" onClick={take}>포획하러 가기</button>
      </div>,
    );
  }
  const mine = st.teams[me];
  const send = (uids: string[]) => {
    const team = uids.map(u => box.find(m => m.uid === u)!).filter(Boolean);
    alphaSend({ t: 'am-team', team: team.length === 2 ? team : null });
  };
  const pick = (m: Mon) => {
    sfx('select');
    const on = picked.includes(m.uid);
    const next = on ? picked.filter(u => u !== m.uid) : picked.length < 2 ? [...picked, m.uid] : picked;
    setPicked(next);
    if (mine || next.length === 2) send(next);
  };
  const partner = st.players.find(p => p !== me);
  const ready = st.players.length === 2 && st.players.every(p => st.teams[p]?.length === 2);
  return frame(<>
    <div className="box row" style={{ gap: 10 }}>
      <Sprite species={foe.sp} shiny={foe.shiny} size={88} />
      <div className="col" style={{ gap: 2 }}>
        <b style={{ color: '#e8574a' }}>우두머리 {name} <span className="muted">Lv.{ALPHA_MULTI_LEVEL}</span> + 무리의 {name} <span className="muted">Lv.{ALPHA_HERD_LEVEL}</span></b>
        <span style={{ fontSize: 13 }}>{st.phase === 'lost' ? `${iga(name)} 아직 버티고 서 있다. 포켓몬을 다시 골라 도전하자!` : `둘이 함께라는 걸 눈치챘는지, 무리의 동료를 불러 더 사납게 맞선다! 각자 포켓몬 박스의 포켓몬 2마리(Lv.50)로 더블 배틀. 이기면 둘 다 ${eul(name)} 포획할 수 있다.`}</span>
      </div>
    </div>
    <div className="box col" style={{ gap: 6 }}>
      <h3>함께하는 트레이너</h3>
      {st.players.map(p => <span key={p}>{st.names[p] ?? p} {p === st.players[0] ? '(방장)' : ''} · {st.teams[p]?.length === 2 ? `✔ ${st.teams[p]!.map(m => koSpecies(m.species)).join(', ')}` : '포켓몬 고르는 중'}{!members.includes(p) ? ' · 연결 끊김' : ''}</span>)}
      {!partner && <span className="muted">친구가 들어오기를 기다리는 중…</span>}
    </div>
    <div className="box col" style={{ gap: 8 }}>
      <h3>내 포켓몬 {picked.length}/2</h3>
      {!box.length && <p>포켓몬 박스에 포켓몬이 없어요.</p>}
      <TeamPresets picked={picked} size={2} onLoad={u => { setPicked(u.slice(0, 2)); send(u.slice(0, 2)); }} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
        {box.map(m => <MonCard key={m.uid} m={m} on={picked.includes(m.uid)} onClick={() => pick(m)} />)}
      </div>
      {isAlphaHost() ? <button className="btn primary" disabled={!ready} onClick={() => { sfx('confirm'); alphaSend({ t: 'am-start' }); }}>배틀 시작</button> : <p className="muted">방장이 배틀 시작을 누르면 전투가 시작돼요.</p>}
    </div>
  </>);
}

function AlphaMultiBattle({ st, me, onDone }: { st: AlphaMultiState; me: string; onDone: () => void }) {
  const id = st.battleId!;
  const done = useRef(false);
  const feed = useMemo<Feed>(() => {
    music(battleTrack({ kind: 'wild', region: 'hoenn', stage: 9 }));
    const [a, b] = st.players;
    const ta = (st.teams[a] ?? []).map(m => ({ ...m, owner: a })), tb = (st.teams[b] ?? []).map(m => ({ ...m, owner: b }));
    const team: Mon[] = [ta[0], tb[0], ta[1], tb[1]].filter(Boolean);
    let owners: Record<number, string> = {};
    const track = (evs: FeedEvent[]) => { for (const e of evs) if (e.t === 'request' && e.req) owners = (e.req as SideRequest).owners ?? owners; };
    return {
      side: 'p1',
      controls: slot => owners[slot] === me,
      team,
      foeTeam: [],
      wild: true,
      biome: 'battle',
      canForfeit: true,
      canUse: m => m.owner === me || !team.some(x => x.owner === me && x.hp > 0),
      subscribe: cb => alphaSubscribe(id, evs => { track(evs); cb(evs); }),
      choose: (slot, action) => alphaChoose(id, slot, action),
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <BattleView key={id} feed={feed} onEnd={() => { if (!done.current) { done.current = true; music('town'); onDone(); } }} />;
}
