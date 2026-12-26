import { Kbd } from '../components/Kbd';
import { TeamPresets } from '../components/TeamPresets';
import { TeamTypeChart } from '../components/TeamTypeChart';
import { applyPassives } from '../../game/passives';
import { InviteFriends } from '../components/InviteFriends';
import { useEffect, useMemo, useState } from 'react';
import { useApp, go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import type { Gimmick, Mon } from '../../game/types';
import { storageOf } from '../../game/storage';
import { noteBattle } from '../../game/growth';
import { legendProblem, LEGEND_KO } from '../../game/facility/rules';
import { koSpecies, species, moveTip, abilityTip, koAbility, koMove } from '../../game/dex';
import { itemName } from '../../game/items';
import { Sprite } from '../components/Sprite';
import { TypeBadge, ItemIcon } from '../components/bits';
import { BattleView, type Feed } from './BattleView';
import { sfx } from '../audio';
import { usePvp, createPvp, enterPvp, leavePvp, pvpSend, pvpSubscribe, pvpChoose, pvpWatch, PICKS, TEAM_MAX, type PvpFormat, type PvpState } from '../multi/pvp';

const GIMMICK_KO: Record<Gimmick, string> = { mega: '메가진화', z: 'Z기술', dmax: '다이맥스', tera: '테라스탈' };
const FORMAT_KO: Record<PvpFormat, string> = { singles: '싱글배틀 (6마리 중 3마리)', doubles: '더블배틀 (6마리 중 4마리)' };

export function PvpScreen() {
  const account = useApp(s => s.account);
  const code = usePvp(s => s.code);
  const st = usePvp(s => s.state);
  const members = usePvp(s => s.members);
  const connected = usePvp(s => s.connected);
  const [join, setJoin] = useState('');
  const [format, setFormat] = useState<PvpFormat>('singles');
  const [busy, setBusy] = useState(false);
  // The battle stays on screen until its own end (animations, result, record) even once the room has moved on.
  const [held, setHeld] = useState<PvpState | null>(null);
  const [heldDone, setHeldDone] = useState<string | null>(null);
  const [watched, setWatched] = useState<PvpState | null>(null);
  const [watchDone, setWatchDone] = useState<string | null>(null);
  useEffect(() => { if (st?.phase === 'battle' && account && !st.players.includes(account.username)) setWatched(st); }, [st?.phase, st?.battleId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (st?.phase === 'battle' && st.battleId && st.battleId !== heldDone && account && st.players.includes(account.username)) setHeld(st);
  }, [st?.phase, st?.battleId]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>PvP 배틀</h1>
        <div className="row">
          {code && <span className="chip">방 코드 {code}</span>}
          {code && <InviteFriends code={code} kind="pvp" />}
          {code && !connected && <span className="chip" style={{ color: 'var(--bad)' }}>재접속 중...</span>}
          <button className="btn" onClick={() => { if (code) leavePvp(); go('lobby'); }}><Kbd k="Esc" />{code ? '나가기' : '돌아가기'}</button>
        </div>
      </div>
      {body}
    </div>
  );

  if (account?.offline) return frame(<div className="box"><p>PvP는 로그인해야 이용할 수 있어요.</p></div>);
  const me = account!.username;
  const name = currentSlot().character.name;

  if (!code) {
    return frame(
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div className="box col" style={{ gap: 10 }}>
          <h2>방 만들기</h2>
          <label className="field">규칙
            <select id="pvp-format" value={format} onChange={e => setFormat(e.target.value as PvpFormat)}>
              <option value="singles">{FORMAT_KO.singles}</option>
              <option value="doubles">{FORMAT_KO.doubles}</option>
            </select>
          </label>
          <button className="btn primary" disabled={busy} onClick={async () => {
            setBusy(true);
            try { await createPvp(me, name, format); } catch { toast('방을 만들 수 없어요.'); } finally { setBusy(false); }
          }}>방 만들기</button>
          <p className="muted" style={{ fontSize: 12 }}>포켓몬 박스의 포켓몬으로 싸워요. 모든 포켓몬은 레벨 50으로 맞춰지고 완전히 회복된 상태로 시작해요.</p>
        </div>
        <div className="box col" style={{ gap: 10 }}>
          <h2>방 참가</h2>
          <input id="pvp-code" type="text" maxLength={5} placeholder="방 코드 5자리" value={join} onChange={e => setJoin(e.target.value.toUpperCase())} style={{ letterSpacing: 4 }} />
          <button className="btn primary" disabled={join.length !== 5} onClick={() => enterPvp(join, me, name)}>참가</button>
        </div>
      </div>,
    );
  }
  if (!st) return frame(<div className="box"><p>방장의 정보를 기다리는 중...</p></div>);
  const opp = st.players.find(p => p !== me);
  const oppName = opp ? st.names[opp] ?? opp : null;
  const isHost = st.players[0] === me;
  const header = (
    <div className="box spread">
      <div className="row">
        <b>{FORMAT_KO[st.format]}</b>
        {Object.entries(st.gimmicks).filter(([, on]) => on).map(([g]) => <span key={g} className="chip">{GIMMICK_KO[g as Gimmick]}</span>)}
        <span className="chip">{LEGEND_KO[st.legends ?? 'one']}</span>
      </div>
      <div className="row" style={{ fontSize: 13 }}>
        <span>{st.names[me] ?? me} <b className="num">{st.score[me] ?? 0}</b></span> : <span><b className="num">{opp ? st.score[opp] ?? 0 : 0}</b> {oppName ?? '상대를 기다리는 중'}</span>
        {opp && !members.includes(opp) && <span className="chip" style={{ color: 'var(--bad)' }}>상대 연결 끊김</span>}
        {st.spectators.length > 0 && <span className="chip">관전 {st.spectators.length}명</span>}
      </div>
    </div>
  );

  const spectating = !st.players.includes(me);
  if (spectating) {
    // The last turn and the result play out before the score shows (`watchDone` = the battle seen to its end).
    if (watched && watched.battleId === st.battleId && watched.battleId !== watchDone && (st.phase === 'battle' || st.phase === 'result')) return <WatchBattle st={watched} onDone={() => setWatchDone(watched.battleId!)} />;
    return frame(<>{header}<div className="box"><p>관전 중이에요. {st.phase === 'result' ? (st.winner ? `${st.names[st.winner] ?? st.winner} 승리!` : '무승부') : '배틀이 시작되면 자동으로 보여 드려요.'}</p></div></>);
  }
  if (st.phase === 'team') return frame(<>{header}<TeamSelect st={st} me={me} isHost={isHost} /></>);
  if (st.phase === 'preview') return frame(<>{header}<Preview st={st} me={me} /></>);
  if (held && held.battleId !== heldDone) return <PvpBattle st={held} me={me} onDone={() => { setHeldDone(held.battleId!); setHeld(null); }} />;
  if (st.phase === 'battle' && st.battleId !== heldDone) return <PvpBattle st={st} me={me} onDone={() => setHeldDone(st.battleId!)} />;
  // result
  const won = st.winner === me;
  return frame(
    <>
      {header}
      <div className="box col" style={{ alignItems: 'center', textAlign: 'center', gap: 12 }}>
        <h2>{st.winner == null ? '무승부' : won ? '승리!' : '패배...'}</h2>
        <div className="row">
          <button className="btn primary" onClick={() => pvpSend({ t: 'pvp-again', newTeam: false })}>같은 팀으로 다시</button>
          <button className="btn" onClick={() => pvpSend({ t: 'pvp-again', newTeam: true })}>팀 바꾸기</button>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>한 명이 누르면 둘 다 다음 단계로 넘어가요.</span>
      </div>
    </>,
  );
}

function TeamSelect({ st, me, isHost }: { st: PvpState; me: string; isHost: boolean }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const stored = slot ? storageOf(slot.meta).mons : [];
  const [team, setTeam] = useState<string[]>([]);
  const locked = !!st.teams[me];
  const need = PICKS[st.format];
  const toggle = (uid: string) => setTeam(t => (t.includes(uid) ? t.filter(x => x !== uid) : t.length < TEAM_MAX ? [...t, uid] : t));
  const legendErr = legendProblem(stored.filter(m => team.includes(m.uid)), st.legends ?? 'one');
  return (
    <div className="col" style={{ gap: 10 }}>
      {isHost && (
        <div className="box col" style={{ gap: 8 }}>
          <b>방 설정 (방장)</b>
          <div className="row">
            {(['singles', 'doubles'] as const).map(f => <button key={f} className={'btn small' + (st.format === f ? ' primary' : '')} onClick={() => pvpSend({ t: 'pvp-settings', format: f })}>{FORMAT_KO[f]}</button>)}
          </div>
          <div className="row">
            {(Object.keys(GIMMICK_KO) as Gimmick[]).map(g => (
              <label key={g} className="chip" style={{ cursor: 'pointer' }}>
                <input id={`pvp-g-${g}`} type="checkbox" checked={st.gimmicks[g]} onChange={e => pvpSend({ t: 'pvp-settings', gimmicks: { ...st.gimmicks, [g]: e.target.checked } })} /> {GIMMICK_KO[g]}
              </label>
            ))}
          </div>
          <div className="row">
            {(['none', 'one', 'free'] as const).map(r => <button key={r} className={'btn small' + ((st.legends ?? 'one') === r ? ' primary' : '')} onClick={() => pvpSend({ t: 'pvp-settings', legends: r })}>{LEGEND_KO[r]}</button>)}
          </div>
        </div>
      )}
      <div className="box col" style={{ gap: 8 }}>
        <div className="spread">
          <b>데려갈 포켓몬 ({team.length}/{TEAM_MAX})</b>
          <span className="muted" style={{ fontSize: 12 }}>{need}마리 이상 고르면 좋아요. 순서는 상관없어요.</span>
        </div>
        {!locked && <TeamPresets picked={team} size={TEAM_MAX} onLoad={setTeam} />}
        {!stored.length && <p className="muted">포켓몬 박스가 비어 있어요. 타워 로비의 스카우트에서 포켓몬을 데려오세요.</p>}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {stored.map(m => (
            <button key={m.uid} disabled={locked} className={'card' + (team.includes(m.uid) ? ' sel' : '')} aria-pressed={team.includes(m.uid)} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); toggle(m.uid); }}>
              <Sprite species={m.species} size={56} shiny={m.shiny} />
              <span style={{ fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)}</span>
              <span className="muted" style={{ fontSize: 10 }}>Lv.{m.level} → 50</span>
              {m.item && <ItemIcon id={m.item} size={16} />}
            </button>
          ))}
        </div>
        <TeamTypeChart mons={team.map(u => stored.find(m => m.uid === u)!).filter(Boolean)} />
        {locked ? (
          <div className="row"><span>팀 등록 완료! 상대를 기다리는 중...</span><button className="btn small dark" onClick={() => pvpSend({ t: 'pvp-unteam' })}>다시 고르기</button></div>
        ) : (
          <div className="row">
            <button className="btn primary" disabled={!team.length || !!legendErr} onClick={() => pvpSend({ t: 'pvp-team', team: withPassives(stored.filter(m => team.includes(m.uid))) })}>이 팀으로 등록</button>
            {legendErr && <span style={{ color: 'var(--bad)', fontSize: 12 }}>{legendErr}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Team preview: see both teams, pick who battles (first pick leads). */
function Preview({ st, me }: { st: PvpState; me: string }) {
  const mine = st.teams[me] ?? [];
  const opp = st.players.find(p => p !== me)!;
  const theirs = st.teams[opp] ?? [];
  const need = Math.min(PICKS[st.format], mine.length);
  const [pick, setPick] = useState<number[]>([]);
  const locked = !!st.picks[me];
  const toggle = (i: number) => setPick(p => (p.includes(i) ? p.filter(x => x !== i) : p.length < need ? [...p, i] : p));
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="box col" style={{ gap: 6 }}>
        <b>상대 팀 ({st.names[opp] ?? opp})</b>
        <div className="row">{theirs.map((m, i) => <div key={i} className="col" style={{ alignItems: 'center', gap: 0 }}><Sprite species={m.species} size={56} shiny={m.shiny} /><span style={{ fontSize: 11 }}>{koSpecies(m.species)}</span><div className="row" style={{ gap: 2 }}>{species(m.species).types.map(t => <TypeBadge key={t} type={t} />)}</div></div>)}</div>
      </div>
      <div className="box col" style={{ gap: 6 }}>
        <div className="spread"><b>내보낼 포켓몬 ({pick.length}/{need})</b><span className="muted" style={{ fontSize: 12 }}>먼저 고른 포켓몬이 선두{st.format === 'doubles' ? ' (첫 두 마리)' : ''}로 나가요.</span></div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
          {mine.map((m, i) => <PreviewCard key={m.uid} m={m} order={pick.indexOf(i)} disabled={locked} onClick={() => { sfx('select'); toggle(i); }} />)}
        </div>
        {locked ? <span>선택 완료! 상대를 기다리는 중...</span> : <button className="btn primary" disabled={pick.length !== need} onClick={() => pvpSend({ t: 'pvp-pick', pick })}>결정</button>}
      </div>
    </div>
  );
}

function PreviewCard({ m, order, disabled, onClick }: { m: Mon; order: number; disabled: boolean; onClick: () => void }) {
  return (
    <button className={'card' + (order >= 0 ? ' sel' : '')} disabled={disabled} onClick={onClick} style={{ color: 'var(--ink)', gap: 2 }}>
      <div className="spread"><b style={{ fontSize: 12 }}>{order >= 0 ? `${order + 1}번` : ''}</b><span className="num" style={{ fontSize: 11 }}>Lv.50</span></div>
      <Sprite species={m.species} size={56} shiny={m.shiny} />
      <span style={{ fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)}</span>
      <span className="muted tip-u" style={{ fontSize: 10 }} data-tip={abilityTip(m.ability)}>{koAbility(m.ability)}{m.item ? ` · ${itemName(m.item)}` : ''}</span>
      <span className="muted" style={{ fontSize: 10 }}>{m.moves.map(x => <span key={x.id} className="tip-u" data-tip={moveTip(x.id)}>{koMove(x.id)} </span>)}</span>
    </button>
  );
}

function PvpBattle({ st, me, onDone }: { st: PvpState; me: string; onDone: () => void }) {
  const side = st.players[0] === me ? 'p1' : 'p2';
  const opp = st.players.find(p => p !== me)!;
  const id = st.battleId!;
  const feed = useMemo<Feed>(() => ({
    side,
    controls: () => true,
    team: st.picks[me]!.map(i => st.teams[me]![i]),
    foeTeam: st.picks[opp]!.map(i => st.teams[opp]![i]),
    wild: false,
    foeTrainer: { name: st.names[opp] ?? opp, title: '트레이너', sprite: 'red', avatar: st.avatars?.[opp] ?? '' },
    biome: 'temple',
    canForfeit: true,
    forfeitNote: '정말 항복할까? 이 배틀은 진 것으로 처리돼요.',
    subscribe: cb => pvpSubscribe(id, cb),
    choose: (slot, action) => pvpChoose(id, slot, action),
  }), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <BattleView key={id} feed={feed} onEnd={o => { if (o.winner) updateSlot(s => { const r = (s.meta.pvp ??= { wins: 0, losses: 0 }); const won = o.winner === side; if (won) r.wins++; else r.losses++; r.streak = won ? (r.streak ?? 0) + 1 : 0; noteBattle(s.meta, 'pvp', feed.team, won, r.streak); }); onDone(); }} />;
}

/** Spectator view of the current PvP battle (player 1's side). */
function WatchBattle({ st, onDone }: { st: PvpState; onDone: () => void }) {
  const [a, b] = st.players;
  const id = st.battleId!;
  const feed = useMemo<Feed>(() => ({
    side: 'p1',
    controls: () => false,
    team: st.picks[a]!.map(i => st.teams[a]![i]),
    foeTeam: st.picks[b]!.map(i => st.teams[b]![i]),
    wild: false,
    foeTrainer: { name: st.names[b] ?? b, title: '트레이너', sprite: 'red', avatar: st.avatars?.[b] ?? '' },
    myAvatar: st.avatars?.[a] ?? '',
    biome: 'temple',
    spectate: true,
    subscribe: cb => pvpWatch(id, cb),
    choose: () => undefined,
  }), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="box spread"><b>관전 중: {st.names[a] ?? a} vs {st.names[b] ?? b}</b><button className="btn small" onClick={() => { leavePvp(); go('lobby'); }}>나가기</button></div>
      <BattleView key={id} feed={feed} onEnd={onDone} />
    </div>
  );
}

/** Copies of stored Pokemon carrying this player's unlocked passives. */
function withPassives(mons: Mon[]): Mon[] {
  const out = mons.map(m => structuredClone(m));
  applyPassives(currentSlot()?.meta, out);
  return out;
}
