// 고스트 배틀: register a 고스트 팀 (box Pokemon, uploaded for others to fight while you are away), see its record, and
// fight other players' ghosts (the AI plays them) with your own team. Rules: game/ghost.ts. Offline, or with no ghost on
// the server, an NPC trainer with a strong facility team stands in (labelled as such).
import { TeamTypeChart } from '../components/TeamTypeChart';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, toast, currentSlot, getState } from '../store';
import { updateSlot } from '../save';
import { sfx, music, battleTrack } from '../audio';
import { api, type GhostRecord } from '../../net/api';
import type { Mon } from '../../game/types';
import { koSpecies, species } from '../../game/dex';
import { eul } from '../../game/battle/josa';
import { noteBattle } from '../../game/growth';
import { legendOk } from '../../game/facility/rules';
import { BattleController, type ControllerOutcome, type ControllerSave } from '../../game/battle/controller';
import {
  GHOST_MAX, ghostProblem, myGhostTeam, teamPrint, ghostFromServer, npcGhost, startGhost, ghostBattle, ghostSprite,
  settleGhost, type GhostBattle, type GhostOpp,
} from '../../game/ghost';
import { Kbd } from '../components/Kbd';
import { BgmButton } from '../components/BgmPicker';
import { TeamPresets } from '../components/TeamPresets';
import { Sprite, TrainerSprite, AvatarImage } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { BattleView, localFeed } from './BattleView';
import { MonCard } from './Facility';

interface Result { won: boolean; name: string; npc: boolean }

export function GhostScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [result, setResult] = useState<Result | null>(null);
  const [inBattle, setInBattle] = useState(() => !!slot?.ghostBattle && !slot.ghostBattle.ended);
  const settled = useRef(false);
  // A battle's end (also one that ended before a reload: saved the moment it ended).
  const settle = (o: ControllerOutcome) => {
    const gb = currentSlot().ghostBattle;
    if (!gb) return;
    const won = o.winner === 'p1';
    updateSlot(s => {
      if (!s.ghostBattle) return;
      settleGhost(s.meta, won);
      noteBattle(s.meta, 'ghost', s.ghostBattle.team, won, s.meta.ghost?.streak ?? 0);
      s.ghostBattle = undefined;
    });
    // The other player's ghost hears of it (a few counted a day; offline or failing = not counted).
    if (gb.opp.id && !getState().account?.offline) void api.ghostResult(gb.opp.id, won).catch(() => undefined);
    setResult({ won, name: gb.opp.name, npc: !gb.opp.id });
    setInBattle(false);
  };
  useEffect(() => {
    const gb = slot?.ghostBattle;
    if (gb?.ended && !inBattle && !settled.current) { settled.current = true; settle(gb.ended.o); }
  }); // eslint-disable-line react-hooks/exhaustive-deps
  if (!slot) return null;
  if (slot.ghostBattle && inBattle) return <GhostFight st={slot.ghostBattle} onEnd={settle} />;
  if (slot.ghostBattle?.ended) return null;
  return <Hub result={result} onFight={() => { settled.current = false; setResult(null); setInBattle(true); }} />;
}

function Hub({ result, onFight }: { result: Result | null; onFight: () => void }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null))!;
  const account = useApp(s => s.account);
  const online = !!account && !account.offline;
  const meta = slot.meta;
  const g = meta.ghost ?? {};
  const box = meta.storage?.mons ?? [];
  const team = myGhostTeam(meta);
  const teamErr = team.length ? ghostProblem(team) : '고스트 팀을 먼저 등록해 주세요.';
  const [editing, setEditing] = useState(!g.uids?.length);
  const [record, setRecord] = useState<GhostRecord | null | 'none' | 'error'>(null);
  const [opp, setOpp] = useState<GhostOpp | null>(null);
  const [list, setList] = useState<GhostOpp[] | null>(null);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [lead, setLead] = useState(0);

  // Online: send the ghost team again when it changed since the last upload (trained, items changed, edited elsewhere),
  // then read my ghost's record.
  const upload = async (t: Mon[]) => {
    if (!online || !t.length || ghostProblem(t)) return;
    const print = teamPrint(t);
    if (currentSlot().meta.ghost?.sent === print) return;
    await api.putGhost(t, slot.character.name, slot.character.avatar ?? '');
    updateSlot(s => { (s.meta.ghost ??= {}).sent = print; });
  };
  useEffect(() => {
    if (!online) return;
    let live = true;
    void upload(team).catch(() => undefined).then(() => api.ghost()).then(r => { if (live) setRecord(r.ghost ?? 'none'); }, () => { if (live) setRecord('error'); });
    return () => { live = false; };
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  // 상대 찾기 = a list to choose from (owner's call: choosing is the default): mutual friends' ghosts first, then players
  // with a record near mine. Offline / too few ghosts: NPC stand-ins fill the list (labelled).
  const find = async () => {
    if (teamErr) return;
    setBusy(true);
    sfx('select');
    let found: GhostOpp[] = [];
    let reason = '';
    if (online) {
      try {
        const r = await api.ghostList();
        found = r.ghosts.map(g => ghostFromServer(g)).filter((g): g is GhostOpp => !!g);
        if (!found.length) reason = r.ghosts.length ? '규칙에 맞는 고스트가 없어서' : '아직 등록된 다른 플레이어의 고스트가 없어서';
      } catch { reason = '서버에 연결할 수 없어서'; }
    } else reason = '오프라인이라서';
    const seed = Math.floor(Math.random() * 2 ** 30);
    for (let i = 0; found.length < 3; i++) found.push(npcGhost(seed + i));
    setList(found);
    setWhy(reason ? `${reason} NPC 트레이너가 대신 상대해 줘요.` : '');
    setBusy(false);
  };
  const pick = (o: GhostOpp) => { sfx('select'); setOpp(o); setLead(0); };
  const anyone = () => { if (list?.length) pick(list[Math.floor(Math.random() * list.length)]!); };
  const challenge = () => {
    if (!opp || teamErr) return;
    const mine = [...team];
    mine.unshift(...mine.splice(lead, 1));
    updateSlot(s => { s.ghostBattle = startGhost(opp, mine); });
    sfx('confirm');
    setOpp(null);
    setList(null);
    onFight();
  };

  return (
    <div className="col ghost-screen" style={{ gap: 12, maxWidth: 860, width: '100%', alignSelf: 'center' }}>
      <div className="spread" style={{ flexWrap: 'nowrap', gap: 8 }}>
        <h1 style={{ minWidth: 0, fontSize: 'clamp(20px, 5.4vw, 28px)' }}>고스트 배틀</h1>
        <div className="row" style={{ flexWrap: 'nowrap', flexShrink: 0 }}>
          <BgmButton />
          <button className="btn" data-esc onClick={() => (opp ? setOpp(null) : list ? setList(null) : editing && g.uids?.length ? setEditing(false) : go('lobby'))}><Kbd k="Esc" />돌아가기</button>
        </div>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>다른 플레이어가 등록해 둔 팀(고스트)과 6대6 싱글배틀을 해요. 고스트는 AI가 움직여요. 내 고스트 팀도 내가 없는 동안 다른 플레이어와 싸워요.</p>

      {result && (
        <div className="box col" style={{ gap: 4, alignItems: 'center', textAlign: 'center' }}>
          <h2 style={{ margin: 0 }}>{result.won ? '승리!' : '패배...'}</h2>
          <span>{result.won ? `${eul(result.npc ? result.name : `${result.name}의 고스트`)} 이겼어요.` : `${result.npc ? result.name : `${result.name}의 고스트`}에게 졌어요.`}</span>
        </div>
      )}

      {opp ? (
        <Preview opp={opp} team={team} lead={lead} setLead={setLead} onChallenge={challenge} onBack={() => setOpp(null)} />
      ) : list ? (
        <OppList list={list} why={why} busy={busy} onPick={pick} onAnyone={anyone} onRefresh={() => void find()} />
      ) : (
        <>
          <div className="grid ghost-stats" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            <div className="box col" style={{ gap: 4 }}>
              <b>나의 도전 기록</b>
              <span className="num">{g.wins ?? 0}승 {g.losses ?? 0}패{g.streak ? ` · ${g.streak}연승 중` : ''}</span>
              <span className="muted" style={{ fontSize: 12 }}>고스트 배틀은 TP 보상 없이 기록과 업적만 남아요. 도전은 얼마든지 할 수 있어요.</span>
            </div>
            <div className="box col" style={{ gap: 4 }}>
              <b>내 고스트의 전적</b>
              {!online ? <span className="muted" style={{ fontSize: 12 }}>로그인하면 내 고스트가 서버에 올라가고, 다른 플레이어와 싸운 기록을 볼 수 있어요.</span>
                : record === null ? <span className="muted" style={{ fontSize: 12 }}>불러오는 중...</span>
                : record === 'error' ? <span className="muted" style={{ fontSize: 12 }}>서버에서 기록을 불러오지 못했어요.</span>
                : record === 'none' ? <span className="muted" style={{ fontSize: 12 }}>아직 서버에 고스트가 없어요. 팀을 등록하면 올라가요.</span>
                : (
                  <>
                    <span className="num">{record.wins}승 {record.losses}패 <span className="muted" style={{ fontSize: 12 }}>(도전자를 막아 낸 횟수 / 진 횟수)</span></span>
                    {record.recent.length ? (
                      <div className="col" style={{ gap: 2, fontSize: 12 }}>
                        {record.recent.slice(0, 5).map((r, i) => (
                          <span key={i} className="row" style={{ gap: 6 }}><span className="chip" style={{ color: r.won ? 'var(--good)' : 'var(--bad)' }}>{r.won ? '승' : '패'}</span>{r.name} <span className="muted">{when(r.at)}</span></span>
                        ))}
                      </div>
                    ) : <span className="muted" style={{ fontSize: 12 }}>아직 도전해 온 플레이어가 없어요.</span>}
                  </>
                )}
            </div>
          </div>

          {editing ? (
            <Editor initial={g.uids ?? []} box={box} onCancel={g.uids?.length ? () => setEditing(false) : undefined} onSave={uids => {
              updateSlot(s => { (s.meta.ghost ??= {}).uids = uids; });
              setEditing(false);
              toast('고스트 팀을 등록했어요.');
              const t = myGhostTeam(currentSlot().meta);
              if (online) void upload(t).then(() => api.ghost()).then(r => setRecord(r.ghost ?? 'none'), () => toast('서버에 올리지 못했어요. 다음에 열 때 다시 올려요.'));
            }} />
          ) : (
            <div className="box col" style={{ gap: 8 }}>
              <div className="spread">
                <b>내 고스트 팀 ({team.length}/{GHOST_MAX})</b>
                <button className="btn small" onClick={() => setEditing(true)}>팀 편집</button>
              </div>
              <div className="row ghost-team" style={{ gap: 6 }}>
                {team.map(m => <div key={m.uid} className="col" style={{ alignItems: 'center', gap: 0, width: 64 }}><Sprite species={m.species} size={48} shiny={m.shiny} /><span style={{ fontSize: 11, textAlign: 'center' }}>{m.nickname ?? koSpecies(m.species)}</span></div>)}
              </div>
              {teamErr && <span style={{ color: 'var(--bad)', fontSize: 12 }}>{teamErr}</span>}
              <span className="muted" style={{ fontSize: 12 }}>이 팀으로 도전하고, 같은 팀이 고스트가 되어 다른 플레이어를 상대해요. 박스에서 훈련한 내용은 다음에 열 때 자동으로 다시 올라가요.</span>
              <button className="btn primary" disabled={!!teamErr || busy} onClick={() => void find()}>{busy ? '불러오는 중...' : '상대 고르기'}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const when = (at: number) => {
  const d = Math.floor((Date.now() - at) / 60000);
  return d < 60 ? `${Math.max(1, d)}분 전` : d < 1440 ? `${Math.floor(d / 60)}시간 전` : `${Math.floor(d / 1440)}일 전`;
};

/** Choose the ghost team: 1-6 box Pokemon (scout trials can't be registered). */
function Editor({ initial, box, onSave, onCancel }: { initial: string[]; box: Mon[]; onSave: (uids: string[]) => void; onCancel?: () => void }) {
  const usable = box.filter(m => m.trialDay === undefined);
  const [picked, setPicked] = useState<string[]>(initial.filter(u => usable.some(m => m.uid === u)));
  const mons = picked.map(u => usable.find(m => m.uid === u)!).filter(Boolean);
  const err = mons.length ? ghostProblem(mons) : null;
  return (
    <div className="box col" style={{ gap: 8 }}>
      <div className="spread"><b>고스트 팀 고르기 ({picked.length}/{GHOST_MAX})</b>{onCancel && <button className="btn small" onClick={onCancel}>취소</button>}</div>
      <span className="muted" style={{ fontSize: 12 }}>1~6마리. 레벨 50으로 맞춰져요. 초전설·환상은 한 마리까지, 600족·준전설·희귀 포켓몬은 합쳐서 한 마리까지, 같은 포켓몬과 같은 도구는 겹칠 수 없어요. 먼저 고른 포켓몬이 고스트의 선두예요.</span>
      <TeamPresets picked={picked} size={GHOST_MAX} onLoad={u => setPicked(u.filter(x => usable.some(m => m.uid === x)))} allow={m => m.trialDay === undefined && legendOk(m.species, 'one')} />
      {!usable.length && <p className="muted">포켓몬 박스가 비어 있어요. 타워 로비의 스카우트에서 포켓몬을 데려오세요.</p>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
        {usable.map(m => {
          const i = picked.indexOf(m.uid);
          return <MonCard key={m.uid} m={m} on={i >= 0} note={i === 0 ? '선두' : i > 0 ? `${i + 1}번` : undefined} onClick={() => { sfx('select'); setPicked(i >= 0 ? picked.filter(u => u !== m.uid) : picked.length < GHOST_MAX ? [...picked, m.uid] : picked); }} />;
        })}
      </div>
      <TeamTypeChart mons={mons} />
      {err && <span style={{ color: 'var(--bad)', fontSize: 12 }}>{err}</span>}
      <button className="btn primary" disabled={!mons.length || !!err} onClick={() => onSave(picked)}>이 팀으로 등록</button>
    </div>
  );
}

/** The opponent's whole team before the battle (like a team preview), and my lead. */
function Preview({ opp, team, lead, setLead, onChallenge, onBack }: { opp: GhostOpp; team: Mon[]; lead: number; setLead: (i: number) => void; onChallenge: () => void; onBack: () => void }) {
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="box col" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
          <div style={{ flexShrink: 0 }}>{opp.npc || !opp.avatar ? <TrainerSprite sprite={ghostSprite(opp)} size={64} still /> : <AvatarImage avatar={opp.avatar} size={64} />}</div>
          <div className="col" style={{ gap: 2, minWidth: 0 }}>
            <b style={{ fontSize: 16 }}>{opp.npc ? `${opp.npc.title} ${opp.name}` : opp.name}{' '}<span className="chip" style={{ fontSize: 11 }}>{opp.npc ? 'NPC 연습 상대' : opp.friend ? '친구의 고스트' : '고스트'}</span></b>
            {!opp.npc && <span className="muted" style={{ fontSize: 12 }}>이 고스트의 전적 {opp.wins ?? 0}승 {opp.losses ?? 0}패</span>}
          </div>
        </div>
        <div className="grid ghost-foes" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {opp.team.map((m, i) => <MonCard key={m.uid + i} m={m} />)}
        </div>
      </div>
      <div className="box col" style={{ gap: 8 }}>
        <div className="spread"><b>내 팀 · 선두 고르기</b><span className="muted" style={{ fontSize: 12 }}>누른 포켓몬이 먼저 나가요.</span></div>
        <div className="row" style={{ gap: 6, alignItems: 'stretch' }}>
          {team.map((m, i) => (
            <button key={m.uid} className={'card' + (lead === i ? ' sel' : '')} aria-pressed={lead === i} style={{ alignItems: 'center', justifyContent: 'flex-start', color: 'var(--ink)', width: 84, gap: 0 }} onClick={() => { sfx('select'); setLead(i); }}>
              <Sprite species={m.species} size={48} shiny={m.shiny} />
              <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}</span>
              <div className="row" style={{ gap: 2, justifyContent: 'center' }}>{species(m.species).types.map(t => <TypeBadge key={t} type={t} />)}</div>
              {lead === i && <span style={{ fontSize: 10, color: 'var(--bad)' }}>선두</span>}
            </button>
          ))}
        </div>
        <div className="row">
          <button className="btn primary" onClick={onChallenge}>도전</button>
          <button className="btn" onClick={onBack}>다른 상대 고르기</button>
        </div>
      </div>
    </div>
  );
}

/** The opponents to choose from: name, lead Pokemon, the whole team at a glance and the ghost's record. */
function OppList({ list, why, busy, onPick, onAnyone, onRefresh }: { list: GhostOpp[]; why: string; busy: boolean; onPick: (o: GhostOpp) => void; onAnyone: () => void; onRefresh: () => void }) {
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="spread">
        <b>상대 고르기</b>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn small" disabled={busy} onClick={onRefresh}>{busy ? '불러오는 중...' : '새로 불러오기'}</button>
          <button className="btn small" onClick={onAnyone}>아무나</button>
        </div>
      </div>
      {why && <span style={{ fontSize: 12, color: 'var(--gold)' }}>{why}</span>}
      <div className="col ghost-list" style={{ gap: 6 }}>
        {list.map((o, i) => (
          <button key={(o.id ?? 'npc') + ':' + i} className="card ghost-opp" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, color: 'var(--ink)', textAlign: 'left', justifyContent: 'flex-start' }} onClick={() => onPick(o)}>
            <div style={{ flexShrink: 0 }}>{o.npc || !o.avatar ? <TrainerSprite sprite={ghostSprite(o)} size={48} still /> : <AvatarImage avatar={o.avatar} size={48} />}</div>
            <div className="col" style={{ gap: 2, minWidth: 0, flex: 1 }}>
              <span className="row" style={{ gap: 6 }}>
                <b>{o.npc ? `${o.npc.title} ${o.name}` : o.name}</b>
                <span className="chip" style={{ fontSize: 11 }}>{o.npc ? 'NPC 연습 상대' : o.friend ? '친구' : '고스트'}</span>
                {!o.npc && <span className="muted num" style={{ fontSize: 12 }}>{o.wins ?? 0}승 {o.losses ?? 0}패</span>}
              </span>
              <span className="muted" style={{ fontSize: 12 }}>선두 {o.team[0] ? (o.team[0].nickname ?? koSpecies(o.team[0].species)) : '-'} · {o.team.length}마리</span>
              <div className="row" style={{ gap: 2, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
                {o.team.map((m, j) => <Sprite key={m.uid + j} species={m.species} size={32} shiny={m.shiny} />)}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function GhostFight({ st, onEnd }: { st: GhostBattle; onEnd: (o: ControllerOutcome) => void }) {
  const done = useRef(false);
  const feed = useMemo(() => {
    music(battleTrack({ kind: 'trainer', region: 'hoenn', stage: 9, sprite: ghostSprite(st.opp) }));
    const { cfg } = ghostBattle(st);
    const ctl = new BattleController(cfg);
    ctl.on((side, evs) => {
      if (side !== 'p1') return;
      // The end is saved at once: a reload during the end animations gives the result, never the last turn again.
      const end = evs.find(e => e.t === 'end');
      if (end && end.t === 'end') {
        updateSlot(x => { if (x.ghostBattle) { x.ghostBattle.save = undefined; x.ghostBattle.ended = { o: end.outcome, after: [] }; } });
        return;
      }
      if (ctl.done || !evs.some(e => e.t === 'request' && e.req)) return;
      const snap: ControllerSave = ctl.snapshot();
      updateSlot(x => { if (x.ghostBattle) x.ghostBattle.save = snap; });
    });
    return localFeed(ctl, 'p1', 'battle', undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <BattleView feed={feed} onEnd={o => { if (done.current) return; done.current = true; onEnd(o); }} />;
}
