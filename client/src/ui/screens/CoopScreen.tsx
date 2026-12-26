import { QtyGo, canBuy } from '../components/QtyInput';
import { eul } from '../../game/battle/josa';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMulti, getMulti } from '../multi/store';
import { ownParty, ownBox, type CoopIntent, type CoopState } from '../multi/coop';
import type { Feed } from './BattleView';
import { BattleView } from './BattleView';
import type { FeedEvent, SideRequest, ControllerOutcome } from '../../game/battle/controller';
import type { Mon, Run } from '../../game/types';
import type { GrowthEvent } from '../../game/mon';
import { getRoom } from '../../net/room';
import { MapView, MapLegend } from './MapView';
import { PartyStrip } from '../components/PartyStrip';
import { REGIONS } from '../../game/regions';
import { BIOMES } from '../../game/biomes';
import { NODE_LABEL } from '../../game/map';
import { koSpecies } from '../../game/dex';
import { itemName, itemDesc, shopPrice, sellPrice, itemDef } from '../../game/items';
import { eventDef, choiceLabel } from '../../game/events';
import { runEndRewards, registerDex, battlePay } from '../../game/run';
import { toOutcome } from './RunScreen';
import { FloorBanner, StageClearBanner } from '../components/ClimbBanner';
import { checkAchievements } from '../../game/meta';
import { Sprite } from '../components/Sprite';
import { ItemIcon, Modal, won } from '../components/bits';
import { PartyPanel } from '../components/Party';
import { BagPanel } from '../components/Bag';
import { GrowthQueue } from '../components/Growth';
import { SettingsPanel } from './Settings';
import { updateSlot } from '../save';
import { go, toast } from '../store';
import { coop } from '../handoff';
import { sfx, music, battleTrack, biomeTrack, jingle } from '../audio';
import * as A from '../../game/augments/run';
import { AugBar, AugPick } from '../components/Augments';
import { CenterBonusPanel } from '../components/CenterBonus';
import { recordAugments } from '../../game/augments/defs';

// the host and the growth-prompt sink live in ui/handoff.ts (so multi/lobby.ts can reach them without this screen)
export { setCoopHost, getCoopHost } from '../handoff';

/** Short banners over the climb, as in the solo climb: the floor sign when the party moves up, the stage clear band. */
type CoopFx =
  | { k: 'floor'; floor: number; stage: number; biome: string; what: string }
  | { k: 'clear'; stage: number; place: string; boss: string; sprite?: string; next: number | null };

export function CoopScreen() {
  const st = useMulti(s => s.coop);
  const room = getRoom();
  const me = room?.me ?? '';
  // The host moves the run on the moment a battle ends: the battle screen stays until it has played out here (the last
  // lines, the victory summary), then the next view shows. Given up after a minute (a screen that missed its end).
  const battleSt = useRef<CoopState | null>(null);
  const growthCopy = useRef<{ of: GrowthEvent[]; mons: Mon[] } | null>(null);
  if (st?.view.k === 'battle') battleSt.current = st;
  const [battleDone, setBattleDone] = useState<string | null>(null);
  const heldId = battleSt.current ? (battleSt.current.view as Extract<CoopState['view'], { k: 'battle' }>).id : null;
  const held = heldId && heldId !== battleDone && st?.view.k !== 'battle' ? battleSt.current : null;
  useEffect(() => {
    if (!held || !heldId) return;
    const t = setTimeout(() => setBattleDone(heldId), 60_000);
    return () => clearTimeout(t);
  }, [heldId, !!held]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fx, setFx] = useState<CoopFx | null>(null);
  const seenPos = useRef<string | null | undefined>(undefined);
  const seenView = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!st) return;
    const pos = st.run.pos ?? null;
    // The first state seen (joining, a reload) shows no sign: only moving up does.
    if (seenPos.current !== undefined && pos && pos !== seenPos.current) {
      const n = st.run.map.nodes[pos];
      if (n) setFx({ k: 'floor', floor: n.row + 1, stage: st.run.stage, biome: n.biome, what: n.mid ? '중간 보스' : n.type === 'battle' ? (n.trainer ? '트레이너 전투' : '야생 포켓몬') : NODE_LABEL[n.type] });
    }
    seenPos.current = pos;
    // A stage boss beaten: the clear band (the last stage's before the end screen).
    const v = st.view;
    const clear = v.k === 'stageclear' || (v.k === 'end' && st.run.status === 'won');
    const viewKey = v.k === 'stageclear' ? `clear:${st.run.stage}` : v.k === 'end' ? `end:${st.run.status}` : v.k;
    if (seenView.current !== undefined && clear && viewKey !== seenView.current) {
      const last = battleSt.current?.view.k === 'battle' ? battleSt.current.view.battle.trainer : undefined;
      const stage = v.k === 'stageclear' ? st.run.stage - 1 : st.run.stage;
      setFx({ k: 'clear', stage, place: `${REGIONS[st.run.region].name} 지방`, boss: v.k === 'stageclear' ? String(v.name) : stage === 9 ? '사천왕' : last?.name ?? '', sprite: last?.sprite, next: v.k === 'stageclear' ? st.run.stage : null });
    }
    seenView.current = viewKey;
  }, [st?.version]); // eslint-disable-line react-hooks/exhaustive-deps
  const [modal, setModal] = useState<'party' | 'bag' | 'settings' | null>(null);
  const [growth, setGrowth] = useState<GrowthEvent[] | null>(null);
  const [edit, setEdit] = useState<{ party: Mon[]; box: Mon[] } | null>(null);
  const seenVersion = useRef(0);
  const resync = useRef<number | null>(null); // version at which the host has applied an item use
  const members = useMulti(s => s.members);
  const connected = useMulti(s => s.connected);
  // Bumped after a reconnect so the battle screen re-syncs from the host.
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    let wasDown = false;
    const off = room?.onStatus(c => {
      if (!c) wasDown = true;
      else if (wasDown) {
        wasDown = false;
        if (!coop.host) room.send({ t: 'coop-hello' });
        setEpoch(e => e + 1);
      }
    });
    return () => {
      off?.();
    };
  }, [room]);

  // Wire growth prompts (host gets them locally, guest by message).
  useEffect(() => {
    coop.sink = evs => setGrowth(g => [...(g ?? []), ...evs]);
    if (coop.host) coop.host.onGrowth = evs => coop.sink?.(evs);
    const off = room?.on(m => {
      if (m.data.t === 'coop-growth') setGrowth(g => [...(g ?? []), ...(m.data.events as GrowthEvent[])]);
    });
    if (!coop.host) room?.send({ t: 'coop-hello' });
    return () => {
      off?.();
      coop.sink = null;
    };
  }, [room]);

  // Record own Pokemon in the dex.
  useEffect(() => {
    if (!st || st.version === seenVersion.current) return;
    seenVersion.current = st.version;
    if (resync.current !== null && st.version >= resync.current) {
      // An item used from the party screen: refresh the editable copy from the host's state.
      resync.current = null;
      setEdit(e => (e ? { party: structuredClone(ownParty(st.run, me)), box: structuredClone(ownBox(st.run, me)) } : e));
      if (st.notice) toast(st.notice);
    }
    const mine = ownParty(st.run, me);
    updateSlot(s => {
      for (const m of mine) registerDex(s.meta, m.species, true, m.shiny);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st?.version]);

  const heldView = held?.view.k === 'battle' ? held.view : null;
  const coopTrack = !st ? '' : heldView ? battleTrack({ kind: heldView.battle.kind, region: st.run.region, stage: held!.run.stage, sprite: heldView.battle.trainer?.sprite })
    : st.view.k === 'battle' ? battleTrack({ kind: st.view.battle.kind, region: st.run.region, stage: st.run.stage, sprite: st.view.battle.trainer?.sprite })
    : st.view.k === 'node' && (st.view.content.type === 'center' || st.view.content.type === 'shop') ? 'town'
    : biomeTrack(st.run.pos ? st.run.map.nodes[st.run.pos].biome : 'plains');
  useEffect(() => {
    if (coopTrack) music(coopTrack);
  }, [coopTrack]);
  if (!st || !room) return <div className="box"><p>방장의 게임 정보를 기다리는 중...</p><button className="btn" data-esc onClick={() => go('multi')}>대기실로</button></div>;

  const send = (intent: CoopIntent) => {
    sfx('select');
    if (coop.host) coop.host.apply(me, intent);
    else room.send({ t: 'coop-intent', intent });
  };
  const run = st.run;
  const region = REGIONS[run.region];
  const node = run.pos ? run.map.nodes[run.pos] : null;
  const biome = node?.biome ?? 'plains';
  const partner = st.players.find(p => p !== me) ?? '';

  function openParty() {
    setEdit({ party: structuredClone(ownParty(run, me)), box: structuredClone(ownBox(run, me)) });
    setModal('party');
  }
  const virtualRun: Run | null = edit ? { ...run, party: edit.party, box: edit.box, bag: { ...run.bag } } : null;

  let body: React.ReactNode = null;
  const v = st.view;
  const bossSprite = run.stage === 9 ? region.elite4[0].sprite : run.stage === 10 ? region.champion.sprite : region.leaders[run.leaderOrder[run.stage - 1]].sprite;
  const banner = fx && (fx.k === 'floor'
    ? <FloorBanner key="floor" floor={fx.floor} stage={fx.stage} place={BIOMES[fx.biome]?.name ?? ''} what={fx.what} biome={fx.biome} onDone={() => setFx(null)} />
    : <StageClearBanner key="clear" stage={fx.stage} place={fx.place} boss={fx.boss} bossSprite={fx.sprite} party={ownParty(run, me)} next={fx.next} onDone={() => setFx(null)} />);
  if (held) {
    body = <CoopBattle key={heldId + ':' + epoch} st={held} me={me} biome={biome} onEnd={() => setBattleDone(heldId)} />;
  } else if (fx?.k === 'floor') {
    // As in the solo climb, the map stays while the floor sign drops in; the node (or the battle: the host waits for this
    // screen to listen) opens after it.
    body = <MapView run={run} onPick={() => undefined} disabled bossSprite={bossSprite} />;
  } else if (fx?.k === 'clear') {
    body = null; // the band first, then the stage clear screen
  } else if (growth?.length) {
    // The guest's copy is made once per batch of prompts: a re-render (the host publishing) must not drop what was learned.
    if (growthCopy.current?.of !== growth) growthCopy.current = { of: growth, mons: structuredClone(ownParty(run, me)) };
    const mons = coop.host ? coop.host.state.run.party : growthCopy.current.mons;
    body = (
      <GrowthQueue key={growth.length} events={growth} mons={mons} onDone={() => {
        setGrowth(null);
        if (coop.host) coop.host.publish();
        else send({ k: 'set-own', party: mons.filter(m => m.owner === me), box: ownBox(run, me) });
      }} />
    );
  } else if (v.k === 'map' && A.augMode(run) && A.pendingPick(run, me)) {
    body = <AugPick offers={A.pendingPick(run, me)!} canReroll={i => A.canReroll(run, me, i)} extra={run.aug!.rerolls[me] ?? 0} onPick={k => { send({ k: 'aug-pick', key: k }); updateSlot(s => recordAugments(s.meta, [k], 'picked')); }} onReroll={i => send({ k: 'aug-reroll', slot: i })} onSkip={() => send({ k: 'aug-pick', key: null })} />;
  } else if (v.k === 'map' && A.augMode(run) && st.players.some(p => A.pendingPick(run, p))) {
    body = <div className="box"><p>{partner}님이 증강을 고르는 중이에요...</p></div>;
  } else if (v.k === 'map') {
    const myVote = st.votes[me];
    body = (
      <div className="col">
        <div className="spread">
          <h2>스테이지 {run.stage} · 다음 길을 투표하세요</h2>
          <MapLegend />
        </div>
        <div className="row" style={{ fontSize: 12 }}>
          {st.players.map(p => <span key={p} className="chip">{p}: {st.votes[p] ? `${run.map.nodes[st.votes[p]].row + 1}층 ${NODE_LABEL[run.map.nodes[st.votes[p]].type]}` : '고르는 중'}</span>)}
          {st.notice && <span className="chip" style={{ color: 'var(--gold)' }}>{st.notice}</span>}
        </div>
        <MapView run={run} onPick={id => send({ k: 'vote', node: id })} disabled={!!myVote} bossSprite={bossSprite} />
      </div>
    );
  } else if (v.k === 'battle') {
    body = <CoopBattle key={v.id + ':' + epoch} st={st} me={me} biome={biome} onEnd={() => setBattleDone(v.id)} />;
  } else if (v.k === 'rewards') {
    const picked = st.picks[me] !== undefined;
    body = (
      <div className="box col" style={{ gap: 12 }}>
        {v.money > 0 && <p>상금으로 {won(v.money)}을 받았다!</p>}
        <h3>{picked ? `${partner}의 선택을 기다리는 중...` : '보상을 하나 고르세요 (각자 하나씩)'}</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
          {v.items.map(k => (
            <button key={k} data-tip={itemDesc(k)} className={'card tip' + (st.picks[me] === k ? ' sel' : '')} disabled={picked} onClick={() => send({ k: 'pick', key: k })}>
              <div className="row"><ItemIcon id={k} size={32} /><b style={{ fontSize: 13 }}>{itemName(k)}</b></div>
              <span className="muted" style={{ fontSize: 11 }}>{itemDesc(k)}</span>
              {Object.entries(st.picks).filter(([, x]) => x === k).map(([p]) => <span key={p} className="chip">{p}</span>)}
            </button>
          ))}
        </div>
        {!picked && <button className="btn dark" onClick={() => send({ k: 'pick', key: null })}>{v.items.length ? '받지 않는다' : '계속'}</button>}
      </div>
    );
  } else if (v.k === 'result') {
    body = <div className="box col" style={{ gap: 12 }}><p>{v.text}</p>{st.notice && <p className="muted">{st.notice}</p>}<button className="btn primary" onClick={() => send({ k: 'continue' })}>계속</button></div>;
  } else if (v.k === 'stageclear') {
    body = (
      <div className="box col" style={{ alignItems: 'center', textAlign: 'center', gap: 14, paddingBlock: 30 }}>
        <h1 style={{ color: '#b0501c' }}>스테이지 클리어!</h1>
        <p>{eul(String(v.name))} 쓰러뜨렸다! 파티가 모두 회복되었다.</p>
        <p className="muted" style={{ fontSize: 12 }}>다음 스테이지 전에 순서, 박스, 지닌 도구, 기술을 정리할 수 있어요.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={openParty}>다음 스테이지 준비 (파티 정리)</button>
          <button className="btn primary" onClick={() => send({ k: 'continue' })}>계속 오르기</button>
        </div>
      </div>
    );
  } else if (v.k === 'end') {
    body = <CoopEnd st={st} />;
  } else if (v.k === 'node') {
    const c = v.content;
    const readyRow = (
      <div className="row">
        <button className="btn dark" disabled={!!st.ready[me]} onClick={() => send({ k: 'ready' })}>{st.ready[me] ? `${partner} 기다리는 중...` : '떠난다'}</button>
        {st.players.map(p => <span key={p} className="chip">{p} {st.ready[p] ? '준비 완료' : ''}</span>)}
      </div>
    );
    if (c.type === 'center') {
      body = (
        <div className="box col" style={{ gap: 12 }}>
          <h2>포켓몬센터</h2>
          <p>포켓몬을 회복시켜 드릴게요. (파티 화면에서 기술을 떠올릴 수 있어요)</p>
          <div className="row"><button className="btn primary" onClick={() => { send({ k: 'heal' }); jingle('bw/heal', true); }}>모두 회복한다</button><button className="btn" onClick={openParty}>파티 정리</button></div>
          <CenterBonusPanel mons={ownParty(run, me)} used={c.bonus?.[me]} onLevel={uid => send({ k: 'center-bonus', kind: 'level', mon: uid })} onEgg={(uid, mv, rep) => send({ k: 'center-bonus', kind: 'egg', mon: uid, move: mv, replace: rep })} />
          {readyRow}
        </div>
      );
    } else if (c.type === 'shop') {
      body = (
        <div className="box col" style={{ gap: 10 }}>
          <div className="spread"><h2>프렌들리숍</h2><span className="chip" style={{ color: '#fff' }}>공동 자금 {won(run.money)}</span></div>
          {c.stock.map(k => {
            const onSale = (c.sale ?? []).includes(k);
            const price = Math.round(shopPrice(k, run.options.ascension) * (onSale ? 0.5 : 1));
            return (
              <div key={k} className="row tip" data-tip={itemDesc(k)} style={{ flexWrap: 'nowrap' }}>
                <ItemIcon id={k} />
                <div className="col grow" style={{ gap: 0 }}><span style={{ fontSize: 13 }}>{itemName(k)}{run.bag[k] ? ` (보유 ${run.bag[k]})` : ''}</span><span className="muted" style={{ fontSize: 11 }}>{itemDesc(k)}</span></div>
                <span className="num" style={{ fontSize: 12 }}>{onSale && <span className="chip warn" style={{ fontSize: 10, marginRight: 4 }}>반값</span>}{won(price)}</span>
                <QtyGo primary max={canBuy(run.money, price, 99)} disabled={run.money < price} label={n => (n > 1 ? `${won(price * n)} 사기` : '사기')} onGo={n => send({ k: 'buy', key: k, n })} />
              </div>
            );
          })}
          <details><summary style={{ cursor: 'pointer', fontSize: 13 }}>팔기</summary>
            {Object.keys(run.bag).map(k => (
              <div key={k} className="row tip" data-tip={itemDesc(k)} style={{ flexWrap: 'nowrap', marginTop: 4 }}>
                <ItemIcon id={k} /><span className="grow" style={{ fontSize: 13 }}>{itemName(k)} ×{run.bag[k]}</span>
                <span className="num" style={{ fontSize: 12 }}>{won(sellPrice(k))}</span>
                <QtyGo max={itemDef(k).kind === 'key' ? 1 : run.bag[k]!} disabled={itemDef(k).kind === 'key'} label={n => (n > 1 ? `${won(sellPrice(k) * n)} 팔기` : '팔기')} onGo={n => send({ k: 'sell', key: k, n })} />
              </div>
            ))}
          </details>
          {readyRow}
        </div>
      );
    } else if (c.type === 'trade') {
      body = (
        <div className="box col" style={{ gap: 12 }}>
          <h2>미라클교환</h2>
          <p>자기 포켓몬 한 마리를 보내면 무작위 포켓몬이 온다. (각자 한 번)</p>
          {st.notice && <p className="muted">{st.notice}</p>}
          {!st.ready[me] && (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
              {ownParty(run, me).map(m => (
                <button key={m.uid} className="card" onClick={() => send({ k: 'trade', mon: m.uid })}>
                  <Sprite species={m.species} size={56} shiny={m.shiny} /><span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(m.species)} Lv.{m.level}</span>
                </button>
              ))}
            </div>
          )}
          {readyRow}
        </div>
      );
    } else if (c.type === 'event') {
      const ev = eventDef(c.event);
      body = <CoopEvent key={c.event} st={st} me={me} evId={c.event} intro={c.intro} send={send} title={ev.title} />;
    }
  }

  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="topbar run">
        <div className="chips">
          <span className="chip">협동 · {region.name}</span>
          <span className="chip">스테이지 {run.stage}/10</span>
          <span className="chip">{node ? `${node.row + 1}층` : '입구'} · {BIOMES[biome]?.name}</span>
          <span className="chip" style={{ color: 'var(--gold)' }}>{won(run.money)}</span>
          {!connected && <span className="chip" style={{ color: 'var(--bad)' }}>연결 끊김, 재접속 중...</span>}
          {connected && partner && !members.includes(partner) && <span className="chip" style={{ color: 'var(--bad)' }}>{partner} 연결 끊김{st.away?.includes(partner) ? ' · 혼자 진행 중' : ', 돌아오기를 기다리는 중'}</span>}
          {connected && partner && !members.includes(partner) && !st.away?.includes(partner) && <button className="btn small" onClick={() => { if (confirm(`${partner}의 선택을 기다리지 않고 혼자 계속할까요? 돌아오면 다시 함께 정해요.`)) send({ k: 'solo', away: partner }); }}>혼자 계속</button>}
        </div>
        {st.players.map(p => <PartyStrip key={p} mons={ownParty(run, p)} label={p} />)}
        {run.aug && st.players.map(p => <AugBar key={'a' + p} keys={run.aug!.owned[p] ?? []} label={`${p} 증강`} />)}
        <div className="actions">
          <button className="btn small" disabled={v.k === 'battle'} onClick={openParty}>내 포켓몬</button>
          <button className="btn small" disabled={v.k === 'battle'} onClick={() => { openParty(); setModal('bag'); }}>가방</button>
          <button className="btn small dark" onClick={() => setModal('settings')}>설정</button>
        </div>
      </div>
      {body}
      {!held && banner}
      {modal === 'party' && virtualRun && (
        <Modal title="내 포켓몬" onClose={() => { send({ k: 'set-own', party: edit!.party, box: edit!.box }); setModal(null); setEdit(null); }}>
          <PartyPanel run={virtualRun} onChange={() => setEdit({ party: [...virtualRun.party], box: [...virtualRun.box] })} allowRelearn={v.k === 'node' && v.content.type === 'center'}
            onUseItem={(key, mon, mode, extra) => {
              // Save pending edits first, let the host apply the item, then reload our copy from the host.
              send({ k: 'set-own', party: edit!.party, box: edit!.box });
              send({ k: 'use', key, mon, extra, mode });
              resync.current = (st?.version ?? 0) + 2;
            }} />
        </Modal>
      )}
      {modal === 'bag' && virtualRun && (
        <Modal title="가방 (공용)" onClose={() => { setModal(null); setEdit(null); }}>
          <BagPanel run={virtualRun} onChange={() => undefined} onGrowth={() => undefined} remote={(key, mon, extra) => send({ k: 'use', key, mon, extra })} />
        </Modal>
      )}
      {modal === 'settings' && <Modal title="설정" onClose={() => setModal(null)}><SettingsPanel /></Modal>}
    </div>
  );
}

function CoopEvent({ st, me, evId, intro, send, title }: { st: CoopState; me: string; evId: string; intro?: string; send: (i: CoopIntent) => void; title: string }) {
  const ev = eventDef(evId);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const voted = st.votes[me];
  return (
    <div className="box col" style={{ gap: 12 }}>
      <h2>{title}</h2>
      {intro && <p className="muted">{intro}</p>}
      <p>{ev.text(st.run)}</p>
      <p className="muted" style={{ fontSize: 12 }}>둘 다 고르면 결정돼요. 서로 다르면 무작위로 정해져요.</p>
      <div className="col" style={{ gap: 6 }}>
        {ev.choices.map((c, i) => (
          <button key={i} className={'btn' + (voted?.startsWith(i + ':') ? ' primary' : '')} disabled={!!voted || (c.enabled && !c.enabled(st.run))} onClick={() => (c.pickMon ? setPickFor(i) : send({ k: 'event', choice: i }))}>
            {choiceLabel(c, st.run)} {Object.entries(st.votes).filter(([, x]) => x.startsWith(i + ':')).map(([p]) => `[${p}]`).join(' ')}
          </button>
        ))}
      </div>
      {pickFor !== null && !voted && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
          {ownParty(st.run, me).map(m => (
            <button key={m.uid} className="card" onClick={() => send({ k: 'event', choice: pickFor, mon: m.uid })}>
              <Sprite species={m.species} size={56} shiny={m.shiny} /><span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(m.species)} Lv.{m.level}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CoopBattle({ st, me, biome, onEnd }: { st: CoopState; me: string; biome: string; onEnd: () => void }) {
  const v = st.view as Extract<CoopState['view'], { k: 'battle' }>;
  const room = getRoom()!;
  const feed = useMemo<Feed>(() => {
    const team = st.run.party;
    const enemy = v.battle.wild ? [v.battle.wild, ...(v.battle.wild2 ? [v.battle.wild2] : [])] : v.battle.trainer!.team;
    let owners: Record<number, string> = {};
    const partnerOut = () => !team.some(m => m.owner !== me && m.hp > 0);
    const track = (evs: FeedEvent[]) => {
      for (const e of evs) if (e.t === 'request' && e.req) owners = (e.req as SideRequest).owners ?? owners;
    };
    return {
      side: 'p1',
      controls: slot => owners[slot] === me,
      team,
      foeTeam: enemy,
      wild: !!v.battle.wild,
      foeTrainer: v.battle.trainer ? { name: v.battle.trainer.name, title: v.battle.trainer.title, sprite: v.battle.trainer.sprite, augments: v.battle.trainer.augments } : undefined,
      myAugments: st.run.aug?.owned[me],
      biome,
      bag: st.run.bag,
      canUse: m => m.owner === me || partnerOut(),
      subscribe: cb => {
        if (coop.host) return coop.host.subscribeBattle(evs => { track(evs); cb(evs); });
        let got = false;
        const off = room.on(m => {
          // Catch up on a battle that started (or went on) while we were away.
          if (m.data.t === 'battle-replay' && m.data.id === v.id && !got) {
            got = true;
            const evs = m.data.evs as FeedEvent[];
            track(evs);
            cb(evs);
            return;
          }
          // Live events before the replay are already part of it.
          if (m.data.t === 'battle-ev' && m.data.id === v.id && got) {
            const evs = m.data.evs as FeedEvent[];
            track(evs);
            cb(evs);
          }
        });
        room.send({ t: 'battle-ready', id: v.id });
        return off;
      },
      choose: (slot, action) => {
        if (coop.host) coop.host.battleChoose(me, slot, action);
        else room.send({ t: 'battle-choose', slot, action });
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.id]);
  // The exp and prize the win pays, as the host's afterBattle pays them (victory summary): worked out on this copy of the
  // run as the battle began, with who is down at the end.
  const rewards = (o: ControllerOutcome) => {
    const run = st.run;
    const enemy = v.battle.wild ? [v.battle.wild, ...(v.battle.wild2 ? [v.battle.wild2] : [])] : v.battle.trainer!.team;
    const down = o.defeated.filter(d => d.side === 'p1').map(d => run.party[d.index]?.uid).filter((u): u is string => !!u);
    const pay = battlePay(run, v.battle, toOutcome(o, run.party, enemy), down);
    return { exp: pay.exp || undefined, money: pay.money || undefined };
  };
  return <BattleView feed={feed} rewards={rewards} onEnd={onEnd} />;
}

function CoopEnd({ st }: { st: CoopState }) {
  const once = useRef(false);
  const [bp, setBp] = useState(0);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    updateSlot(s => {
      // Paid once per climb: the end screen can be opened again (back to the room and in again, a reload).
      if ((s.meta.coopPaid ?? []).includes(st.run.id)) return;
      s.meta.coopPaid = [...(s.meta.coopPaid ?? []), st.run.id].slice(-20);
      setBp(runEndRewards(st.run, s.meta));
      checkAchievements(s.meta, st.run);
    });
  }, [st.run]);
  const wonRun = st.run.status === 'won';
  return (
    <div className="box col" style={{ alignItems: 'center', textAlign: 'center', gap: 12 }}>
      <h1>{wonRun ? '함께 탑을 정복했다!' : '등반 종료'}</h1>
      <p>{wonRun ? '두 트레이너가 챔피언이 되었다!' : `스테이지 ${st.run.stage}에서 여정이 끝났다.`}</p>
      {bp > 0 && <b>{(bp).toLocaleString()} TP 획득!</b>}
      <button className="btn primary" onClick={() => { toast('수고했어요!'); go('multi'); }}>대기실로</button>
    </div>
  );
}

export const coopVersion = () => getMulti().coop?.version ?? 0;
