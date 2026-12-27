// 완전 운빨 대전 with friends: room lobby, then each player's own path through the shared bracket
// (rentals, an augment each round, battles, swaps) and the bracket itself.
import { BgmButton } from '../components/BgmPicker';
import { addTp } from '../../game/tp';
import { addPieces, addTickets } from '../../game/tickets';
import { useEffect, useMemo, useRef, useState } from 'react';
import { setLuckText } from '../../game/dex';
import { useApp, go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import { noteBattle } from '../../game/growth';
import { sfx, music, battleTrack } from '../audio';
import type { Mon } from '../../game/types';
import { Rng } from '../../game/rng';
import { TrainerSprite } from '../components/Sprite';
import { InviteFriends } from '../components/InviteFriends';
import { AugPick, AugBar } from '../components/Augments';
import { Kbd } from '../components/Kbd';
import { eul } from '../../game/battle/josa';
import { BattleController, type ControllerSave } from '../../game/battle/controller';
import { BattleView, localFeed, type Feed } from './BattleView';
import { RentalPick, Swap, LuckSwap, MonCard, MoveList, LuckRewardView, FinalCall, CoinFlip, noteOdd, noteLuck } from './Facility';
import { winStats } from '../../game/facility/luckAch';
import { OddTracker } from '../../game/facility/oddities';
import { luckTeam } from '../../game/facility/sets';
import { healAll } from '../../game/facility/rules';
import { tierOf, augOffer, augReroll, augSides, npcOpponent, rerollRentals, rerollAllAugs, rollFlip, applyFlip, applyAugSwap, luckRules, luckSize, LUCK_RULES, type Flip, type LuckReward, type LuckRules } from '../../game/facility/luck';
import type { FacilityState } from '../../game/facility/facility';
import { tourRounds, type TourKind } from '../multi/luck';
import { pwtOpponent } from '../../game/facility/pwt';
import { celebrateShiny } from '../shinyFx';
import { TeamPresets } from '../components/TeamPresets';
import { teamProblem, banned, atLevel } from '../../game/facility/rules';
import { luckWatch } from '../multi/luck';
import type { FeedEvent } from '../../game/battle/controller';
import { useLuck, useLuckInbox, takeNotice, createLuckRoom, enterLuckRoom, leaveLuckRoom, luckSend, isLuckHost, luckSubscribe, luckChoose, draftPicks, type LuckRoomState, type LuckNotice } from '../multi/luck';
import { askYes } from '../ask';

/** This player's own side of the tournament (kept while the room is open). */
interface Mine {
  code: string;
  kind?: TourKind;
  rentals?: Mon[];
  team: Mon[];
  augs: string[];
  offer?: string[];
  rerolled: number[];
  swap?: Mon[];
  readyFor?: string; // match id we sent our team for
  done: Record<string, boolean>; // match ids already settled here
  results?: Record<string, boolean>; // NPC matches: won or not, resent until the host has it
  seed?: number; // the tournament this state belongs to (a new one in the same room starts fresh)
  wins: number;
  champPaid?: boolean;
  reward?: LuckReward; // new move / new Pokemon after a won round
  live?: LuckNotice; // the PvP match in progress (teams), for reopening it
  npcSave?: { id: string; save: ControllerSave }; // NPC battle in progress
  coins?: number; // 행운 코인 left (one per tournament)
  flip?: Flip; // 운명의 동전 waiting before the next round
  augPicks?: number; // rounds whose augment was picked (the coin can add or take augments)
  swapAugs?: string[]; // the beaten trainer's augments, for 증강 교체 with the swap
  upgradeUsed?: boolean; // 랜덤 강화 tried this tournament
  augSwapUsed?: boolean; // 증강 교체 done this tournament
}
let mine: Mine | null = null;
/** Keep this player's side in the save slot, so a reload or a crash picks it up again. */
function saveMine() {
  const m = mine;
  updateSlot(s => { s.luckRoom = m ? { code: m.code, mine: structuredClone(m), kind: m.kind } : undefined; });
}
const WIN_BP = 360; // with the facilities (x1.5 again, 2026-12 economy pass)
const CHAMP_BP = 4800;
const PWT_WIN_BP = 480;
/** What winning this round's battle pays (victory summary): the win's TP, and the champion's on top in the final. */
const winPay = (st: LuckRoomState) => ({ bp: (st.kind === 'pwt' ? PWT_WIN_BP : WIN_BP) + (st.round === tourRounds(st.kind).length - 1 ? CHAMP_BP : 0) });

export function LuckRoomScreen({ kind = 'luck' }: { kind?: TourKind }) {
  setLuckText(kind === 'luck');
  useEffect(() => () => setLuckText(false), []);
  const account = useApp(s => s.account);
  const code = useLuck(s => s.code);
  const st = useLuck(s => s.state);
  const [join, setJoin] = useState('');
  const me = account?.username ?? '';
  const frame = (body: React.ReactNode, wide = false) => (
    <div className="col" style={{ gap: 12, maxWidth: wide ? 900 : 760, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>{(st?.kind ?? kind) === 'pwt' ? '포켓몬 월드 토너먼트 · 함께' : '완전 운빨 대전 · 함께'}</h1>
        <div className="row">{code && <span className="chip">방 코드 {code}</span>}{code && st?.phase === 'lobby' && <InviteFriends code={code} kind={st.kind ?? 'luck'} />}
          <BgmButton />
          <button className="btn" onClick={async () => { if (code) { if ((st?.phase === 'play' || st?.phase === 'draft') && !(await askYes('나가면 남은 경기는 기권 처리돼요. 나갈까요?'))) return; leaveLuckRoom(); mine = null; saveMine(); } go('lobby'); }}><Kbd k="Esc" />{code ? '나가기' : '돌아가기'}</button>
        </div>
      </div>
      {body}
    </div>
  );
  useEffect(() => { music('town'); }, []);
  // Back after a reload: rejoin the room this save was in.
  const savedRoom = useApp(s => (s.slot !== null ? s.slots[s.slot]?.luckRoom : undefined));
  useEffect(() => {
    if (!code && savedRoom && account && !account.offline) enterLuckRoom(savedRoom.code, account.username, currentSlot().character.name, kind);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!account || account.offline) return frame(<div className="box"><p>함께 하는 토너먼트는 로그인해야 이용할 수 있어요.</p></div>);
  const name = currentSlot().character.name;
  if (!code) {
    return frame(
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <div className="box col" style={{ gap: 8 }}><h2>방 만들기</h2><button className="btn primary" onClick={() => createLuckRoom(me, name, kind).catch(() => toast('방을 만들 수 없어요.'))}>토너먼트 방 만들기</button><span className="muted" style={{ fontSize: 12 }}>{kind === 'pwt' ? '최대 8명이 같은 8강 토너먼트에 자기 포켓몬으로 참가해요. 남는 자리는 이름난 트레이너가 채워요.' : '최대 8명이 같은 32강 토너먼트에 참가해요. 남는 자리는 NPC가 채워요.'}</span></div>
        <div className="box col" style={{ gap: 8 }}><h2>방 참가</h2><input id="luck-code" type="text" maxLength={5} placeholder="방 코드" value={join} onChange={e => setJoin(e.target.value.toUpperCase())} /><button className="btn primary" disabled={join.length !== 5} onClick={() => enterLuckRoom(join, me, name, kind)}>참가</button></div>
      </div>,
    );
  }
  if (!st) return frame(<div className="box"><p>연결하는 중...</p></div>);
  if (st.phase === 'lobby') return frame(<Lobby st={st} me={me} />);
  if (st.phase === 'draft') return frame(<Draft st={st} me={me} />, true);
  if (!mine || mine.code !== code || mine.seed !== st.seed) {
    // A new tournament in the same room starts with nothing from the last one (team, augments, wins).
    const saved = currentSlot().luckRoom?.mine as Mine | undefined;
    const ok = saved && saved.code === code && (saved.seed === undefined || saved.seed === st.seed);
    mine = ok ? saved! : { code, kind: st.kind ?? 'luck', team: [], augs: [], rerolled: [], done: {}, wins: 0, coins: luckRules(st.rules).coins };
    mine.seed = st.seed;
  }
  return frame(<Play st={st} me={me} />, true);
}

/** 드래프트: the shared pool; whoever's turn it is picks one (60 s, then a random one is picked for them). */
function Draft({ st, me }: { st: LuckRoomState; me: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const owner: Record<number, string> = {};
  for (const [u, list] of Object.entries(st.picks ?? {})) for (const i of list) owner[i] = u;
  const turn = st.order?.[st.turn ?? 0];
  const mine = turn === me;
  const left = Math.max(0, Math.ceil(((st.deadline ?? now) - now) / 1000));
  const name = (u: string) => (u === me ? '나' : st.names[u] ?? u);
  // Your turn: a sound once.
  useEffect(() => { if (mine) sfx('confirm'); }, [mine, st.turn, st.lap]);
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="box col" style={{ gap: 6 }}>
        <div className="spread">
          <b>드래프트 · {(st.lap ?? 0) + 1}/{draftPicks(st)}바퀴</b>
          <span className="chip" style={{ color: left <= 10 ? 'var(--bad)' : undefined }}>⏱ {left}초</span>
        </div>
        <div className="row" style={{ gap: 4 }}>
          {st.order?.map((u, i) => <span key={u} className="chip" style={{ opacity: i < (st.turn ?? 0) ? 0.45 : 1, outline: i === st.turn ? '2px solid var(--gold)' : undefined }}>{i + 1}. {name(u)}</span>)}
        </div>
        <b style={{ color: mine ? 'var(--gold)' : undefined }}>{mine ? '내 차례! 한 마리를 고르세요.' : `${name(turn ?? '')}의 차례`}</b>
        <div className="row" style={{ gap: 4, fontSize: 12 }}>
          {Object.entries(st.picks ?? {}).map(([u, list]) => <span key={u} className="chip">{name(u)}: {list.length}/{draftPicks(st)}</span>)}
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {(st.pool ?? []).map((m, i) => {
          const by = owner[i];
          return (
            <div key={m.uid} className="col" style={{ gap: 2, opacity: by && by !== me ? 0.5 : 1 }}>
              <MonCard m={m} on={by === me} off={!!by && by !== me} note={by ? `${name(by)}의 포켓몬` : undefined}
                onClick={mine && !by ? () => { sfx('select'); luckSend({ t: 'lk-pick', i }); } : undefined} />
              <MoveList m={m} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Lobby({ st, me }: { st: LuckRoomState; me: string }) {
  const host = isLuckHost();
  return (
    <div className="box col" style={{ gap: 10 }}>
      {st.kind === 'pwt' ? <p className="muted" style={{ fontSize: 13 }}>가진 포켓몬 3마리로 8명 토너먼트(8강·4강·결승)에 나간다. 남는 자리는 시리즈의 관장·사천왕·챔피언이 자신의 포켓몬으로 채운다. 같은 방 플레이어끼리 만나면 실시간 대전!</p> :
      <p className="muted" style={{ fontSize: 13 }}>포켓몬·기술·특성·도구가 전부 무작위인 대여 포켓몬으로 32강 토너먼트를 오른다. 라운드마다 증강을 하나 고르고(세 개 모두 같은 등급), 이기면 상대 포켓몬과 1마리 교환하고 포켓몬마다 보상을 뽑는다. 행운 코인, 황금 뽑기, 운명의 동전, 랜덤 강화, 증강 교체, 기묘한 조합 도감도 혼자 할 때와 같고, 아래 방 규칙으로 바꿀 수 있다. 같은 방 플레이어끼리 만나면 실시간 대전!</p>}
      <h3>참가자 {st.players.length}/8</h3>
      <div className="row">{st.players.map(p => <span key={p} className="chip">{st.names[p] ?? p}{p === st.players[0] ? ' (방장)' : ''}{p === me ? ' · 나' : ''}</span>)}</div>
      <div className="row">
        <span>레벨</span>
        <div className="tabs">{([50, 100] as const).map(l => <button key={l} className={'tab' + (st.level === l ? ' on' : '')} disabled={!host} onClick={() => luckSend({ t: 'lk-level', level: l })}>Lv.{l}</button>)}</div>
      </div>
      {st.kind !== 'pwt' && (
        <label className="row" style={{ fontSize: 13 }}>
          <input id="luck-draft" type="checkbox" checked={!!st.draft} disabled={!host} onChange={e => luckSend({ t: 'lk-draft', on: e.target.checked })} />
          드래프트: 참가자 수 × {draftPicks(st) * 2}마리의 공용 후보에서 한 마리씩 번갈아 {draftPicks(st)}마리를 뽑는다 (바퀴마다 순서 무작위, 한 번에 60초)
        </label>
      )}
      {st.kind !== 'pwt' && <RoomRules rules={luckRules(st.rules)} host={host} />}
      {host ? <button className="btn primary" onClick={() => { sfx('confirm'); luckSend({ t: 'lk-start' }); }}>토너먼트 시작 ({st.players.length}명 + NPC {(st.kind === 'pwt' ? 8 : 32) - st.players.length}명)</button>
        : <p className="muted">방장이 시작하기를 기다리는 중...</p>}
    </div>
  );
}

/** 완전 운빨 대전 room rules (the host sets them in the lobby). */
function RoomRules({ rules, host }: { rules: LuckRules; host: boolean }) {
  const set = (p: Partial<LuckRules>) => { sfx('select'); luckSend({ t: 'lk-rules', rules: p }); };
  const tabs = <T extends string | number | boolean>(label: string, key: keyof LuckRules, opts: [T, string][]) => (
    <div className="row" style={{ gap: 6 }}>
      <span style={{ minWidth: 92, fontSize: 13 }}>{label}</span>
      <div className="tabs">{opts.map(([v, l]) => <button key={String(v)} className={'tab' + (rules[key] === v ? ' on' : '')} disabled={!host} onClick={() => set({ [key]: v })}>{l}</button>)}</div>
    </div>
  );
  const changed = (Object.keys(LUCK_RULES) as (keyof LuckRules)[]).some(k => rules[k] !== LUCK_RULES[k]);
  return (
    <div className="box col" style={{ gap: 6 }}>
      <div className="spread"><b>방 규칙</b>{host && changed && <button className="btn small" onClick={() => set(LUCK_RULES)}>기본으로</button>}</div>
      {tabs('배틀 방식', 'doubles', [[false, '싱글 3대3'], [true, '더블 4대4']])}
      {tabs('증강 등급', 'augTier', [[0, '무작위'], [1, '실버'], [2, '골드'], [3, '프리즘']])}
      {tabs('황금 뽑기', 'golden', [[0.02, '2%'], [0.05, '5%'], [0.1, '10%']])}
      {tabs('행운 코인', 'coins', [[0, '없음'], [1, '1개'], [2, '2개'], [3, '3개']])}
      {tabs('운명의 동전', 'flip', [[true, '켜기'], [false, '끄기']])}
      {tabs('랜덤 강화', 'upgrade', [[true, '켜기'], [false, '끄기']])}
      {tabs('증강 교체', 'augSwap', [[true, '켜기'], [false, '끄기']])}
      {tabs('턴 제한', 'turnSec', [[60, '60초'], [120, '120초'], [180, '180초']])}
      {!host && <span className="muted" style={{ fontSize: 11 }}>방장이 정해요.</span>}
    </div>
  );
}

function Play({ st, me }: { st: LuckRoomState; me: string }) {
  const [, force] = useState(0);
  const [watch, setWatch] = useState<string | null>(null);
  // Your PvP battle stays on screen until its last turn has played, even though the result (settled below) came first.
  const [showing, setShowing] = useState<LuckNotice | null>(null);
  const refresh = () => { saveMine(); force(x => x + 1); };
  const inbox = useLuckInbox();
  const m = mine!;
  const myIdx = st.bracket.findIndex(e => e.user === me);
  const match = st.matches.find(x => x.a === myIdx || x.b === myIdx);
  const alive = st.phase === 'play' ? st.alive.includes(myIdx) : st.champion === myIdx;
  const oppIdx = match ? (match.a === myIdx ? match.b : match.a) : -1;
  const fresh = inbox.find(n => n.t === 'lk-match' && n.id === match?.id);
  useEffect(() => { if (fresh && m.live?.id !== fresh.id) { m.live = fresh; saveMine(); } }, [fresh?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // The host restarted a cut-off battle: forget the old one and send the team again.
  if (match?.pvp && !match.started && m.live?.id === match.id) { m.live = undefined; m.readyFor = undefined; takeNotice(match.id, 'lk-match'); }
  const notice = fresh ?? (m.live?.id === match?.id ? m.live : undefined);
  // 운명의 동전 after a won round that is not the final (rentals only).
  const rules = luckRules(st.rules);
  // 모드별 통계 / 성장 기록 (box Pokemon in PWT).
  const stat = (didWin: boolean) => updateSlot(s => { noteBattle(s.meta, st.kind === 'pwt' ? 'pwt' : 'luck', m.team, didWin, m.wins + (didWin ? 1 : 0)); });
  const won = (pvp = false) => {
    if (st.kind !== 'pwt') noteLuck(winStats(m.team, m.augs, st.round >= tourRounds(st.kind).length - 1, { doubles: rules.doubles, room: true, pvp }));
    if (st.kind !== 'pwt' && rules.flip && st.round < tourRounds(st.kind).length - 1) m.flip = rollFlip(st.seed + myIdx * 389 + m.wins * 733, m.augs);
  };

  // Settle finished PvP matches (TP, swap offer).
  useEffect(() => {
    for (const n of inbox.filter(x => x.t === 'lk-end')) {
      takeNotice(n.id, 'lk-end');
      takeNotice(n.id, 'lk-match');
      if (m.done[n.id]) continue;
      m.done[n.id] = true;
      const foeAugs = m.live?.id === n.id ? m.live.foeAugs : undefined;
      if (m.live?.id === n.id) m.live = undefined;
      stat(!!n.won);
      if (n.won) { m.wins++; updateSlot(s => { addTp(s.meta, st.kind === 'pwt' ? PWT_WIN_BP : WIN_BP, 'room'); addPieces(s.meta, 1, '토너먼트 라운드 승리'); }); if (n.theirs?.length) { m.swap = n.theirs.map(x => ({ ...x })); m.swapAugs = foeAugs; } }
      if (n.won) { m.reward = { i: 0 }; won(true); }
      healAll(m.team);
      refresh();
    }
  }, [inbox]); // eslint-disable-line react-hooks/exhaustive-deps
  // A PvP result that arrived while we were away: settle it from the bracket.
  useEffect(() => {
    if (!match?.pvp || match.winner === undefined || m.done[match.id] || inbox.some(n => n.t === 'lk-end' && n.id === match.id)) return;
    m.done[match.id] = true;
    stat(match.winner === myIdx);
    if (match.winner === myIdx) { m.wins++; updateSlot(s => { addTp(s.meta, st.kind === 'pwt' ? PWT_WIN_BP : WIN_BP, 'room'); addPieces(s.meta, 1, '토너먼트 라운드 승리'); }); if (m.live?.theirs?.length) { m.swap = m.live.theirs.map(x => ({ ...x })); m.swapAugs = m.live.foeAugs; } m.reward = { i: 0 }; won(true); }
    m.live = undefined;
    healAll(m.team);
    refresh();
  }, [st.version]); // eslint-disable-line react-hooks/exhaustive-deps
  // Champion bonus, once.
  useEffect(() => {
    if (st.phase === 'done' && st.champion === myIdx && !m.champPaid) { m.champPaid = true; saveMine(); updateSlot(s => { addTp(s.meta, CHAMP_BP, 'room'); addTickets(s.meta, 1, '토너먼트 우승'); }); sfx('confirm'); celebrateShiny('🏆 토너먼트 우승!'); }
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // The host changed or reloaded in the middle of it: the match starts over, so the old battle's screen goes (nothing would ever end it).
  useEffect(() => { if (showing && match?.id === showing.id && match.pvp && !match.started) { setShowing(null); music('town'); toast('방장의 연결이 끊겨 배틀을 처음부터 다시 시작해요.'); } }, [showing, match?.started, match?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (notice && showing?.id !== notice.id) setShowing(notice); }, [notice?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const onScreen = showing ?? notice;
  if (onScreen) {
    const opp = st.bracket[onScreen.opp ?? -1];
    return <PvpBattle n={onScreen} st={st} oppName={opp?.name ?? '상대'} oppUser={opp?.user} onEnded={() => { setShowing(null); refresh(); }} />;
  }
  const bracket = <Bracket st={st} me={myIdx} onWatch={setWatch} />;
  // Watching someone else's live match (your own match takes over when it starts).
  const watching = watch && st.matches.some(x => x.id === watch && x.winner === undefined) && !notice;
  if (watching) return <WatchBattle id={watch!} st={st} onClose={() => setWatch(null)} />;
  if (st.phase === 'done') {
    const champ = st.bracket[st.champion ?? 0];
    return (
      <div className="col" style={{ gap: 10 }}>
        <div className="box col" style={{ alignItems: 'center', gap: 6, textAlign: 'center' }}>
          <h2>🏆 우승: {champ?.name}</h2>
          {st.champion === myIdx ? <p style={{ color: 'var(--gold)' }}>축하합니다! {eul(`${(CHAMP_BP).toLocaleString()} TP`)} 추가로 받았다!</p> : <p>{m.wins}승으로 토너먼트를 마쳤다.</p>}
        </div>
        {bracket}
      </div>
    );
  }
  if (!alive) return <div className="col" style={{ gap: 10 }}><div className="box"><b>탈락했다...</b> <span className="muted">{m.wins}승. 토너먼트가 끝날 때까지 대진표를 볼 수 있어요.</span></div>{bracket}</div>;

  const pwt = st.kind === 'pwt';
  // 1) team: your own Pokemon (World Tournament) or rentals
  if (!m.team.length && pwt) return <BoxPick level={st.level} onPick={team => { m.team = team; refresh(); }} />;
  // Drafted: the three you picked.
  if (!m.team.length && st.draft && st.picks?.[me]?.length) { m.team = st.picks[me]!.map(i => structuredClone(st.pool![i]!)); queueMicrotask(saveMine); }
  if (!m.team.length) {
    m.rentals ??= luckTeam(new Rng(st.seed + myIdx * 101), luckSize(rules) * 2, st.level, rules.golden, [], rules.doubles);
    return <RentalPick st={{ id: 'luck', rentalOffer: m.rentals, rules: st.rules } as FacilityState} onPick={idx => { m.team = idx.map(i => m.rentals![i]); m.rentals = undefined; refresh(); }}
      coins={m.coins} onReroll={keep => { if (!m.coins) return; m.coins--; m.rentals = rerollRentals(m.rentals!, keep, st.seed + myIdx * 101 + 77, st.level, rules.golden, rules.doubles); refresh(); }} />;
  }
  // 2) swap after a win
  if (pwt) { m.swap = undefined; m.reward = undefined; }
  if (m.swap && pwt) return <Swap st={{ id: 'luck', swapOffer: m.swap, team: m.team } as FacilityState} onDone={(a, b) => { if (a >= 0) m.team[a] = m.swap![b]; m.swap = undefined; refresh(); }} />;
  if (m.swap) return <LuckSwap team={m.team} foe={m.swap} onDone={t => { if (t) m.team = t; m.swap = undefined; m.swapAugs = undefined; refresh(); }}
    augs={m.augs} foeAugs={rules.augSwap && !m.augSwapUsed ? m.swapAugs : undefined}
    onAugSwap={(a, b) => { m.augs = applyAugSwap(m.augs, a, b); m.augSwapUsed = true; m.swap = undefined; m.swapAugs = undefined; refresh(); noteLuck({ augSwaps: 1 }); }} />;
  // 2b) new move or new Pokemon (not after the final)
  if (m.reward && st.phase === 'play') return <LuckRewardView reward={m.reward} team={m.team} seed={st.seed + myIdx * 53 + m.wins * 389} level={st.level} doubles={rules.doubles} onChange={(r, t) => { m.reward = r ?? undefined; m.team = t; refresh(); }}
    golden={rules.golden} canUpgrade={rules.upgrade && !m.upgradeUsed} onUpgradeUsed={hit => { if (hit) m.upgradeUsed = true; saveMine(); noteLuck(hit ? { upgradeHits: 1 } : { upgradeMisses: 1 }); }}
    coins={m.coins ?? 0} onSpendCoin={() => { if (m.coins) m.coins--; saveMine(); }} />;
  // 2c) 운명의 동전
  if (m.flip && !pwt) return <CoinFlip flip={m.flip} augs={m.augs}
    onThrow={() => { if (m.flip!.thrown) return; noteLuck(m.flip!.heads ? { heads: 1 } : { tails: 1 }); m.augPicks ??= m.augs.length; const r = applyFlip(m.flip!, m.augs, m.offer); m.augs = r.augs; m.offer = r.offer; m.flip = { ...m.flip!, thrown: true }; saveMine(); }}
    onDone={() => { m.flip = undefined; refresh(); }} />;
  // 3) waiting for the round to end
  if (!match || match.winner !== undefined) return <div className="col" style={{ gap: 10 }}><div className="box"><b>{tourRounds(st.kind)[st.round]}</b> 다른 경기가 끝나기를 기다리는 중...{!match && ' (부전승)'}</div>{bracket}</div>;
  // 4) augment for this round
  if (!pwt && (m.augPicks ?? m.augs.length) < st.round + 1) {
    m.offer ??= augOffer(new Rng(st.seed + myIdx * 7 + st.round * 131), m.augs, tierOf(st.seed, st.round, st.rules));
    return <AugPick offers={m.offer} title={`${tourRounds(st.kind)[st.round]} 증강 선택`} extra={0} canReroll={i => !m.rerolled.includes(i)}
      onReroll={i => { m.offer = augReroll(new Rng(), m.offer!, i, m.augs); m.rerolled.push(i); refresh(); }}
      onPick={k => { m.augPicks = (m.augPicks ?? m.augs.length) + 1; m.augs.push(k); m.offer = undefined; m.rerolled = []; refresh(); }}
      coins={m.coins} onRerollAll={() => { if (!m.coins || !m.offer) return; m.coins--; m.offer = rerollAllAugs(st.seed + myIdx * 7 + st.round * 131 + 5, m.offer, m.augs); m.rerolled = []; refresh(); }} />;
  }
  const opp = st.bracket[oppIdx];
  // 5a) against another player: send the team, then the host starts the battle.
  if (match.pvp) {
    return <ReadyWait matchId={match.id} started={!!match.started} version={st.version} oppName={opp.name} bracket={bracket} />;
  }
  // 5b) against an NPC: fought here. Already fought (the host missed the result, e.g. it was reloading): send it again.
  if (m.done[match.id]) return <ResendResult id={match.id} won={!!m.results?.[match.id]} version={st.version} bracket={bracket} />;
  return <NpcMatch st={st} matchId={match.id} oppIdx={oppIdx} bracket={bracket} onDone={(didWin, foe, foeAugs) => {
    m.done[match.id] = true;
    (m.results ??= {})[match.id] = didWin;
    m.npcSave = undefined;
    stat(didWin);
    if (didWin) { m.wins++; updateSlot(s => { addTp(s.meta, st.kind === 'pwt' ? PWT_WIN_BP : WIN_BP, 'room'); addPieces(s.meta, 1, '토너먼트 라운드 승리'); }); m.swap = foe.map(x => ({ ...x })); m.swapAugs = foeAugs; m.reward = { i: 0 }; won(); }
    healAll(m.team);
    luckSend({ t: 'lk-result', id: match.id, won: didWin });
    refresh();
  }} />;
}

function ResendResult({ id, won, version, bracket }: { id: string; won: boolean; version: number; bracket: React.ReactNode }) {
  const last = useRef(0);
  useEffect(() => {
    if (Date.now() - last.current < 3000) return;
    last.current = Date.now();
    luckSend({ t: 'lk-result', id, won });
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => luckSend({ t: 'lk-result', id, won }), 5000); return () => clearInterval(t); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="col" style={{ gap: 10 }}><div className="box">결과를 방장에게 전하는 중...</div>{bracket}</div>;
}

function ReadyWait({ matchId, started, version, oppName, bracket }: { matchId: string; started: boolean; version: number; oppName: string; bracket: React.ReactNode }) {
  const m = mine!;
  // Send the team (again while the match has not started: the host may have reloaded since).
  const last = useRef(0);
  useEffect(() => {
    if (started || Date.now() - last.current < 3000) return;
    last.current = Date.now();
    m.readyFor = matchId;
    luckSend({ t: 'lk-ready', team: m.team, augs: m.augs });
  }, [matchId, started, version]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="col" style={{ gap: 10 }}><div className="box"><b>vs {oppName}</b> — 상대가 준비하기를 기다리는 중... (실시간 대전)</div>{bracket}</div>;
}

function NpcMatch({ st, matchId, oppIdx, bracket, onDone }: { st: LuckRoomState; matchId: string; oppIdx: number; bracket: React.ReactNode; onDone: (won: boolean, foe: Mon[], foeAugs: string[]) => void }) {
  const m = mine!;
  const op = useMemo(() => (st.kind === 'pwt' ? { ...pwtOpponent(st.seed, st.round, st.bracket[oppIdx], st.level, oppIdx), augs: [] as string[] } : npcOpponent(st.seed, st.round, st.bracket[oppIdx], st.level, oppIdx, st.rules)), [matchId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fight, setFight] = useState(m.npcSave?.id === matchId);
  const done = useRef(false);
  const odd = useRef(new OddTracker('p1'));
  const p1Ref = useRef<Mon[]>([]);
  const feed = useMemo(() => {
    if (!fight) return null;
    music(battleTrack({ kind: st.round >= 3 ? 'boss' : 'trainer', region: 'hoenn', stage: 9, sprite: op.sprite }));
    const p1 = m.team.map(x => ({ ...x })), p2 = op.team.map(x => ({ ...x }));
    p1Ref.current = p1;
    const ctl = new BattleController({
      p1, p2, kind: 'trainer', canForfeit: true, luck: st.kind === 'luck', doubles: st.kind === 'luck' && !!st.rules?.doubles, gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true,
      ai: { p2: op.skill }, aiStyle: { p2: op.style }, augments: augSides(p1, m.augs, p2, op.augs),
      trainers: { p2: { name: op.name, title: op.title, sprite: op.sprite, augments: op.augs } },
      resume: m.npcSave?.id === matchId ? m.npcSave.save : undefined,
    });
    ctl.on((side, evs) => {
      if (side === 'p1' && st.kind !== 'pwt') odd.current.see(evs);
      if (side !== 'p1' || ctl.done || !evs.some(e => e.t === 'request' && e.req)) return;
      m.npcSave = { id: matchId, save: ctl.snapshot() };
      saveMine();
    });
    return { ...localFeed(ctl, 'p1', 'battle', undefined), myAugments: m.augs, randomAbilities: st.kind !== 'pwt' };
  }, [fight]); // eslint-disable-line react-hooks/exhaustive-deps
  if (feed) return <BattleView feed={{ ...feed, canForfeit: true }} rewards={() => winPay(st)} onEnd={o => { if (done.current) return; done.current = true; music('town'); if (o.winner === 'p1' && st.kind !== 'pwt') noteOdd(odd.current.finds(p1Ref.current)); onDone(o.winner === 'p1', op.team, op.augs); }} />;
  return (
    <div className="col" style={{ gap: 10 }}>
      {st.kind === 'pwt' && st.round === tourRounds(st.kind).length - 1 && <FinalCall me={currentSlot().character.name} foe={`${op.title} ${op.name}`} />}
      <div className="box col" style={{ gap: 8 }}>
        <h3>{tourRounds(st.kind)[st.round]} 상대</h3>
        <div className="row"><TrainerSprite sprite={op.sprite} size={64} /><b>{op.title} {op.name}</b></div>
        <AugBar keys={op.augs} label="상대 증강" />
        <AugBar keys={m.augs} label="나의 증강" />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>{m.team.map(x => <MonCard key={x.uid} m={x} />)}</div>
        <button className="btn primary" onClick={() => { sfx('confirm'); setFight(true); }}>도전</button>
      </div>
      {bracket}
    </div>
  );
}

function PvpBattle({ n, st, oppName, oppUser, onEnded }: { n: LuckNotice; st: LuckRoomState; oppName: string; oppUser?: string; onEnded: () => void }) {
  const odd = useMemo(() => new OddTracker(n.side!), [n.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const feed = useMemo<Feed>(() => {
    music(battleTrack({ kind: 'trainer', region: 'hoenn', stage: 9, pvp: true }));
    return {
      side: n.side!,
      controls: () => true,
      team: n.mine!,
      foeTeam: n.theirs!,
      wild: false,
      foeTrainer: { name: oppName, title: tourRounds(st.kind)[st.round], sprite: 'red', augments: n.foeAugs, avatar: (oppUser && st.avatars?.[oppUser]) || '' },
      biome: 'temple',
      canForfeit: true,
      augs: (() => { const a = augSides(n.mine!, n.augs ?? [], n.theirs!, n.foeAugs ?? []); return { me: a.p1, foe: a.p2 }; })(),
      myAugments: n.augs,
      randomAbilities: st.kind !== 'pwt',
      luck: st.kind === 'luck',
      subscribe: cb => luckSubscribe(n.id, evs => { odd.see(evs); cb(evs); }),
      choose: (slot, action) => luckChoose(n.id, slot, action),
    };
  }, [n.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <BattleView key={n.id} feed={feed} rewards={() => winPay(st)} onEnd={o => { music('town'); if (o.winner === n.side && st.kind !== 'pwt') noteOdd(odd.finds(n.mine!)); onEnded(); }} />;
}

/** The current round's pairings, with players highlighted. */
function Bracket({ st, me, onWatch }: { st: LuckRoomState; me: number; onWatch?: (id: string) => void }) {
  const name = (i: number) => st.bracket[i]?.name ?? '?';
  const who = (i: number) => (st.bracket[i]?.user ? (i === me ? 'var(--gold)' : '#5ad7ff') : undefined);
  return (
    <div className="box col" style={{ gap: 6 }}>
      <div className="row" style={{ gap: 4 }}>{tourRounds(st.kind).map((r, i) => <span key={r} className="chip" style={{ opacity: i < st.round ? 0.5 : 1, outline: i === st.round && st.phase === 'play' ? '2px solid var(--gold)' : undefined }}>{r}</span>)}<span>→ 🏆</span></div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 4 }}>
        {st.matches.map(x => (
          <div key={x.id} className="card" style={{ flexDirection: 'row', justifyContent: 'space-between', fontSize: 12, padding: '4px 8px' }}>
            <span style={{ color: who(x.a), fontWeight: x.winner === x.a ? 700 : undefined, opacity: x.winner === x.b ? 0.45 : 1 }}>{name(x.a)}</span>
            {x.pvp && x.started && x.winner === undefined && x.a !== me && x.b !== me && onWatch
              ? <button className="btn small" style={{ padding: '0 6px' }} onClick={() => onWatch(x.id)}>👁 관전</button>
              : <span className="muted">{x.pvp ? '⚔' : 'vs'}</span>}
            <span style={{ color: who(x.b), fontWeight: x.winner === x.b ? 700 : undefined, opacity: x.winner === x.a ? 0.45 : 1 }}>{name(x.b)}</span>
          </div>
        ))}
      </div>
      <span className="muted" style={{ fontSize: 11 }}>파란 이름은 플레이어, 금색은 나. ⚔는 플레이어끼리의 실시간 대전.{st.phase === 'done' ? '' : ` 남은 참가자 ${st.alive.length}명`}</span>
      {st.phase === 'done' && <span>우승 포켓몬 트레이너: <b>{name(st.champion ?? 0)}</b></span>}
    </div>
  );
}

/** World Tournament: three of your own Pokemon from the external box, at the tournament level. */
function BoxPick({ level, onPick }: { level: 50 | 100; onPick: (team: Mon[]) => void }) {
  const box = currentSlot().meta.storage?.mons ?? [];
  const [sel, setSel] = useState<string[]>([]);
  const team = sel.map(u => box.find(m => m.uid === u)!).filter(Boolean);
  const problem = team.length === 3 ? teamProblem(team, 3) : null;
  return (
    <div className="col" style={{ gap: 10 }}>
      <h2>출전할 포켓몬 3마리 ({sel.length}/3)</h2>
      <span className="muted" style={{ fontSize: 12 }}>초전설·환상은 안 되고, 600족·준전설·희귀는 한 마리만. 레벨은 Lv.{level}으로 맞춰져요.</span>
      <TeamPresets picked={sel} size={3} onLoad={setSel} allow={m => !banned(m.species)} />
      {!box.length && <p>포켓몬 박스에 포켓몬이 없어요.</p>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
        {box.map(m => {
          const on = sel.includes(m.uid), off = banned(m.species);
          return <MonCard key={m.uid} m={m} on={on} off={off} note={off ? '참가 불가' : undefined} onClick={off ? undefined : () => { sfx('select'); setSel(on ? sel.filter(u => u !== m.uid) : sel.length < 3 ? [...sel, m.uid] : sel); }} />;
        })}
      </div>
      {problem && <p style={{ color: 'var(--bad)' }}>{problem}</p>}
      <button className="btn primary" disabled={team.length !== 3 || !!problem} onClick={() => { sfx('confirm'); onPick(team.map(m => atLevel(m, level))); }}>이 3마리로 출전</button>
    </div>
  );
}

export const PwtRoomScreen = () => <LuckRoomScreen kind="pwt" />;

/** Spectating a live match between two other players (player 1's side). */
function WatchBattle({ id, st, onClose }: { id: string; st: LuckRoomState; onClose: () => void }) {
  const avatarOf = (name: string) => { const u = Object.entries(st.names).find(([, x]) => x === name)?.[0]; return (u && st.avatars?.[u]) || ''; };
  const [info, setInfo] = useState<{ teams: [Mon[], Mon[]]; names: [string, string] } | null>(null);
  const buf = useRef<FeedEvent[]>([]);
  const sub = useRef<((evs: FeedEvent[]) => void) | null>(null);
  useEffect(() => luckWatch(id, (teams, names) => setInfo({ teams, names }), evs => { if (sub.current) sub.current(evs); else buf.current.push(...evs); }), [id]);
  const feed = useMemo<Feed | null>(() => (info ? {
    side: 'p1', controls: () => false, team: info.teams[0], foeTeam: info.teams[1], wild: false,
    foeTrainer: { name: info.names[1], title: '플레이어', sprite: 'red', avatar: avatarOf(info.names[1]) }, myAvatar: avatarOf(info.names[0]), biome: 'temple',
    subscribe: cb => { sub.current = cb; cb(buf.current.splice(0)); return () => { sub.current = null; }; },
    choose: () => undefined,
  } : null), [info]);
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="box spread"><b>👁 관전 중{info ? `: ${info.names[0]} vs ${info.names[1]}` : '...'}</b><button className="btn small" onClick={onClose}><Kbd k="Esc" />그만 보기</button></div>
      {feed && <BattleView key={id} feed={feed} onEnd={() => undefined} />}
    </div>
  );
}
