import { QtyGo, canBuy } from '../components/QtyInput';
import { climbBattle } from '../../game/climbBattle';
import { lastStage } from '../../game/run';
import { markOrigin, runPlace } from '../../game/records';
import { applyPassives } from '../../game/passives';
import { currentSlot } from '../store';
import { rerollShop, rerollPrice } from '../../game/run';
import { Hint } from '../components/Hint';
import { useEffect, useRef, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import type { Mon, Run } from '../../game/types';
import { enterNode, resolveNode, afterBattle, addCaught, nextStage, healParty, miracleTrade, registerDex, claimDexRewards, battlePay, type NodeContent, type BattleContent, type BattleOutcome, type AfterBattle, PARTY_MAX, withRng, augmentBattle } from '../../game/run';
import { REGIONS } from '../../game/regions';
import { BIOMES } from '../../game/biomes';
import { koSpecies } from '../../game/dex';
import { itemName, itemDesc, shopPrice, sellPrice, itemDef } from '../../game/items';
import { eventDef, choiceLabel, type EventResult } from '../../game/events';
import { checkAchievements } from '../../game/meta';
import type { GrowthEvent } from '../../game/mon';
import { MapView, MapLegend, type BossPreview } from './MapView';
import { GYM_SIZES } from '../../game/trainers';
import { ascensionDef } from '../../game/meta';
import { PartyStrip } from '../components/PartyStrip';
import { BattleView, localFeed } from './BattleView';
import { BattleController, type ControllerOutcome, type ControllerSave } from '../../game/battle/controller';
import { PartyPanel } from '../components/Party';
import { celebrateShiny } from '../shinyFx';
import { BagPanel } from '../components/Bag';
import { GrowthQueue } from '../components/Growth';
import { Sprite } from '../components/Sprite';
import { Modal, ItemIcon, won } from '../components/bits';
import { SettingsPanel } from './Settings';
import { eul, eun, iga } from '../../game/battle/josa';
import { sfx, music, jingle, battleTrack, biomeTrack } from '../audio';
import { isLegendary } from '../../game/dex';
import { Rival } from './Rival';
import { vsSend, wireVersus } from '../multi/versusClient';
import { FINAL } from '../multi/versus';
import { CenterBonusPanel } from '../components/CenterBonus';
import { PrepScreen } from '../components/Prep';
import { centerLevelUp, centerTeachEgg, type CenterBonus } from '../../game/center';
import * as A from '../../game/augments/run';
import { augment, recordAugments } from '../../game/augments/defs';
import { AugBar, AugPick } from '../components/Augments';
import { boxMax } from '../../game/run';
import { FloorBanner, StageClearBanner } from '../components/ClimbBanner';
import { NODE_LABEL } from '../../game/map';

type View =
  | { k: 'map' }
  | { k: 'node'; content: NodeContent }
  | { k: 'battle'; battle: BattleContent; nodeType: string }
  | { k: 'after'; battle: BattleContent; res: AfterBattle; outcome: BattleOutcome; step: 'growth' | 'catch' | 'rewards' }
  | { k: 'growth'; events: GrowthEvent[]; then: View }
  | { k: 'stageclear'; name: string }
  | { k: 'prep' }
  | { k: 'rival'; stage: number; name: string }
  | { k: 'eventResult'; result: EventResult };

/** Short banners over the climb: the floor sign when moving up, the stage clear band after a boss. */
type ClimbFx =
  | { k: 'floor'; floor: number; stage: number; biome: string; what: string; then: () => void }
  | { k: 'clear'; stage: number; place: string; boss: string; sprite?: string; next: number | null; then: () => void };

export function RunScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [view, setView] = useState<View>(() => initialView(slot?.run));
  const [modal, setModal] = useState<'party' | 'bag' | 'settings' | null>(null);
  const [fx, setFx] = useState<ClimbFx | null>(null);
  const handledBattle = useRef<BattleContent | null>(null);
  const run = slot?.run;
  const trackKey = !run ? '' : view.k === 'battle' ? battleTrack({ kind: view.battle.kind, region: run.region, stage: run.stage, sprite: view.battle.trainer?.sprite, legendary: !!view.battle.wild && isLegendary(view.battle.wild.species), species: view.battle.wild?.species })
    : view.k === 'rival' ? battleTrack({ kind: 'pvp', region: run.region, stage: view.stage, pvp: true })
    : view.k === 'node' ? (view.content.type === 'center' || view.content.type === 'shop' ? 'town' : view.content.type === 'trade' ? 'mystery_encounter_gen_6_gts' : biomeTrack(run.pos ? run.map.nodes[run.pos].biome : 'plains'))
    : view.k === 'after' || view.k === 'growth' || view.k === 'stageclear' ? '' : biomeTrack(run.pos ? run.map.nodes[run.pos].biome : run.map.nodes[run.map.rows[0][0]].biome);
  useEffect(() => {
    music(trackKey); // '' on result screens: the battle music stops
  }, [trackKey]);
  // No climb in this save (it ended or was given up elsewhere, another device's save came in): back to the town,
  // never a blank screen.
  useEffect(() => { if (slot && !run) go('lobby'); }, [slot, run]);
  if (!slot || !run) return null;
  const banner = fx && (fx.k === 'floor'
    ? <FloorBanner key="floor" floor={fx.floor} stage={fx.stage} place={BIOMES[fx.biome]?.name ?? ''} what={fx.what} biome={fx.biome} onDone={() => { setFx(null); fx.then(); }} />
    : <StageClearBanner key="clear" stage={fx.stage} place={fx.place} boss={fx.boss} bossSprite={fx.sprite} party={run.party} next={fx.next} onDone={() => { setFx(null); fx.then(); }} />);
  if (run.status !== 'active') {
    // The last stage's clear band plays before the end screen.
    if (fx?.k === 'clear') return banner;
    setTimeout(() => go('end'), 0);
    return null;
  }
  const commit = () => updateSlot(() => undefined);
  const region = REGIONS[run.region];
  const floor = run.pos ? run.map.nodes[run.pos].row + 1 : 0;
  const biome = run.pos ? run.map.nodes[run.pos].biome : 'plains';

  const versus = run.mode === 'versus';
  function report() {
    if (!versus) return;
    wireVersus();
    vsSend({ t: 'vs-progress', stage: run!.stage, floor: run!.pos ? run!.map.nodes[run!.pos].row + 1 : 0, party: run!.party.map(m => m.species) });
  }
  function pick(id: string) {
    const content = enterNode(run!, id);
    commit();
    report();
    // The floor sign drops in, then the node opens (a reload resumes straight at the node: it is saved as pending).
    const n = run!.map.nodes[id];
    const what = n.mid ? '중간 보스' : n.type === 'battle' ? (n.trainer ? '트레이너 전투' : '야생 포켓몬') : NODE_LABEL[n.type];
    setFx({ k: 'floor', floor: n.row + 1, stage: run!.stage, biome: n.biome, what, then: () => openContent(content, n.type) });
  }
  function openContent(content: NodeContent, nodeType: string) {
    if (content.type === 'battle') {
      seeEnemies(content.battle);
      setView({ k: 'battle', battle: content.battle, nodeType });
    } else setView({ k: 'node', content });
  }
  function seeEnemies(b: BattleContent) {
    updateSlot(s => {
      for (const m of b.wild ? [b.wild] : b.trainer!.team) registerDex(s.meta, m.species, false);
    });
  }
  function finishNode() {
    setView({ k: 'map' });
    resolveNode(run!);
    commit();
  }

  function onBattleEnd(battle: BattleContent, outcome: BattleOutcome) {
    // Ignore a second report of the same battle (e.g. the manual "continue" button).
    if (handledBattle.current === battle) return;
    handledBattle.current = battle;
    if (run!.pending?.data) { delete (run!.pending.data as { save?: ControllerSave }).save; delete (run!.pending.data as { ended?: BattleOutcome }).ended; }
    const res = afterBattle(run!, battle, outcome);
    if (outcome.caught) {
      updateSlot(s => {
        const unlocked = registerDex(s.meta, outcome.caught!.species, true, outcome.caught!.shiny);
        if (unlocked.length) toast(`${iga(koSpecies(unlocked[0]))} 스타팅으로 해금되었다!`);
        const bp = claimDexRewards(s.meta);
        if (bp) toast(`도감 달성 보상으로 ${eul(`${(bp).toLocaleString()} TP`)} 받았다!`);
      });
    }
    commit();
    for (const n of res.augNotes ?? []) toast(n);
    if (!res.gameOver && outcome.won && !outcome.caught && battle.kind !== 'wild') jingle(battle.kind === 'boss' ? (run!.stage >= 10 ? 'bw/victory_champion' : 'bw/victory_gym') : 'bw/victory_trainer');
    if (res.gameOver) {
      if (versus) vsSend({ t: 'vs-out' });
      updateSlot(s => { checkAchievements(s.meta, run); });
      go('end');
      return;
    }
    // Paid now: from here a reload goes on with the steps after the battle (not the battle again, paid twice).
    if (run!.pending) { run!.pending.after = { battle, res, outcome, step: 'growth' }; commit(); }
    setView({ k: 'after', battle, res, outcome, step: 'growth' });
  }
  /** The next step after a battle, saved too. */
  function afterStep(v: Extract<View, { k: 'after' }>, step: 'catch' | 'rewards') {
    if (run!.pending?.after) { run!.pending.after.step = step; commit(); }
    setView({ ...v, step });
  }

  function afterNext(v: Extract<View, { k: 'after' }>) {
    if (v.step === 'growth') return afterStep(v, v.outcome.caught ? 'catch' : 'rewards');
    if (v.step === 'catch') return afterStep(v, 'rewards');
    // Done with rewards: next E4 member, stage clear, or back to map.
    if (v.battle.queue?.length) {
      const nextBattle = { ...v.battle, trainer: v.battle.queue[0], queue: v.battle.queue.slice(1) };
      // A reload now resumes at this opponent, not the first one.
      if (run!.pending) run!.pending = { nodeId: run!.pending.nodeId, kind: run!.pending.kind, data: { type: 'battle', battle: nextBattle } };
      commit();
      seeEnemies(nextBattle);
      setView({ k: 'battle', battle: nextBattle, nodeType: 'boss' });
      return;
    }
    if (v.res.stageClear || (v.battle.kind === 'boss' && v.outcome.won)) {
      const name = v.battle.trainer?.name ?? '';
      if (versus) {
        const pos = run!.pos!;
        resolveNode(run!);
        const rv = { k: 'rival' as const, stage: run!.stage >= 10 ? FINAL : run!.stage, name: run!.stage === 9 ? '사천왕' : name };
        run!.pending = { nodeId: pos, kind: 'boss', data: { type: 'rival', stage: rv.stage, name: rv.name } }; // a reload comes back to the rival battle
        commit();
        setView(rv);
        return;
      }
      stageClear(name, v.battle.trainer?.sprite);
      return;
    }
    finishNode();
  }

  function stageClear(name: string, sprite?: string) {
    {
      const stage = run!.stage;
      const shown = stage === 9 ? '사천왕' : name;
      const place = `${REGIONS[run!.region].name} 지방`;
      resolveNode(run!);
      const more = nextStage(run!);
      // Set before saving: the last stage ends the run, and the band must still play before the end screen.
      setFx({ k: 'clear', stage, place, boss: shown, sprite, next: more ? run!.stage : null, then: more ? () => undefined : () => go('end') });
      updateSlot(s => {
        if (more && A.augMode(run)) withRng(run!, rng => A.startPicks(rng, run!));
        s.meta.bestStage = Math.max(s.meta.bestStage, run!.stage);
        checkAchievements(s.meta, run); // new ones: components/AchieveFx.tsx
      });
      if (!more) return; // the band's end opens the end screen
      setView({ k: 'stageclear', name: shown });
      report();
    }
  }

  const header = (
    <div className="topbar run">
      <div className="chips">
        <span className="chip">{region.name} 지방</span>
        <span className="chip">스테이지 {run.stage}/{lastStage(run)}</span>
        <span className="chip">{floor ? `${floor}층` : '입구'} · {BIOMES[biome]?.name}</span>
        <span className="chip" style={{ color: 'var(--gold)' }}>{won(run.money)}</span>
      </div>
      <PartyStrip mons={run.party} />
      {run.aug && <AugBar keys={run.aug.owned[A.SOLO] ?? []} label="증강" />}
      <div className="actions">
        <button className="btn small" disabled={view.k === 'battle'} onClick={() => setModal('party')}>포켓몬</button>
        <button className="btn small" disabled={view.k === 'battle'} onClick={() => setModal('bag')}>가방</button>
        <button className="btn small dark" onClick={() => setModal('settings')}>설정</button>
        <button className="btn small dark" disabled={view.k === 'battle'} onClick={() => go('lobby')}>로비</button>
      </div>
    </div>
  );

  let body: React.ReactNode = null;
  const offers = view.k === 'map' && A.augMode(run) ? A.pendingPick(run, A.SOLO) : null;
  if (offers) {
    body = <AugPick offers={offers} canReroll={i => A.canReroll(run, A.SOLO, i)} extra={run.aug!.rerolls[A.SOLO] ?? 0} title={run.stage === 1 && !run.pos && !(run.aug!.owned[A.SOLO] ?? []).length ? '첫 증강 선택' : `스테이지 ${run.stage} 증강 선택`}
      onPick={k => { A.chooseAugment(run, A.SOLO, k); updateSlot(s => recordAugments(s.meta, [k], 'picked')); sfx('confirm'); toast(`증강 ${eul(augment(k)?.name ?? '')} 얻었다!`); }}
      onReroll={i => { withRng(run, rng => A.rerollSlot(rng, run, A.SOLO, i)); commit(); sfx('select'); }}
      onSkip={() => { A.skipPick(run, A.SOLO); commit(); }} />;
  } else if (view.k === 'map') {
    const bossName = run.stage === 9 ? '사천왕' : run.stage === 10 ? `챔피언 ${region.champion.name}` : `${region.leaders[run.leaderOrder[run.stage - 1]].title} ${region.leaders[run.leaderOrder[run.stage - 1]].name}`;
    body = (
      <div className="col">
        <div className="spread">
          <h2>스테이지 {run.stage} · 보스: {bossName}</h2>
          <MapLegend />
        </div>
        <MapView run={run} onPick={pick} disabled={!!fx} bossSprite={run.stage === 9 ? region.elite4[0].sprite : run.stage === 10 ? region.champion.sprite : region.leaders[run.leaderOrder[run.stage - 1]].sprite}
          boss={bossPreview(run)}
          strokes={run.drawing?.stage === run.stage ? run.drawing.strokes : []}
          onStrokes={st => { run.drawing = { stage: run.stage, strokes: st }; commit(); }} />
      </div>
    );
  } else if (view.k === 'battle') {
    body = <SoloBattle key={(view.battle.trainer?.name ?? '') + (view.battle.wild?.uid ?? '') + run.stats.battles} run={run} battle={view.battle} biome={biome} onEnd={o => onBattleEnd(view.battle, o)} />;
  } else if (view.k === 'after') {
    body = <AfterView v={view} run={run} commit={commit} onNext={() => afterNext(view)} />;
  } else if (view.k === 'growth') {
    body = <GrowthQueue events={view.events} mons={[...run.party, ...run.box]} onDone={() => { commit(); setView(view.then); }}
      onDecline={(paid, mon) => { run.bag[paid.item] = (run.bag[paid.item] ?? 0) + 1; run.money += paid.money ?? 0; if (paid.held && !mon.item) mon.item = paid.held; commit(); toast('쓰지 않은 도구를 돌려받았다.'); }} />;
  } else if (view.k === 'stageclear') {
    body = (
      <div className="box col" style={{ alignItems: 'center', textAlign: 'center', gap: 14, paddingBlock: 30 }}>
        <h1 style={{ color: '#b0501c' }}>스테이지 클리어!</h1>
        <p>{eul(view.name)} 쓰러뜨렸다! {ascensionDef(run.options.ascension).stageHeal >= 1 ? '파티가 모두 회복되었다.' : `파티의 상태 이상과 PP가 회복되었다. (HP는 최대 HP의 ${Math.round(ascensionDef(run.options.ascension).stageHeal * 100)}%까지)`}</p>
        <p className="muted">다음은 스테이지 {run.stage}.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn primary" onClick={() => { sfx('confirm'); setView({ k: 'prep' }); }}>다음 스테이지 준비</button>
          <button className="btn" onClick={() => { sfx('confirm'); setView({ k: 'map' }); }}>바로 오르기</button>
        </div>
      </div>
    );
  } else if (view.k === 'prep') {
    body = <PrepScreen run={run} commit={commit} onGrowth={g => setView({ k: 'growth', events: g, then: { k: 'prep' } })} onDone={() => { sfx('confirm'); setView({ k: 'map' }); }} />;
  } else if (view.k === 'rival') {
    const rv = view;
    body = <Rival run={run} stage={rv.stage} commit={commit} onDone={() => stageClear(rv.name)} />;
  } else if (view.k === 'node') {
    body = <NodeView content={view.content} run={run} commit={commit} onDone={finishNode} onBattle={b => { seeEnemies(b); setView({ k: 'battle', battle: b, nodeType: 'event' }); }} onGrowth={(events, then) => setView({ k: 'growth', events, then: then ?? view })} onResult={r => setView({ k: 'eventResult', result: r })} />;
  } else if (view.k === 'eventResult') {
    const growth = view.result.growth;
    body = <EventResultView result={view.result} run={run} commit={commit} onDone={() => {
      if (growth?.length) {
        resolveNode(run);
        commit();
        setView({ k: 'growth', events: growth, then: { k: 'map' } });
      } else finishNode();
    }} />;
  }

  return (
    <div className="col" style={{ gap: 10 }}>
      {header}
      {view.k === 'map' && <Hint id="map" />}
      {view.k === 'map' && run.stats.battles > 0 && <Hint id="heal" />}
      {view.k === 'battle' && <Hint id="battle" />}
      {view.k === 'node' && view.content.type === 'event' && <Hint id="event" />}
      {body}
      {banner}
      {modal === 'party' && <Modal title="포켓몬" onClose={() => setModal(null)}><PartyPanel run={run} onChange={commit} allowRelearn={view.k === 'node' && view.content.type === 'center'} onGrowth={g => { setModal(null); setView({ k: 'growth', events: g, then: view }); }} /></Modal>}
      {modal === 'bag' && <Modal title="가방" onClose={() => setModal(null)}><BagPanel run={run} onChange={commit} onGrowth={g => { setModal(null); setView({ k: 'growth', events: g, then: view }); }} /></Modal>}
      {modal === 'settings' && <Modal title="설정" onClose={() => setModal(null)}><SettingsPanel /></Modal>}
    </div>
  );
}

function SoloBattle({ run, battle, biome, onEnd }: { run: Run; battle: BattleContent; biome: string; onEnd: (o: BattleOutcome) => void }) {
  // Reloaded after the battle had ended: go on with its saved result (no battle is built).
  const [ended] = useState(() => (run.pending?.data as { ended?: BattleOutcome } | undefined)?.ended);
  const [feed] = useState(() => {
    if (ended) return null as unknown as ReturnType<typeof localFeed>;
    applyPassives(currentSlot()?.meta, run.party);
    const ctl = new BattleController(climbBattle(run, battle, { resume: (run.pending?.data as { save?: ControllerSave } | undefined)?.save }));
    // Save the battle at the start of every turn so closing the app resumes from there.
    ctl.on((side, evs) => {
      // The end is saved at once: a reload during the end animations gives the result, never the last turn again.
      const end = side === 'p1' ? evs.find(e => e.t === 'end') : undefined;
      if (end && end.t === 'end' && run.pending?.data && (run.pending.data as NodeContent).type === 'battle') {
        const d = run.pending.data as { save?: ControllerSave; ended?: BattleOutcome };
        delete d.save;
        d.ended = toOutcome(end.outcome, run.party, battle.wild ? [battle.wild] : battle.trainer!.team);
        updateSlot(() => undefined);
        return;
      }
      if (side !== 'p1' || ctl.done || !evs.some(e => e.t === 'request' && e.req)) return;
      if (run.pending?.data && (run.pending.data as NodeContent).type === 'battle') {
        (run.pending.data as { save?: ControllerSave }).save = ctl.snapshot();
        updateSlot(() => undefined);
      }
    });
    (window as unknown as { __battle?: BattleController }).__battle = ctl; // debugging aid
    return { ...localFeed(ctl, 'p1', biome, run.bag), myAugments: run.aug?.owned[A.SOLO] };
  });
  useEffect(() => { if (ended) onEnd(ended); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (ended) return null;
  // The exp and prize the win pays, as afterBattle will pay them (victory summary).
  const rewards = (o: ControllerOutcome) => {
    const pay = battlePay(run, battle, toOutcome(o, run.party, battle.wild ? [battle.wild] : battle.trainer!.team));
    return { exp: pay.exp || undefined, money: pay.money || undefined };
  };
  return <BattleView feed={feed} rewards={rewards} onEnd={o => onEnd(toOutcome(o, run.party, battle.wild ? [battle.wild] : battle.trainer!.team))} />;
}

export function toOutcome(o: ControllerOutcome, party: Mon[], enemy: Mon[]): BattleOutcome {
  return {
    won: o.winner === 'p1' || !!o.caught,
    fled: o.fled,
    caught: o.caught ? enemy[o.caught.index] : undefined,
    defeated: o.defeated.filter(d => d.side === 'p2').map(d => ({ species: enemy[d.index].species, level: enemy[d.index].level })),
    participants: o.participants.filter(p => p.side === 'p1').map(p => party[p.index]?.uid).filter(Boolean),
    kos: (o.kos ?? []).filter(k => k.side === 'p1').map(k => party[k.index]?.uid).filter(Boolean),
    dmg: (o.dmg ?? []).filter(d => d.side === 'p1' && party[d.index]).map(d => ({ uid: party[d.index].uid, pct: d.pct, hp: d.hp })),
    bigHit: o.bigHit?.side === 'p1' && party[o.bigHit.index] && enemy[o.bigHit.target.index]
      ? { uid: party[o.bigHit.index].uid, species: party[o.bigHit.index].species, move: o.bigHit.move, pct: o.bigHit.pct, foe: enemy[o.bigHit.target.index].species }
      : undefined,
  };
}

function initialView(run?: Run): View {
  if (run?.pending?.after) return { k: 'after', ...run.pending.after };
  if (!run?.pending?.data) return { k: 'map' };
  const rival = run.pending.data as { type?: string; stage?: number; name?: string };
  if (rival.type === 'rival') return { k: 'rival', stage: rival.stage ?? run.stage, name: rival.name ?? '' };
  const content = run.pending.data as NodeContent;
  if (content.type === 'battle') return { k: 'battle', battle: content.battle, nodeType: run.pending.kind };
  if (content.type === 'eventResult') return { k: 'eventResult', result: content.result };
  return { k: 'node', content };
}

// ---------------- after battle ----------------
function AfterView({ v, run, commit, onNext }: { v: Extract<View, { k: 'after' }>; run: Run; commit: () => void; onNext: () => void }) {
  const skip = v.step === 'growth' && !v.res.growth.length;
  // Auto-advance once. (Saving re-renders synchronously, so an effect without a guard would loop.)
  const advanced = useRef('');
  useEffect(() => {
    if (skip && advanced.current !== v.step) {
      advanced.current = v.step;
      onNext();
    }
  }, [skip, v.step, onNext]);
  if (v.step === 'growth') {
    if (skip) return null;
    return <GrowthQueue events={v.res.growth} mons={run.party} onDone={() => { commit(); onNext(); }} />;
  }
  if (v.step === 'catch') return <CatchPlace mon={v.outcome.caught!} run={run} commit={commit} onDone={onNext} />;
  return <Rewards items={v.res.rewards} money={v.res.money} bonus={v.res.eliteBonus} run={run} commit={commit} onDone={onNext} />;
}

function CatchPlace({ mon, run, commit, onDone }: { mon: Mon; run: Run; commit: () => void; onDone: () => void }) {
  const [placed, setPlaced] = useState<string | null>(null);
  // (Already placed before a reload: addCaught says where it is.)
  const where = run.party.some(m => m.uid === mon.uid) ? 'party' : run.box.some(m => m.uid === mon.uid) ? 'box' : run.party.length < PARTY_MAX ? 'party' : run.box.length < boxMax(run) ? 'box' : 'full';
  const done = useRef(false);
  markOrigin(mon, runPlace(run));
  useEffect(() => {
    if (where === 'full' || done.current) return;
    done.current = true;
    addCaught(run, mon);
    commit();
    if (mon.shiny) celebrateShiny();
    setPlaced(where === 'party' ? `${eun(koSpecies(mon.species))} 파티에 들어왔다!` : `${eun(koSpecies(mon.species))} 박스로 보내졌다!`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (placed) {
    return (
      <div className="box col" style={{ gap: 10 }}>
        <div className="row"><Sprite species={mon.species} size={80} shiny={mon.shiny} /><p>{placed}</p></div>
        <button className="btn primary" onClick={onDone}>확인</button>
      </div>
    );
  }
  if (where !== 'full' || done.current) return null;
  return (
    <div className="box col" style={{ gap: 10 }}>
      <div className="row"><Sprite species={mon.species} size={80} shiny={mon.shiny} /><p>파티와 박스가 가득 찼다. {koSpecies(mon.species)} Lv.{eul(String(mon.level))} 누구와 바꿀까?</p></div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
        {[...run.party.map((m, i) => ({ m, where: 'party' as const, i })), ...run.box.map((m, i) => ({ m, where: 'box' as const, i }))].map(({ m, where, i }) => (
          <button key={m.uid} className="card" onClick={() => {
            if (m.item) run.bag[m.item] = (run.bag[m.item] ?? 0) + 1;
            if (where === 'party') run.party[i] = mon; else run.box[i] = mon;
            commit();
            setPlaced(`${eun(koSpecies(m.species))} 떠나고 ${iga(koSpecies(mon.species))} 동료가 되었다!`);
          }}>
            <Sprite species={m.species} size={56} shiny={m.shiny} />
            <span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(m.species)} Lv.{m.level}{where === 'box' ? ' (박스)' : ''}</span>
          </button>
        ))}
      </div>
      <button className="btn dark" onClick={() => setPlaced(`${eul(koSpecies(mon.species))} 놓아주었다.`)}>새 포켓몬을 놓아준다</button>
    </div>
  );
}

function Rewards({ items, money, bonus, run, commit, onDone }: { items: string[]; money: number; bonus?: number; run: Run; commit: () => void; onDone: () => void }) {
  const empty = !items.length && !money;
  const done = useRef(false);
  useEffect(() => {
    if (empty && !done.current) {
      done.current = true;
      onDone();
    }
  }, [empty, onDone]);
  if (empty) return null;
  return (
    <div className="box col" style={{ gap: 12 }}>
      {money > 0 && <p>상금으로 {won(money)}을 받았다!{bonus ? ` (엘리트 보너스 ${won(bonus)} 포함)` : ''}</p>}
      {items.length > 0 && (
        <>
          <Hint id="rewards" />
          <h3>보상을 하나 고르세요</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
            {items.map(k => (
              <button key={k} className="card tip" data-tip={itemDesc(k)} onClick={() => { run.bag[k] = (run.bag[k] ?? 0) + 1; commit(); sfx('confirm'); toast(`${eul(itemName(k))} 얻었다!`); onDone(); }}>
                <div className="row"><ItemIcon id={k} size={32} /><b style={{ fontSize: 13 }}>{itemName(k)}</b></div>
                <span className="muted" style={{ fontSize: 11 }}>{itemDesc(k)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <button className="btn dark" onClick={onDone}>{items.length ? '받지 않는다' : '계속'}</button>
    </div>
  );
}

// ---------------- non-battle nodes ----------------
function NodeView({ content, run, commit, onDone, onBattle, onGrowth, onResult }: { content: NodeContent; run: Run; commit: () => void; onDone: () => void; onBattle: (b: BattleContent) => void; onGrowth: (g: GrowthEvent[], then?: View) => void; onResult: (r: EventResult) => void }) {
  if (content.type === 'center') return <Center content={content} run={run} commit={commit} onDone={onDone} onGrowth={g => onGrowth(g)} />;
  if (content.type === 'shop') return <Shop content={content} run={run} commit={commit} onDone={onDone} />;
  if (content.type === 'trade') return <Trade run={run} commit={commit} onDone={onDone} />;
  if (content.type === 'event') return <EventView id={content.event} intro={content.intro} run={run} commit={commit} onBattle={onBattle} onResult={onResult} />;
  return null;
}

function Center({ content, run, commit, onDone, onGrowth }: { content: Extract<NodeContent, { type: 'center' }>; run: Run; commit: () => void; onDone: () => void; onGrowth: (g: GrowthEvent[]) => void }) {
  const [healed, setHealed] = useState(false);
  const [party, setParty] = useState(false);
  const [, force] = useState(0);
  // One bonus per visit, saved on the node so a reload cannot take it twice.
  const take = (kind: CenterBonus, uid: string, fn: (m: Mon) => GrowthEvent[] | boolean) => {
    const m = run.party.find(x => x.uid === uid);
    if (!m || content.bonus?.[A.SOLO]) return;
    const res = fn(m);
    if (res === false) return;
    content.bonus = { ...content.bonus, [A.SOLO]: kind };
    commit();
    sfx('confirm');
    force(x => x + 1);
    if (Array.isArray(res) && res.length) onGrowth(res);
  };
  return (
    <div className="box col" style={{ gap: 12 }}>
      <h2>포켓몬센터</h2>
      <p>{healed ? '맡겨 두신 포켓몬은 모두 건강해졌습니다! 또 오세요!' : '포켓몬센터에 어서 오세요! 포켓몬을 회복시켜 드릴게요.'}</p>
      <div className="row">
        {!healed && <button className="btn primary" onClick={() => { healParty(run); commit(); jingle('bw/heal', true); setHealed(true); }}>회복한다</button>}
        <button className="btn" onClick={() => setParty(!party)}>기술 떠올리기 · 파티 정리</button>
        <button className="btn dark" onClick={onDone}>떠난다</button>
      </div>
      <CenterBonusPanel mons={run.party} used={content.bonus?.[A.SOLO]} onLevel={uid => take('level', uid, centerLevelUp)} onEgg={(uid, mv, rep) => take('egg', uid, m => centerTeachEgg(m, mv, rep))} />
      {party && <PartyPanel run={run} onChange={commit} allowRelearn />}
    </div>
  );
}

function Shop({ content, run, commit, onDone }: { content: Extract<NodeContent, { type: 'shop' }>; run: Run; commit: () => void; onDone: () => void }) {
  const stock = content.stock;
  const sale = new Set(content.sale ?? []);
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const [, force] = useState(0);
  const refresh = () => { commit(); force(x => x + 1); };
  const sellable = Object.keys(run.bag).filter(k => run.bag[k] > 0);
  return (
    <div className="box col" style={{ gap: 12 }}>
      <div className="spread"><h2>프렌들리숍</h2><span className="chip" style={{ color: '#fff' }}>{won(run.money)}</span></div>
      {sale.size > 0 && <span className="chip" style={{ alignSelf: 'flex-start', color: '#ff7a6a' }}>오늘의 세일! 표시된 상품 반값</span>}
      <div className="tabs">
        <button className={'tab' + (tab === 'buy' ? ' on' : '')} onClick={() => setTab('buy')}>사기</button>
        <button className={'tab' + (tab === 'sell' ? ' on' : '')} onClick={() => setTab('sell')}>팔기</button>
      </div>
      <div className="col" style={{ gap: 6 }}>
        {(tab === 'buy' ? stock : sellable).map(k => {
          const onSale = tab === 'buy' && sale.has(k);
          const price = tab === 'buy' ? Math.round(shopPrice(k, run.options.ascension) * (onSale ? 0.5 : 1)) : sellPrice(k);
          return (
            <div key={k} className="row tip" data-tip={itemDesc(k)} style={{ flexWrap: 'nowrap' }}>
              <ItemIcon id={k} />
              <div className="col grow" style={{ gap: 0 }}>
                <span style={{ fontSize: 13 }}>{itemName(k)}{tab === 'sell' ? ` ×${run.bag[k]}` : run.bag[k] ? ` (보유 ${run.bag[k]})` : ''}</span>
                <span className="muted" style={{ fontSize: 11 }}>{itemDesc(k)}</span>
              </div>
              <span className="num" style={{ fontSize: 12, color: onSale ? '#ff7a6a' : undefined }}>{onSale ? '세일 ' : ''}{won(price)}</span>
              {tab === 'buy' ? (
                <QtyGo primary max={canBuy(run.money, price, 99)} disabled={run.money < price} label={n => (n > 1 ? `${won(price * n)} 사기` : '사기')} onGo={n => { if (run.money < price * n) return; run.money -= price * n; run.bag[k] = (run.bag[k] ?? 0) + n; sfx('buy'); refresh(); }} />
              ) : (
                <QtyGo max={itemDef(k).kind === 'key' ? 1 : run.bag[k]!} disabled={itemDef(k).kind === 'key'} label={n => (n > 1 ? `${won(price * n)} 팔기` : '팔기')} onGo={n0 => { const n = Math.min(n0, run.bag[k] ?? 0); if (!n) return; run.money += price * n; run.bag[k]! -= n; if (!run.bag[k]) delete run.bag[k]; sfx('confirm'); refresh(); }} />
              )}
            </div>
          );
        })}
      </div>
      <div className="row">
        {tab === 'buy' && <button className="btn" disabled={run.money < rerollPrice(content.rerolls ?? 0)} onClick={() => { if (rerollShop(run, content)) { sfx('buy'); refresh(); } }}>진열 바꾸기 ({won(rerollPrice(content.rerolls ?? 0))})</button>}
        <button className="btn dark" onClick={onDone}>가게를 나간다</button>
      </div>
    </div>
  );
}

function Trade({ run, commit, onDone }: { run: Run; commit: () => void; onDone: () => void }) {
  const [got, setGot] = useState<{ from: Mon; to: Mon } | null>(null);
  if (got) {
    return (
      <div className="box col" style={{ gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <h2>미라클교환 성립!</h2>
        <div className="row" style={{ justifyContent: 'center', gap: 20 }}>
          <Sprite species={got.from.species} size={96} shiny={got.from.shiny} />
          <span style={{ fontSize: 24 }}>→</span>
          <Sprite species={got.to.species} size={120} shiny={got.to.shiny} />
        </div>
        <p>{eul(String(koSpecies(got.from.species)))} 보내고 {iga(koSpecies(got.to.species))} 왔다! (Lv.{got.to.level}){got.to.shiny ? ' 색이 다르다!' : ''}</p>
        <button className="btn primary" onClick={onDone}>확인</button>
      </div>
    );
  }
  return (
    <div className="box col" style={{ gap: 12 }}>
      <h2>미라클교환</h2>
      <p>포켓몬 한 마리를 보내면 어떤 포켓몬이 올지 모른다. 레벨은 그대로 유지된다.</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
        {run.party.map(m => (
          <button key={m.uid} className="card" onClick={() => {
            if (m.item) run.bag[m.item] = (run.bag[m.item] ?? 0) + 1;
            const from = structuredClone(m);
            const to = miracleTrade(run, m.uid)!;
            resolveNode(run); // traded: a reload goes back to the map, not to another trade
            updateSlot(s => { registerDex(s.meta, to.species, true, to.shiny); });
            commit();
            sfx('catch');
            setGot({ from, to });
          }}>
            <Sprite species={m.species} size={56} shiny={m.shiny} />
            <span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(m.species)} Lv.{m.level}</span>
          </button>
        ))}
      </div>
      <button className="btn dark" onClick={onDone}>교환하지 않는다</button>
    </div>
  );
}

function EventView({ id: firstId, intro: firstIntro, run, commit, onBattle, onResult }: { id: string; intro?: string; run: Run; commit: () => void; onBattle: (b: BattleContent) => void; onResult: (r: EventResult) => void }) {
  // Story events continue with a follow-up event (`next`); the step's text is shown above it.
  const [step, setStep] = useState({ id: firstId, intro: firstIntro });
  const ev = eventDef(step.id);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const choose = (i: number, mon?: Mon) => {
    const res = withRng(run, rng => ev.choices[i].run(run, rng, mon));
    // Done here (no follow-up, no battle): saved as played together with its effect, so a reload can't choose again.
    if (!res.battle && (!res.next || res.gotMon)) run.pending = { nodeId: run.pos!, kind: 'event', data: { type: 'eventResult', result: res } };
    commit();
    sfx('confirm');
    if (res.gotMon) updateSlot(s => { registerDex(s.meta, res.gotMon!.species, true, res.gotMon!.shiny); });
    if (res.next && !res.battle && !res.gotMon) {
      run.pending = { nodeId: run.pos!, kind: 'event', data: { type: 'event', event: res.next, intro: res.text } };
      commit();
      setPickFor(null);
      setStep({ id: res.next, intro: res.text });
    } else if (res.battle) {
      // Replace the pending node content so a reload resumes this battle (Augment Climb: the trainer gets augments).
      withRng(run, rng => augmentBattle(run, rng, res.battle!));
      run.pending = { nodeId: run.pos!, kind: 'event', data: { type: 'battle', battle: res.battle } };
      commit();
      onBattle(res.battle);
    } else onResult(res);
  };
  return (
    <div className="box col" style={{ gap: 12 }}>
      <h2>{ev.title}</h2>
      {step.intro && <p className="muted">{step.intro}</p>}
      <p>{ev.text(run)}</p>
      <div className="col" style={{ gap: 6 }}>
        {ev.choices.map((c, i) => (
          <button key={i} className="btn" disabled={c.enabled && !c.enabled(run)} onClick={() => (c.pickMon ? setPickFor(i) : choose(i))}>{choiceLabel(c, run)}</button>
        ))}
      </div>
      {pickFor !== null && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
          {run.party.map(m => (
            <button key={m.uid} className="card" onClick={() => choose(pickFor, m)}>
              <Sprite species={m.species} size={56} shiny={m.shiny} />
              <span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(m.species)} Lv.{m.level}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function EventResultView({ result, run, commit, onDone }: { result: EventResult; run: Run; commit: () => void; onDone: () => void }) {
  const [placing, setPlacing] = useState(!!result.gotMon);
  if (placing && result.gotMon) {
    return <CatchPlace mon={result.gotMon} run={run} commit={commit} onDone={() => { setPlacing(false); onDone(); }} />;
  }
  return (
    <div className="box col" style={{ gap: 12 }}>
      <p>{result.text}</p>
      <button className="btn primary" onClick={onDone}>계속</button>
    </div>
  );
}

/** What the map shows about this stage's boss: name, signature type and silhouettes of the team. */
function bossPreview(run: Run): BossPreview {
  const region = REGIONS[run.region];
  const asc = ascensionDef(run.options.ascension);
  if (run.stage === 9) return { name: '사천왕', type: region.elite4[0].type, team: region.elite4.map(e => e.team[e.team.length - 1]) };
  const def = run.stage === 10 ? region.champion : region.leaders[run.leaderOrder[run.stage - 1]];
  const size = run.stage === 10 ? 6 : Math.min(6, (GYM_SIZES[run.stage - 1] ?? 6) + asc.gymExtraMon);
  const team = def.team.slice(0, size);
  return { name: `${def.title} ${def.name}`, type: def.type, team };
}
