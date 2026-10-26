import { eul } from '../../game/battle/josa';
import { Kbd } from '../components/Kbd';
// Battle facilities: entry (level, team, partner), the streak hub, battles, the factory swap and results.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { sfx, music, battleTrack } from '../audio';
import type { Mon } from '../../game/types';
import { koSpecies, koItem, koMove, koAbility, koAbilityDesc, abilityTip } from '../../game/dex';
import { Sprite, TrainerSprite } from '../components/Sprite';
import { createPortal } from 'react-dom';
import { useLongPress } from '../components/longPress';
import { MonSheet } from '../components/MonSheet';
import { BattleController, type ControllerOutcome, type ControllerSave } from '../../game/battle/controller';
import { BattleView, localFeed } from './BattleView';
import { FACILITIES, startFacility, winBattle, loseFacility, pickRentals, swapRental, partnerChoices, recordKey, setIndex, isBossBattle, isDoubles, teamSize, LUCK_ROUNDS, type FacilityId, type FacilityState } from '../../game/facility/facility';
import { teamProblem, banned, limited, type FacilityLevel } from '../../game/facility/rules';
import { AugPick, AugBar } from '../components/Augments';
import { augReroll, augSides, rewardOffer, nextReward, type LuckReward } from '../../game/facility/luck';
import { MoveInfo } from '../components/MoveInfo';
import { maxPP } from '../../game/mon';
import { Rng } from '../../game/rng';
import { AdversityHub } from './Adversity';
import { celebrateShiny } from '../shinyFx';
import { PWT_ROUNDS } from '../../game/facility/pwt';
import { RouletteView, rouletteBattle, rouletteAfterWin } from './Roulette';

let entry: FacilityId = 'tower';
/** Which facility the lobby desk opened. */
export const openFacility = (id: FacilityId) => { entry = id; go('facility'); };

export function FacilityScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  if (!slot) return null;
  const st = slot.facility;
  if (st && st.id !== entry) entry = st.id;
  return st ? <Hub st={st} /> : <Entry id={entry} />;
}

export function MonCard({ m, on, off, onClick, note }: { m: Mon; on?: boolean; off?: boolean; onClick?: () => void; note?: string }) {
  const [sheet, setSheet] = useState(false);
  const { swallow, ...hold } = useLongPress(() => setSheet(true));
  return (
    <button className={'card' + (on ? ' sel' : '') + (off ? ' off' : '')} {...hold} onClick={() => { if (!swallow()) onClick?.(); }} style={{ alignItems: 'center', color: 'var(--ink)', position: 'relative', cursor: onClick ? undefined : 'default', WebkitTouchCallout: 'none', userSelect: 'none' }}>
      <span role="button" className="chip" title="자세히" style={{ position: 'absolute', top: 4, right: 4, fontSize: 10, padding: '1px 6px', cursor: 'pointer' }} onClick={e => { e.stopPropagation(); sfx('select'); setSheet(true); }}>정보</span>
      {sheet && createPortal(<div onClick={e => e.stopPropagation()}><MonSheet mon={m} onClose={() => setSheet(false)} /></div>, document.body)}
      <Sprite species={m.species} size={56} shiny={m.shiny} />
      <span style={{ fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)}</span>
      <span className="tip-u" style={{ fontSize: 10 }} data-tip={abilityTip(m.ability)}>특성 {koAbility(m.ability)}</span>
      <span className="muted" style={{ fontSize: 10 }}>{m.item ? koItem(m.item) : '도구 없음'}{limited(m.species) ? ' · 제한' : ''}</span>
      {note && <span style={{ fontSize: 10, color: 'var(--bad)' }}>{note}</span>}
    </button>
  );
}

function Entry({ id }: { id: FacilityId }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null))!;
  const def = FACILITIES[id];
  const [level, setLevel] = useState<FacilityLevel>(50);
  const [picked, setPicked] = useState<string[]>([]);
  const [partner, setPartner] = useState(0);
  const [mode, setMode] = useState<'black' | 'white'>('black');
  const box = slot.meta.storage?.mons ?? [];
  const team = picked.map(u => box.find(m => m.uid === u)!).filter(Boolean);
  const problem = def.rental ? null : teamProblem(team, def.size);
  const rec = slot.meta.facilities?.[recordKey(id, level)];
  const start = () => {
    const s = startFacility(id, level, team, partner, undefined, mode);
    updateSlot(x => { x.facility = s; });
    sfx('confirm');
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread"><h1>{def.name}</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      <p className="muted">{def.desc}</p>
      <div className="box col" style={{ gap: 10 }}>
        <div className="row">
          <span>레벨</span>
          <div className="tabs">{([50, 100] as const).map(l => <button key={l} className={'tab' + (level === l ? ' on' : '')} onClick={() => setLevel(l)}>Lv.{l}</button>)}</div>
          <span className="muted" style={{ fontSize: 12 }}>최고 기록 {rec?.best ?? 0}연승{rec?.silver ? ' · 은 상징' : ''}{rec?.gold ? ' · 금 상징' : ''}</span>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>초전설·환상은 참가할 수 없고, 600족·준전설·희귀 포켓몬은 합쳐서 한 마리만 데려갈 수 있어요. 같은 포켓몬과 같은 도구는 겹칠 수 없어요. 레벨은 Lv.{level}으로 맞춰집니다.</span>
        {!def.rental && (
          <>
            <h3>데려갈 포켓몬 {picked.length}/{def.size}</h3>
            {!box.length && <p>외부 박스에 포켓몬이 없어요. 등반이 끝난 뒤 포켓몬을 맡겨 주세요.</p>}
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
              {box.map(m => {
                const on = picked.includes(m.uid);
                const note = banned(m.species) ? '참가 불가' : undefined;
                return <MonCard key={m.uid} m={m} on={on} off={!!note} note={note} onClick={note ? undefined : () => { sfx('select'); setPicked(on ? picked.filter(u => u !== m.uid) : picked.length < def.size ? [...picked, m.uid] : picked); }} />;
              })}
            </div>
          </>
        )}
        {id === 'pwt' && (
          <div className="row"><button className="btn" onClick={() => go('pwtroom')}>친구와 함께 출전 (방 만들기·참가)</button><span className="muted" style={{ fontSize: 11 }}>같은 방 플레이어가 한 대진표에 들어가요. 만나면 실시간 대전!</span></div>
        )}
        {id === 'adversity' && (
          <div className="row">
            <span>모드</span>
            <div className="tabs">
              <button className={'tab' + (mode === 'black' ? ' on' : '')} onClick={() => setMode('black')}>⚫ 블랙</button>
              <button className={'tab' + (mode === 'white' ? ' on' : '')} onClick={() => setMode('white')}>⚪ 화이트</button>
            </div>
            <span className="muted" style={{ fontSize: 12 }}>{mode === 'black' ? '메가진화·Z기술·다이맥스·테라스탈 모두 사용 (상대도)' : '배틀 기믹과 패시브 없이 순수한 실력으로'}</span>
          </div>
        )}
        {id === 'luck' && (
          <div className="row">
            <button className="btn" onClick={() => go('luckroom')}>친구와 함께 토너먼트 (방 만들기·참가)</button>
            <span className="muted" style={{ fontSize: 11 }}>같은 방의 플레이어가 한 토너먼트에 함께 참가해요. 서로 만나면 실시간 대전이에요.</span>
          </div>
        )}
        {id === 'house' && (
          <>
            <h3>파트너</h3>
            <div className="row">
              {partnerChoices.map((p, i) => (
                <button key={p.name} className={'card' + (partner === i ? ' sel' : '')} onClick={() => setPartner(i)} style={{ alignItems: 'center', width: 110 }}>
                  <TrainerSprite sprite={p.sprite} size={56} />
                  <span style={{ fontSize: 11 }}>{p.name}</span>
                </button>
              ))}
            </div>
            <div className="row"><button className="btn" onClick={() => go('houseroom')}>친구와 함께 도전 (방 만들기·참가)</button><span className="muted" style={{ fontSize: 11 }}>NPC 대신 친구가 파트너가 돼요.</span></div>
          </>
        )}
        {problem && picked.length > 0 && <p style={{ color: 'var(--bad)' }}>{problem}</p>}
        <button className="btn primary" disabled={!!problem} onClick={start}>{id === 'luck' ? '혼자 도전 (32강부터)' : '도전 시작'}</button>
      </div>
    </div>
  );
}

function Hub({ st }: { st: FacilityState }) {
  const def = FACILITIES[st.id];
  // Tournament facilities: the rounds of one bracket.
  const TOUR = st.id === 'luck' ? LUCK_ROUNDS : st.id === 'pwt' ? PWT_ROUNDS : null;
  const [view, setView] = useState<'hub' | 'battle' | 'won' | 'lost' | 'roulette'>(st.save ? 'battle' : 'hub');
  const [bp, setBp] = useState(0);
  const save = (fn: (s: FacilityState) => void) => updateSlot(x => { if (x.facility) fn(x.facility); });
  // A tournament won or a symbol earned: sparkles and a banner.
  useEffect(() => {
    if (view !== 'won') return;
    if (TOUR && st.wins % TOUR.length === 0) celebrateShiny('🏆 토너먼트 우승!');
    else if (def.bosses.includes(st.wins)) celebrateShiny(def.bosses.indexOf(st.wins) ? '◆ 금 상징 획득!' : '◇ 은 상징 획득!');
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  // Outside battles the facility plays the lobby music (the battle starts its own track).
  useEffect(() => { if (view !== 'battle') music(view === 'won' || view === 'lost' ? '' : 'town'); }, [view]);
  const quit = (lost: boolean) => {
    updateSlot(x => { if (x.facility) { loseFacility(x.facility, x.meta); x.facility = undefined; } });
    if (!lost) toast('도전을 그만두었어요.');
    go('lobby');
  };

  // Factory / roulette: choose rentals first.
  if (st.rentalOffer) return <RentalPick st={st} onPick={idx => save(s => pickRentals(s, idx))} />;
  if (st.adv && view === 'hub') {
    return <AdversityHub st={st} onFight={() => setView('battle')} onQuit={() => { if (confirm('도전을 그만둘까요? 기록은 여기까지 남아요.')) quit(false); }} />;
  }
  if (st.luckReward && !st.swapOffer && view === 'hub') {
    return <LuckRewardView reward={st.luckReward} team={st.team} seed={st.seed + st.wins * 389} level={st.level} onChange={(r, t) => save(s => { s.luckReward = r ?? undefined; s.team = t; })} />;
  }
  if (st.augOffer && !st.swapOffer && view === 'hub') {
    const rng = new Rng(st.seed + st.wins * 97 + (st.augRerolled?.length ?? 0));
    return <AugPick offers={st.augOffer} title={`${LUCK_ROUNDS[st.wins % LUCK_ROUNDS.length]} 증강 선택`} extra={0}
      canReroll={i => !(st.augRerolled ?? []).includes(i)}
      onReroll={i => save(s => { s.augOffer = augReroll(rng, s.augOffer!, i, s.augs ?? []); (s.augRerolled ??= []).push(i); })}
      onPick={k => save(s => { (s.augs ??= []).push(k); s.augOffer = undefined; s.augRerolled = undefined; })} />;
  }
  if (st.swapOffer && view === 'hub') return <Swap st={st} onDone={(a, b) => save(s => { if (a >= 0) swapRental(s, a, b); else s.swapOffer = undefined; })} />;

  if (view === 'battle') return <FacilityBattle st={st} onEnd={(o, after) => {
    if (o.winner === 'p1') {
      let got = 0;
      updateSlot(x => { if (x.facility) {
        // 하나의 난관: HP, status and PP stay as the battle left them.
        if (x.facility.adv) x.facility.team = x.facility.team.map(m => { const a = after.find(z => z.uid === m.uid); return a ? { ...m, hp: a.hp, status: a.status, moves: a.moves } : m; }); got = winBattle(x.facility, x.meta); if (x.facility.id === 'roulette') rouletteAfterWin(x.facility, x.meta); } });
      setBp(got);
      setView('won');
    } else {
      updateSlot(x => { if (x.facility) loseFacility(x.facility, x.meta); });
      setView('lost');
    }
  }} />;
  if (view === 'roulette') return <RouletteView st={st} onDone={walkover => {
    if (!walkover) return setView('battle');
    let got = 0;
    updateSlot(x => { if (x.facility) { got = winBattle(x.facility, x.meta); rouletteAfterWin(x.facility, x.meta); } });
    setBp(got);
    setView('won');
  }} />;
  if (view === 'won') {
    return (
      <div className="box col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
        <h2>{st.wins}연승!</h2>
        {!!TOUR && st.wins % TOUR!.length === 0 && <p style={{ color: 'var(--gold)', fontWeight: 700 }}>🏆 토너먼트 우승! ({st.wins / TOUR!.length}번째)</p>}
        <p>BP {eul(String(bp))} 받았다!{def.bosses.includes(st.wins) ? ' 상징을 손에 넣었다!' : ''}</p>
        <button className="btn primary" onClick={() => setView('hub')}>계속</button>
      </div>
    );
  }
  if (view === 'lost') {
    return (
      <div className="box col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
        <h2>도전 종료</h2>
        <p>{st.wins}연승으로 도전이 끝났다.</p>
        <button className="btn primary" onClick={() => { updateSlot(x => { x.facility = undefined; }); go('lobby'); }}>로비로</button>
      </div>
    );
  }
  const op = st.opponent;
  const boss = isBossBattle(def, st.wins);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread"><h1>{def.name} · Lv.{st.level}</h1><span className="chip">{TOUR ? `${Math.floor(st.wins / TOUR!.length) + 1}번째 토너먼트 · ${TOUR![st.wins % TOUR!.length]} · ${st.wins}연승 중` : `${st.wins}연승 중 · ${setIndex(st.wins) + 1}번째 세트`}</span></div>
      <div className="box col" style={{ gap: 8 }}>
        <h3>다음 상대 ({st.wins + 1}번째)</h3>
        {!!TOUR && (
          <div className="row" style={{ gap: 4 }}>
            {TOUR!.map((r, i) => <span key={r} className="chip" style={{ opacity: i < st.wins % TOUR!.length ? 0.5 : 1, outline: i === st.wins % TOUR!.length ? '2px solid var(--gold)' : undefined }}>{i < st.wins % TOUR!.length ? '✓ ' : ''}{r}</span>)}
            <span>→ 🏆</span>
          </div>
        )}
        <div className="row">
          <TrainerSprite sprite={op.sprite} size={72} />
          {op.sprite2 && <TrainerSprite sprite={op.sprite2} size={72} />}
          <div className="col" style={{ gap: 2 }}>
            <b style={{ color: boss ? 'var(--gold)' : undefined }}>{op.title} {op.name}</b>
            {boss && <span style={{ fontSize: 12 }}>{op.intro}</span>}
            {!boss && <span className="muted" style={{ fontSize: 12 }}>{op.team.length}마리를 데리고 있다.</span>}
          </div>
        </div>
      </div>
      <div className="box col" style={{ gap: 8 }}>
        {!!st.augs?.length && <AugBar keys={st.augs} label="나의 증강" />}
        {!!op.augs?.length && <AugBar keys={op.augs} label="상대 증강" />}
        <h3>나의 포켓몬{st.partner ? ` · 파트너 ${st.partner.name}` : ''}</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {st.team.map((m, i) => <MonCard key={m.uid + i} m={m} onClick={i > 0 ? () => save(s => { const t = s.team.splice(i, 1)[0]; s.team.unshift(t); }) : undefined} note={i === 0 ? '선두' : undefined} />)}
          {st.partner?.team.map(m => <MonCard key={m.uid} m={m} note="파트너" />)}
        </div>
        <span className="muted" style={{ fontSize: 11 }}>포켓몬을 누르면 선두로 바꿔요.</span>
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => { sfx('confirm'); setView(st.id === 'roulette' ? 'roulette' : 'battle'); }}>{boss ? '보스에게 도전' : '도전'}</button>
        <button className="btn" onClick={() => go('lobby')}>쉬기 (이어서 할 수 있어요)</button>
        <button className="btn dark" onClick={() => { if (confirm('도전을 그만둘까요? 연승 기록이 여기서 끝나요.')) quit(false); }}>그만두기</button>
      </div>
    </div>
  );
}

export function RentalPick({ st, onPick }: { st: FacilityState; onPick: (idx: number[]) => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const n = teamSize(st);
  return (
    <div className="col" style={{ gap: 12 }}>
      <h1>{FACILITIES[st.id].name} · 대여 포켓몬</h1>
      <p className="muted">6마리 중 {n}마리를 골라 주세요. 기술과 도구는 정해져 있어요. '정보'를 누르거나 포켓몬을 꾹 누르면 특성과 능력치를 볼 수 있어요.</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {st.rentalOffer!.map((m, i) => (
          <div key={m.uid} className="col" style={{ gap: 2 }}>
            <MonCard m={m} on={sel.includes(i)} onClick={() => setSel(sel.includes(i) ? sel.filter(x => x !== i) : sel.length < n ? [...sel, i] : sel)} />
            <MoveList m={m} />
          </div>
        ))}
      </div>
      <button className="btn primary" disabled={sel.length !== n} onClick={() => onPick(sel)}>이 {n}마리로 시작</button>
    </div>
  );
}

export function MoveList({ m }: { m: Mon }) {
  return <span className="muted" style={{ fontSize: 10, textAlign: 'center' }}>{m.moves.map(x => koMove(x.id)).join(' · ')}</span>;
}

export function Swap({ st, onDone }: { st: FacilityState; onDone: (mine: number, theirs: number) => void }) {
  const [theirs, setTheirs] = useState<number | null>(null);
  return (
    <div className="col" style={{ gap: 12 }}>
      <h1>포켓몬 교환</h1>
      <p className="muted">방금 이긴 상대의 포켓몬 1마리와 교환할 수 있어요.</p>
      <h3>상대의 포켓몬</h3>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
        {st.swapOffer!.map((m, i) => <MonCard key={m.uid} m={m} on={theirs === i} onClick={() => setTheirs(i)} />)}
      </div>
      {theirs !== null && (
        <>
          <h3>내보낼 포켓몬</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
            {st.team.map((m, i) => <MonCard key={m.uid} m={m} onClick={() => { sfx('confirm'); onDone(i, theirs); }} />)}
          </div>
        </>
      )}
      <button className="btn dark" onClick={() => onDone(-1, 0)}>교환하지 않는다</button>
    </div>
  );
}

function FacilityBattle({ st, onEnd }: { st: FacilityState; onEnd: (o: ControllerOutcome, after: Mon[]) => void }) {
  const done = useRef(false);
  const side = useRef<Mon[]>([]);
  const feed = useMemo(() => {
    music(battleTrack({ kind: st.opponent.boss ? 'boss' : 'trainer', region: 'hoenn', stage: 9 }));
    // Multi battles: slot A is yours, slot B the partner's.
    const mine = st.team.map(m => ({ ...m, owner: 'me' as string | undefined }));
    // 하나의 난관: fainted Pokemon stay fainted; the first one still standing leads.
    if (st.adv) mine.sort((x, y) => Number(y.hp > 0) - Number(x.hp > 0));
    const p1 = st.partner ? [mine[0], { ...st.partner.team[0], owner: 'npc' }, ...mine.slice(1), ...st.partner.team.slice(1).map(m => ({ ...m, owner: 'npc' }))] : mine;
    const p2 = st.opponent.team.map(m => ({ ...m }));
    side.current = p1;
    const extra = st.id === 'roulette' ? rouletteBattle(st, p1, p2) : undefined;
    // 하나의 난관 (White): no gimmicks and no passives on either side.
    const white = st.adv?.mode === 'white';
    if (white) for (const m of [...p1, ...p2]) m.passive = undefined;
    const ctl = new BattleController({
      canForfeit: true,
      p1,
      p2,
      kind: 'trainer',
      doubles: isDoubles(st),
      gimmicks: white ? { mega: false, z: false, dmax: false, tera: false } : { mega: true, z: true, dmax: true, tera: true },
      enemyGimmicks: !white,
      ai: { p2: st.opponent.skill },
      aiStyle: { p2: st.opponent.style },
      allyAi: st.partner ? { owner: 'npc', skill: 3, style: st.partner.style } : undefined,
      trainers: { p2: { name: st.opponent.name, title: st.opponent.title, sprite: st.opponent.sprite, augments: st.opponent.augs, boss: st.opponent.boss } },
      augments: st.id === 'luck' ? augSides(p1, st.augs ?? [], p2, st.opponent.augs ?? []) : undefined,
      resume: st.save,
      ...extra,
    });
    ctl.on((side, evs) => {
      if (side !== 'p1' || ctl.done || !evs.some(e => e.t === 'request' && e.req)) return;
      const snap: ControllerSave = ctl.snapshot();
      updateSlot(x => { if (x.facility) x.facility.save = snap; });
    });
    const f = localFeed(ctl, 'p1', 'battle', undefined);
    if (st.partner) {
      // Your own Pokemon only, unless you have none left.
      f.canUse = m => m.owner === 'me' || !p1.some(x => x.owner === 'me' && x.hp > 0);
      f.controls = () => true;
    }
    return f;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <BattleView feed={feed} onEnd={o => { if (done.current) return; done.current = true; onEnd(o, side.current); }} />;
}


/** 완전 운빨 대전: after a won round, once per Pokemon a new move or a new Pokemon (one of three each). */
export function LuckRewardView({ reward, team, seed, level, onChange }: { reward: LuckReward; team: Mon[]; seed: number; level: FacilityLevel; onChange: (r: LuckReward | null, team: Mon[]) => void }) {
  const [learn, setLearn] = useState<string | null>(null);
  const next = (t: Mon[]) => { setLearn(null); onChange(nextReward(reward, t), t); };
  const cur = team[reward.i];
  if (!cur) return null;
  if (!reward.kind) {
    const pick = (kind: 'move' | 'ability' | 'mon') => { sfx('confirm'); onChange(rewardOffer({ kind, i: reward.i }, team, seed, level), team); };
    const opt = (kind: 'move' | 'ability' | 'mon', title: string, desc: string) => (
      <button className="card" style={{ color: 'var(--ink)', padding: 14 }} onClick={() => pick(kind)}><b style={{ fontSize: 17 }}>{title}</b><span className="muted" style={{ fontSize: 12 }}>{desc}</span></button>
    );
    return (
      <div className="col" style={{ gap: 12 }}>
        <h1>라운드 보상 · {reward.i + 1}/{team.length}</h1>
        <p className="muted">이 포켓몬이 받을 보상을 고르세요. 고른 뒤 후보 3개 중 하나를 고르거나 건너뛸 수 있어요.</p>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div style={{ width: 130 }}><MonCard m={cur} /></div>
          <div className="col" style={{ gap: 2, fontSize: 12 }}>{cur.moves.map(x => <MoveInfo key={x.id} id={x.id} pp={x.pp} />)}</div>
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          {opt('move', '📖 기술 뽑기', '무작위 기술 3개 중 하나를 배운다.')}
          {opt('ability', '✨ 특성 뽑기', '무작위 특성 3개 중 하나로 바꾼다.')}
          {opt('mon', '🎲 포켓몬 뽑기', '무작위 포켓몬 3마리 중 하나로 바꾼다.')}
        </div>
        <button className="btn dark" onClick={() => next(team)}>이 포켓몬은 건너뛴다</button>
      </div>
    );
  }

  return (
    <div className="col" style={{ gap: 12 }}>
      <h1>{reward.kind === 'move' ? '기술 뽑기' : reward.kind === 'ability' ? '특성 뽑기' : '포켓몬 뽑기'} · {reward.i + 1}/{team.length}</h1>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ width: 130 }}><MonCard m={cur} /></div>
        <div className="col" style={{ gap: 2, fontSize: 12 }}>{cur.moves.map(x => <MoveInfo key={x.id} id={x.id} pp={x.pp} />)}</div>
      </div>
      {reward.kind === 'move' && !learn && (
        <div className="col" style={{ gap: 6 }} data-numkeys>
          {reward.moves!.map(id => (
            <button key={id} className="btn" style={{ textAlign: 'left' }} onClick={() => {
              sfx('select');
              if (cur.moves.length < 4) { const t = [...team]; t[reward.i] = { ...cur, moves: [...cur.moves, { id, pp: maxPP(id) }] }; next(t); }
              else setLearn(id);
            }}><MoveInfo id={id} /></button>
          ))}
        </div>
      )}
      {reward.kind === 'move' && learn && (
        <div className="col" style={{ gap: 6 }}>
          <span><b>{koMove(learn)}</b> 대신 잊을 기술을 고르세요.</span>
          <div className="col" style={{ gap: 6 }} data-numkeys>
            {cur.moves.map((x, j) => (
              <button key={x.id} className="btn" style={{ textAlign: 'left' }} onClick={() => {
                sfx('confirm');
                const t = [...team];
                const moves = [...cur.moves];
                moves[j] = { id: learn, pp: maxPP(learn) };
                t[reward.i] = { ...cur, moves };
                next(t);
              }}><MoveInfo id={x.id} pp={x.pp} /></button>
            ))}
          </div>
          <button className="btn small dark" data-esc onClick={() => setLearn(null)}><Kbd k="Esc" />다른 기술 고르기</button>
        </div>
      )}
      {reward.kind === 'ability' && (
        <div className="col" style={{ gap: 6 }} data-numkeys>
          <span style={{ fontSize: 12 }}>지금 특성: <b>{koAbility(cur.ability)}</b> <span className="muted">{koAbilityDesc(cur.ability)}</span></span>
          {reward.abilities!.map(id => (
            <button key={id} className="btn" style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }} onClick={() => { sfx('confirm'); const t = [...team]; t[reward.i] = { ...cur, ability: id }; next(t); }}>
              <b>{koAbility(id)}</b><span className="muted" style={{ fontSize: 11 }}>{koAbilityDesc(id)}</span>
            </button>
          ))}
        </div>
      )}
      {reward.kind === 'mon' && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
          {reward.mons!.map(m => (
            <div key={m.uid} className="col" style={{ gap: 2 }}>
              <MonCard m={m} onClick={() => { sfx('confirm'); const t = [...team]; t[reward.i] = m; next(t); }} note="눌러서 바꾸기" />
              <MoveList m={m} />
            </div>
          ))}
        </div>
      )}
      <button className="btn dark" onClick={() => next(team)}>{reward.kind === 'move' ? '배우지 않는다' : '바꾸지 않는다'}</button>
    </div>
  );
}
