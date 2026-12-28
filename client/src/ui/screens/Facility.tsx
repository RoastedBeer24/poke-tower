import { ro } from '../../game/battle/josa';
import { BgmButton } from '../components/BgmPicker';
import { Kbd } from '../components/Kbd';
// Battle facilities: entry (level, team, partner), the streak hub, battles, the factory swap and results.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import { sfx, music, battleTrack, encounterTrack, cheer } from '../audio';
import type { Mon, Meta } from '../../game/types';
import { koSpecies, koItem, koItemDesc, koMove, koAbility, koAbilityDesc, abilityTip, species, koType, setLuckText, moveType, Dex } from '../../game/dex';
import { Sprite, TrainerSprite } from '../components/Sprite';
import { createPortal } from 'react-dom';
import { useLongPress } from '../components/longPress';
import { Modal, TypeBadge } from '../components/bits';
import { PR } from '../assets';
import { TeamPresets } from '../components/TeamPresets';
import { MonSheet } from '../components/MonSheet';
import { FactoryPick, FactorySwap, RentalLegend } from '../components/FactoryRental';
import { TeamTypeChart } from '../components/TeamTypeChart';
import { BattleController, type ControllerOutcome, type ControllerSave } from '../../game/battle/controller';
import { BattleView, localFeed } from './BattleView';
import { facilityPost, facilityRecKey } from '../../game/feed';
import { postFeed } from '../feed';
import { facilityEntry } from '../handoff';
import { FACILITIES, winBp, startFacility, winBattle, loseFacility, pickRentals, swapRental, partnerChoices, recordKey, setIndex, isBossBattle, teamSize, LUCK_ROUNDS, type FacilityId, type FacilityState } from '../../game/facility/facility';
import { teamProblem, limited, facilityLegends, legendOk, type FacilityLevel } from '../../game/facility/rules';
import { AugPick, AugBar, AugCard } from '../components/Augments';
import { upgradeOptions, applyUpgrade, UPGRADE_MISS } from '../../game/facility/luckUpgrade';
import { augReroll, rewardOffer, nextReward, retryUpgrade, rerollRentals, rerollAllAugs, applyFlip, freshFlip, augSwapChoices, applyAugSwap, type Flip, type LuckReward, type LuckRewardKind } from '../../game/facility/luck';
import { GOLDEN_RATE } from '../../game/facility/sets';
import { luckNote, winStats, type LuckStats } from '../../game/facility/luckAch';
import { MoveInfo } from '../components/MoveInfo';
import { OddTracker, recordOdd, ODD_BP, type OddFind } from '../../game/facility/oddities';
import { maxPP, calcStats } from '../../game/mon';
import { Rng } from '../../game/rng';
import { AdversityHub } from './Adversity';
import { advBp } from '../../game/facility/adversity';
import { celebrateShiny } from '../shinyFx';
import { PWT_ROUNDS } from '../../game/facility/pwt';
import { RouletteView, rouletteAfterWin, rouletteMult } from './Roulette';

/** winBattle, and a 친구 소식 post when the win set a record worth telling (game/feed.ts facilityPost). */
function winShared(f: FacilityState, meta: Meta): number {
  const key = facilityRecKey(f);
  const before = meta.facilities?.[key] ? { ...meta.facilities[key] } : undefined;
  const bp = winBattle(f, meta);
  const post = facilityPost(f, before, meta.facilities?.[key]);
  if (post) setTimeout(() => postFeed([post]), 0);
  return bp;
}
import { facilityBattle } from '../../game/facility/battle';
import { askYes } from '../ask';

/** Which facility the lobby desk opened. */
export { openFacility } from '../handoff';

/** 배틀팩토리: like the games, a hint about the next trainer's most common type and how they fight. */
const STYLE_HINT: Record<string, string> = { balanced: '균형 잡힌 싸움', aggro: '힘으로 밀어붙이는 싸움', stall: '버티면서 상대를 지치게 하는 싸움', setup: '능력을 올리고 몰아치는 싸움' };
function factoryHint(op: FacilityState['opponent']): string {
  const n: Record<string, number> = {};
  for (const m of op.team) for (const t of species(m.species).types) n[t] = (n[t] ?? 0) + 1;
  const [top, cnt] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const type = cnt >= 2 ? `${koType(top)} 타입 포켓몬을 여럿 데리고 있는 것 같아요.` : '타입이 제각각인 팀이에요.';
  return `다음 상대는 ${type} ${STYLE_HINT[op.style ?? 'balanced'] ?? '균형 잡힌 싸움'}을 좋아한대요.`;
}

/** 월드 토너먼트 final: the commentator calls it over a cheering crowd. */
export function FinalCall({ me, foe }: { me: string; foe: string }) {
  useEffect(() => { cheer(); }, []);
  return (
    <div className="final-call">
      <span className="final-mic">🎙 해설</span>
      <p>{`관중 여러분, 기다리셨습니다! 드디어 포켓몬 월드 토너먼트 결승전입니다!\n\n파죽지세로 올라온 ${me} 선수, 그리고 맞서는 상대는 ${foe}! 우승 트로피는 과연 누구의 손에?!`}</p>
    </div>
  );
}

export function FacilityScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  if (!slot) return null;
  const st = slot.facility;
  if (st && st.id !== facilityEntry.id) facilityEntry.id = st.id;
  return st ? <Hub st={st} /> : <Entry id={facilityEntry.id} />;
}

/** `num` = the number key that presses it (in a [data-numkeys] list); `noTera` = its sheet leaves the Tera type out. */
export function MonCard({ m, on, off, onClick, note, num, noTera }: { m: Mon; on?: boolean; off?: boolean; onClick?: () => void; note?: string; num?: number; noTera?: boolean }) {
  const [sheet, setSheet] = useState(false);
  const { swallow, ...hold } = useLongPress(() => setSheet(true));
  return (
    <button className={'card' + (on ? ' sel' : '') + (off ? ' off' : '') + (m.golden ? ' golden' : '')} {...hold} {...(num ? { 'data-num': true } : {})} onClick={() => { if (!swallow()) onClick?.(); }} style={{ alignItems: 'center', color: 'var(--ink)', position: 'relative', cursor: onClick ? undefined : 'default', WebkitTouchCallout: 'none', userSelect: 'none' }}>
      <span role="button" className="chip" title="자세히" style={{ position: 'absolute', top: 4, right: 4, fontSize: 10, padding: '1px 6px', cursor: 'pointer' }} onClick={e => { e.stopPropagation(); sfx('select'); setSheet(true); }}>정보</span>
      {sheet && createPortal(<div onClick={e => e.stopPropagation()}><MonSheet mon={m} noTera={noTera} onClose={() => setSheet(false)} /></div>, document.body)}
      {!!num && <span style={{ position: 'absolute', top: 4, left: 4 }}><Kbd k={String(num)} /></span>}
      {m.golden && <span className="golden-tag">✦ 황금 뽑기</span>}
      <Sprite species={m.species} size={56} shiny={m.shiny} />
      <span style={{ fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)}</span>
      <span className="tip-u" style={{ fontSize: 10 }} data-tip={abilityTip(m.ability)}>특성 {koAbility(m.ability)}</span>
      <span className="muted" style={{ fontSize: 10 }}>{m.item ? koItem(m.item) : '도구 없음'}{limited(m.species) ? ' · 제한' : ''}</span>
      {(m.upgraded || m.gmax) && <span style={{ fontSize: 10, color: 'var(--gold)', fontWeight: 700 }}>🌟 {m.gmax ? '거다이맥스 가능' : '강화됨'}</span>}
      {note && <span style={{ fontSize: 10, color: 'var(--bad)' }}>{note}</span>}
    </button>
  );
}

/** First visit: the core of each facility in a few lines (skippable, reopened with the ? button). */
const HELP: Record<FacilityId, string[]> = {
  tower: ['포켓몬 박스의 포켓몬 3마리로 싱글배틀 연승에 도전해요.', '7연승마다 한 세트. 21·49번째에 타워 타이쿤이 나와요.', '이기면 TP를 받고, 보스를 이기면 상징을 받아요.'],
  house: ['내 포켓몬 2마리와 파트너 2마리로 멀티배틀(2:2)을 해요.', 'NPC 파트너 또는 친구와 함께 할 수 있어요.', '21·49번째에 샤틀레느 자매 두 명이 나와요.'],
  factory: ['대여 포켓몬 6마리 중 3마리를 골라 싸워요.', '메가진화 · Z기술 · 다이맥스 · 테라스탈은 나도 상대도 쓸 수 없고, 가방도 못 써요. 지닌 도구는 그대로 효과가 있어요.', '이기면 상대 포켓몬 1마리와 교환할 수 있어요. 교환하면 팀의 약점이 어떻게 바뀌는지도 보여 줘요.', '7연승이 한 세트예요. 세트가 지날수록 상대의 등급이 높아지고, 21 · 42번째에 팩토리 헤드가 나와요.'],
  roulette: ['대여 포켓몬 3마리로 싸워요.', '전투 전에 룰렛이 저절로 돌아 그 전투의 효과(날씨, 상태이상, 레벨…)가 정해져요.', '이기면 상대 포켓몬 1마리와 교환할 수 있어요.'],
  adversity: ['내 포켓몬 3마리로 층을 올라가는 로그라이크예요.', '층마다 문을 골라요: 트레이너 / 강한 트레이너(보상) / 휴식.', 'HP와 상태이상은 전투가 끝나도 이어져요. 10층마다 강자가 기다려요.', '블랙은 배틀 기믹 사용, 초전설·환상도 한 마리까지 데려갈 수 있어요. 화이트는 기믹·패시브·초전설·환상 없이.'],
  pwt: ['내 포켓몬 3마리로 8명 토너먼트(8강·4강·결승)에 나가요.', '상대는 각 지방의 관장·사천왕·챔피언이에요.', '친구와 방을 만들면 한 대진표에 함께 들어가요.'],
  luck: ['포켓몬·기술·특성·도구·노력치까지 전부 무작위인 대여 포켓몬으로 32강 토너먼트에 나가요.', '라운드마다 증강을 하나 골라요 (상대도 같은 등급).', '이기면 상대에게서 포켓몬 1마리, 또는 기술·특성·도구 하나를 가져오고, 포켓몬마다 기술·특성·도구·노력치·포켓몬 중 하나를 새로 뽑아요.', '토너먼트마다 행운 코인 1개: 처음 대여(고른 포켓몬은 그대로)나 증강 세 개를 다시 뽑거나, 꽝이 난 랜덤 강화를 바로 다시 시도해요.', '대여 후보와 포켓몬 뽑기에서 드물게(2%) 금지급 전설이 나오는 황금 뽑기, 라운드 사이 가끔(20%) 나타나는 운명의 동전도 있어요.', '라운드 보상의 랜덤 강화(메가진화·거다이맥스·원시회귀·로토무 폼 같은 더 강한 모습, 25%는 꽝): 성공하면 토너먼트에 한 번, 꽝이면 다음 보상 때 다시 시도해요. 토너먼트마다 한 번: 승리 보상 대신 증강 교체(내 증강 하나를 상대의 같은 등급 증강과 바꾸기). NPC도 똑같이 해요.', '싱글 3대3 또는 더블 4대4(대여 8마리 중 4마리)로 나갈 수 있어요.', '이상한 조합으로 이기면 기묘한 조합 도감(기록 화면)에 올라요. 운빨 업적을 달성하면 TP를 받아요.'],
};
function FacilityHelp({ id, onClose }: { id: FacilityId; onClose: () => void }) {
  return (
    <Modal title={`${FACILITIES[id].name} 안내`} onClose={onClose}>
      <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{HELP[id].map(t => <li key={t}>{t}</li>)}</ul>
      {id === 'factory' && <div style={{ marginTop: 8 }}><RentalLegend open /></div>}
      <button className="btn primary" style={{ marginTop: 12, width: '100%' }} onClick={onClose}>알겠어요</button>
    </Modal>
  );
}

function Entry({ id }: { id: FacilityId }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null))!;
  const def = FACILITIES[id];
  const [level, setLevel] = useState<FacilityLevel>(50);
  const [picked, setPicked] = useState<string[]>([]);
  const [partner, setPartner] = useState(0);
  const [help, setHelp] = useState(!(slot.meta.seenHelp ?? []).includes(id));
  const closeHelp = () => { setHelp(false); updateSlot(x => { if (!(x.meta.seenHelp ??= []).includes(id)) x.meta.seenHelp.push(id); }); };
  const [mode, setMode] = useState<'black' | 'white'>('black');
  const [doubles, setDoubles] = useState(false); // 완전 운빨 대전: 4 against 4 in doubles
  const box = slot.meta.storage?.mons ?? [];
  const team = picked.map(u => box.find(m => m.uid === u)!).filter(Boolean);
  const legends = facilityLegends(id, mode);
  const problem = def.rental ? null : teamProblem(team, def.size, legends);
  const rec = slot.meta.facilities?.[recordKey(id, level, id === 'luck' && doubles)];
  const start = () => {
    const s = startFacility(id, level, team, partner, undefined, mode, id === 'luck' && doubles);
    s.entry = { uids: picked, partner };
    updateSlot(x => { x.facility = s; });
    sfx('confirm');
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread" style={{ flexWrap: 'nowrap', gap: 8 }}><h1 style={{ minWidth: 0, fontSize: 'clamp(18px, 5.4vw, 28px)' }}>{def.name}</h1><div className="row" style={{ flexWrap: 'nowrap', flexShrink: 0 }}><BgmButton /><button className="btn small" onClick={() => setHelp(true)} aria-label="안내">?</button><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div></div>
      {help && <FacilityHelp id={id} onClose={closeHelp} />}
      <p className="muted">{def.desc}</p>
      <div className="box col" style={{ gap: 10 }}>
        <div className="row">
          <span>레벨</span>
          <div className="tabs">{([50, 100] as const).map(l => <button key={l} className={'tab' + (level === l ? ' on' : '')} onClick={() => setLevel(l)}>Lv.{l}</button>)}</div>
          <span className="muted" style={{ fontSize: 12 }}>최고 기록 {rec?.best ?? 0}연승{rec?.silver ? ' · 은 상징' : ''}{rec?.gold ? ' · 금 상징' : ''}</span>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>{legends === 'one' ? '초전설·환상은 한 마리까지 데려갈 수 있고 (블랙 모드)' : '초전설·환상은 참가할 수 없고'}, 600족·준전설·희귀 포켓몬은 합쳐서 한 마리만 데려갈 수 있어요. 같은 포켓몬과 같은 도구는 겹칠 수 없어요. 레벨은 {ro(`Lv.${level}`)} 맞춰져요.</span>
        {!def.rental && (
          <>
            <h3>데려갈 포켓몬 {picked.length}/{def.size}</h3>
            <TeamPresets picked={picked} size={def.size} onLoad={setPicked} allow={m => legendOk(m.species, legends)} />
            {!box.length && <p>포켓몬 박스에 포켓몬이 없어요. 타워 로비의 스카우트에서 포켓몬을 데려오세요.</p>}
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
              {box.map(m => {
                const on = picked.includes(m.uid);
                const note = legendOk(m.species, legends) ? undefined : '참가 불가';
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
            <span>방식</span>
            <div className="tabs">
              <button className={'tab' + (!doubles ? ' on' : '')} onClick={() => setDoubles(false)}>싱글 3대3</button>
              <button className={'tab' + (doubles ? ' on' : '')} onClick={() => setDoubles(true)}>더블 4대4</button>
            </div>
            <span className="muted" style={{ fontSize: 12 }}>{doubles ? '대여 8마리 중 4마리를 골라 더블배틀로 싸워요. 기록은 따로 남아요.' : '대여 6마리 중 3마리를 골라 싱글배틀로 싸워요.'}</span>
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
        {!def.rental && team.length > 0 && <TeamTypeChart mons={team} />}
        {problem && picked.length > 0 && <p style={{ color: 'var(--bad)' }}>{problem}</p>}
        <button className="btn primary" disabled={!!problem} onClick={start}>{id === 'luck' ? '혼자 도전 (32강부터)' : '도전 시작'}</button>
      </div>
    </div>
  );
}

function Hub({ st }: { st: FacilityState }) {
  const def = FACILITIES[st.id];
  // 운빨 대전: move and ability texts show its own versions while here.
  setLuckText(st.id === 'luck');
  useEffect(() => () => setLuckText(false), []);
  // Tournament facilities: the rounds of one bracket.
  const TOUR = st.id === 'luck' ? LUCK_ROUNDS : st.id === 'pwt' ? PWT_ROUNDS : null;
  const [view, setView] = useState<'hub' | 'battle' | 'won' | 'lost' | 'roulette'>(st.lost ? 'lost' : st.save ? 'battle' : 'hub');
  const [bp, setBp] = useState(0);
  const save = (fn: (s: FacilityState) => void) => updateSlot(x => { if (x.facility) fn(x.facility); });
  // A tournament won or a symbol earned: sparkles and a banner.
  useEffect(() => {
    if (view !== 'won') return;
    if (TOUR && st.wins % TOUR.length === 0) celebrateShiny('🏆 토너먼트 우승!');
    else if (def.bosses.includes(st.wins)) celebrateShiny(def.bosses.indexOf(st.wins) ? '◆ 금 상징 획득!' : '◇ 은 상징 획득!');
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  // Outside battles the facility plays the lobby music (the battle starts its own track).
  // Outside battles: the next trainer's encounter theme in the hub (a long streak gets the big one).
  useEffect(() => {
    if (view === 'battle') return;
    if (view === 'won' || view === 'lost') return music('');
    music(st.wins >= 50 ? 'encounter_final' : st.opponent ? encounterTrack(st.opponent.sprite) : 'town');
  }, [view, st.wins]); // eslint-disable-line react-hooks/exhaustive-deps
  const quit = (lost: boolean) => {
    updateSlot(x => { if (x.facility) { loseFacility(x.facility, x.meta, true); x.facility = undefined; } });
    if (!lost) toast('도전을 그만두었어요.');
    go('lobby');
  };

  // The steps between battles (rentals, rewards, augments, swaps) can be left too, not only the hub.
  const leave = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <BgmButton />
        <button className="btn small" onClick={async () => { if ((await askYes('도전을 그만둘까요? 기록은 여기까지 남아요.'))) quit(false); }}>그만두기</button>
      </div>
      {body}
    </div>
  );

  // A battle's result (also one that ended before a reload: saved as st.ended the moment it ended).
  function settle(o: ControllerOutcome, after: Mon[], odd: OddFind[]) {
    if (odd.length) noteOdd(odd);
    if (o.winner === 'p1') {
      let got = 0;
      // 운빨 업적: the team and augments as they won (a won tournament resets them).
      const luck = st.id === 'luck' ? winStats(st.team, st.augs ?? [], (st.wins + 1) % LUCK_ROUNDS.length === 0, { doubles: !!st.rules?.doubles }) : null;
      updateSlot(x => { if (x.facility) {
        // 하나의 난관: HP, status and PP stay as the battle left them.
        if (x.facility.adv) x.facility.team = x.facility.team.map(m => { const a = after.find(z => z.uid === m.uid); return a ? { ...m, hp: a.hp, status: a.status, moves: a.moves } : m; }); got = winShared(x.facility, x.meta); if (x.facility.id === 'roulette') got += rouletteAfterWin(x.facility, x.meta); } });
      setBp(got);
      if (luck) noteLuck(luck);
      setView('won');
    } else {
      updateSlot(x => { if (x.facility) loseFacility(x.facility, x.meta); });
      setView('lost');
    }
  }
  const settled = useRef(false);
  useEffect(() => { if (st.ended && view !== 'battle' && !settled.current) { settled.current = true; settle(st.ended.o, st.ended.after, []); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (st.ended && view !== 'battle') return null;

  // Factory / roulette: choose rentals first.
  // (A tournament just won shows its win first.)
  if (st.rentalOffer && view !== 'won' && st.id === 'factory') return leave(<FactoryPick st={st} onPick={idx => save(s => pickRentals(s, idx))} />);
  if (st.rentalOffer && view !== 'won') return leave(<RentalPick st={st} onPick={idx => save(s => pickRentals(s, idx))} coins={st.coins}
    onReroll={st.id === 'luck' ? keep => save(s => { if (!s.coins) return; s.coins--; s.rentalOffer = rerollRentals(s.rentalOffer!, keep, s.seed + s.wins * 1013 + 77, s.level, undefined, !!s.rules?.doubles); }) : undefined} />);
  if (st.adv && view === 'hub') {
    return <AdversityHub st={st} onFight={() => setView('battle')} onQuit={async () => { if ((await askYes('도전을 그만둘까요? 기록은 여기까지 남아요.'))) quit(false); }} />;
  }
  if (st.luckReward && !st.swapOffer && view === 'hub') {
    return leave(<LuckRewardView reward={st.luckReward} team={st.team} seed={st.seed + st.wins * 389} level={st.level} doubles={!!st.rules?.doubles} onChange={(r, t) => save(s => { s.luckReward = r ?? undefined; s.team = t; })}
      canUpgrade={!st.upgradeUsed} onUpgradeUsed={hit => { if (hit) save(s => { s.upgradeUsed = true; }); noteLuck(hit ? { upgradeHits: 1 } : { upgradeMisses: 1 }); }}
      coins={st.coins ?? 0} onSpendCoin={() => save(s => { if (s.coins) s.coins--; })} />);
  }
  if (st.flip && !st.swapOffer && !st.luckReward && view === 'hub') {
    return leave(<CoinFlip flip={st.flip} augs={st.augs ?? []}
      onThrow={() => { if (st.flip && !st.flip.thrown) noteLuck(st.flip.heads ? { heads: 1 } : { tails: 1 }); save(s => { if (s.flip && !s.flip.thrown) { s.flip = freshFlip(s.flip, s.augs ?? []); const r = applyFlip(s.flip, s.augs ?? [], s.augOffer); s.augs = r.augs; s.augOffer = r.offer; s.flip.thrown = true; } }); }}
      onDone={() => save(s => { s.flip = undefined; })} />);
  }
  if (st.augOffer && !st.swapOffer && view === 'hub') {
    const rng = new Rng(st.seed + st.wins * 97 + (st.augRerolled?.length ?? 0));
    return leave(<AugPick offers={st.augOffer} title={`${LUCK_ROUNDS[st.wins % LUCK_ROUNDS.length]} 증강 선택`} extra={0}
      canReroll={i => !(st.augRerolled ?? []).includes(i)}
      onReroll={i => save(s => { s.augOffer = augReroll(rng, s.augOffer!, i, s.augs ?? []); (s.augRerolled ??= []).push(i); })}
      onPick={k => save(s => { (s.augs ??= []).push(k); s.augOffer = undefined; s.augRerolled = undefined; })}
      coins={st.coins} onRerollAll={() => save(s => { if (!s.coins || !s.augOffer) return; s.coins--; s.augOffer = rerollAllAugs(s.seed + s.wins * 61 + 5, s.augOffer, s.augs ?? []); s.augRerolled = []; })} />);
  }
  if (st.swapOffer && view === 'hub' && st.id === 'luck') return leave(<LuckSwap team={st.team} foe={st.swapOffer} onDone={t => save(s => { if (t) s.team = t; s.swapOffer = undefined; s.swapAugs = undefined; })}
    augs={st.augs} foeAugs={st.augSwapUsed ? undefined : st.swapAugs}
    onAugSwap={(a, b) => { save(s => { s.augs = applyAugSwap(s.augs ?? [], a, b); s.augSwapUsed = true; s.swapOffer = undefined; s.swapAugs = undefined; }); noteLuck({ augSwaps: 1 }); }} />);
  if (st.swapOffer && view === 'hub' && st.id === 'factory') return leave(<FactorySwap st={st} onDone={(a, b) => save(s => { if (a >= 0) swapRental(s, a, b); else s.swapOffer = undefined; })} />);
  if (st.swapOffer && view === 'hub') return leave(<Swap st={st} onDone={(a, b) => save(s => { if (a >= 0) swapRental(s, a, b); else s.swapOffer = undefined; })} />);

  if (view === 'battle') return <FacilityBattle st={st} onEnd={settle} />;
  if (view === 'roulette') return <RouletteView st={st} onDone={walkover => {
    if (!walkover) return setView('battle');
    let got = 0;
    updateSlot(x => { if (x.facility) { got = winShared(x.facility, x.meta); got += rouletteAfterWin(x.facility, x.meta); } });
    setBp(got);
    setView('won');
  }} />;
  if (view === 'won') {
    return (
      <div className="box col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
        <h2>{st.wins}연승!</h2>
        {!!TOUR && st.wins % TOUR!.length === 0 && <p style={{ color: 'var(--gold)', fontWeight: 700 }}>🏆 토너먼트 우승! ({st.wins / TOUR!.length}번째)</p>}
        <p>{bp.toLocaleString()} TP를 받았다!{def.bosses.includes(st.wins) ? ' 상징을 손에 넣었다!' : ''}</p>
        <button className="btn primary" onClick={() => setView('hub')}>계속</button>
      </div>
    );
  }
  /** Quick retry: the same team from the external box (own Pokemon) or fresh rentals; same level, mode and partner. */
  const retry = () => {
    let ok = true;
    updateSlot(x => {
      const box = x.meta.storage?.mons ?? [];
      const team = def.rental ? [] : (st.entry?.uids ?? []).map(u => box.find(m => m.uid === u)).filter(Boolean) as Mon[];
      if (!def.rental && team.length !== def.size) { ok = false; return; }
      const n = startFacility(st.id, st.level, team, st.entry?.partner ?? 0, undefined, st.adv?.mode, !!st.rules?.doubles);
      n.entry = st.entry;
      x.facility = n;
    });
    if (!ok) { toast('맡겨 둔 포켓몬이 바뀌어서 다시 골라야 해요.'); updateSlot(x => { x.facility = undefined; }); return; }
    sfx('confirm');
    setView('hub');
  };
  if (view === 'lost') {
    return (
      <div className="box col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
        <h2>도전 종료</h2>
        <p>{st.wins}연승으로 도전이 끝났다.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn primary" onClick={() => retry()}>{def.rental ? '다시 도전 (새 대여 포켓몬)' : '같은 팀으로 다시 도전'}</button>
          <button className="btn" onClick={() => { updateSlot(x => { x.facility = undefined; }); go('lobby'); }}>로비로</button>
        </div>
      </div>
    );
  }
  const op = st.opponent;
  const boss = isBossBattle(def, st.wins);
  // Long streaks: the hall gets louder and brighter.
  const heat = st.wins >= 50 ? 'blaze' : st.wins >= 20 ? 'hot' : '';
  return (
    <div className={'col streak ' + heat} style={{ gap: 12 }}>
      {heat && <div className="streak-banner">{heat === 'blaze' ? `🔥 ${st.wins}연승! 관중석이 들끓고 있다!` : `✨ ${st.wins}연승! 관중이 술렁이기 시작했다…`}</div>}
      {st.id === 'pwt' && st.wins % PWT_ROUNDS.length === PWT_ROUNDS.length - 1 && <FinalCall key={st.wins} me={currentSlot().character.name} foe={`${op.title} ${op.name}`} />}
      <div className="spread"><h1>{def.name} · Lv.{st.level}</h1>{st.id === 'luck' && <span className="chip" title="대여 포켓몬이나 증강 선택지를 다시 뽑거나, 꽝이 난 랜덤 강화를 바로 다시 시도할 수 있어요. 토너먼트가 끝나면 사라져요.">🪙 행운 코인 {st.coins ?? 0}</span>}<span className="chip">{TOUR ? `${Math.floor(st.wins / TOUR!.length) + 1}번째 토너먼트 · ${TOUR![st.wins % TOUR!.length]} · ${st.wins}연승 중` : `${st.wins}연승 중 · ${setIndex(st.wins) + 1}번째 세트`}</span></div>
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
        {st.id === 'factory' && <p className="muted" style={{ fontSize: 12, margin: 0 }}>🗒 접수원: {factoryHint(op)}</p>}
      </div>
      <div className="box col" style={{ gap: 8 }}>
        {!!st.augs?.length && <AugBar keys={st.augs} label="나의 증강" />}
        {!!op.augs?.length && <AugBar keys={op.augs} label="상대 증강" />}
        <h3>나의 포켓몬{st.partner ? ` · 파트너 ${st.partner.name}` : ''}</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {st.team.map((m, i) => <MonCard key={m.uid + i} m={m} noTera={st.id === 'factory'} onClick={i > 0 ? () => save(s => { const t = s.team.splice(i, 1)[0]; s.team.unshift(t); }) : undefined} note={i === 0 ? '선두' : undefined} />)}
          {st.partner?.team.map(m => <MonCard key={m.uid} m={m} note="파트너" />)}
        </div>
        <span className="muted" style={{ fontSize: 11 }}>포켓몬을 누르면 선두로 바꿔요.</span>
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => { sfx('confirm'); setView(st.id === 'roulette' ? 'roulette' : 'battle'); }}>{boss ? '보스에게 도전' : '도전'}</button>
        <button className="btn" onClick={() => go('lobby')}>쉬기 (이어서 할 수 있어요)</button>
        <button className="btn dark" onClick={async () => { if ((await askYes('도전을 그만둘까요? 연승 기록이 여기서 끝나요.'))) quit(false); }}>그만두기</button>
      </div>
    </div>
  );
}

export function RentalPick({ st, onPick, coins, onReroll }: { st: FacilityState; onPick: (idx: number[]) => void; coins?: number; onReroll?: (keep: number[]) => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const n = teamSize(st);
  // A 황금 뽑기 among the rentals: a moment of fanfare once.
  const gold = st.rentalOffer!.filter(m => m.golden).map(m => m.uid).join();
  useEffect(() => { if (gold) celebrateShiny('✦ 황금 뽑기!'); }, [gold]);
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
      {onReroll && !!coins && sel.length < st.rentalOffer!.length && (
        <button className="btn coin-btn" onClick={() => { sfx('confirm'); onReroll(sel); }}>🪙 행운 코인으로 {sel.length ? '고르지 않은 포켓몬만' : `${st.rentalOffer!.length}마리 모두`} 다시 뽑기 <span className="muted">(코인 {coins}개{sel.length ? ` · 고른 ${sel.length}마리는 그대로` : ''})</span></button>
      )}
      <button className="btn primary" disabled={sel.length !== n} onClick={() => onPick(sel)}>이 {n}마리로 시작</button>
    </div>
  );
}

/** 기묘한 조합 도감: new funny pairings from a won battle go into the book (and pay TP). */
export function noteOdd(finds: OddFind[]) {
  let fresh: OddFind[] = [];
  updateSlot(x => { fresh = recordOdd(x.meta, finds); });
  if (!fresh.length) return;
  sfx('level');
  toast(`📜 기묘한 조합 도감에 올랐다: ${fresh.map(f => f.label).join(', ')} (+${(fresh.length * ODD_BP).toLocaleString()} TP)`);
  noteLuck({});
}

/** 완전 운빨 대전 업적: count what happened; each newly reached one pays its TP. */
export function noteLuck(add: Partial<LuckStats>) {
  let got: ReturnType<typeof luckNote> = [];
  updateSlot(x => { got = luckNote(x.meta, add); });
  for (const a of got) toast(`🏅 운빨 업적 「${a.name}」 달성! (+${(a.bp).toLocaleString()} TP)`);
  if (got.length) sfx('level');
}

/** 운명의 동전: throw it (heads: a random augment; tails: one of yours is lost) or walk past. */
/** The coin is applied and saved the moment it is thrown (onThrow), before it lands: reloading can't dodge tails. */
export function CoinFlip({ flip, augs, onThrow, onDone }: { flip: Flip; augs: string[]; onThrow: () => void; onDone: () => void }) {
  const [phase, setPhase] = useState<'ask' | 'spin' | 'shown'>(flip.thrown ? 'shown' : 'ask');
  useEffect(() => {
    if (phase !== 'spin') return;
    const t = setTimeout(() => { setPhase('shown'); sfx(flip.heads ? 'level' : 'faint'); if (flip.heads) celebrateShiny('앞면!'); }, 1600);
    return () => clearTimeout(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="box col" style={{ gap: 12, alignItems: 'center', textAlign: 'center' }}>
      <h2>운명의 동전</h2>
      <div className={'fate-coin' + (phase === 'spin' ? ' spin' : '') + (phase === 'shown' ? (flip.heads ? ' heads' : ' tails') : '')}><img src={`${PR}/items/amulet_coin.png`} alt="" width={72} height={72} className="px" /></div>
      {phase === 'ask' && <>
        <p>길 위에 낡은 동전 하나가 빛나고 있다. 던져 볼까?</p>
        <p className="muted" style={{ fontSize: 12 }}>앞면이면 무작위 증강 하나를 얻고(등급도 무작위), 뒷면이면 가진 증강 하나를 잃는다.{augs.length ? '' : ' 지금은 잃을 증강이 없다.'}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn primary" onClick={() => { sfx('confirm'); onThrow(); setPhase('spin'); }}>던진다</button>
          <button className="btn" onClick={() => onDone()}>그냥 지나간다</button>
        </div>
      </>}
      {phase === 'shown' && <>
        <b style={{ fontSize: 20, color: flip.heads ? 'var(--gold)' : 'var(--bad)' }}>{flip.heads ? '앞면!' : '뒷면…'}</b>
        {flip.heads && flip.aug && <div style={{ maxWidth: 320, width: '100%' }}><AugCard k={flip.aug} /></div>}
        {!flip.heads && (flip.lost ? <><span>증강을 하나 잃었다.</span><div style={{ maxWidth: 320, width: '100%', opacity: 0.6 }}><AugCard k={flip.lost} /></div></> : <span>잃을 증강이 없어서 아무 일도 없었다.</span>)}
        <button className="btn primary" onClick={() => onDone()}>계속</button>
      </>}
    </div>
  );
}

/** A rental's details at a glance (no need to open its sheet): types, real stats at this level (the nature's ↑ / ↓ marked)
 *  and its moves coloured by type. */
export function MoveList({ m }: { m: Mon }) {
  const st = calcStats(m), sp = species(m.species), n = Dex.natures.get(m.nature);
  const LAB: [keyof typeof st, string][] = [['hp', 'H'], ['atk', 'A'], ['def', 'B'], ['spa', 'C'], ['spd', 'D'], ['spe', 'S']];
  return (
    <div className="rent-detail">
      <div className="row" style={{ gap: 3, justifyContent: 'center' }}>{sp.types.map(t => <TypeBadge key={t} type={t} />)}</div>
      <div className="rent-stats">{LAB.map(([k, l]) => <span key={k} className={n.plus === k ? 'up' : n.minus === k ? 'down' : ''}><i>{l}</i>{st[k]}</span>)}</div>
      <div className="rent-moves">{m.moves.map(x => <span key={x.id} className={'type t-' + moveType(x.id)}>{koMove(x.id)}</span>)}</div>
    </div>
  );
}

export function Swap({ st, onDone }: { st: FacilityState; onDone: (mine: number, theirs: number) => void }) {
  const [theirs, setTheirs] = useState<number | null>(null);
  return (
    <div className="col" style={{ gap: 12 }}>
      <h1>포켓몬 교환</h1>
      <p className="muted">방금 이긴 상대의 포켓몬 1마리와 교환할 수 있어요.</p>
      <h3>상대의 포켓몬</h3>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {st.swapOffer!.map((m, i) => <div key={m.uid} className="col" style={{ gap: 2 }}><MonCard m={m} on={theirs === i} onClick={() => setTheirs(i)} /><MoveList m={m} /></div>)}
      </div>
      {theirs !== null && (
        <>
          <h3>내보낼 포켓몬</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {st.team.map((m, i) => <div key={m.uid} className="col" style={{ gap: 2 }}><MonCard m={m} onClick={() => { sfx('confirm'); onDone(i, theirs); }} /><MoveList m={m} /></div>)}
          </div>
        </>
      )}
      <button className="btn dark" onClick={() => onDone(-1, 0)}>교환하지 않는다</button>
    </div>
  );
}

/** 완전 운빨 대전 win reward: take one of the beaten opponent's Pokémon, or only one of its moves, its ability or its
 * held item for one of yours. */
type Take = { kind: 'mon' } | { kind: 'move'; id: string } | { kind: 'ability' } | { kind: 'item' };
export function LuckSwap({ team, foe, onDone, augs = [], foeAugs, onAugSwap }: { team: Mon[]; foe: Mon[]; onDone: (team: Mon[] | null) => void; augs?: string[]; foeAugs?: string[]; onAugSwap?: (mine: string, theirs: string) => void }) {
  const [augFrom, setAugFrom] = useState<string | null>(null);
  const [pick, setPick] = useState<{ f: number; take: Take } | null>(null);
  const [mineIdx, setMineIdx] = useState<number | null>(null);
  const give = (i: number, slot?: number) => {
    const p = pick!, src = foe[p.f], t = team.map(x => ({ ...x, moves: [...x.moves] }));
    if (p.take.kind === 'mon') t[i] = src;
    else if (p.take.kind === 'ability') t[i].ability = src.ability;
    else if (p.take.kind === 'item') t[i].item = src.item;
    else { const mv = { id: p.take.id, pp: maxPP(p.take.id) }; if (slot === undefined) t[i].moves.push(mv); else t[i].moves[slot] = mv; }
    sfx('confirm');
    onDone(t);
  };
  const label = (tk: Take, m: Mon) => tk.kind === 'mon' ? `${koSpecies(m.species)} 데려오기` : tk.kind === 'move' ? `기술 「${koMove(tk.id)}」` : tk.kind === 'ability' ? `특성 「${koAbility(m.ability)}」` : `도구 「${koItem(m.item!)}」`;
  if (pick) {
    const src = foe[pick.f], tk = pick.take;
    const target = mineIdx !== null ? team[mineIdx] : null;
    return (
      <div className="col" style={{ gap: 12 }}>
        <h1>승리 보상</h1>
        <p>가져올 것: <b>{label(tk, src)}</b> <span className="muted">— {tk.kind === 'mon' ? '내보낼 포켓몬을 고르세요.' : '받을 포켓몬을 고르세요.'}</span></p>
        {!target && (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {team.map((m, i) => {
              const knows = tk.kind === 'move' && m.moves.some(x => x.id === tk.id);
              // Facility rule: no two of the same species (forms count as one) or the same held item in a team.
              const base = (sp: string) => species(sp).baseSpecies;
              const dup = tk.kind === 'mon' ? team.some((x, j) => j !== i && base(x.species) === base(src.species))
                : tk.kind === 'item' ? team.some((x, j) => j !== i && !!src.item && x.item === src.item) : false;
              const off = knows || dup;
              return (
                <div key={m.uid} className="col" style={{ gap: 2, opacity: off ? 0.5 : 1 }}>
                  <MonCard m={m} note={knows ? '이미 알고 있다' : dup ? (tk.kind === 'mon' ? '같은 포켓몬이 이미 있다' : '같은 도구를 가진 포켓몬이 있다') : tk.kind === 'ability' ? `지금: ${koAbility(m.ability)}` : tk.kind === 'item' ? `지금: ${m.item ? koItem(m.item) : '없음'}` : undefined}
                    onClick={() => { if (off) return; if (tk.kind === 'move' && m.moves.length >= 4) { sfx('select'); setMineIdx(i); } else give(i); }} />
                  {tk.kind !== 'mon' && <MoveList m={m} />}
                </div>
              );
            })}
          </div>
        )}
        {target && tk.kind === 'move' && (
          <div className="col" style={{ gap: 6 }} data-numkeys>
            <span><b>{koMove(tk.id)}</b> 대신 잊을 기술을 고르세요.</span>
            {target.moves.map((x, j) => <button key={x.id} className="btn" style={{ textAlign: 'left' }} onClick={() => give(mineIdx!, j)}><MoveInfo id={x.id} pp={x.pp} /></button>)}
          </div>
        )}
        <button className="btn dark" data-esc onClick={() => { setPick(null); setMineIdx(null); }}><Kbd k="Esc" />다른 것 고르기</button>
      </div>
    );
  }
  return (
    <div className="col" style={{ gap: 12 }}>
      <h1>승리 보상</h1>
      <p className="muted">방금 이긴 상대에게서 하나를 가져올 수 있어요: 포켓몬 1마리와 교환하거나, 그 포켓몬의 기술 하나·특성·도구 중 하나만.</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {foe.map((m, f) => (
          <div key={m.uid} className="box col" style={{ gap: 4, padding: 8 }}>
            <MonCard m={m} />
            <button className="btn small primary" onClick={() => { sfx('select'); setPick({ f, take: { kind: 'mon' } }); }}>🎲 포켓몬째로 교환</button>
            {m.moves.map(x => <button key={x.id} className="btn small" style={{ textAlign: 'left' }} onClick={() => { sfx('select'); setPick({ f, take: { kind: 'move', id: x.id } }); }}><MoveInfo id={x.id} /></button>)}
            <button className="btn small" style={{ textAlign: 'left' }} title={koAbilityDesc(m.ability)} onClick={() => { sfx('select'); setPick({ f, take: { kind: 'ability' } }); }}>✨ 특성: {koAbility(m.ability)}</button>
            {m.item && <button className="btn small" style={{ textAlign: 'left' }} onClick={() => { sfx('select'); setPick({ f, take: { kind: 'item' } }); }}>🎒 도구: {koItem(m.item)}</button>}
          </div>
        ))}
      </div>
      {onAugSwap && !!foeAugs?.length && !!augs.length && <AugSwap augs={augs} foeAugs={foeAugs} from={augFrom} setFrom={setAugFrom} onSwap={(a, b) => { sfx('confirm'); onAugSwap(a, b); }} />}
      <button className="btn dark" onClick={() => onDone(null)}>아무것도 가져가지 않는다</button>
    </div>
  );
}

/** 증강 교체: once a tournament, instead of taking something from the beaten team, one of your augments for one of
 * theirs of the same tier. */
function AugSwap({ augs, foeAugs, from, setFrom, onSwap }: { augs: string[]; foeAugs: string[]; from: string | null; setFrom: (k: string | null) => void; onSwap: (mine: string, theirs: string) => void }) {
  const any = augs.some(a => augSwapChoices(a, foeAugs, augs).length);
  return (
    <div className="box col" style={{ gap: 8 }}>
      <b>🔁 증강 교체 <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>(토너먼트에 한 번 · 위의 보상 대신)</span></b>
      <AugBar keys={foeAugs} label="상대 증강" />
      {!any && <span className="muted" style={{ fontSize: 12 }}>나와 같은 등급인 상대 증강이 없어서 바꿀 수 없어요.</span>}
      {any && !from && (
        <>
          <span className="muted" style={{ fontSize: 12 }}>내놓을 내 증강을 고르세요. 같은 등급인 상대 증강과 바꿀 수 있어요.</span>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {augs.filter(a => augSwapChoices(a, foeAugs, augs).length).map(a => <AugCard key={a} k={a} onClick={() => { sfx('select'); setFrom(a); }} />)}
          </div>
        </>
      )}
      {from && (
        <>
          <span className="muted" style={{ fontSize: 12 }}>대신 받을 상대 증강을 고르세요.</span>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {augSwapChoices(from, foeAugs, augs).map(k => <AugCard key={k} k={k} onClick={() => onSwap(from, k)} />)}
          </div>
          <button className="btn small dark" data-esc onClick={() => setFrom(null)}><Kbd k="Esc" />다른 증강 고르기</button>
        </>
      )}
    </div>
  );
}

function FacilityBattle({ st, onEnd }: { st: FacilityState; onEnd: (o: ControllerOutcome, after: Mon[], odd: OddFind[]) => void }) {
  const done = useRef(false);
  const side = useRef<Mon[]>([]);
  const odd = useRef(new OddTracker('p1'));
  const feed = useMemo(() => {
    music(battleTrack({ kind: st.opponent.boss ? 'boss' : 'trainer', region: 'hoenn', stage: st.opponent.boss && st.opponent.skill >= 4 ? 10 : 9, sprite: st.opponent.sprite }));
    const { p1, cfg } = facilityBattle(st);
    side.current = p1;
    const ctl = new BattleController(cfg);
    const side0 = side;
    ctl.on((side, evs) => {
      if (side === 'p1' && st.id === 'luck') odd.current.see(evs);
      // The end is saved at once: a reload during the end animations gives the result, never the last turn again.
      const end = side === 'p1' ? evs.find(e => e.t === 'end') : undefined;
      if (end && end.t === 'end') {
        const after = side0.current.map(m => ({ ...m }));
        updateSlot(x => { if (x.facility) { x.facility.save = undefined; x.facility.ended = { o: end.outcome, after }; } });
        return;
      }
      if (side !== 'p1' || ctl.done || !evs.some(e => e.t === 'request' && e.req)) return;
      const snap: ControllerSave = ctl.snapshot();
      updateSlot(x => { if (x.facility) x.facility.save = snap; });
    });
    const f = localFeed(ctl, 'p1', 'battle', undefined);
    if (st.id === 'luck') { f.myAugments = st.augs; f.randomAbilities = true; }
    if (st.partner) {
      // Your own Pokemon only, unless you have none left.
      f.canUse = m => m.owner === 'me' || !p1.some(x => x.owner === 'me' && x.hp > 0);
      f.controls = () => true;
    }
    return f;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The win's TP, as winBattle will pay it (shown in the victory summary).
  const rewards = () => ({ bp: st.adv ? advBp(st.adv.floor, st.adv.current ?? 'battle') : winBp(FACILITIES[st.id], st.wins + 1) * (st.id === 'roulette' ? rouletteMult(st) : 1) });
  return <BattleView feed={feed} rewards={rewards} onEnd={o => { if (done.current) return; done.current = true; onEnd(o, side.current, st.id === 'luck' && o.winner === 'p1' ? odd.current.finds(side.current) : []); }} />;
}


const EV_KO: [keyof Mon['evs'], string][] = [['hp', 'HP'], ['atk', '공격'], ['def', '방어'], ['spa', '특공'], ['spd', '특방'], ['spe', '스피드']];
/** An effort value spread and the stats it gives this Pokemon (changes from now in colour). */
function EvSpread({ m, evs, label }: { m: Mon; evs: Mon['evs']; label?: string }) {
  const now = calcStats(m), then = calcStats({ ...m, evs });
  return (
    <div className="row" style={{ gap: 4, flexWrap: 'wrap', fontSize: 12, alignItems: 'center' }}>
      {label && <b style={{ minWidth: 34 }}>{label}</b>}
      {EV_KO.map(([k, ko]) => (
        <span key={k} style={{ minWidth: 86, padding: '2px 8px', border: '1px solid currentColor', borderRadius: 999, opacity: evs[k] ? 1 : 0.55 }}>
          {ko} <b>{evs[k]}</b> <span style={{ color: label || then[k] === now[k] ? undefined : then[k] > now[k] ? '#c0392b' : '#2e6fd8' }}>({then[k]})</span>
        </span>
      ))}
    </div>
  );
}

/** 완전 운빨 대전: after a won round, once per Pokemon a new move, ability, held item, effort values or Pokemon (one of three each). */
/** 랜덤 강화: what it could become, the try, then the result (a slot of the possible forms spins first). */
function UpgradeTry({ reward, cur, coins = 0, onTry, onRetry, onDone }: { reward: LuckReward; cur: Mon; coins?: number; onTry: () => void; onRetry?: () => void; onDone: () => void }) {
  const [spin, setSpin] = useState<number | null>(null);
  const opts = reward.upgradeOpts ?? [];
  useEffect(() => {
    if (spin === null) return;
    if (spin >= 14) { setSpin(null); sfx(reward.upgrade ? 'level' : 'faint'); if (reward.upgrade) celebrateShiny('강화 성공!'); return; }
    const t = setTimeout(() => setSpin(spin + 1), 70 + spin * 12);
    return () => clearTimeout(t);
  }, [spin]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!reward.tried) return (
    <div className="col" style={{ gap: 8 }}>
      <span>될 수 있는 모습</span>
      <div className="row" style={{ gap: 6 }}>{opts.map(o => <span key={o} className="chip">{o}</span>)}</div>
      <span className="muted" style={{ fontSize: 12 }}>무작위로 하나가 되고 {Math.round(UPGRADE_MISS * 100)}%는 꽝이에요. 도구가 필요한 모습이면 지금 도구({cur.item ? koItem(cur.item) : '없음'})가 그 도구로 바뀌고, 특성은 그대로예요. 성공하면 이번 토너먼트에서는 다시 할 수 없고, 꽝이면 다음 보상 때 다시 시도할 수 있어요{coins > 0 ? ' (행운 코인이 있으면 바로 다시 시도)' : ''}.</span>
      <div className="row"><button className="btn primary" onClick={() => { sfx('confirm'); onTry(); setSpin(0); }}>강화 시도!</button><button className="btn dark" onClick={onDone}>그만둔다</button></div>
    </div>
  );
  if (spin !== null) return <div className="box upgrade-slot"><b>{opts.length ? opts[spin % opts.length] : '...'}</b></div>;
  return (
    <div className="col" style={{ gap: 8, alignItems: 'center' }}>
      <b style={{ fontSize: 20, color: reward.upgrade ? 'var(--gold)' : 'var(--bad)' }}>{reward.upgrade ? reward.upgrade.label : '꽝…'}</b>
      <span className="muted">{reward.upgrade ? `${koSpecies(cur.species)}의 모습이 바뀌었다!` : '아무 일도 일어나지 않았다. 다음 보상 때 다시 시도할 수 있어요.'}</span>
      {!reward.upgrade && onRetry && coins > 0 && <button className="btn coin-btn" onClick={() => { sfx('confirm'); onRetry(); setSpin(0); }}>🪙 행운 코인으로 바로 다시 시도 <span className="muted">(코인 {coins}개)</span></button>}
      <button className="btn primary" onClick={onDone}>계속</button>
    </div>
  );
}

export function LuckRewardView({ reward, team, seed, level, onChange, canUpgrade, onUpgradeUsed, coins = 0, onSpendCoin, golden = GOLDEN_RATE, doubles = false }: { reward: LuckReward; team: Mon[]; seed: number; level: FacilityLevel; onChange: (r: LuckReward | null, team: Mon[]) => void; canUpgrade?: boolean; onUpgradeUsed?: (hit: boolean) => void; coins?: number; onSpendCoin?: () => void; golden?: number; doubles?: boolean }) {
  const [learn, setLearn] = useState<string | null>(null);
  const next = (t: Mon[]) => { setLearn(null); onChange(nextReward(reward, t), t); };
  const cur = team[reward.i];
  if (!cur) return null;
  // Applied and saved the moment it is tried: reloading can't dodge a miss.
  const tryUpgrade = (r: LuckReward) => {
    const t = [...team];
    if (r.upgrade) t[r.i] = applyUpgrade(cur, r.upgrade);
    onUpgradeUsed?.(!!r.upgrade);
    onChange({ ...r, tried: true }, t);
  };
  if (!reward.kind) {
    const pick = (kind: LuckRewardKind) => { sfx('confirm'); onChange(rewardOffer({ kind, i: reward.i }, team, seed, level, golden, doubles), team); };
    const opt = (kind: LuckRewardKind, title: string, desc: string) => (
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
          {opt('item', '🎒 도구 뽑기', `무작위 지닌 도구 3개 중 하나로 바꾼다. (지금: ${cur.item ? koItem(cur.item) : '없음'})`)}
          {opt('evs', '💪 노력치 뽑기', '무작위 노력치 배분 3개 중 하나로 바꾼다.')}
          {opt('mon', '🎲 포켓몬 뽑기', '무작위 포켓몬 3마리 중 하나로 바꾼다.')}
          {canUpgrade && upgradeOptions(cur).length > 0 && opt('upgrade', '🌟 랜덤 강화 (성공하면 토너먼트에 한 번)', `메가진화·거다이맥스 같은 더 강한 모습 중 하나가 된다. ${Math.round(UPGRADE_MISS * 100)}%는 꽝이고, 꽝이면 다음 보상 때 다시 시도할 수 있다.`)}
        </div>
        <button className="btn dark" onClick={() => next(team)}>이 포켓몬은 건너뛴다</button>
      </div>
    );
  }

  return (
    <div className="col" style={{ gap: 12 }}>
      <h1>{reward.kind === 'move' ? '기술 뽑기' : reward.kind === 'ability' ? '특성 뽑기' : reward.kind === 'item' ? '도구 뽑기' : reward.kind === 'evs' ? '노력치 뽑기' : reward.kind === 'upgrade' ? '랜덤 강화' : '포켓몬 뽑기'} · {reward.i + 1}/{team.length}</h1>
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
      {reward.kind === 'item' && (
        <div className="col" style={{ gap: 6 }} data-numkeys>
          <span style={{ fontSize: 12 }}>지금 도구: <b>{cur.item ? koItem(cur.item) : '없음'}</b>{cur.item && <span className="muted"> {koItemDesc(cur.item) ?? ''}</span>}</span>
          {reward.items!.map(id => (
            <button key={id} className="btn" style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }} onClick={() => { sfx('confirm'); const t = [...team]; t[reward.i] = { ...cur, item: id }; next(t); }}>
              <b>{koItem(id)}</b><span className="muted" style={{ fontSize: 11 }}>{koItemDesc(id) ?? ''}</span>
            </button>
          ))}
        </div>
      )}
      {reward.kind === 'evs' && (
        <div className="col" style={{ gap: 6 }} data-numkeys>
          <EvSpread m={cur} evs={cur.evs} label="지금" />
          {reward.evs!.map((evs, j) => (
            <button key={j} className="btn" style={{ textAlign: 'left' }} onClick={() => {
              sfx('confirm');
              const t = [...team];
              const max = calcStats(cur).hp, after = { ...cur, evs };
              t[reward.i] = { ...after, hp: Math.max(cur.hp ? 1 : 0, Math.round((cur.hp / max) * calcStats(after).hp)) };
              next(t);
            }}><EvSpread m={cur} evs={evs} /></button>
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
      {reward.kind === 'upgrade' && <UpgradeTry reward={reward} cur={cur} coins={onSpendCoin ? coins : 0} onTry={() => tryUpgrade(reward)}
        onRetry={onSpendCoin && (() => { onSpendCoin(); tryUpgrade(retryUpgrade(reward, cur, seed)); })}
        onDone={() => (reward.tried ? next(team) : onChange({ i: reward.i }, team))} />}
      {!(reward.kind === 'upgrade') && <button className="btn dark" onClick={() => next(team)}>{reward.kind === 'move' ? '배우지 않는다' : '바꾸지 않는다'}</button>}
    </div>
  );
}
